import { describe, expect, it, vi } from "vitest";
import type { EstruturaQuestao } from "@/src/types";
import { expandirLoteCompacto, expandirPerguntasPrerequisito } from "./formatoCompacto";
import { normalizarQuestoesGeradas } from "./matematicaFiltro";
import { normalizarIds } from "./normalizarIds";
import { validarPerguntasPrerequisito } from "./perguntasPrerequisito";
import { validarLoteQuestoes } from "./promptQuestoes";

vi.spyOn(console, "warn").mockImplementation(() => {});
vi.spyOn(console, "info").mockImplementation(() => {});

type Lote = { questoes: EstruturaQuestao[] };

// Uma questão como a IA responde: terreno de 28 m², comprimento 3 m maior que a largura (x² + 3x − 28 = 0).
const compacta = {
  q: [{
    enun: "Um terreno retangular tem 28 m² de área, e o comprimento mede 3 m a mais que a largura. Determine as medidas do terreno e o comprimento da cerca que o contorna.",
    campos: [
      {
        rot: "Largura do terreno (m)", resp: "4", conta: "(-3+√(3^2-4*1*(-28)))/(2*1)", erro: "Fórmula de Bhaskara",
        comuns: [["-7", "Interpretação de Enunciado"], ["7", "Regra de Sinais"]],
        diag: {
          perg: "Quanto é 3² − 4·1·(−28)?", resp: "121", conf: ["Quanto é 5² − 4·1·6?", "1"],
          se: { hip: "Cálculo de Discriminante", perg: "Quanto é 2² − 4·1·(−3)?", resp: "16", conf: ["Quanto é 4² − 4·1·3?", "4"] },
          sa: { hip: "Interpretação de Enunciado", perg: "Uma largura pode ser negativa? Responda sim ou não.", resp: "não", conf: ["Uma idade pode ser negativa? Responda sim ou não.", "não"] },
        },
      },
      { rot: "Comprimento do terreno (m)", resp: "7", conta: "4+3", erro: "Operações Básicas" },
      { rot: "Comprimento da cerca (m)", resp: "22", conta: "2*(4+7)", erro: "Perímetro" },
    ],
  }],
};

// Tudo o que acontece depois da IA em gerarAvaliacao: expandir, conferir as contas, normalizar e renumerar.
const pipeline = (dados: unknown) =>
  normalizarIds(normalizarQuestoesGeradas(validarLoteQuestoes(dados)?.aprovadas ?? []));

