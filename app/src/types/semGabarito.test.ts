import { describe, expect, it } from "vitest";
import { semGabarito, EstruturaQuestao } from "./index";

describe("semGabarito", () => {
  it("não deixa gabarito nem árvore de diagnóstico chegar ao aluno", () => {
    const q: EstruturaQuestao = {
      id: "q1",
      enunciado: "Quanto é 2³?",
      camposValidacao: [{ id: "c1", label: "Resultado", tipo: "numero", respostaCorreta: "8" }],
      mapeamentoDeErros: [
        { id: "c1", erroProvavel: "Potenciação", errosComuns: [{ valor: "6", causa: "x" }],
          diagnostico: { hipotese: "Potenciação", pergunta: "3²?", respostaCorreta: "9" } },
      ],
    };
    const saida = semGabarito(q);
    expect(saida).toEqual({ id: "q1", enunciado: "Quanto é 2³?", camposValidacao: [{ id: "c1", label: "Resultado", tipo: "numero" }] });
    expect(JSON.stringify(saida)).not.toMatch(/respostaCorreta|"8"|"9"/);
  });
});
