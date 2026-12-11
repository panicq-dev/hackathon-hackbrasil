import type { EstruturaQuestao } from "@/src/types";
import { MINIMO_ETAPAS, pedeEquacaoDoSegundoGrau, type CriteriosConteudo, type TipoRecusa } from "./conferenciaQuestoes";
import { avisoDeFalha, obterJsonCompleto } from "./groqJson";
import { obterGroq } from "./groqCliente";
import {
  montarPedidoLote,
  PROMPT_SISTEMA_QUESTOES,
  QUESTOES_POR_LOTE,
  resumoDaQuestao,
  sortearContextos,
  sortearMoldes,
  validarLoteQuestoes,
  type LoteConferido,
} from "./promptQuestoes";
import { MOTIVO_SEM_REVISAO, PREFIXO_RECUSA_DO_REVISOR, type Revisao } from "./revisorQuestoes";
import { comEsperaDaCota, registrarUso, type UsoTokens } from "./usoTokens";

/**
 * Geração com quantidade garantida.
 *
 * Antes, cada lote devolvia o que a IA acertou e a prova saía com o que sobrou (9 de 10). Agora:
 * 1. cada rodada pede o que falta, com uma folga, em lotes paralelos;
 * 2. cada questão passa pela conferência do código e pelo revisor independente;
 * 3. a próxima rodada pede SÓ o que ainda falta, dizendo à IA por que as outras foram descartadas;
 * 4. se o prazo ou as rodadas acabarem antes da quantidade pedida, nada é devolvido (GeracaoIncompletaError):
 *    é melhor o professor tentar de novo do que receber uma prova menor ou com questão errada.
 */

export const MODELO_GERADOR = "openai/gpt-oss-120b";
/**
 * Quanto pedir a mais em cada rodada (10 → 12, ou seja, 2 lotes de 6), para uma recusa não custar uma rodada inteira.
 * Na geração real, 1 de 13 questões foi recusada: 20% de folga cobre isso com sobra.
 */
export const FOLGA = 0.2;
export const MAXIMO_RODADAS = 4;
/** Depois disso não começa rodada nova: a server action não pode ficar presa esperando a cota do Groq. */
export const PRAZO_NOVA_RODADA_MS = 150_000;

export class GeracaoIncompletaError extends Error {
  constructor(
    readonly aprovadas: number,
    readonly pedidas: number,
    readonly motivos: string[]
  ) {
    super(`Só ${aprovadas} de ${pedidas} questões passaram na conferência; nenhuma avaliação foi criada.`);
    this.name = "GeracaoIncompletaError";
  }
}

export interface PedidoLote {
  qtd: number;
  /** Posição da 1ª questão do lote na geração: ids e contextos não se repetem entre lotes e rodadas. */
  inicio: number;
  /** Por que questões anteriores foram descartadas (vazio na 1ª rodada). */
  avisos: string[];
}

export interface DependenciasGeracao {
  gerarLote: (pedido: PedidoLote) => Promise<LoteConferido>;
  revisar: (questoes: EstruturaQuestao[]) => Promise<Revisao>;
  agora?: () => number;
}

/** Tamanhos dos lotes, o mais iguais possível: 12 → [6, 6]; 13 → [5, 4, 4]. */
export function dividirEmLotes(total: number, porLote = QUESTOES_POR_LOTE): number[] {
  if (total <= 0) return [];
  const lotes = Math.ceil(total / porLote);
  return Array.from({ length: lotes }, (_, i) => Math.floor(total / lotes) + (i < total % lotes ? 1 : 0));
}

