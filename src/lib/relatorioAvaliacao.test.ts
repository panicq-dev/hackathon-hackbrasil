import { describe, expect, it } from "vitest";
import type { EstruturaQuestao } from "@/src/types";
import type { EstadoDiagnostico } from "./diagnosticoAdaptativo";
import { analisarRespostas, consolidarTurma } from "./relatorioAvaliacao";

const QUESTOES: EstruturaQuestao[] = [
  {
    id: "q1",
    enunciado: "Calcule 2³ e some 1.",
    camposValidacao: [
      { id: "pot", label: "2³", tipo: "numero", respostaCorreta: "8" },
      { id: "soma", label: "Resultado", tipo: "numero", respostaCorreta: "9" },
    ],
    mapeamentoDeErros: [{ id: "pot", erroProvavel: "Potenciação" }],
  },
];

describe("analisarRespostas", () => {
  it("corrige, usa a causa da questão e cai no padrão quando o campo não tem mapeamento", () => {
    const analise = analisarRespostas(QUESTOES, { pot: "6", soma: "9" }, null);

    expect(analise.totalCampos).toBe(2);
    expect(analise.totalAcertos).toBe(1);
    expect(analise.porcentagemAcerto).toBe(50);
    expect(analise.diagnostico[0].campos[0]).toMatchObject({ correto: false, erroProvavelSeIncorreto: "Potenciação" });
    expect(analise.diagnostico[0].campos[1]).toMatchObject({ correto: true, erroProvavelSeIncorreto: null });
    // erro sem investigação conta como evidência forte para a turma, mas um erro só não confirma lacuna
    expect(analise.errosFortes).toEqual(["Potenciação"]);
    expect(analise.lacunasIdentificadas).toEqual([]);

    const semMapeamento = analisarRespostas(QUESTOES, { pot: "8", soma: "7" }, null);
    expect(semMapeamento.diagnostico[0].campos[1].erroProvavelSeIncorreto).toBe("Conceito Geral do Conteúdo");
  });

  it("a conclusão da investigação adaptativa substitui o erroProvavel da questão", () => {
    const estado = {
      concluidas: [{ campoId: "pot", causaRaiz: "Operações Básicas", confianca: "media" }],
    } as unknown as EstadoDiagnostico;

    const analise = analisarRespostas(QUESTOES, { pot: "6", soma: "9" }, estado);

    expect(analise.diagnostico[0].campos[0]).toMatchObject({
      erroProvavelSeIncorreto: "Operações Básicas",
      confianca: "media",
    });
    expect(analise.suspeitas).toEqual(["Operações Básicas"]);
    expect(analise.errosFortes).toEqual([]); // confiança média não entra no placar da turma
  });
});

describe("consolidarTurma", () => {
  it("soma lacunas fortes e suspeitas de todos os alunos", () => {
    const a = analisarRespostas(QUESTOES, { pot: "6", soma: "9" }, null);
    const b = analisarRespostas(QUESTOES, { pot: "5", soma: "1" }, null);

    expect(consolidarTurma([a, b]).lacunasGeraisTurma).toEqual({
      Potenciação: 2,
      "Conceito Geral do Conteúdo": 1,
    });
  });
});
