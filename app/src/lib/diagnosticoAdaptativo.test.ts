import { describe, it, expect } from "vitest";
import { EstruturaQuestao } from "@/app/src/types";
import {
  CAUSA_CHUTE,
  CAUSA_INTERPRETACAO,
  CAUSA_PROCEDIMENTO,
  adicionarQuestao,
  causasInvestigadas,
  estadoVazio,
  iniciarDiagnostico,
  perguntaAtual,
  responderDiagnostico,
  sanitizarNoDiagnostico,
} from "./diagnosticoAdaptativo";

// Árvore do exemplo: errou uma etapa com potência → investiga Potenciação.
//   Potenciação errada  → aprofunda em Operações Básicas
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
          seErrar: { hipotese: "Operações Básicas", pergunta: "Quanto é 2 × 2 × 2?", respostaCorreta: "8" },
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

  it("confirma e aprofunda até a lacuna mais básica (conceitual)", () => {
    let estado = iniciarDiagnostico(questoes, errouTudo);
    estado = responderDiagnostico(estado, "6"); // errou potência
    expect(perguntaAtual(estado)).toBe("Quanto é 2 × 2 × 2?");
    estado = responderDiagnostico(estado, "6"); // errou multiplicação também
    expect(perguntaAtual(estado)).toBeNull();
    expect(estado.concluidas[0]).toMatchObject({
      causaRaiz: "Operações Básicas",
      tipo: "conceitual",
      confirmadas: ["Potenciação", "Operações Básicas"],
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
    expect(confirmouInterpretacao.concluidas[0]).toMatchObject({ causaRaiz: CAUSA_INTERPRETACAO, tipo: "interpretacao" });
    // descartou as duas: sabe o conteúdo e entendeu o enunciado → errou a execução
    const descartouTudo = responderDiagnostico(estado, "2³");
    expect(descartouTudo.concluidas[0]).toMatchObject({ causaRaiz: CAUSA_PROCEDIMENTO, tipo: "procedimental" });
    expect(causasInvestigadas(descartouTudo).get("lado")).toBe(CAUSA_PROCEDIMENTO);
  });

  it("resposta rápida demais na questão vira possível chute, não lacuna", () => {
    let estado = adicionarQuestao(estadoVazio(), questoes[0], errouTudo, 800);
    estado = responderDiagnostico(estado, "8", 4000); // sabe potência
    estado = responderDiagnostico(estado, "2³", 4000);
    expect(estado.concluidas[0]).toMatchObject({ causaRaiz: CAUSA_CHUTE, tipo: "chute" });
  });

  it("erro rápido demais na pergunta diagnóstica não confirma a hipótese", () => {
    let estado = adicionarQuestao(estadoVazio(), questoes[0], errouTudo, 60_000);
    estado = responderDiagnostico(estado, "1", 300);
    expect(estado.concluidas[0]).toMatchObject({ causaRaiz: CAUSA_CHUTE, confirmadas: [] });
  });

  it("não pergunta de novo uma hipótese já investigada", () => {
    let estado = iniciarDiagnostico(questoes, errouTudo);
    estado = responderDiagnostico(estado, "6");
    estado = responderDiagnostico(estado, "6"); // Operações Básicas confirmada
    const outra = { ...questoes[0], camposValidacao: [{ ...questoes[0].camposValidacao[0], id: "lado2" }],
      mapeamentoDeErros: [{ ...questoes[0].mapeamentoDeErros[0], id: "lado2" }] };
    estado = adicionarQuestao(estado, outra, { lado2: "6" });
    expect(perguntaAtual(estado)).toBeNull();
    expect(causasInvestigadas(estado).get("lado2")).toBe("Operações Básicas");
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
      "Potência"
    );
    expect(no).toEqual({ hipotese: "Potenciação", pergunta: "2²?", respostaCorreta: 4 });
  });
});
