/**
 * Fluxo de uma questão por vez. O servidor não guarda sessão: o cliente manda o histórico
 * e o servidor o reproduz do zero (replay) para validar e decidir o próximo item.
 * Assim o resultado final é sempre recalculado pelo servidor, nunca confiado ao cliente.
 */
import { EstruturaQuestao } from "@/app/src/types";
import {
  adicionarQuestao,
  consolidarComProva,
  EstadoDiagnostico,
  estadoVazio,
  iniciarRepescagem,
  perguntaAtual,
  responderDiagnostico,
} from "./diagnosticoAdaptativo";

const LIMITE_CARACTERES_RESPOSTA = 100;

export type EntradaHistorico =
  | { tipo: "questao"; respostas: Record<string, string>; tempoMs?: number }
  | { tipo: "diagnostico"; resposta: string; tempoMs?: number };

/** O que o aluno vê: sem gabarito, sem hipótese e sem dizer se acertou. */
export type ItemSessao =
  | {
      tipo: "questao";
      numero: number;
      total: number;
      enunciado: string;
      campos: { id: string; label: string }[];
    }
  | { tipo: "diagnostico"; pergunta: string }
  | { tipo: "fim" };

export interface ResultadoSessao {
  respostas: Record<string, string>;
  estado: EstadoDiagnostico;
  proximo: ItemSessao;
}

function tempoValido(tempoMs: unknown): number | undefined {
  return typeof tempoMs === "number" && Number.isFinite(tempoMs) && tempoMs >= 0 ? tempoMs : undefined;
}

function texto(valor: unknown): string {
  return typeof valor === "string" || typeof valor === "number" ? String(valor).slice(0, LIMITE_CARACTERES_RESPOSTA) : "";
}

/** Reproduz o histórico. Lança erro se ele não seguir a ordem que o próprio servidor ditou. */
export function reproduzirSessao(questoes: EstruturaQuestao[], historico: unknown): ResultadoSessao {
  if (!Array.isArray(historico)) throw new Error("Histórico inválido.");

  let estado = estadoVazio();
  const respostas: Record<string, string> = {};
  let proximaQuestao = 0;

  // acabaram as questões e as perguntas pendentes: hora da repescagem (roda uma vez)
  const talvezRepescar = () => {
    if (!perguntaAtual(estado) && proximaQuestao >= questoes.length) estado = iniciarRepescagem(estado);
  };

  for (const entrada of historico as Partial<EntradaHistorico>[]) {
    const tempoMs = tempoValido(entrada?.tempoMs);
    talvezRepescar();

    if (perguntaAtual(estado)) {
      if (entrada?.tipo !== "diagnostico") throw new Error("Histórico inválido.");
      estado = responderDiagnostico(estado, texto(entrada.resposta), tempoMs);
      continue;
    }

    const questao = questoes[proximaQuestao];
    if (!questao || entrada?.tipo !== "questao") throw new Error("Histórico inválido.");
    const enviadas = (entrada.respostas ?? {}) as Record<string, unknown>;
    const daQuestao: Record<string, string> = {};
    for (const campo of questao.camposValidacao ?? []) daQuestao[campo.id] = texto(enviadas[campo.id]);

    Object.assign(respostas, daQuestao);
    estado = adicionarQuestao(estado, questao, daQuestao, tempoMs);
    proximaQuestao++;
  }

  talvezRepescar();
  const proximo = proximoItem(questoes, estado, proximaQuestao);
  // prova terminada: cruza cada conclusão com o resto das respostas
  if (proximo.tipo === "fim") estado = consolidarComProva(estado, questoes, respostas);
  return { respostas, estado, proximo };
}

/** Adaptação: antes de seguir para a próxima questão, investiga os erros da anterior. */
function proximoItem(questoes: EstruturaQuestao[], estado: EstadoDiagnostico, indice: number): ItemSessao {
  const pergunta = perguntaAtual(estado);
  if (pergunta) return { tipo: "diagnostico", pergunta };

  const questao = questoes[indice];
  if (!questao) return { tipo: "fim" };
  return {
    tipo: "questao",
    numero: indice + 1,
    total: questoes.length,
    enunciado: questao.enunciado,
    campos: (questao.camposValidacao ?? []).map((c) => ({ id: c.id, label: c.label })),
  };
}
