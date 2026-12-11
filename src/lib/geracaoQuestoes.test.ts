import { describe, expect, it, vi } from "vitest";
import type { EstruturaQuestao } from "@/src/types";
import {
  dividirEmLotes,
  GeracaoIncompletaError,
  gerarQuestoesConferidas,
  MAXIMO_RODADAS,
  PRAZO_NOVA_RODADA_MS,
  type DependenciasGeracao,
  type PedidoLote,
} from "./geracaoQuestoes";
import type { LoteConferido } from "./promptQuestoes";

vi.spyOn(console, "warn").mockImplementation(() => {});
vi.spyOn(console, "info").mockImplementation(() => {});

const questao = (n: number): EstruturaQuestao => ({
  id: `q${n}`,
  enunciado: `Questão ${n}: resolva x² − ${n + 2}x + ${2 * n} = 0.`,
  camposValidacao: [{ id: `q${n}c1`, label: "Raiz", tipo: "numero", respostaCorreta: String(n) }],
  mapeamentoDeErros: [{ id: `q${n}c1`, erroProvavel: "Fórmula de Bhaskara" }],
});

/** Gerador falso: aprova as questões cujo número passa em `aprova`; as outras vêm recusadas como fora do conteúdo. */
function geradorFalso(aprova: (n: number) => boolean) {
  const pedidos: PedidoLote[] = [];
  const gerarLote = vi.fn(async (pedido: PedidoLote): Promise<LoteConferido> => {
    pedidos.push(pedido);
    const numeros = Array.from({ length: pedido.qtd }, (_, i) => pedido.inicio + i + 1);
    return {
      aprovadas: numeros.filter(aprova).map(questao),
      recusadas: numeros.filter((n) => !aprova(n)).map((numero) => ({ numero, tipo: "conteudo" as const, motivo: "fora do conteúdo pedido" })),
    };
  });
  return { gerarLote, pedidos };
}

const revisorQueAprovaTudo = vi.fn(async (questoes: EstruturaQuestao[]) => ({ aprovadas: questoes, recusadas: [] }));

