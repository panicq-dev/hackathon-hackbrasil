import { describe, expect, it, vi } from "vitest";
import type { EstruturaQuestao } from "@/src/types";
import { AVALIACAO_REAL, CONTEUDO_AVALIACAO_REAL, SEGUNDA_AVALIACAO } from "./__fixtures__/avaliacaoPerfTokens";
import { conferirQuestao, criteriosDoConteudo } from "./conferenciaQuestoes";
import { expandirLoteCompacto } from "./formatoCompacto";
import {
  lerVereditos,
  montarPedidoRevisao,
  motivoDoVeredito,
  PROMPT_SISTEMA_REVISOR,
  revisarQuestoes,
  type ChamarRevisor,
} from "./revisorQuestoes";

vi.spyOn(console, "warn").mockImplementation(() => {});
vi.spyOn(console, "info").mockImplementation(() => {});

/**
 * Duas questões que passam na conferência do código: o streaming (contraditório: com a taxa fixa de R$ 20, o total
 * nunca é zero; só quem LÊ percebe) e a startup (boa).
 */
function conferidas(): EstruturaQuestao[] {
  const criterios = criteriosDoConteudo(CONTEUDO_AVALIACAO_REAL);
  const streaming = SEGUNDA_AVALIACAO[1].questao;
  const streamingCom3Etapas = { ...streaming, campos: [...streaming.campos, { rot: "Filmes em 3 meses", resp: "3", conta: "3*#2", erro: "Operações Básicas" }] };
  return [streamingCom3Etapas, AVALIACAO_REAL[8].questao].map((q) => {
    const r = conferirQuestao((expandirLoteCompacto({ q: [q] }) as { questoes: unknown[] }).questoes[0], criterios);
    if (!r.ok) throw new Error(r.motivo);
    return r.questao;
  });
}

const resposta = (conteudo: unknown) => ({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(conteudo) } }] });
const aprovado = { dados: true, unica: true, escondida: true, conteudo: true, sentido: true };

