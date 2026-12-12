import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockLoginUsuario, mockRedirect } = vi.hoisted(() => ({
  mockLoginUsuario: vi.fn(),
  // redirect() do Next interrompe a action lançando um erro; o mock imita isso.
  mockRedirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
}));

vi.mock("./login", () => ({ loginUsuario: mockLoginUsuario }));
vi.mock("next/navigation", () => ({ redirect: mockRedirect }));

import { entrarNaDemo } from "./demo";

function formulario(perfil?: string) {
  const dados = new FormData();
  if (perfil !== undefined) dados.set("perfil", perfil);
  return dados;
}

describe("entrarNaDemo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("entra como professor.teste2 e vai para o painel", async () => {
    mockLoginUsuario.mockResolvedValue({ ok: true });

    await expect(entrarNaDemo({}, formulario("professor"))).rejects.toThrow("REDIRECT:/");

    expect(mockLoginUsuario).toHaveBeenCalledWith({
      perfil: "professor",
      email: "professor.teste2@example.test",
      senha: "ProfTeste2!",
    });
  });

  it("entra como aluno.teste2 e vai para o painel", async () => {
    mockLoginUsuario.mockResolvedValue({ ok: true });

    await expect(entrarNaDemo({}, formulario("aluno"))).rejects.toThrow("REDIRECT:/");

    expect(mockLoginUsuario).toHaveBeenCalledWith({
      perfil: "aluno",
      email: "aluno.teste2@example.test",
      senha: "AlunoTeste2!",
    });
  });

  it("trata perfil desconhecido ou ausente como professor", async () => {
    mockLoginUsuario.mockResolvedValue({ ok: true });

    await expect(entrarNaDemo({}, formulario("admin"))).rejects.toThrow("REDIRECT:/");
    await expect(entrarNaDemo({}, formulario())).rejects.toThrow("REDIRECT:/");

    expect(mockLoginUsuario.mock.calls.every((c) => c[0].perfil === "professor")).toBe(true);
  });

  it("avisa que a demo está indisponível quando a conta de teste não existe", async () => {
    mockLoginUsuario.mockResolvedValue({ erro: "E-mail ou senha incorretos." });

    const estado = await entrarNaDemo({}, formulario("aluno"));

    expect(mockRedirect).not.toHaveBeenCalled();
    expect(estado.erro).toMatch(/indisponível/);
  });

  it("avisa sobre a conexão quando o banco não responde", async () => {
    mockLoginUsuario.mockResolvedValue({ erro: "Não foi possível entrar. Tente novamente." });

    const estado = await entrarNaDemo({}, formulario("professor"));

    expect(mockRedirect).not.toHaveBeenCalled();
    expect(estado.erro).toMatch(/conectar ao servidor/);
  });
});