describe("geração com quantidade garantida", () => {
  it("divide os lotes o mais igual possível", () => {
    expect(dividirEmLotes(12)).toEqual([6, 6]);
    expect(dividirEmLotes(13)).toEqual([5, 4, 4]);
    expect(dividirEmLotes(6)).toEqual([6]);
    expect(dividirEmLotes(1)).toEqual([1]);
    expect(dividirEmLotes(0)).toEqual([]);
    expect(dividirEmLotes(13, 3)).toEqual([3, 3, 3, 2, 2]);
  });

  it("com tudo aprovado, sai exatamente a quantidade pedida numa rodada só, em 2 chamadas", async () => {
    const { gerarLote, pedidos } = geradorFalso(() => true);
    const questoes = await gerarQuestoesConferidas(10, { gerarLote, revisar: revisorQueAprovaTudo });

    expect(questoes).toHaveLength(10);
    expect(pedidos.map((p) => p.qtd)).toEqual([6, 6]); // 10 + 20% de folga = 12: as 2 chamadas que o Groq deixa entrar juntas (a 3ª esperava ~1 min)
  });

  it("repõe só o que faltou, dizendo à IA por que as outras saíram", async () => {
    // a 1ª rodada (questões 1 a 12) tem 6 reprovadas (as ímpares); a reposição aprova tudo
    const { gerarLote, pedidos } = geradorFalso((n) => n > 12 || n % 2 === 0);
    const questoes = await gerarQuestoesConferidas(10, { gerarLote, revisar: revisorQueAprovaTudo });

    expect(questoes).toHaveLength(10);
    const segundaRodada = pedidos.filter((p) => p.inicio >= 12);
    expect(segundaRodada.map((p) => p.qtd)).toEqual([5]); // faltavam 4, com folga, numa chamada só
    expect(segundaRodada[0].avisos).toEqual(["questão fora do conteúdo pedido: pelo menos uma etapa tem de exigir o conteúdo pedido"]);
    expect(pedidos.filter((p) => p.inicio < 12).every((p) => p.avisos.length === 0)).toBe(true);
  });

  it("nunca devolve menos questões: sem chegar à quantidade, lança erro e não cria nada", async () => {
    const { gerarLote } = geradorFalso((n) => n === 1);
    const geracao = gerarQuestoesConferidas(10, { gerarLote, revisar: revisorQueAprovaTudo });

    await expect(geracao).rejects.toBeInstanceOf(GeracaoIncompletaError);
    await expect(geracao).rejects.toMatchObject({ aprovadas: 1, pedidas: 10 });
    // para no número máximo de rodadas: 12 na 1ª e 9 + folga (11) em cada uma das outras
    expect(MAXIMO_RODADAS).toBe(4);
    expect(gerarLote.mock.calls.reduce((soma, [p]) => soma + p.qtd, 0)).toBe(12 + 11 * 3);
  });

  it("não começa rodada nova depois do prazo", async () => {
    const { gerarLote } = geradorFalso((n) => n <= 5);
    let relogio = 0;
    const deps: DependenciasGeracao = {
      gerarLote: async (p) => {
        relogio += PRAZO_NOVA_RODADA_MS + 1; // a 1ª rodada demorou além do prazo
        return gerarLote(p);
      },
      revisar: revisorQueAprovaTudo,
      agora: () => relogio,
    };

    await expect(gerarQuestoesConferidas(10, deps)).rejects.toBeInstanceOf(GeracaoIncompletaError);
    expect(gerarLote.mock.calls.every(([p]) => p.inicio < 12)).toBe(true); // só a 1ª rodada
  });

  it("o revisor também barra: questão reprovada por ele é reposta", async () => {
    const { gerarLote } = geradorFalso(() => true);
    const revisar = vi.fn(async (questoes: EstruturaQuestao[]) => ({
      aprovadas: questoes.filter((q) => q.id !== "q2"),
      recusadas: questoes.filter((q) => q.id === "q2").map((q) => ({ questao: q, motivo: "o revisor recusou: dados contraditórios" })),
    }));

    const questoes = await gerarQuestoesConferidas(3, { gerarLote, revisar });

    expect(questoes.map((q) => q.id)).not.toContain("q2");
    expect(questoes).toHaveLength(3);
  });

  it("um lote que falha na rede não derruba os outros", async () => {
    const { gerarLote } = geradorFalso(() => true);
    let primeira = true;
    const deps: DependenciasGeracao = {
      gerarLote: async (p) => {
        if (primeira) {
          primeira = false;
          throw new Error("A IA não devolveu um JSON completo após 3 tentativas");
        }
        return gerarLote(p);
      },
      revisar: revisorQueAprovaTudo,
    };
    await expect(gerarQuestoesConferidas(10, deps)).resolves.toHaveLength(10);
  });

  it("a mesma conta com outra história (mesmos gabaritos) conta uma vez só", async () => {
    // x² − 5x − 14 = 0 saiu em 3 das 10 questões da 2ª geração, cada vez com uma história diferente
    const deps: DependenciasGeracao = {
      gerarLote: async (p) => ({
        aprovadas: Array.from({ length: p.qtd }, (_, i) => {
          const q = questao(p.inicio + i + 1);
          return i === 0 ? { ...q, camposValidacao: [{ ...q.camposValidacao[0], respostaCorreta: "7" }] } : q;
        }),
        recusadas: [],
      }),
      revisar: revisorQueAprovaTudo,
    };
    const questoes = await gerarQuestoesConferidas(10, deps);
    expect(questoes.filter((q) => q.camposValidacao[0].respostaCorreta === "7")).toHaveLength(1);
    expect(questoes).toHaveLength(10);
  });

  it("questões com o mesmo enunciado contam uma vez só", async () => {
    const repetida = questao(1);
    const deps: DependenciasGeracao = {
      gerarLote: async (p) => ({ aprovadas: Array.from({ length: p.qtd }, (_, i) => (i === 0 ? repetida : questao(p.inicio + i + 100))), recusadas: [] }),
      revisar: revisorQueAprovaTudo,
    };
    const questoes = await gerarQuestoesConferidas(5, deps);
    expect(questoes.filter((q) => q.enunciado === repetida.enunciado)).toHaveLength(1);
    expect(questoes).toHaveLength(5);
  });

});
