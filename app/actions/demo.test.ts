import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockLoginUsuario, mockRedirect } = vi.hoisted(() => ({
  mockLoginUsuario: vi.fn(),
  // redirect() do Next interrompe a action lançando um erro; o mock imita isso.
  mockRedirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
}));

vi.mock("@/app/actions/login", () => ({ loginUsuario: mockLoginUsuario }));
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

  it("entra como professor com uma conta de teste de professor e vai para o painel", async () => {
    mockLoginUsuario.mockResolvedValue({ ok: true });

    await expect(entrarNaDemo({}, formulario("professor"))).rejects.toThrow("REDIRECT:/");

    const chamada = mockLoginUsuario.mock.calls[0][0];
    expect(chamada.perfil).toBe("professor");
    expect(chamada.email).toMatch(/^professor\.teste[123]@example\.test$/);
    expect(chamada.senha).toMatch(/^ProfTeste[123]!$/);
  });

  it("entra como aluno com uma conta de teste de aluno", async () => {
    mockLoginUsuario.mockResolvedValue({ ok: true });

    await expect(entrarNaDemo({}, formulario("aluno"))).rejects.toThrow("REDIRECT:/");

    const chamada = mockLoginUsuario.mock.calls[0][0];
    expect(chamada.perfil).toBe("aluno");
    expect(chamada.email).toMatch(/^aluno\.teste[123]@example\.test$/);
    expect(chamada.senha).toMatch(/^AlunoTeste[123]!$/);
  });

  it("usa a senha da mesma conta do e-mail", async () => {
    mockLoginUsuario.mockResolvedValue({ ok: true });

    await expect(entrarNaDemo({}, formulario("aluno"))).rejects.toThrow("REDIRECT:/");

    const { email, senha } = mockLoginUsuario.mock.calls[0][0];
    expect(senha).toBe(`AlunoTeste${email.match(/teste(\d)/)[1]}!`);
  });

  it("tenta a próxima conta quando uma falha", async () => {
    mockLoginUsuario.mockResolvedValueOnce({ erro: "E-mail ou senha incorretos." }).mockResolvedValueOnce({ ok: true });

    await expect(entrarNaDemo({}, formulario("professor"))).rejects.toThrow("REDIRECT:/");

    expect(mockLoginUsuario).toHaveBeenCalledTimes(2);
    const emails = mockLoginUsuario.mock.calls.map((c) => c[0].email);
    expect(new Set(emails).size).toBe(2);
  });

  it("devolve uma mensagem de erro, sem redirecionar, quando nenhuma conta entra", async () => {
    mockLoginUsuario.mockResolvedValue({ erro: "E-mail ou senha incorretos." });

    const estado = await entrarNaDemo({}, formulario("aluno"));

    expect(mockLoginUsuario).toHaveBeenCalledTimes(3);
    expect(mockRedirect).not.toHaveBeenCalled();
    expect(estado.erro).toMatch(/indisponível/);
  });

  it("para na primeira falha de conexão, sem tentar as outras contas", async () => {
    mockLoginUsuario.mockResolvedValue({ erro: "Não foi possível entrar. Tente novamente." });

    const estado = await entrarNaDemo({}, formulario("professor"));

    expect(mockLoginUsuario).toHaveBeenCalledTimes(1);
    expect(mockRedirect).not.toHaveBeenCalled();
    expect(estado.erro).toMatch(/conectar ao servidor/);
  });

  it("trata perfil desconhecido ou ausente como professor", async () => {
    mockLoginUsuario.mockResolvedValue({ ok: true });

    await expect(entrarNaDemo({}, formulario("admin"))).rejects.toThrow("REDIRECT:/");
    await expect(entrarNaDemo({}, formulario())).rejects.toThrow("REDIRECT:/");

    expect(mockLoginUsuario.mock.calls.every((c) => c[0].perfil === "professor")).toBe(true);
  });
});
