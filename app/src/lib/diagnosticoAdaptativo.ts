/**
 * Diagnóstico adaptativo: um erro é uma HIPÓTESE, não uma conclusão.
 *
 * Modelado como um grafo de estados no estilo LangGraph, só que sem a dependência:
 *   - Estado (State)            → EstadoDiagnostico: fila de hipóteses + conclusões
 *   - Nó (Node)                 → cada NoDiagnostico (uma pergunta que testa uma hipótese)
 *   - Aresta condicional (Edge) → rotear(): aprofundar | descartar | concluir
 *   - Interrupt                 → o grafo pausa em cada pergunta esperando o aluno
 *   - Checkpoint                → o estado é JSON puro, salvo no banco
 *
 * Funções puras: recebem estado e devolvem um novo estado. Fácil de testar e de trocar
 * por um StateGraph real (@langchain/langgraph) se o fluxo crescer.
 */
import { EstruturaQuestao, NoDiagnostico } from "@/app/src/types";
import { verificarAcerto } from "./desempenho";
import { canonicalizarCausaRaiz, tipoDaCausa, TipoDificuldade } from "./causasRaiz";
import { diagnosticoRapidoDemais, SinaisCampo, sinaisDaQuestao } from "./sinaisResposta";

export const CAUSA_PROCEDIMENTO = "Erro de Procedimento";
export const CAUSA_INTERPRETACAO = "Interpretação de Enunciado";
export const CAUSA_CHUTE = "Possível Chute";
/** Limite de perguntas por erro, para a investigação não virar uma segunda prova. */
export const MAX_PERGUNTAS_POR_ERRO = 3;

export type Rota = "aprofundar" | "descartar" | "concluir";

export interface Investigacao {
  campoId: string;
  hipoteseInicial: string;
  noAtual: NoDiagnostico;
  confirmadas: string[];
  descartadas: string[];
  sinais?: SinaisCampo;
}

export interface Conclusao {
  campoId: string;
  hipoteseInicial: string;
  causaRaiz: string;
  tipo: TipoDificuldade;
  confirmadas: string[];
  descartadas: string[];
}

export interface EstadoDiagnostico {
  passo: number;
  pendentes: Investigacao[];
  concluidas: Conclusao[];
}

export function estadoVazio(): EstadoDiagnostico {
  return { passo: 0, pendentes: [], concluidas: [] };
}

/**
 * Sem hipótese confirmada, o aluno domina o conteúdo; os sinais dizem o que houve:
 * chute (rápido/padrão), interpretação (usou dado cru ou errou desde a 1ª etapa) ou procedimento.
 */
function concluir(inv: Investigacao, confirmadas: string[], descartadas: string[], respostaChutada: boolean): Conclusao {
  const s = inv.sinais;
  const interpretacaoDescartada = descartadas.includes(CAUSA_INTERPRETACAO);
  const causaRaiz =
    confirmadas.at(-1) ??
    (s?.suspeitaChute || respostaChutada
      ? CAUSA_CHUTE
      : s && !interpretacaoDescartada && (s.copiouDado || !s.acertouEtapaAnterior)
        ? CAUSA_INTERPRETACAO
        : CAUSA_PROCEDIMENTO);
  return {
    campoId: inv.campoId,
    hipoteseInicial: inv.hipoteseInicial,
    causaRaiz,
    tipo: tipoDaCausa(causaRaiz),
    confirmadas,
    descartadas,
  };
}

/** Não pergunta de novo o que já foi investigado: reaproveita o veredito da mesma hipótese. */
function resolverJaInvestigadas(estado: EstadoDiagnostico): EstadoDiagnostico {
  let { pendentes, concluidas } = estado;
  while (pendentes[0]) {
    const anterior = concluidas.find((c) => c.hipoteseInicial === pendentes[0].hipoteseInicial);
    if (!anterior) break;
    concluidas = [...concluidas, concluir(pendentes[0], anterior.confirmadas, anterior.descartadas, false)];
    pendentes = pendentes.slice(1);
  }
  return { ...estado, pendentes, concluidas };
}

/** Enfileira uma hipótese para cada campo errado da questão que tem pergunta diagnóstica. */
export function adicionarQuestao(
  estado: EstadoDiagnostico,
  questao: EstruturaQuestao,
  respostas: Record<string, string | number>,
  tempoMs?: number
): EstadoDiagnostico {
  const novas: Investigacao[] = [];
  for (const [campoId, sinais] of sinaisDaQuestao(questao, respostas, tempoMs)) {
    const mapa = questao.mapeamentoDeErros?.find((m) => m.id === campoId);
    if (!mapa?.diagnostico) continue; // sem pergunta: mantém o comportamento antigo (erroProvavel direto)
    novas.push({
      campoId,
      hipoteseInicial: mapa.erroProvavel,
      noAtual: mapa.diagnostico,
      confirmadas: [],
      descartadas: [],
      sinais,
    });
  }
  return resolverJaInvestigadas({ ...estado, pendentes: [...estado.pendentes, ...novas] });
}

