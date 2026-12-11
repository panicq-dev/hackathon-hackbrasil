'use server';

import { Avaliacoes, EstruturaQuestao } from '@/src/types';
import { buscarTurmaAtivaDoProfessor, inserirAvaliacao } from '@/src/db/consultas';
import { buscarQuestoesParaReaproveitar } from '@/src/db/bancoQuestoes';
import { obterSessao } from '@/src/lib/session';
import { publicarQuestaoComunidade } from './questoes';
import { normalizarIds } from '@/src/lib/normalizarIds';
import { completarPrerequisitos } from '@/src/lib/perguntasPrerequisito';
import { conferirQuestaoSemConta, criteriosDoConteudo, type CriteriosConteudo } from '@/src/lib/conferenciaQuestoes';
import { dependenciasGroq, gerarQuestoesConferidas } from '@/src/lib/geracaoQuestoes';
import { revisarQuestoes } from '@/src/lib/revisorQuestoes';
import { novoUsoTokens, resumoUso } from '@/src/lib/usoTokens';
import {
  detectarMateriaProibida,
  ehTagMatematica,
  normalizarQuestoesGeradas,
} from '@/src/lib/matematicaFiltro';

export interface GerarAvaliacaoResultado extends Avaliacoes {
  reaproveitadasDoBanco?: number;
  geradasPorIa?: number;
  tokensEconomizadosPercentual?: number;
}

// a tela oferece 5, 10, 15 ou 20; acima disso a geração gastaria a cota da IA de várias provas
const MAXIMO_QUESTOES = 20;

/**
 * Questões do banco da comunidade passam pelas mesmas regras das geradas: a busca é por palavra
 * ("segundo" também acha "segundos") e o banco guarda questões antigas, de antes da conferência.
 */
async function aproveitarDoBanco(
  candidatas: EstruturaQuestao[],
  quantidade: number,
  criterios: CriteriosConteudo,
  revisar: (questoes: EstruturaQuestao[]) => ReturnType<typeof revisarQuestoes>
): Promise<EstruturaQuestao[]> {
  // revisa só as mais bem votadas que cabem na prova: a que cair é reposta pela IA, sem gastar revisão à toa
  const conferidas = candidatas.filter((q) => {
    const r = conferirQuestaoSemConta(q, criterios);
    if (!r.ok) console.warn(`[banco] questão ${q.bancoId ?? '?'} ignorada: ${r.motivo}`);
    return r.ok;
  }).slice(0, quantidade);
  if (conferidas.length === 0) return [];
  const revisao = await revisar(conferidas);
  revisao.recusadas.forEach((r) => console.warn(`[banco] questão ${r.questao.bancoId ?? '?'} ignorada: ${r.motivo}`));
  return revisao.aprovadas.slice(0, quantidade);
}

/**
 * Monta uma avaliação com EXATAMENTE `quantidadeQuestoes` questões conferidas: reaproveita as do banco que
 * passam nas regras e gera só o que faltar. Se não der para chegar à quantidade, não cria nada.
 * Devolve null quando o pedido é bloqueado (outra matéria, sem permissão) ou algo falha.
 */
