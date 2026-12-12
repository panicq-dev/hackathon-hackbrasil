/**
 * Sinais extraídos do COMO o aluno respondeu (tempo e padrão), não só do que respondeu.
 * Servem para separar chute, erro de interpretação e erro de procedimento de uma lacuna de conteúdo.
 */
import { EstruturaQuestao } from "@/app/src/types";
import { verificarAcerto } from "./desempenho";

// ~500 palavras/min: abaixo disso não deu tempo nem de ler o enunciado
const MS_POR_PALAVRA = 120;
// tempo mínimo para calcular e digitar cada etapa
const MS_POR_CAMPO = 2000;
// pergunta diagnóstica é curta ("Quanto é 2³?"), mas ler e digitar leva pelo menos isso
const MS_MINIMO_DIAGNOSTICO = 1500;
// com histórico, "rápido demais" passa a ser relativo ao ritmo do próprio aluno
const FRACAO_DO_RITMO = 0.35;
const RESPOSTAS_PARA_CALIBRAR = 2;

export interface SinaisCampo {
  /** Respondeu rápido demais ou repetiu a mesma resposta em todas as etapas. */
  suspeitaChute: boolean;
  /** Respondeu com um número que aparece no enunciado: usou o dado sem transformá-lo. */
  copiouDado: boolean;
  /** Acertou alguma etapa anterior da mesma questão: entendeu o problema e errou depois. */
  acertouEtapaAnterior: boolean;
}

export function tempoMinimoQuestaoMs(enunciado: string, totalCampos: number): number {
  const palavras = enunciado.trim().split(/\s+/).filter(Boolean).length;
  return palavras * MS_POR_PALAVRA + totalCampos * MS_POR_CAMPO;
}

function mediana(valores: number[]): number {
  const ordenados = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(ordenados.length / 2);
  return ordenados.length % 2 ? ordenados[meio] : (ordenados[meio - 1] + ordenados[meio]) / 2;
}

/** Sem histórico usa o padrão; com histórico, uma fração da mediana do aluno, dentro de [min, max]. */
export function limiteCalibrado(ritmo: number[], padrao: number, min: number, max: number): number {
  if (ritmo.length < RESPOSTAS_PARA_CALIBRAR) return padrao;
  return Math.min(max, Math.max(min, FRACAO_DO_RITMO * mediana(ritmo)));
}

/** Tempo da questão dividido pelo mínimo esperado: 1 = no limite de quem leu e calculou. */
export function tempoNormalizado(questao: EstruturaQuestao, tempoMs: number): number {
  return tempoMs / tempoMinimoQuestaoMs(questao.enunciado, questao.camposValidacao?.length ?? 0);
}

/** `ritmo` = tempos (ms) das perguntas diagnósticas anteriores do mesmo aluno. */
export function diagnosticoRapidoDemais(tempoMs?: number, ritmo: number[] = []): boolean {
  return tempoMs !== undefined && tempoMs < limiteCalibrado(ritmo, MS_MINIMO_DIAGNOSTICO, 800, 3000);
}

function paraNumero(texto: string): number | null {
  const n = Number(texto.trim().replace(/\s/g, "").replace(",", "."));
  return texto.trim() !== "" && Number.isFinite(n) ? n : null;
}

export function copiouDadoDoEnunciado(enunciado: string, resposta: string | number | undefined): boolean {
  const valor = paraNumero(String(resposta ?? ""));
  if (valor === null) return false;
  const dados = (enunciado.match(/\d+(?:[.,]\d+)?/g) ?? []).map(paraNumero);
  return dados.includes(valor);
}

/** Sinais de cada campo ERRADO de uma questão. `ritmo` = tempos normalizados das questões anteriores. */
export function sinaisDaQuestao(
  questao: EstruturaQuestao,
  respostas: Record<string, string | number>,
  tempoMs?: number,
  ritmo: number[] = []
): Map<string, SinaisCampo> {
  const campos = questao.camposValidacao ?? [];
  const valores = campos.map((c) => String(respostas[c.id] ?? "").trim().toLowerCase());
  const repetidas = campos.length >= 2 && valores[0] !== "" && valores.every((v) => v === valores[0]);
  const rapida = tempoMs !== undefined && tempoNormalizado(questao, tempoMs) < limiteCalibrado(ritmo, 1, 0.5, 1.5);

  const sinais = new Map<string, SinaisCampo>();
  let acertouAntes = false;
  for (const campo of campos) {
    const resposta = respostas[campo.id];
    if (verificarAcerto(campo.respostaCorreta, resposta)) {
      acertouAntes = true;
      continue;
    }
    sinais.set(campo.id, {
      suspeitaChute: rapida || repetidas,
      copiouDado: copiouDadoDoEnunciado(questao.enunciado, resposta),
      acertouEtapaAnterior: acertouAntes,
    });
  }
  return sinais;
}