/** O que dizer à IA na reposição, por tipo de recusa: vale para qualquer questão nova. */
const AVISO_POR_TIPO: Record<Exclude<TipoRecusa, "revisor">, string> = {
  estrutura: `questão incompleta: precisa de enunciado e de ${MINIMO_ETAPAS} ou 4 etapas com resposta numérica, a última usando o resultado na situação`,
  conteudo: "questão fora do conteúdo pedido: pelo menos uma etapa tem de exigir o conteúdo pedido",
  conta: "conta ilegível ou faltando: use só números, + - * / ^ ( ) √( ) e #1, #2 para etapas anteriores",
  "numero-fora": "conta com número que não está no enunciado: para usar o resultado de uma etapa anterior, escreva #1, #2..., nunca o número",
  arredondamento: "etapa que depende de resultado arredondado: escolha dados que deem resultado exato nas etapas usadas por outras",
  revelada: "a resposta de uma etapa já aparecia no enunciado (às vezes em outra unidade)",
  ambigua: "etapa com duas raízes positivas sem dizer qual vale: use a equação indicada, que tem uma raiz positiva e uma negativa",
};
const MAXIMO_AVISOS = 5;

/** Aviso para a IA a partir de uma recusa do revisor (o número da questão recusada não ajuda a próxima). */
function avisoDoRevisor(motivo: string): string {
  if (motivo === MOTIVO_SEM_REVISAO) return "";
  if (motivo.startsWith(PREFIXO_RECUSA_DO_REVISOR)) return `um revisor independente recusou uma questão: ${motivo.slice(PREFIXO_RECUSA_DO_REVISOR.length)}`;
  return "o gabarito de uma questão não bateu com a resolução de um revisor independente: confira se o enunciado leva mesmo àquela resposta";
}

const chaveDoEnunciado = (q: EstruturaQuestao) => q.enunciado.toLowerCase().replace(/\s+/g, " ").trim();
// mesmos gabaritos, na mesma ordem = a mesma conta com outra história (x² − 5x − 14 = 0 saiu 3 vezes numa prova)
const chaveDoGabarito = (q: EstruturaQuestao) => q.camposValidacao.map((c) => String(c.respostaCorreta)).join("|");

export async function gerarQuestoesConferidas(quantidade: number, deps: DependenciasGeracao): Promise<EstruturaQuestao[]> {
  const agora = deps.agora ?? Date.now;
  const inicio = agora();
  const aprovadas: EstruturaQuestao[] = [];
  const vistas = new Set<string>();
  const avisos = new Map<string, number>(); // aviso → quantas questões caíram nele
  const motivos: string[] = [];
  let proxima = 0;

  const recusar = (numero: number | string, motivo: string, aviso: string, resumo?: string) => {
    console.warn(`[IA] questão ${numero} recusada: ${motivo}${resumo ? `\n      ${resumo}` : ""}`);
    motivos.push(motivo);
    if (aviso) avisos.set(aviso, (avisos.get(aviso) ?? 0) + 1);
  };

  for (let rodada = 1; aprovadas.length < quantidade; rodada++) {
    if (rodada > MAXIMO_RODADAS || agora() - inicio > PRAZO_NOVA_RODADA_MS) break;
    const faltam = quantidade - aprovadas.length;
    const pedir = faltam + Math.ceil(faltam * FOLGA);
    const avisosDaRodada = [...avisos.entries()].sort((a, b) => b[1] - a[1]).slice(0, MAXIMO_AVISOS).map(([a]) => a);
    const lotes: PedidoLote[] = dividirEmLotes(pedir).map((qtd) => {
      const lote = { qtd, inicio: proxima, avisos: avisosDaRodada };
      proxima += qtd;
      return lote;
    });

    const resultados = await Promise.all(
      lotes.map(async (lote) => {
        try {
          const conferido = await deps.gerarLote(lote);
          for (const n of conferido.notas ?? []) console.info(`[IA] questão ${n.numero}: ${n.nota}`);
          for (const r of conferido.recusadas) recusar(r.numero, r.motivo, r.tipo === "revisor" ? r.motivo : AVISO_POR_TIPO[r.tipo], r.resumo);
          const revisao = await deps.revisar(conferido.aprovadas);
          for (const r of revisao.recusadas) {
            recusar(String(r.questao.id ?? "?").replace(/^q/, ""), r.motivo, avisoDoRevisor(r.motivo), resumoDaQuestao(r.questao));
          }
          return revisao.aprovadas;
        } catch (erro) {
          console.warn(`[IA] lote de ${lote.qtd} questão(ões) falhou:`, erro instanceof Error ? erro.message : erro);
          motivos.push("falha ao chamar a IA");
          return [];
        }
      })
    );

    for (const q of resultados.flat()) {
      // duas questões iguais (ou a mesma conta com outra história) na mesma prova não servem
      const chaves = [`e:${chaveDoEnunciado(q)}`, `g:${chaveDoGabarito(q)}`];
      if (chaves.some((c) => vistas.has(c))) {
        console.info(`[IA] questão ${String(q.id ?? "?").replace(/^q/, "")} ignorada: repete outra questão da prova`);
        continue;
      }
      chaves.forEach((c) => vistas.add(c));
      aprovadas.push(q);
    }
    console.info(`[IA] rodada ${rodada}: ${Math.min(aprovadas.length, quantidade)} de ${quantidade} questões aprovadas (${pedir} pedidas à IA)`);
  }

  if (aprovadas.length < quantidade) throw new GeracaoIncompletaError(aprovadas.length, quantidade, motivos);
  return aprovadas.slice(0, quantidade);
}