export async function gerarAvaliacao(
  conteudosPrincipais: string,
  conteudosDetalhados: string,
  quantidadeQuestoes: number,
  turmaId?: string,
  opcoes?: {
    usarBancoComunidade?: boolean;
    publicarNovasQuestoes?: boolean;
    materiaTag?: string;
  }
): Promise<GerarAvaliacaoResultado | null> {
  try {
    // gerar gasta créditos da IA e grava no banco: só professor logado
    const sessao = await obterSessao();
    if (sessao?.perfil !== 'professor') {
      throw new Error('Apenas professores podem gerar avaliações.');
    }
    const professorId = Number(sessao.id);

    if (!Number.isInteger(quantidadeQuestoes) || quantidadeQuestoes < 1 || quantidadeQuestoes > MAXIMO_QUESTOES) {
      throw new Error(`Quantidade de questões inválida: ${quantidadeQuestoes}.`);
    }

    const turmaFinal = turmaId?.trim() || null;
    if (turmaFinal && !(await buscarTurmaAtivaDoProfessor(turmaFinal, professorId))) {
      throw new Error('Turma não encontrada ou inativa.');
    }

    const materiaProibida = detectarMateriaProibida(`${conteudosPrincipais} ${conteudosDetalhados}`);
    if (materiaProibida) {
      console.warn(`[gerarAvaliacao] Conteúdo bloqueado: matéria proibida detectada (${materiaProibida})`);
      return null;
    }
    if (!ehTagMatematica(opcoes?.materiaTag)) {
      console.warn(`[gerarAvaliacao] Matéria bloqueada: ${opcoes?.materiaTag}`);
      return null;
    }

    // o conteúdo é o que o professor pôs no campo principal; o detalhamento só vale se o principal não for reconhecido
    const peloPrincipal = criteriosDoConteudo(conteudosPrincipais);
    const criterios = peloPrincipal.conteudos.length ? peloPrincipal : criteriosDoConteudo(conteudosDetalhados);
    const conteudoParaRevisor = conteudosDetalhados.trim()
      ? `${conteudosPrincipais} (foco: ${conteudosDetalhados.trim()})`
      : conteudosPrincipais;
    const uso = novoUsoTokens();
    const revisar = (questoes: EstruturaQuestao[]) => revisarQuestoes(questoes, conteudoParaRevisor, uso);

    const inicio = Date.now();
    const candidatasDoBanco = (opcoes?.usarBancoComunidade ?? true)
      ? await buscarQuestoesParaReaproveitar(conteudosPrincipais, quantidadeQuestoes * 2)
      : [];
    const questoesDoBanco = await aproveitarDoBanco(candidatasDoBanco, quantidadeQuestoes, criterios, revisar);

    const qtdParaGerar = quantidadeQuestoes - questoesDoBanco.length;
    const novasQuestoes = qtdParaGerar > 0
      ? normalizarQuestoesGeradas(
          await gerarQuestoesConferidas(qtdParaGerar, dependenciasGroq(conteudosPrincipais, conteudosDetalhados, criterios, revisar, uso))
        )
      : [];
    console.info(
      `[IA] ${novasQuestoes.length} questões geradas e ${questoesDoBanco.length} do banco em ${((Date.now() - inicio) / 1000).toFixed(1)}s (${resumoUso(uso)})`
    );

    const questoes = [...questoesDoBanco, ...novasQuestoes];
    if (questoes.length !== quantidadeQuestoes) {
      throw new Error(`A avaliação ficou com ${questoes.length} questões, e foram pedidas ${quantidadeQuestoes}.`);
    }

    if (opcoes?.publicarNovasQuestoes) {
      for (const questao of novasQuestoes) {
        const publicada = await publicarQuestaoComunidade(questao, 'Matemática');
        if (publicada.sucesso && publicada.questaoId) {
          questao.bancoId = publicada.questaoId;
          questao.publicadaNaComunidade = true;
        }
      }
    }

    const inicioPre = Date.now();
    const questoesFinais = normalizarIds(await completarPrerequisitos(questoes));
    console.info(`[IA] pré-requisitos completados em ${((Date.now() - inicioPre) / 1000).toFixed(1)}s`);
    if (questoesFinais.length !== quantidadeQuestoes) {
      throw new Error(`A avaliação ficou com ${questoesFinais.length} questões, e foram pedidas ${quantidadeQuestoes}.`);
    }

    const id = await inserirAvaliacao(questoesFinais, professorId, turmaFinal);

    return {
      id,
      questoes: questoesFinais,
      reaproveitadasDoBanco: questoesDoBanco.length,
      geradasPorIa: novasQuestoes.length,
      tokensEconomizadosPercentual: Math.round((questoesDoBanco.length / quantidadeQuestoes) * 100),
    };
  } catch (error) {
    console.error('Erro ao gerar avaliação:', error);
    return null;
  }
}
