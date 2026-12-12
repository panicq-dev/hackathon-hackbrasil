import { describe, expect, it } from "vitest";
import { normalizarIds } from "./normalizarIds";
import { EstruturaQuestao } from "@/app/src/types";

const questao = (erro: string): EstruturaQuestao => ({
  id: "q1",
  enunciado: erro,
  camposValidacao: [{ id: "resultado", label: "Resultado", tipo: "numero", respostaCorreta: "1" }],
  mapeamentoDeErros: [{ id: "resultado", erroProvavel: erro }],
});

describe("normalizarIds", () => {
  it("dá ids únicos a questões do banco e da IA que repetem ids", () => {
    const [a, b] = normalizarIds([questao("Potenciação"), questao("Frações")]);
    expect([a.id, b.id]).toEqual(["q1", "q2"]);
    expect(a.camposValidacao[0].id).not.toBe(b.camposValidacao[0].id);
  });

  it("mantém cada causa ligada ao seu campo", () => {
    const [, b] = normalizarIds([questao("Potenciação"), questao("Frações")]);
    expect(b.mapeamentoDeErros[0]).toMatchObject({ id: b.camposValidacao[0].id, erroProvavel: "Frações" });
  });
});