/** As dependências reais: gerador no gpt-oss-120b e revisor independente (revisorQuestoes.ts), ambos no Groq. */
export function dependenciasGroq(
  principais: string,
  detalhados: string,
  criterios: CriteriosConteudo,
  revisar: (questoes: EstruturaQuestao[]) => Promise<Revisao>,
  uso?: UsoTokens
): DependenciasGeracao {
  const groq = obterGroq();
  // uma ordem de contextos por avaliação: provas do mesmo conteúdo não repetem as situações
  const contextosDaProva = sortearContextos();
  // equação do 2º grau: o código escolhe a equação de cada questão e calcula o Δ e a raiz
  const moldesDaProva = pedeEquacaoDoSegundoGrau(criterios) ? sortearMoldes() : undefined;
  return {
    revisar,
    gerarLote: ({ qtd, inicio, avisos }) => {
      const mensagens = [
        { role: "system" as const, content: PROMPT_SISTEMA_QUESTOES },
        { role: "user" as const, content: montarPedidoLote(principais, detalhados, qtd, inicio, contextosDaProva, avisos, moldesDaProva, criterios) },
      ];
      const comeco = Date.now();
      return obterJsonCompleto(
        (falha) =>
          comEsperaDaCota(() => groq.chat.completions
            .create({
              model: MODELO_GERADOR,
              messages: falha ? [...mensagens, { role: "system" as const, content: avisoDeFalha(falha) }] : mensagens,
              response_format: { type: "json_object" as const },
              // "medium": com "low" a IA ignorava a regra 5 (etapa que só repete ou converte um dado, total que já
              // estava no enunciado) e só 5 de 12 questões passavam; com "medium", 10 de 12 a 12 de 12
              reasoning_effort: "medium" as const,
              reasoning_format: "hidden" as const,
              temperature: falha ? 0.1 : 0.2,
              // 6 questões com "medium" saem com ~6.200 a 7.300 tokens: não cabem num teto menor. O 413 que isso
              // pode dar quando a cota do minuto já está em uso é esperado e repetido em comEsperaDaCota
              max_completion_tokens: 8192,
            })
            .then((resposta) => {
              registrarUso(`lote de ${qtd} questão(ões) a partir da ${inicio + 1}ª`, resposta, comeco, uso);
              return resposta;
            })),
        // só a ESTRUTURA faz pedir o lote de novo; questão recusada pelo conteúdo é reposta na próxima rodada
        (dados) => validarLoteQuestoes(dados, inicio, criterios, moldesDaProva)
      );
    },
  };
}
