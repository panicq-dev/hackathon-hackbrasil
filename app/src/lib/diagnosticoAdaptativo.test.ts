import { describe, it, expect } from "vitest";
import { EstruturaQuestao } from "@/app/src/types";
import {
  CAUSA_SEM_LACUNA,
  causasInvestigadas,
  iniciarDiagnostico,
  perguntaAtual,
  responderDiagnostico,
  sanitizarNoDiagnostico,
} from "./diagnosticoAdaptativo";

// Árvore do exemplo: errou uma etapa com potência → investiga Potenciação.
//   Potenciação errada  → aprofunda em Multiplicação
//   Potenciação certa   → testa Interpretação de Enunciado
const questoes: EstruturaQuestao[] = [
  {
    enunciado: "Área de um quadrado de lado 2³ cm",
    camposValidacao: [
      { id: "lado", label: "Lado", tipo: "numero", respostaCorreta: "8" },
      { id: "area", label: "Área", tipo: "numero", respostaCorreta: "64" },
    ],
    mapeamentoDeErros: [
      {
        id: "lado",
        erroProvavel: "Potenciação",
        diagnostico: {
          hipotese: "Potenciação",
          pergunta: "Quanto é 2³?",
          respostaCorreta: "8",
          seErrar: { hipotese: "Multiplicação", pergunta: "Quanto é 2 × 2 × 2?", respostaCorreta: "8" },
          seAcertar: { hipotese: "Interpretação de Enunciado", pergunta: "O lado é 2 ou 2³?", respostaCorreta: "2³" },
        },
      },
      { id: "area", erroProvavel: "Área de Figuras Planas" }, // sem diagnóstico: comportamento antigo
    ],
  },
];

const errouTudo = { lado: "6", area: "36" };

describe("diagnóstico adaptativo", () => {
  it("só investiga campos errados que têm questão diagnóstica", () => {
    const estado = iniciarDiagnostico(questoes, errouTudo);
    expect(estado.pendentes.map((p) => p.campoId)).toEqual(["lado"]);
    expect(perguntaAtual(estado)).toBe("Quanto é 2³?");
    expect(iniciarDiagnostico(questoes, { lado: "8", area: "64" }).pendentes).toHaveLength(0);
  });

  it("confirma e aprofunda até a lacuna mais básica", () => {
    let estado = iniciarDiagnostico(questoes, errouTudo);
    estado = responderDiagnostico(estado, "6"); // errou potência
    expect(perguntaAtual(estado)).toBe("Quanto é 2 × 2 × 2?");
    estado = responderDiagnostico(estado, "6"); // errou multiplicação também
    expect(perguntaAtual(estado)).toBeNull();
    expect(estado.concluidas[0]).toMatchObject({
      causaRaiz: "Multiplicação",
      confirmadas: ["Potenciação", "Multiplicação"],
    });
  });

  it("confirma a hipótese quando a lacuna mais básica é descartada", () => {
    let estado = iniciarDiagnostico(questoes, errouTudo);
    estado = responderDiagnostico(estado, "6");
    estado = responderDiagnostico(estado, "8"); // sabe multiplicar
    expect(estado.concluidas[0].causaRaiz).toBe("Potenciação");
  });

  it("descarta a hipótese e testa a causa alternativa", () => {
    let estado = iniciarDiagnostico(questoes, errouTudo);
    estado = responderDiagnostico(estado, "8"); // sabe potência
    expect(perguntaAtual(estado)).toBe("O lado é 2 ou 2³?");
    const confirmouInterpretacao = responderDiagnostico(estado, "2");
    expect(confirmouInterpretacao.concluidas[0].causaRaiz).toBe("Interpretação de Enunciado");
    const descartouTudo = responderDiagnostico(estado, "2³");
    expect(descartouTudo.concluidas[0].causaRaiz).toBe(CAUSA_SEM_LACUNA);
    expect(causasInvestigadas(descartouTudo).get("lado")).toBe(CAUSA_SEM_LACUNA);
  });

  it("o estado sobrevive a JSON (checkpoint no banco)", () => {
    const estado = JSON.parse(JSON.stringify(iniciarDiagnostico(questoes, errouTudo)));
    expect(responderDiagnostico(estado, "6").passo).toBe(1);
  });

  it("sanitiza a árvore vinda da IA", () => {
    expect(sanitizarNoDiagnostico({ pergunta: "", respostaCorreta: "1" }, "Potenciação")).toBeUndefined();
    expect(sanitizarNoDiagnostico({ pergunta: "2²?", respostaCorreta: {} }, "Potenciação")).toBeUndefined();
    const no = sanitizarNoDiagnostico(
      { pergunta: "2²?", respostaCorreta: 4, seErrar: { pergunta: "sem hipótese", respostaCorreta: "1" } },
      "Potenciação"
    );
    expect(no).toEqual({ hipotese: "Potenciação", pergunta: "2²?", respostaCorreta: 4 });
  });
});
