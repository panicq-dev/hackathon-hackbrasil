import { describe, it, expect } from "vitest";
import { EstruturaQuestao } from "@/app/src/types";
import { reproduzirSessao } from "./sessaoAdaptativa";
import { copiouDadoDoEnunciado, sinaisDaQuestao } from "./sinaisResposta";

const questoes: EstruturaQuestao[] = [
  {
    enunciado: "Um quadrado tem lado 2³ cm. Qual é o lado e a área?",
    camposValidacao: [
      { id: "lado", label: "Lado", tipo: "numero", respostaCorreta: "8" },
      { id: "area", label: "Área", tipo: "numero", respostaCorreta: "64" },
    ],
    mapeamentoDeErros: [
      {
        id: "lado",
        erroProvavel: "Potenciação",
        diagnostico: { hipotese: "Potenciação", pergunta: "Quanto é 2³?", respostaCorreta: "8" },
      },
      { id: "area", erroProvavel: "Área de Figuras Planas" },
    ],
  },
  {
    enunciado: "Quanto é 10% de 50?",
    camposValidacao: [{ id: "pct", label: "Resultado", tipo: "numero", respostaCorreta: "5" }],
    mapeamentoDeErros: [{ id: "pct", erroProvavel: "Porcentagem" }],
  },
];

describe("sessão adaptativa (uma questão por vez)", () => {
  it("começa pela 1ª questão sem expor gabarito", () => {
    const { proximo } = reproduzirSessao(questoes, []);
    expect(proximo).toEqual({
      tipo: "questao",
      numero: 1,
      total: 2,
      enunciado: questoes[0].enunciado,
      campos: [{ id: "lado", label: "Lado" }, { id: "area", label: "Área" }],
    });
    expect(JSON.stringify(proximo)).not.toContain("64");
  });

  it("se errou, a próxima é a pergunta diagnóstica; depois segue a prova", () => {
    const h1 = [{ tipo: "questao" as const, respostas: { lado: "6", area: "36" }, tempoMs: 60_000 }];
    expect(reproduzirSessao(questoes, h1).proximo).toEqual({ tipo: "diagnostico", pergunta: "Quanto é 2³?" });

    const h2 = [...h1, { tipo: "diagnostico" as const, resposta: "6", tempoMs: 5000 }];
    expect(reproduzirSessao(questoes, h2).proximo).toMatchObject({ tipo: "questao", numero: 2 });

    const h3 = [...h2, { tipo: "questao" as const, respostas: { pct: "5" }, tempoMs: 20_000 }];
    const fim = reproduzirSessao(questoes, h3);
    expect(fim.proximo).toEqual({ tipo: "fim" });
    expect(fim.respostas).toEqual({ lado: "6", area: "36", pct: "5" });
    expect(fim.estado.concluidas[0].causaRaiz).toBe("Potenciação");
  });

  it("se acertou, vai direto para a próxima questão", () => {
    const h = [{ tipo: "questao" as const, respostas: { lado: "8", area: "64" }, tempoMs: 60_000 }];
    expect(reproduzirSessao(questoes, h).proximo).toMatchObject({ tipo: "questao", numero: 2 });
  });

  it("rejeita histórico fora da ordem ditada pelo servidor", () => {
    expect(() => reproduzirSessao(questoes, [{ tipo: "diagnostico", resposta: "8" }])).toThrow("Histórico inválido");
    expect(() => reproduzirSessao(questoes, "x")).toThrow("Histórico inválido");
  });
});

describe("sinais de resposta", () => {
  it("detecta dado copiado do enunciado", () => {
    expect(copiouDadoDoEnunciado("Comprou 3 kg a R$ 4,50", "4.5")).toBe(true);
    expect(copiouDadoDoEnunciado("Comprou 3 kg a R$ 4,50", "13,5")).toBe(false);
    expect(copiouDadoDoEnunciado("Comprou 3 kg", "")).toBe(false);
  });

  it("marca chute por tempo curto ou resposta repetida, e etapa anterior acertada", () => {
    const q = questoes[0];
    expect(sinaisDaQuestao(q, { lado: "6", area: "36" }, 500).get("lado")?.suspeitaChute).toBe(true);
    expect(sinaisDaQuestao(q, { lado: "7", area: "7" }, 60_000).get("lado")?.suspeitaChute).toBe(true);
    const s = sinaisDaQuestao(q, { lado: "8", area: "16" }, 60_000).get("area");
    expect(s).toEqual({ suspeitaChute: false, copiouDado: false, acertouEtapaAnterior: true });
  });
});
