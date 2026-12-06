'use server';

import { obterGroq } from '../src/lib/groqCliente';
import { Avaliacoes, EstruturaQuestao } from '../src/types/index';
import { pool } from '../src/db';
import { obterSessao } from '../src/lib/session';
import { buscarQuestoesParaReaproveitar, publicarQuestaoComunidade } from './questoes';
import { CATALOGO_DIFICULDADES, prerequisitosDe } from '../src/lib/causasRaiz';
import { avisoDeFalha, obterJsonCompleto } from '../src/lib/groqJson';
import { normalizarIds } from '../src/lib/normalizarIds';
import { completarPrerequisitos } from '../src/lib/perguntasPrerequisito';
import {
  detectarMateriaProibida,
  ehTagMatematica,
  normalizarQuestoesGeradas,
} from '../src/lib/matematicaFiltro';

const QUESTOES_POR_LOTE = 3;
const LISTA_CAUSAS = CATALOGO_DIFICULDADES.filter((d) => !d.somenteSistema)
  .map((d) => {
    const pre = prerequisitosDe(d.nome);
    return `     • ${d.nome} — ${d.definicao}${pre.length ? ` (pré-requisitos: ${pre.join(', ')})` : ''}`;
  })
  .join('\n');

/** Aceita o lote só se vier um array de questões com a estrutura mínima completa. */
function validarLoteQuestoes(dados: unknown): EstruturaQuestao[] | null {
  const questoes = (dados as { questoes?: unknown })?.questoes;
  if (!Array.isArray(questoes) || questoes.length === 0) return null;
  const completas = questoes.every((q) =>
    typeof q?.enunciado === 'string' && q.enunciado.trim() !== '' &&
    Array.isArray(q.camposValidacao) && q.camposValidacao.length > 0 &&
    Array.isArray(q.mapeamentoDeErros)
  );
  return completas ? (questoes as EstruturaQuestao[]) : null;
}

// Uma situação-problema diferente por questão da prova (cobre a prova máxima, de 20 questões).
const CONTEXTOS = [
  'compras e descontos no comércio', 'construção e reforma de uma casa', 'viagem de carro ou ônibus', 'esporte e competições',
  'agricultura e colheita', 'saúde e medicamentos', 'tecnologia e celulares', 'finanças pessoais e poupança',
  'culinária e receitas', 'meio ambiente e reciclagem', 'escola e organização de eventos', 'jardinagem e paisagismo',
  'indústria e produção em fábrica', 'música e espetáculos', 'água e energia em casa', 'mapas e distâncias entre cidades',
  'pesquisa de opinião e votação', 'transporte de cargas e logística', 'artesanato e costura', 'jogos de tabuleiro e sorteios',
];