describe("formato compacto das questões", () => {
  it("vira a estrutura completa, com a árvore de diagnóstico inteira", () => {
    const [q] = pipeline(compacta);

    expect(q.camposValidacao).toEqual([
      { id: "q1_c1", label: "Largura do terreno (m)", tipo: "numero", respostaCorreta: "4" },
      { id: "q1_c2", label: "Comprimento do terreno (m)", tipo: "numero", respostaCorreta: "7" },
      { id: "q1_c3", label: "Comprimento da cerca (m)", tipo: "numero", respostaCorreta: "22" },
    ]);
    expect(q.mapeamentoDeErros[0]).toEqual({
      id: "q1_c1",
      erroProvavel: "Fórmula de Bhaskara",
      errosComuns: [{ valor: "-7", causa: "Interpretação de Enunciado" }, { valor: "7", causa: "Regra de Sinais" }],
      diagnostico: {
        hipotese: "Fórmula de Bhaskara", // a raiz da árvore é o erro do campo
        pergunta: "Quanto é 3² − 4·1·(−28)?",
        respostaCorreta: "121",
        confirmacao: { pergunta: "Quanto é 5² − 4·1·6?", respostaCorreta: "1" },
        seErrar: { hipotese: "Cálculo de Discriminante", pergunta: "Quanto é 2² − 4·1·(−3)?", respostaCorreta: "16", confirmacao: { pergunta: "Quanto é 4² − 4·1·3?", respostaCorreta: "4" } },
        seAcertar: { hipotese: "Interpretação de Enunciado", pergunta: "Uma largura pode ser negativa? Responda sim ou não.", respostaCorreta: "não", confirmacao: { pergunta: "Uma idade pode ser negativa? Responda sim ou não.", respostaCorreta: "não" } },
      },
    });
    expect(q.mapeamentoDeErros.map((m) => m.erroProvavel)).toEqual(["Fórmula de Bhaskara", "Operações Básicas", "Perímetro"]);
  });

  it("aceita o formato completo antigo sem mexer em nada", () => {
    const completo = { questoes: [{ enunciado: "E", camposValidacao: [], mapeamentoDeErros: [] }] };
    expect(expandirLoteCompacto(completo)).toBe(completo);
  });

  it("ids não se repetem entre lotes que rodam em paralelo", () => {
    const ids = (inicio: number) =>
      (expandirLoteCompacto(compacta, inicio) as Lote).questoes.flatMap((q) => [q.id, ...q.camposValidacao.map((c) => c.id)]);
    const todos = [...ids(0), ...ids(3)];
    expect(new Set(todos).size).toBe(todos.length);
  });

  it("estrutura irreconhecível vira null, para a IA ser pedida de novo", () => {
    expect(expandirLoteCompacto(null)).toBeNull();
    expect(expandirLoteCompacto("texto")).toBeNull();
    expect(expandirLoteCompacto({})).toBeNull();
    expect(expandirLoteCompacto({ q: [] })).toBeNull();
    expect(expandirLoteCompacto({ q: [{ enun: "E" }] })).toBeNull();
    expect(expandirLoteCompacto({ q: [{ enun: "E", campos: ["x"] }] })).toBeNull();
    expect(validarLoteQuestoes({ q: [{ enun: " ", campos: compacta.q[0].campos }] })).toBeNull();
    expect(validarLoteQuestoes({ q: [{ enun: "E", campos: [] }] })).toBeNull();
  });

  it("uma questão malformada sai sozinha, sem derrubar o lote (antes o lote inteiro era pedido de novo)", () => {
    const lote = expandirLoteCompacto({ q: [compacta.q[0], { enun: "E", campos: ["x"] }] }, 0) as { questoes: unknown[] };
    expect(lote.questoes).toHaveLength(2);
    expect(lote.questoes[1]).toBeNull();
    const conferido = validarLoteQuestoes({ q: [compacta.q[0], { enun: "E", campos: ["x"] }] });
    expect(conferido?.aprovadas).toHaveLength(1);
    expect(conferido?.recusadas).toEqual([{ numero: 2, tipo: "estrutura", motivo: "não é um objeto", resumo: "(questão malformada)" }]);
  });

  it("campo sem erro recebe a causa padrão, como antes", () => {
    const [q] = pipeline({ q: [{ enun: "E", campos: [{ rot: "Área (m²)", resp: "6", conta: "2*3" }, { rot: "Perímetro (m)", resp: "10", conta: "2*(2+3)" }, { rot: "Área de 2 peças (m²)", resp: "12", conta: "2*#1" }] }] });
    expect(q.mapeamentoDeErros[0].erroProvavel).toBe("Interpretação de Enunciado");
  });

  it("nó de seErrar ou seAcertar sem hipótese é descartado, como antes", () => {
    const [q] = pipeline({
      q: [{
        enun: "E",
        campos: [
          { rot: "Área (m²)", resp: "8", conta: "2^3", erro: "Potenciação", diag: { perg: "p", resp: "8", conf: ["p2", "9"], se: { perg: "sem hipótese", resp: "1" } } },
          { rot: "Perímetro (m)", resp: "12", conta: "4*3", erro: "Perímetro" },
          { rot: "Área de 2 peças (m²)", resp: "16", conta: "2*#1", erro: "Operações Básicas" },
        ],
      }],
    });
    expect(q.mapeamentoDeErros[0].diagnostico?.seErrar).toBeUndefined();
    expect(q.mapeamentoDeErros[0].diagnostico?.pergunta).toBe("p");
  });
});

describe("formato compacto das perguntas de pré-requisito", () => {
  const compacto = {
    "Operações Básicas": [
      ["Quanto é 7 × 8?", "56", "Quanto é 9 × 6?", "54"],
      ["Quanto é 120 ÷ 4?", "30", "Quanto é 90 ÷ 3?", "30"],
    ],
    Potenciação: [["Quanto é 4²?", "16", "Quanto é 2⁴?", "16"]],
  };

  it("vira a mesma lista de nós do formato completo", () => {
    const completo = {
      perguntas: [
        { hipotese: "Operações Básicas", pergunta: "Quanto é 7 × 8?", respostaCorreta: "56", confirmacao: { pergunta: "Quanto é 9 × 6?", respostaCorreta: "54" } },
        { hipotese: "Operações Básicas", pergunta: "Quanto é 120 ÷ 4?", respostaCorreta: "30", confirmacao: { pergunta: "Quanto é 90 ÷ 3?", respostaCorreta: "30" } },
        { hipotese: "Potenciação", pergunta: "Quanto é 4²?", respostaCorreta: "16", confirmacao: { pergunta: "Quanto é 2⁴?", respostaCorreta: "16" } },
      ],
    };
    const pedidos = ["Operações Básicas", "Potenciação"];

    expect(expandirPerguntasPrerequisito(compacto)).toEqual(completo);
    expect(validarPerguntasPrerequisito(expandirPerguntasPrerequisito(compacto), pedidos)).toEqual(validarPerguntasPrerequisito(completo, pedidos));
  });

  it("aceita o formato completo antigo e ignora o que não tem forma de pergunta", () => {
    const antigo = { perguntas: [{ hipotese: "Potenciação", pergunta: "p", respostaCorreta: "1" }] };
    expect(expandirPerguntasPrerequisito(antigo)).toBe(antigo);
    expect(expandirPerguntasPrerequisito({ Potenciação: "texto", "Operações Básicas": [["só pergunta"]] })).toEqual({ perguntas: [] });
    expect(expandirPerguntasPrerequisito(null)).toBeNull();
  });

  it("o que a IA inventar fora do pedido continua sendo descartado", () => {
    const dados = expandirPerguntasPrerequisito({ Porcentagem: [["Quanto é 10% de 50?", "5", "Quanto é 20% de 30?", "6"]] });
    expect(validarPerguntasPrerequisito(dados, ["Operações Básicas"])).toBeNull();
  });
});