export function iniciarDiagnostico(
  questoes: EstruturaQuestao[],
  respostas: Record<string, string | number>
): EstadoDiagnostico {
  return questoes.reduce((estado, q) => adicionarQuestao(estado, q, respostas), estadoVazio());
}

export function perguntaAtual(estado: EstadoDiagnostico): string | null {
  return estado.pendentes[0]?.noAtual.pergunta ?? null;
}

/** Aresta condicional: decide para onde a investigação vai depois da resposta. */
export function rotear(no: NoDiagnostico, acertou: boolean, perguntasFeitas: number): Rota {
  const proximo = acertou ? no.seAcertar : no.seErrar;
  if (!proximo || perguntasFeitas >= MAX_PERGUNTAS_POR_ERRO) return "concluir";
  return acertou ? "descartar" : "aprofundar";
}

/** Executa um passo do grafo com a resposta do aluno e devolve o novo estado. */
export function responderDiagnostico(
  estado: EstadoDiagnostico,
  resposta: string | number,
  tempoMs?: number
): EstadoDiagnostico {
  const [atual, ...resto] = estado.pendentes;
  if (!atual) return estado;

  const no = atual.noAtual;
  const acertou = verificarAcerto(no.respostaCorreta, resposta);
  const passo = estado.passo + 1;

  // erro rápido demais não é evidência de lacuna: encerra sem confirmar a hipótese
  if (!acertou && diagnosticoRapidoDemais(tempoMs)) {
    const conclusao = concluir(atual, atual.confirmadas, atual.descartadas, true);
    return resolverJaInvestigadas({ passo, pendentes: resto, concluidas: [...estado.concluidas, conclusao] });
  }

  const confirmadas = acertou ? atual.confirmadas : [...atual.confirmadas, no.hipotese];
  const descartadas = acertou ? [...atual.descartadas, no.hipotese] : atual.descartadas;
  const rota = rotear(no, acertou, confirmadas.length + descartadas.length);

  if (rota === "concluir") {
    const conclusao = concluir(atual, confirmadas, descartadas, false);
    return resolverJaInvestigadas({ passo, pendentes: resto, concluidas: [...estado.concluidas, conclusao] });
  }

  const proximo = (rota === "aprofundar" ? no.seErrar : no.seAcertar) as NoDiagnostico;
  return {
    passo,
    pendentes: [{ ...atual, noAtual: proximo, confirmadas, descartadas }, ...resto],
    concluidas: estado.concluidas,
  };
}

/** Causa raiz investigada por campo, para sobrepor o erroProvavel nos relatórios. */
export function causasInvestigadas(estado: EstadoDiagnostico | null | undefined): Map<string, string> {
  return new Map((estado?.concluidas ?? []).map((c) => [c.campoId, c.causaRaiz]));
}

/** Validação do JSON vindo da IA (fronteira de confiança): descarta nós incompletos. */
export function sanitizarNoDiagnostico(
  valor: unknown,
  hipotesePadrao?: string,
  profundidade = 0
): NoDiagnostico | undefined {
  if (!valor || typeof valor !== "object" || profundidade >= MAX_PERGUNTAS_POR_ERRO) return undefined;
  const v = valor as Record<string, unknown>;
  const pergunta = typeof v.pergunta === "string" ? v.pergunta.trim() : "";
  const resposta = v.respostaCorreta;
  const hipoteseBruta = typeof v.hipotese === "string" && v.hipotese.trim() ? v.hipotese : hipotesePadrao;
  if (!pergunta || !hipoteseBruta || (typeof resposta !== "string" && typeof resposta !== "number")) {
    return undefined;
  }
  if (String(resposta).trim() === "") return undefined;

  const no: NoDiagnostico = {
    hipotese: canonicalizarCausaRaiz(hipoteseBruta),
    pergunta,
    respostaCorreta: resposta,
  };
  const seErrar = sanitizarNoDiagnostico(v.seErrar, undefined, profundidade + 1);
  const seAcertar = sanitizarNoDiagnostico(v.seAcertar, undefined, profundidade + 1);
  if (seErrar) no.seErrar = seErrar;
  if (seAcertar) no.seAcertar = seAcertar;
  return no;
}
