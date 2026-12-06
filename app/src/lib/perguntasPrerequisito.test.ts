import { describe, expect, it, vi } from "vitest";
import { EstruturaQuestao } from "@/app/src/types";
import { iniciarDiagnostico, perguntaAtual, responderDiagnostico } from "./diagnosticoAdaptativo";
import { completarPrerequisitos, prerequisitosSemPergunta, validarPerguntasPrerequisito } from "./perguntasPrerequisito";

// Árvore só com Potenciação: o pré-requisito Operações Básicas não tem pergunta.
const prova = (): EstruturaQuestao[] => [
  {
    enunciado: "Lado de um quadrado de 2³ cm",
    camposValidacao: [{ id: "lado", label: "Lado", tipo: "numero", respostaCorreta: "8" }],
    mapeamentoDeErros: [
      {
        id: "lado",
        erroProvavel: "Potenciação",
        diagnostico: {
          hipotese: "Potenciação",
          pergunta: "Quanto é 2³?",
          respostaCorreta: "8",
          confirmacao: { pergunta: "Quanto é 3²?", respostaCorreta: "9" },
        },
      },
    ],
  },
];

const respostaIa = (conteudo: unknown) => ({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(conteudo) } }] });
const operacoes = { hipotese: "Operações Básicas", pergunta: "Quanto é 2 × 2 × 2?", respostaCorreta: "8", confirmacao: { pergunta: "Quanto é 3 × 3?", respostaCorreta: "9" } };

describe("perguntas de pré-requisito", () => {
  it("acha o pré-requisito que nenhuma árvore testa", () => {
    expect(prerequisitosSemPergunta(prova())).toEqual(["Operações Básicas"]);
  });

  it("descarta o que a IA inventar fora do pedido", () => {
    const extra = { hipotese: "Porcentagem", pergunta: "10% de 50?", respostaCorreta: "5" };
    expect(validarPerguntasPrerequisito({ perguntas: [operacoes, extra] }, ["Operações Básicas"])).toHaveLength(1);
    expect(validarPerguntasPrerequisito({ perguntas: [extra] }, ["Operações Básicas"])).toBeNull();
  });

  it("com a pergunta gerada, o motor passa a investigar a origem", async () => {
    const semIa = iniciarDiagnostico(prova(), { lado: "6" });
    expect(semIa.pendentes[0].crencas).not.toHaveProperty("Operações Básicas");

    const chamar = vi.fn().mockResolvedValue(respostaIa({ perguntas: [operacoes] }));
    const questoes = await completarPrerequisitos(prova(), chamar);
    expect(chamar).toHaveBeenCalledTimes(1);

    let estado = iniciarDiagnostico(questoes, { lado: "6" });
    expect(estado.pendentes[0].crencas).toHaveProperty("Operações Básicas");
    const vistas: string[] = [];
    for (let i = 0; i < 6 && perguntaAtual(estado); i++) {
      vistas.push(perguntaAtual(estado)!);
      estado = responderDiagnostico(estado, "0"); // erra tudo
    }
    expect(vistas.some((p) => p.includes("×"))).toBe(true);
  });

  it("se a IA falhar, a prova segue igual", async () => {
    const chamar = vi.fn().mockRejectedValue(new Error("fora do ar"));
    const original = prova();
    expect(await completarPrerequisitos(original, chamar)).toBe(original);
  });

  it("não chama a IA quando tudo já tem pergunta", async () => {
    const chamar = vi.fn();
    const [q] = prova();
    q.mapeamentoDeErros[0].perguntasPrerequisito = [operacoes];
    await completarPrerequisitos([q], chamar);
    expect(chamar).not.toHaveBeenCalled();
  });
});
