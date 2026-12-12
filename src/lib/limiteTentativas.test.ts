import { describe, expect, it } from "vitest";
import { estaBloqueado, JANELA_MS, limparFalhas, MAX_FALHAS, registrarFalha } from "./limiteTentativas";

describe("limiteTentativas", () => {
  it("bloqueia após o máximo de falhas e libera após a janela", () => {
    const k = "professor:a@b.com";
    for (let i = 0; i < MAX_FALHAS - 1; i++) registrarFalha(k, 0);
    expect(estaBloqueado(k, 0)).toBe(false);
    registrarFalha(k, 0);
    expect(estaBloqueado(k, 1000)).toBe(true);
    expect(estaBloqueado(k, JANELA_MS + 1)).toBe(false);
  });

  it("limpa as falhas após login correto", () => {
    const k = "aluno:c@d.com";
    for (let i = 0; i < MAX_FALHAS; i++) registrarFalha(k, 0);
    limparFalhas(k);
    expect(estaBloqueado(k, 0)).toBe(false);
  });
});
