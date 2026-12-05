/**
 * Diagnóstico adaptativo: um erro é uma HIPÓTESE, não uma conclusão.
 *
 * Modelado como um grafo de estados no estilo LangGraph, só que sem a dependência:
 *   - Estado (State)            → EstadoDiagnostico: fila de hipóteses + conclusões
 *   - Nó (Node)                 → cada NoDiagnostico (uma pergunta que testa uma hipótese)
 *   - Aresta condicional (Edge) → rotear(): aprofundar | descartar | concluir
 *   - Interrupt                 → o grafo pausa em cada pergunta esperando o aluno
 *   - Checkpoint                → o estado é JSON puro, salvo no banco entre as respostas
 *
 * Funções puras: recebem estado e devolvem um novo estado. Fácil de testar e de trocar
 * por um StateGraph real (@langchain/langgraph) se o fluxo crescer.
 */
import { EstruturaQuestao, NoDiagnostico } from "@/app/src/types";
import { verificarAcerto } from "./desempenho";
import { canonicalizarCausaRaiz } from "./causasRaiz";

/** Quando todas as hipóteses caem, o aluno domina o conteúdo: o erro foi de execução. */
export const CAUSA_SEM_LACUNA = "Desatenção ou Erro de Cálculo";
/** Limite de perguntas por erro, para a investigação não virar uma segunda prova. */
export const MAX_PERGUNTAS_POR_ERRO = 3;

export type Rota = "aprofundar" | "descartar" | "concluir";

export interface Investigacao {
  campoId: string;
  hipoteseInicial: string;
  noAtual: NoDiagnostico;
  confirmadas: string[];
  descartadas: string[];
}

export interface Conclusao {
  campoId: string;
  hipoteseInicial: string;
  causaRaiz: string;
  confirmadas: string[];
  descartadas: string[];
}

export interface EstadoDiagnostico {
  passo: number;
  pendentes: Investigacao[];
  concluidas: Conclusao[];
}

/** Ponto de entrada: cada campo errado que tem questão diagnóstica vira uma hipótese a investigar. */
export function iniciarDiagnostico(
  questoes: EstruturaQuestao[],
  respostas: Record<string, string | number>
): EstadoDiagnostico {
  const pendentes: Investigacao[] = [];
  for (const q of questoes) {
    for (const campo of q.camposValidacao ?? []) {
      if (verificarAcerto(campo.respostaCorreta, respostas[campo.id])) continue;
      const mapa = q.mapeamentoDeErros?.find((m) => m.id === campo.id);
      if (!mapa?.diagnostico) continue; // sem pergunta: mantém o comportamento antigo (erroProvavel direto)
      pendentes.push({
        campoId: campo.id,
        hipoteseInicial: mapa.erroProvavel,
        noAtual: mapa.diagnostico,
        confirmadas: [],
        descartadas: [],
      });
    }
  }
  return { passo: 0, pendentes, concluidas: [] };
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
  resposta: string | number
): EstadoDiagnostico {
  const [atual, ...resto] = estado.pendentes;
  if (!atual) return estado;

  const no = atual.noAtual;
  const acertou = verificarAcerto(no.respostaCorreta, resposta);
  const confirmadas = acertou ? atual.confirmadas : [...atual.confirmadas, no.hipotese];
  const descartadas = acertou ? [...atual.descartadas, no.hipotese] : atual.descartadas;
  const rota = rotear(no, acertou, confirmadas.length + descartadas.length);

  if (rota === "concluir") {
    const conclusao: Conclusao = {
      campoId: atual.campoId,
      hipoteseInicial: atual.hipoteseInicial,
      // a última confirmada é a lacuna mais profunda encontrada no caminho
      causaRaiz: confirmadas.at(-1) ?? CAUSA_SEM_LACUNA,
      confirmadas,
      descartadas,
    };
    return { passo: estado.passo + 1, pendentes: resto, concluidas: [...estado.concluidas, conclusao] };
  }

  const proximo = (rota === "aprofundar" ? no.seErrar : no.seAcertar) as NoDiagnostico;
  return {
    passo: estado.passo + 1,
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