// Parte fixa vai no system e primeiro: o Groq reaproveita o prefixo em cache entre lotes e provas.
const PROMPT_SISTEMA_QUESTOES = `Você é um especialista em elaboração de questões de Matemática para vestibulares e concursos de ingresso ao Ensino Médio (ETEC, FUVEST, ENEM, VUNESP, FCC, Escola Técnica, entre outros). Responda APENAS com JSON válido, sem markdown, sem blocos de código, sem explicações adicionais.

Seu objetivo é criar EXCLUSIVAMENTE questões de MATEMÁTICA com alto nível de contextualização, raciocínio lógico e resolução por etapas, seguindo rigorosamente o estilo dos principais vestibulares brasileiros. Os conteúdos, a quantidade e o contexto de cada questão vêm no pedido do usuário.

REGRAS OBRIGATÓRIAS PARA CADA QUESTÃO:
1. O enunciado deve ser LONGO e bem contextualizado (mínimo 3 linhas), com situação-problema real, ambientada no contexto indicado para aquela questão.
2. Deve seguir o padrão de vestibulares como ETEC, FUVEST, ENEM: linguagem formal, dados numéricos precisos, figuras descritas por texto quando necessário.
3. Cada questão deve exigir MÚLTIPLAS ETAPAS de resolução (pelo menos 2 passos matemáticos distintos).
4. Os campos de validação devem representar CADA ETAPA intermediária e o resultado final. Exemplos de campos:
   - "Discriminante (Δ)", "Valor de x₁", "Valor de x₂", "Resultado final", "Equação montada", "Volume calculado (cm³)"
5. O mapeamentoDeErros deve indicar com precisão a lacuna de aprendizagem matemática associada a cada campo.
   - PADRONIZAÇÃO OBRIGATÓRIA DE CAUSAS RAIZ: use SEMPRE o nome exato de um item da lista canônica abaixo (o que tiver a definição mais específica para o erro) e NUNCA crie variações sinônimas ou de singular/plural (ex.: nunca misture "Soma de Frações" com "Soma de Fração", nem "Equação de 2º Grau" com "Equações do Segundo Grau").
   - Lista canônica de causas raiz (nome — definição):
${LISTA_CAUSAS}
   - Quando duas ou mais questões/campos avaliarem a mesma habilidade, reutilize EXATAMENTE o mesmo nome de erroProvavel para permitir detectar erros recorrentes.
6. JAMAIS gere questões de outras matérias (Português, História, Ciências, Física, etc.). Apenas Matemática pura.
7. Gere EXATAMENTE a quantidade pedida de questões no array "questoes".
8. Cada questão deve ter no MÍNIMO 3 campos de validação (etapas).
9. Os IDs dos campos de validação e mapeamento de erros devem ser únicos, sem espaços, em camelCase (ex.: "deltaBhaskara", "valorX1", "resultadoFinal").
10. GARANTIA DE VALIDAÇÃO EXISTENTE: todo campo em "camposValidacao" DEVE ter exatamente um item correspondente em "mapeamentoDeErros" com o MESMO "id", e nenhum item de "mapeamentoDeErros" pode referenciar um "id" inexistente.
11. QUESTÃO DIAGNÓSTICA (o erro é uma HIPÓTESE, não um veredito): cada item de "mapeamentoDeErros" DEVE ter um "diagnostico" que investiga se aquele erroProvavel é mesmo a causa.
   - "diagnostico" = {"hipotese", "pergunta", "respostaCorreta", "confirmacao", "seErrar", "seAcertar"}.
   - "pergunta": curta, direta, SEM contexto, testando SÓ a hipótese (ex.: hipótese "Potenciação" → "Quanto é 2³?"; resposta "8").
   - "respostaCorreta": um único número ou palavra, fácil de conferir.
   - "confirmacao" (OBRIGATÓRIA em todo nó): {"pergunta", "respostaCorreta"} testando a MESMA hipótese com outros números (ex.: "Quanto é 3²?"; "9"). Um erro só não confirma uma lacuna.
   - "seErrar": nó do mesmo formato que aprofunda para uma lacuna MAIS BÁSICA. Se a hipótese do nó tiver pré-requisitos na lista canônica, o "seErrar" é OBRIGATÓRIO e testa um desses pré-requisitos (ex.: Potenciação → "Operações Básicas": "Quanto é 2 × 2 × 2?"). É assim que o sistema descobre se a dificuldade vem de uma lacuna anterior.
   - "seAcertar" (opcional): nó do mesmo formato que testa uma causa ALTERNATIVA para o erro (ex.: "Interpretação de Enunciado").
   - No máximo 2 níveis abaixo da raiz. A "hipotese" de cada nó deve vir da lista canônica.
12. ERROS TÍPICOS: cada item de "mapeamentoDeErros" DEVE ter "errosComuns": de 1 a 3 respostas ERRADAS prováveis para aquele campo e a causa de cada uma (nome da lista canônica). Ex.: campo "2³" → [{"valor": "6", "causa": "Potenciação"}, {"valor": "5", "causa": "Operações Básicas"}]. O valor deve ser exatamente o número que o aluno digitaria.

ESTILOS DE QUESTÃO PARA VARIAR (escolha diferentes para cada questão, sempre dentro dos conteúdos pedidos):
- Problema de aplicação com dados reais (porcentagem, juros simples/compostos, desconto)
- Geometria plana e espacial com medidas e cálculo de área/volume
- Álgebra com equação de 1º ou 2º grau em contexto
- Funções (afim, quadrática) com interpretação de gráfico descrito
- Probabilidade e estatística com dados de tabela descritos no enunciado
- Razão, proporção e regra de três em situação cotidiana

Lembre-se: questão estilo vestibular = enunciado rico + dados concretos + resolução em etapas + raciocínio aplicado.

Responda SOMENTE com um JSON no formato: {"questoes": [{"id": "string", "enunciado": "string", "camposValidacao": [{"id": "string", "label": "string", "tipo": "texto|numero|alternativa", "respostaCorreta": "string"}], "mapeamentoDeErros": [{"id": "string", "erroProvavel": "string", "errosComuns": [{"valor": "string", "causa": "string"}], "diagnostico": {"hipotese": "string", "pergunta": "string", "respostaCorreta": "string", "confirmacao": {"pergunta": "string", "respostaCorreta": "string"}, "seErrar": {"hipotese": "string", "pergunta": "string", "respostaCorreta": "string", "confirmacao": {"pergunta": "string", "respostaCorreta": "string"}}, "seAcertar": {"hipotese": "string", "pergunta": "string", "respostaCorreta": "string", "confirmacao": {"pergunta": "string", "respostaCorreta": "string"}}}}]}]}`;

