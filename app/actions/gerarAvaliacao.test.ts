import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockQuery, mockObterSessao, mockGroqCreate, mockBuscarBanco, mockPublicar } = vi.hoisted(() => ({
  mockQuery: vi.fn(),
  mockObterSessao: vi.fn(),
  mockGroqCreate: vi.fn(),
  mockBuscarBanco: vi.fn(),
  mockPublicar: vi.fn(),
}));

vi.mock("@/src/db", () => ({
  pool: { query: mockQuery },
}));

vi.mock("@/src/lib/session", () => ({
  obterSessao: mockObterSessao,
}));

vi.mock("@/src/db/bancoQuestoes", () => ({
  buscarQuestoesParaReaproveitar: mockBuscarBanco,
}));

vi.mock("./questoes", () => ({
  publicarQuestaoComunidade: mockPublicar,
}));

vi.mock("groq-sdk", () => ({
  default: vi.fn(() => ({
    chat: {
      completions: {
        create: mockGroqCreate,
      },
    },
  })),
}));

import { gerarAvaliacao } from "./gerarAvaliacao";

function respostaGroqValida() {
  return {
    choices: [{
      message: {
        content: JSON.stringify({
          questoes: [
            {
              id: "q1",
              enunciado: "Calcule a soma das frações 1/2 + 1/3.",
              camposValidacao: [
                { id: "mmc", label: "MMC", tipo: "numero", respostaCorreta: "6" },
                { id: "soma", label: "Soma", tipo: "texto", respostaCorreta: "5/6" },
              ],
              mapeamentoDeErros: [
                { id: "mmc", erroProvavel: "Soma de Fração" },
                { id: "idQueNaoExiste", erroProvavel: "Porcentagem" },
              ],
            },
          ],
        }),
      },
    }],
  };
}

