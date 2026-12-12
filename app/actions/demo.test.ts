import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockBuscar, mockCriarSessao, mockRedirect } = vi.hoisted(() => ({
  mockBuscar: vi.fn(),
  mockCriarSessao: vi.fn(),
  // redirect() do Next interrompe a action lançando um erro; o mock imita isso.
  mockRedirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
}));

vi.mock("@/src/lib/contaUsuario", async (original) => ({
  ...(await original<typeof import("@/src/lib/contaUsuario")>()),
  buscarUsuario: mockBuscar,
}));
vi.mock("@/src/db", () => ({ pool: { query: vi.fn() } }));
vi.mock("@/src/lib/session", () => ({ criarSessao: mockCriarSessao }));
vi.mock("next/navigation", () => ({ redirect: mockRedirect }));

import { entrarNaDemo } from "./demo";

function formulario(perfil?: string) {
  const dados = new FormData();
  if (perfil !== undefined) dados.set("perfil", perfil);
  return dados;
}

const linha = (email: string) => ({
  id: 1, nome: "Teste", email, senha_hash: "x", avatar_id: "avatar-01", matricula: "M1", turma_id: "T1",
});

describe("entrarNaDemo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("entra como professor.teste2 sem senha e vai para o painel", async () => {
    mockBuscar.mockResolvedValue(linha("professor.teste2@example.test"));

    await expect(entrarNaDemo({}, formulario("professor"))).rejects.toThrow("REDIRECT:/");

    expect(mockBuscar).toHaveBeenCalledWith("professor", "professor.teste2@example.test");
    expect(mockCriarSessao).toHaveBeenCalledWith(expect.objectContaining({ perfil: "professor" }));
  });

  it("entra como aluno.teste2 com turma e matrícula", async () => {
    mockBuscar.mockResolvedValue(linha("aluno.teste2@example.test"));

    await expect(entrarNaDemo({}, formulario("aluno"))).rejects.toThrow("REDIRECT:/");

    expect(mockBuscar).toHaveBeenCalledWith("aluno", "aluno.teste2@example.test");
    expect(mockCriarSessao).toHaveBeenCalledWith(expect.objectContaining({ perfil: "aluno", turmaId: "T1", matricula: "M1" }));
  });

  it("trata perfil desconhecido ou ausente como professor", async () => {
    mockBuscar.mockResolvedValue(linha("professor.teste2@example.test"));

    await expect(entrarNaDemo({}, formulario("admin"))).rejects.toThrow("REDIRECT:/");
    await expect(entrarNaDemo({}, formulario())).rejects.toThrow("REDIRECT:/");

    expect(mockBuscar.mock.calls.every((c) => c[0] === "professor")).toBe(true);
  });

  it("avisa que a demo está indisponível quando a conta de teste não existe", async () => {
    mockBuscar.mockResolvedValue(undefined);

    const estado = await entrarNaDemo({}, formulario("aluno"));

    expect(mockRedirect).not.toHaveBeenCalled();
    expect(mockCriarSessao).not.toHaveBeenCalled();
    expect(estado.erro).toMatch(/indisponível/);
  });

  it("avisa sobre a conexão quando o banco não responde", async () => {
    mockBuscar.mockRejectedValue(new Error("ECONNREFUSED"));

    const estado = await entrarNaDemo({}, formulario("professor"));

    expect(mockRedirect).not.toHaveBeenCalled();
    expect(estado.erro).toMatch(/conectar ao servidor/);
  });
});