/** Parte variável do pedido: conteúdos, quantidade e um contexto distinto para cada questão do lote. */
function montarPedidoLote(principais: string, detalhados: string, qtd: number, inicio: number): string {
  const contextos = Array.from({ length: qtd }, (_, i) => `Questão ${i + 1}: ${CONTEXTOS[(inicio + i) % CONTEXTOS.length]}`);
  return `CONTEÚDOS A SEREM ABORDADOS: ${principais}
DETALHAMENTO / FOCOS ESPECÍFICOS: ${detalhados || 'Cobrir os conteúdos acima com profundidade e diversidade de abordagem.'}
QUANTIDADE DE QUESTÕES: ${qtd}
CONTEXTO DA SITUAÇÃO-PROBLEMA DE CADA QUESTÃO (um diferente para cada uma; o conteúdo matemático continua sendo o pedido acima):
${contextos.join('\n')}`;
}

export interface GerarAvaliacaoResultado extends Avaliacoes {
  reaproveitadasDoBanco?: number;
  geradasPorIa?: number;
  tokensEconomizadosPercentual?: number;
}

export async function gerarAvaliacao(
  conteudos_principais: string,
  conteudos_detalhados: string,
  quantidadeQuestoes: number,
  turmaId?: string,
  opcoes?: {
    usarBancoComunidade?: boolean;
    publicarNovasQuestoes?: boolean;
    materiaTag?: string;
  }
): Promise<GerarAvaliacaoResultado | null> {
  try {
    const sessao = await obterSessao();
    if (sessao && sessao.perfil !== 'professor') {
      throw new Error("Apenas professores podem gerar avaliações.");
    }
    const turmaInformada = turmaId?.trim();
    if (turmaInformada) {
      const professorId = sessao?.perfil === 'professor' ? Number(sessao.id) : null;
      const turmaAtiva = professorId === null
        ? { rowCount: 0 }
        : await pool.query(
            `SELECT id
               FROM turmas
              WHERE id = $1 AND professor_id = $2 AND arquivada_em IS NULL
              LIMIT 1`,
            [turmaInformada, professorId]
          );
      if (turmaAtiva.rowCount === 0) {
        throw new Error("Turma não encontrada ou inativa.");
      }
    }

    const materiaProibida = detectarMateriaProibida(`${conteudos_principais} ${conteudos_detalhados}`);
    if (materiaProibida) {
      console.warn(`[gerarAvaliacao] Conteúdo bloqueado: matéria proibida detectada (${materiaProibida})`);
      return null;
    }

    if (!ehTagMatematica(opcoes?.materiaTag)) {
      console.warn(`[gerarAvaliacao] Matéria bloqueada: ${opcoes?.materiaTag}`);
      return null;
    }

    const usarBanco = opcoes?.usarBancoComunidade ?? true;
    let questoesDoBanco: EstruturaQuestao[] = [];

    if (usarBanco) {
      questoesDoBanco = await buscarQuestoesParaReaproveitar(
        conteudos_principais,
        quantidadeQuestoes
      );
    }

    const qtdReaproveitada = questoesDoBanco.length;
    const qtdParaGerar = Math.max(0, quantidadeQuestoes - qtdReaproveitada);
    let novasQuestoes: EstruturaQuestao[] = [];

    if (qtdParaGerar > 0) {
      const clienteGroq = obterGroq();
      // Lotes em paralelo: cada questão recebe um contexto próprio, então lotes que não se veem não se repetem.
      const lotes: { inicio: number; qtd: number }[] = [];
      for (let inicio = 0; inicio < qtdParaGerar; inicio += QUESTOES_POR_LOTE) {
        lotes.push({ inicio, qtd: Math.min(QUESTOES_POR_LOTE, qtdParaGerar - inicio) });
      }
      const resultados = await Promise.all(lotes.map(({ inicio, qtd }) => {
        const mensagensGroq = [
          { role: 'system' as const, content: PROMPT_SISTEMA_QUESTOES },
          { role: 'user' as const, content: montarPedidoLote(conteudos_principais, conteudos_detalhados, qtd, inicio) },
        ];
        return obterJsonCompleto(
          (falha) => clienteGroq.chat.completions.create({
            model: 'openai/gpt-oss-120b',
            messages: falha ? [...mensagensGroq, { role: 'system' as const, content: avisoDeFalha(falha) }] : mensagensGroq,
            response_format: { type: 'json_object' as const },
            reasoning_effort: 'low' as const,
            reasoning_format: 'hidden' as const,
            temperature: falha ? 0.1 : 0.2,
            // se a anterior foi cortada, dá o dobro de espaço
            max_completion_tokens: falha === 'cortado' ? 16384 : 8192,
          }),
          validarLoteQuestoes
        ).then((lote) => {
          if (lote.length < qtd) console.warn('Groq devolveu menos questões que o pedido neste lote.');
          return lote.slice(0, qtd);
        });
      }));
      novasQuestoes = resultados.flat();
      novasQuestoes = normalizarQuestoesGeradas(novasQuestoes);

      if (opcoes?.publicarNovasQuestoes && novasQuestoes.length > 0) {
        for (const q of novasQuestoes) {
          const pub = await publicarQuestaoComunidade(q, 'Matemática');
          if (pub.sucesso && pub.questaoId) {
            q.bancoId = pub.questaoId;
            q.publicadaNaComunidade = true;
          }
        }
      }
    }

    const questoesFinais: EstruturaQuestao[] = normalizarIds(
      await completarPrerequisitos([...questoesDoBanco, ...novasQuestoes].slice(0, quantidadeQuestoes))
    );

    if (questoesFinais.length === 0) {
      return null;
    }

    const professorId = sessao?.perfil === 'professor' ? Number(sessao.id) : null;
    const turmaIdFinal = turmaInformada || null;

    const conteudoCompleto = { questoes: questoesFinais };

    const { rows } = await pool.query(
      `INSERT INTO avaliacoes (conteudo, professor_id, turma_id) 
       VALUES ($1::jsonb, $2, $3) 
       RETURNING id`,
      [JSON.stringify(conteudoCompleto), professorId, turmaIdFinal]
    );

    const dbAvaliacaoId = rows[0].id;
    const tokensEconomizados = Math.round((qtdReaproveitada / quantidadeQuestoes) * 100);

    return {
      id: String(dbAvaliacaoId),
      questoes: questoesFinais,
      reaproveitadasDoBanco: qtdReaproveitada,
      geradasPorIa: novasQuestoes.length,
      tokensEconomizadosPercentual: tokensEconomizados,
    };

  } catch (error) {
    console.error("Erro ao gerar avaliação:", error);
    return null;
  }
}
