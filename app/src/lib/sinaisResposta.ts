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

export function diagnosticoRapidoDemais(tempoMs?: number): boolean {
  return tempoMs !== undefined && tempoMs < MS_MINIMO_DIAGNOSTICO;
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

/** Sinais de cada campo ERRADO de uma questão. */
export function sinaisDaQuestao(
  questao: EstruturaQuestao,
  respostas: Record<string, string | number>,
  tempoMs?: number
): Map<string, SinaisCampo> {
  const campos = questao.camposValidacao ?? [];
  const valores = campos.map((c) => String(respostas[c.id] ?? "").trim().toLowerCase());
  const repetidas = campos.length >= 2 && valores[0] !== "" && valores.every((v) => v === valores[0]);
  const rapida = tempoMs !== undefined && tempoMs < tempoMinimoQuestaoMs(questao.enunciado, campos.length);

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