describe("revisor independente", () => {
  it("o pedido leva enunciado e etapas, nunca o gabarito", () => {
    const pedido = montarPedidoRevisao(CONTEUDO_AVALIACAO_REAL, conferidas());
    expect(pedido).toContain("CONTEÚDO PEDIDO: Equação do Segundo Grau");
    expect(pedido).toContain("Etapas: 1) Discriminante (Δ) | 2) Raiz maior (x) | 3) Raiz menor (x)");
    expect(pedido).not.toContain("196"); // gabarito da startup
    expect(pedido).not.toContain("36"); // gabarito do streaming
    expect(PROMPT_SISTEMA_REVISOR).toContain("SEM gabarito");
  });

  it("recusa o streaming (dados contraditórios) e aprova a startup", async () => {
    const chamar = vi.fn<ChamarRevisor>(async () =>
      resposta({
        v: [
          { r: [], ...aprovado, dados: false, sentido: false, m: "com a taxa fixa de R$ 20, o custo total nunca chega a zero" },
          { r: ["196", "4", "-3"], ...aprovado, m: "" },
        ],
      })
    );

    const revisao = await revisarQuestoes(conferidas(), CONTEUDO_AVALIACAO_REAL, undefined, chamar);

    expect(revisao.aprovadas.map((q) => q.camposValidacao[0].respostaCorreta)).toEqual(["196"]);
    expect(revisao.recusadas[0].motivo).toBe(
      "o revisor recusou: dados contraditórios ou que não levam à conta; situação sem sentido (com a taxa fixa de R$ 20, o custo total nunca chega a zero)"
    );
    expect(chamar).toHaveBeenCalledTimes(1); // uma chamada para o lote inteiro
  });

  it("um critério reprovado basta, mesmo com os números certos (as duas raízes positivas aprovadas na 2ª geração)", () => {
    const [, startup] = conferidas();
    expect(motivoDoVeredito(startup, { respostas: [196, 4, -3], reprovados: ["unica"], motivo: "" })).toBe(
      "o revisor recusou: mais de uma resposta possível"
    );
  });

  it("a divergência da IA é decidida pelo revisor: aprova só se ele chegar ao número da conta", async () => {
    const criterios = criteriosDoConteudo(CONTEUDO_AVALIACAO_REAL);
    const startup = AVALIACAO_REAL[8].questao;
    const comB2 = { ...startup, campos: [{ ...startup.campos[0], resp: "4" }, ...startup.campos.slice(1)] }; // b² no lugar de Δ
    const r = conferirQuestao((expandirLoteCompacto({ q: [comB2] }) as { questoes: unknown[] }).questoes[0], criterios);
    if (!r.ok) throw new Error(r.motivo);
    expect(r.notas[0]).toContain("a IA escreveu 4 na etapa 1, mas a conta dá 196");

    const chegaNaConta = vi.fn<ChamarRevisor>(async () => resposta({ v: [{ r: ["196", "4", "-3"], ...aprovado, m: "" }] }));
    expect((await revisarQuestoes([r.questao], CONTEUDO_AVALIACAO_REAL, undefined, chegaNaConta)).aprovadas).toHaveLength(1);
    const chegaNaIa = vi.fn<ChamarRevisor>(async () => resposta({ v: [{ r: ["4", "1,5", "-1"], ...aprovado, m: "" }] }));
    expect((await revisarQuestoes([r.questao], CONTEUDO_AVALIACAO_REAL, undefined, chegaNaIa)).aprovadas).toHaveLength(0);
  });

  it("recusa quando o revisor chega a outro número, mesmo dizendo que a questão está ok", () => {
    const [, startup] = conferidas();
    expect(motivoDoVeredito(startup, { respostas: [196, 4, 3], reprovados: [], motivo: "" })).toBe(
      "o revisor chegou a 3 na etapa 3, e o gabarito é -3"
    );
    expect(motivoDoVeredito(startup, { respostas: [196, 4], reprovados: [], motivo: "" })).toMatch(/resolveu 2 etapa/);
    // diferença de arredondamento não é resposta diferente
    expect(motivoDoVeredito(startup, { respostas: [196, 4.001, -3], reprovados: [], motivo: "" })).toBeNull();
  });

  it("lê números como o revisor costuma escrever e recusa a estrutura errada", () => {
    expect(lerVereditos({ v: [{ r: ["8.28", 4, "1,5", "abc"], ...aprovado, unica: false, m: " duas raízes " }] }, 1)).toEqual([
      { respostas: [8.28, 4, 1.5, null], reprovados: ["unica"], motivo: "duas raízes" },
    ]);
    expect(lerVereditos({ v: [] }, 1)).toBeNull(); // um veredito por questão
    expect(lerVereditos({ v: [{ r: "4", ...aprovado }] }, 1)).toBeNull();
    expect(lerVereditos({ v: [{ r: ["4"], ok: true }] }, 1)).toBeNull(); // critério faltando não vale como aprovação
    expect(lerVereditos({ resultado: [] }, 0)).toBeNull();
  });

  it("muitas questões (banco) vão em chamadas de até 6, para a resposta não ser cortada", async () => {
    const [, startup] = conferidas();
    const sete = Array.from({ length: 7 }, (_, i) => ({ ...startup, enunciado: `${startup.enunciado} Caso ${"ABCDEFG"[i]}.` }));
    const chamar = vi.fn<ChamarRevisor>(async (mensagens) => {
      const n = mensagens[1].content.match(/^QUESTÃO \d+/gm)!.length;
      return resposta({ v: Array.from({ length: n }, () => ({ r: ["196", "4", "-3"], ...aprovado, m: "" })) });
    });

    const revisao = await revisarQuestoes(sete, CONTEUDO_AVALIACAO_REAL, undefined, chamar);

    expect(chamar).toHaveBeenCalledTimes(2);
    expect(revisao.aprovadas).toHaveLength(7);
  });

  it("sem revisão não há aprovação: se o revisor falhar, nenhuma questão passa", async () => {
    const chamar = vi.fn<ChamarRevisor>(async () => {
      throw Object.assign(new Error("Service Unavailable"), { status: 503 });
    });

    const revisao = await revisarQuestoes(conferidas(), CONTEUDO_AVALIACAO_REAL, undefined, chamar);

    expect(revisao.aprovadas).toEqual([]);
    expect(revisao.recusadas.map((r) => r.motivo)).toEqual(["não foi possível revisar a questão", "não foi possível revisar a questão"]);
  });
});