describe("gerarAvaliacao", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGroqCreate.mockReset();
    mockObterSessao.mockResolvedValue({
      id: 10,
      nome: "Prof. Ana",
      email: "ana@escola.com",
      perfil: "professor",
    });
    mockBuscarBanco.mockResolvedValue([]);
    mockPublicar.mockResolvedValue({ sucesso: true, questaoId: 77 });
    mockQuery.mockResolvedValue({ rows: [{ id: "av-123" }] });
  });

  it("bloqueia geração quando o conteúdo menciona outra matéria", async () => {
    const res = await gerarAvaliacao("Análise sintática de Português", "", 5);
    expect(res).toBeNull();
    expect(mockGroqCreate).not.toHaveBeenCalled();
  });

  it("bloqueia geração quando materiaTag não é Matemática", async () => {
    const res = await gerarAvaliacao("Funções", "", 5, undefined, {
      materiaTag: "História",
    });
    expect(res).toBeNull();
    expect(mockGroqCreate).not.toHaveBeenCalled();
  });

  it("bloqueia geração sem login (gastaria créditos da IA)", async () => {
    mockObterSessao.mockResolvedValue(null);
    const res = await gerarAvaliacao("Frações", "", 1, undefined, { usarBancoComunidade: false });
    expect(res).toBeNull();
    expect(mockGroqCreate).not.toHaveBeenCalled();
    expect(mockQuery).not.toHaveBeenCalled();
  });

  it("bloqueia geração para perfil aluno", async () => {
    mockObterSessao.mockResolvedValue({
      id: 20,
      nome: "Aluno",
      email: "aluno@escola.com",
      perfil: "aluno",
    });
    const res = await gerarAvaliacao("Equação de 2º Grau", "", 5);
    expect(res).toBeNull();
  });

  it("gera questões via Groq, normaliza causas raiz e salva no banco", async () => {
    mockGroqCreate.mockResolvedValue(respostaGroqValida());

    const res = await gerarAvaliacao("Frações", "Estilo vestibular", 1, "T1", {
      usarBancoComunidade: false,
      publicarNovasQuestoes: true,
    });

    expect(res).not.toBeNull();
    expect(res!.id).toBe("av-123");
    expect(mockGroqCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "openai/gpt-oss-120b",
        response_format: { type: "json_object" },
      }),
    );
    expect(res!.questoes[0].mapeamentoDeErros).toEqual([
      { id: "q1_c1", erroProvavel: "Soma de Frações" },
      { id: "q1_c2", erroProvavel: "Interpretação de Enunciado" },
    ]);
    expect(mockPublicar).toHaveBeenCalledWith(expect.any(Object), "Matemática");
  });

  it("tenta uma vez novamente quando o Groq rejeita o JSON", async () => {
    mockGroqCreate
      .mockRejectedValueOnce({
        status: 400,
        error: { error: { code: "json_validate_failed" } },
      })
      .mockResolvedValueOnce(respostaGroqValida());

    const res = await gerarAvaliacao("Frações", "Estilo vestibular", 1, "T1", {
      usarBancoComunidade: false,
    });

    expect(res).not.toBeNull();
    expect(mockGroqCreate).toHaveBeenCalledTimes(2);
    expect(mockGroqCreate.mock.calls[1][0]).toMatchObject({
      temperature: 0.1,
      messages: expect.arrayContaining([
        expect.objectContaining({
          role: "system",
          content: expect.stringContaining("JSON estava malformado"),
        }),
      ]),
    });
  });

  it("gera em lotes pequenos para a resposta nunca vir cortada", async () => {
    mockGroqCreate.mockResolvedValue(respostaGroqValida());

    const res = await gerarAvaliacao("Frações", "", 4, "T1", { usarBancoComunidade: false });

    expect(mockGroqCreate).toHaveBeenCalledTimes(2); // 3 + 1
    const ids = res!.questoes.flatMap((q) => q.camposValidacao.map((c) => c.id));
    expect(new Set(ids).size).toBe(ids.length); // ids únicos mesmo vindo de lotes diferentes
  });

  it("lotes paralelos: prefixo fixo igual e um contexto diferente para cada questão", async () => {
    mockGroqCreate.mockResolvedValue(respostaGroqValida());

    await gerarAvaliacao("Frações", "", 20, "T1", { usarBancoComunidade: false });

    const chamadas = mockGroqCreate.mock.calls.map((c) => c[0].messages);
    expect(chamadas).toHaveLength(7); // 20 questões em lotes de 3
    expect(new Set(chamadas.map((m) => m[0].content)).size).toBe(1); // system idêntico → cache de prefixo
    const contextos = chamadas.flatMap((m) => [...m[1].content.matchAll(/Questão \d+: (.+)/g)].map((r) => r[1]));
    expect(contextos).toHaveLength(20);
    expect(new Set(contextos).size).toBe(20); // nenhuma questão repete situação-problema
  });

  it("a IA responde no formato compacto e a prova sai com a árvore completa", async () => {
    const compacta = {
      q: [{
        enun: "Uma loja anuncia um produto por R$ 300,00 com 15% de desconto. Calcule o valor do desconto e o preço final.",
        campos: [
          {
            rot: "Valor do desconto (R$)", resp: "45", conta: "300*15/100", erro: "Porcentagem",
            comuns: [["15", "Interpretação de Enunciado"]],
            diag: {
              perg: "Quanto é 10% de 50?", resp: "5", conf: ["Quanto é 20% de 30?", "6"],
              se: { hip: "Operações com Decimais", perg: "Escreva 5% na forma decimal.", resp: "0,05", conf: ["Escreva 12% na forma decimal.", "0,12"] },
              sa: { hip: "Interpretação de Enunciado", perg: "Em 'desconto de 8%', qual é o percentual? Responda só o número.", resp: "8", conf: ["Em 'juros de 5%', qual é o percentual? Responda só o número.", "5"] },
            },
          },
          { rot: "Preço final (R$)", resp: "250", conta: "300-45", erro: "Porcentagem" }, // a IA errou a conta
          { rot: "Economia em relação ao preço cheio (%)", resp: "15", conta: "45/300*100", erro: "Razão e Proporção" },
        ],
      }],
    };
    mockGroqCreate.mockResolvedValue({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(compacta) } }] });

    const res = await gerarAvaliacao("Porcentagem", "", 1, "T1", { usarBancoComunidade: false });

    expect(res).not.toBeNull();
    const [questao] = res!.questoes;
    expect(questao.camposValidacao.map((c) => c.id)).toEqual(["q1_c1", "q1_c2", "q1_c3"]);
    // o gabarito vem da conta, não do número que a IA escreveu; a conta não fica salva
    expect(questao.camposValidacao.map((c) => c.respostaCorreta)).toEqual(["45", "255", "15"]);
    expect(questao.camposValidacao.every((c) => !("conta" in c))).toBe(true);
    expect(questao.mapeamentoDeErros.map((m) => m.id)).toEqual(["q1_c1", "q1_c2", "q1_c3"]);
    expect(questao.mapeamentoDeErros[0]).toMatchObject({
      erroProvavel: "Porcentagem",
      errosComuns: [{ valor: "15", causa: "Interpretação de Enunciado" }],
      diagnostico: {
        hipotese: "Porcentagem",
        pergunta: "Quanto é 10% de 50?",
        respostaCorreta: "5",
        confirmacao: { pergunta: "Quanto é 20% de 30?", respostaCorreta: "6" },
        seErrar: { hipotese: "Operações com Decimais", respostaCorreta: "0,05", confirmacao: { respostaCorreta: "0,12" } },
        seAcertar: { hipotese: "Interpretação de Enunciado", respostaCorreta: "8" },
      },
    });
    // o prompt pede o formato compacto
    expect(mockGroqCreate.mock.calls[0][0].messages[0].content).toContain('{"q":[{"enun"');
  });
});
