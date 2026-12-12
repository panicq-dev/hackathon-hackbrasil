import { describe, it, expect, vi } from "vitest";
import { obterJsonCompleto } from "./groqJson";

const resposta = (content: string, finish_reason = "stop") => ({ choices: [{ finish_reason, message: { content } }] });
const validar = (d: unknown) => ((d as { ok?: boolean })?.ok ? (d as { ok: boolean }) : null);

describe("obterJsonCompleto", () => {
  it("rejeita resposta cortada mesmo que o JSON pareça válido e tenta de novo", async () => {
    const chamar = vi.fn()
      .mockResolvedValueOnce(resposta('{"ok":true}', "length"))
      .mockResolvedValueOnce(resposta('{"ok":true}'));
    await expect(obterJsonCompleto(chamar, validar)).resolves.toEqual({ ok: true });
    expect(chamar.mock.calls.map((c) => c[0])).toEqual([null, "cortado"]);
  });

  it("tenta de novo com JSON quebrado, rejeitado pelo Groq ou fora do formato", async () => {
    const chamar = vi.fn()
      .mockResolvedValueOnce(resposta('{"ok":tr'))
      .mockRejectedValueOnce({ status: 400, error: { error: { code: "json_validate_failed" } } })
      .mockResolvedValueOnce(resposta('{"outro":1}'))
      .mockResolvedValueOnce(resposta('{"ok":true}'));
    await expect(obterJsonCompleto(chamar, validar, 4)).resolves.toEqual({ ok: true });
    expect(chamar.mock.calls.map((c) => c[0])).toEqual([null, "malformado", "malformado", "fora-do-formato"]);
  });

  it("desiste depois das tentativas e não engole outros erros", async () => {
    await expect(obterJsonCompleto(vi.fn().mockResolvedValue(resposta("{", "length")), validar)).rejects.toThrow("cortado");
    await expect(obterJsonCompleto(vi.fn().mockRejectedValue(new Error("rede")), validar)).rejects.toThrow("rede");
  });
});

describe("limite de uso (429)", () => {
  it("espera o tempo pedido e tenta de novo sem gastar tentativa", async () => {
    const limite = { status: 429, headers: new Headers({ "retry-after": "19" }) };
    const chamar = vi.fn()
      .mockRejectedValueOnce(limite)
      .mockResolvedValueOnce({ choices: [{ finish_reason: "stop", message: { content: '{"ok":1}' } }] });
    const esperar = vi.fn().mockResolvedValue(undefined);
    const r = await obterJsonCompleto(chamar, (d) => d, 1, esperar);
    expect(r).toEqual({ ok: 1 });
    expect(esperar.mock.calls[0][0]).toBeGreaterThanOrEqual(19000);
  });
});
