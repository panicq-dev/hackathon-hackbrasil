'use server';

import { obterGroq } from '@/src/lib/groqCliente';
import { Avaliacoes, EstruturaQuestao } from '@/src/types';
import { buscarTurmaAtivaDoProfessor, inserirAvaliacao } from '@/src/db/consultas';
import { buscarQuestoesParaReaproveitar } from '@/src/db/bancoQuestoes';
import { obterSessao } from '@/src/lib/session';
import { publicarQuestaoComunidade } from './questoes';
import { avisoDeFalha, obterJsonCompleto } from '@/src/lib/groqJson';
import { normalizarIds } from '@/src/lib/normalizarIds';
import { completarPrerequisitos } from '@/src/lib/perguntasPrerequisito';
import {
  montarPedidoLote,
  PROMPT_SISTEMA_QUESTOES,
  sortearContextos,
  QUESTOES_POR_LOTE,
  validarLoteQuestoes,
} from '@/src/lib/promptQuestoes';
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

/**
 * Gera `quantidade` questões com a IA, em lotes paralelos.
 * Cada questão recebe um contexto próprio, então lotes que não se veem não se repetem.
 */
async function gerarQuestoesComIa(principais: string, detalhados: string, quantidade: number): Promise<EstruturaQuestao[]> {
  const groq = obterGroq();
  const lotes: { inicio: number; qtd: number }[] = [];
  for (let inicio = 0; inicio < quantidade; inicio += QUESTOES_POR_LOTE) {
    lotes.push({ inicio, qtd: Math.min(QUESTOES_POR_LOTE, quantidade - inicio) });
  }

  // uma ordem de contextos por avaliação: provas do mesmo conteúdo não repetem as situações
  const contextosDaProva = sortearContextos();
  const resultados = await Promise.all(lotes.map(async ({ inicio, qtd }) => {
    const mensagens = [
      { role: 'system' as const, content: PROMPT_SISTEMA_QUESTOES },
      { role: 'user' as const, content: montarPedidoLote(principais, detalhados, qtd, inicio, contextosDaProva) },
    ];
    const numeroLote = inicio / QUESTOES_POR_LOTE + 1;
    const inicioLote = Date.now();
    const lote = await obterJsonCompleto(
      (falha) => groq.chat.completions.create({
        model: 'openai/gpt-oss-120b',
        messages: falha ? [...mensagens, { role: 'system' as const, content: avisoDeFalha(falha) }] : mensagens,
        response_format: { type: 'json_object' as const },
        reasoning_effort: 'low' as const,
        reasoning_format: 'hidden' as const,
        temperature: falha ? 0.1 : 0.2,
        // se a anterior foi cortada, dá o dobro de espaço
        max_completion_tokens: falha === 'cortado' ? 16384 : 8192,
      }).then((resposta) => {
        // separa o tempo gerando do tempo esperando (limite de uso do Groq, novas tentativas)
        const uso = resposta.usage; 
        console.info(
          `[IA] lote ${numeroLote}: resposta em ${((Date.now() - inicioLote) / 1000).toFixed(1)}s desde o início do lote, ` +
          `${uso?.total_time?.toFixed(1) ?? '?'}s gerando, ${uso?.prompt_tokens ?? '?'} tokens in / ${uso?.completion_tokens ?? '?'} out`
        );
        return resposta;
      }),
      // aceita o formato compacto e o completo (a expansão fica dentro da validação)
      (dados) => validarLoteQuestoes(dados, inicio)
    );
    if (lote.length < qtd) console.warn('Groq devolveu menos questões que o pedido neste lote.');
    return lote.slice(0, qtd);
  }));

  return normalizarQuestoesGeradas(resultados.flat());
}

/**
 * Monta uma avaliação: reaproveita questões bem votadas do banco e gera só o que faltar.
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

    const questoesDoBanco = (opcoes?.usarBancoComunidade ?? true)
      ? await buscarQuestoesParaReaproveitar(conteudosPrincipais, quantidadeQuestoes)
      : [];
    const qtdParaGerar = Math.max(0, quantidadeQuestoes - questoesDoBanco.length);
    const inicioIa = Date.now();
    const novasQuestoes = qtdParaGerar > 0
      ? await gerarQuestoesComIa(conteudosPrincipais, conteudosDetalhados, qtdParaGerar)
      : [];
    if (qtdParaGerar > 0) {
      console.info(`[IA] ${novasQuestoes.length} questões geradas em ${((Date.now() - inicioIa) / 1000).toFixed(1)}s (${questoesDoBanco.length} vieram do banco)`);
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
    const questoesFinais = normalizarIds(
      await completarPrerequisitos([...questoesDoBanco, ...novasQuestoes].slice(0, quantidadeQuestoes))
    );
    console.info(`[IA] pré-requisitos completados em ${((Date.now() - inicioPre) / 1000).toFixed(1)}s`);
    if (questoesFinais.length === 0) return null;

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
