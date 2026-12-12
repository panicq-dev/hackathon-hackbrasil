import { describe, expect, it, vi } from "vitest";

vi.mock("@/src/db", () => ({ pool: { query: vi.fn() } }));

import { estaBloqueado, JANELA_MS, limparFalhas, MAX_FALHAS, registrarFalha } from "./limiteTentativas";

/** Banco falso em memória que imita as três consultas do limitador. */
function bancoFalso() {
  const tabela = new Map<string, { falhas: number; inicio: number }>();
  const q = vi.fn(async (sql: string, p: unknown[]) => {
    const chave = p[0] as string;
    if (sql.startsWith("SELECT")) {
      const r = tabela.get(chave);
      return { rows: r && r.inicio > (p[1] as Date).getTime() ? [{ falhas: r.falhas }] : [] };
    }
    if (sql.startsWith("INSERT")) {
      const agora = (p[1] as Date).getTime();
      const limite = (p[2] as Date).getTime();
      const r = tabela.get(chave);
      if (!r || r.inicio <= limite) tabela.set(chave, { falhas: 1, inicio: agora });
      else r.falhas += 1;
      return { rows: [] };
    }
    tabela.delete(chave);
    return { rows: [] };
  });
  return q;
}

describe("limiteTentativas", () => {
  it("bloqueia após o máximo de falhas e libera após a janela", async () => {
    const q = bancoFalso();
    const k = "professor:a@b.com";
    for (let i = 0; i < MAX_FALHAS - 1; i++) await registrarFalha(k, 0, q);
    expect(await estaBloqueado(k, 0, q)).toBe(false);
    await registrarFalha(k, 0, q);
    expect(await estaBloqueado(k, 1000, q)).toBe(true);
    expect(await estaBloqueado(k, JANELA_MS + 1, q)).toBe(false);
  });

  it("recomeça a contagem quando a janela anterior venceu", async () => {
    const q = bancoFalso();
    const k = "aluno:x@y.com";
    for (let i = 0; i < MAX_FALHAS; i++) await registrarFalha(k, 0, q);
    await registrarFalha(k, JANELA_MS + 1, q);
    expect(await estaBloqueado(k, JANELA_MS + 2, q)).toBe(false);
  });

  it("limpa as falhas após login correto", async () => {
    const q = bancoFalso();
    const k = "aluno:c@d.com";
    for (let i = 0; i < MAX_FALHAS; i++) await registrarFalha(k, 0, q);
    await limparFalhas(k, q);
    expect(await estaBloqueado(k, 0, q)).toBe(false);
  });
});
