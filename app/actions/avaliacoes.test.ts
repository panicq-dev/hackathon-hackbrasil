import { beforeEach, describe, expect, it, vi } from "vitest";
import { salvarRespostaAluno } from "./avaliacoes";

const query = vi.hoisted(() => vi.fn());
vi.mock("@/src/db", () => ({ pool: { query } }));
vi.mock("@/src/db/consultas", () => ({ alunoEstaAtivo: async () => true, garantirTabelaRespostas: async () => {} }));
vi.mock("@/src/lib/session", () => ({ exigirSessao: async () => ({ id: 1, turmaId: "T1" }), obterSessao: vi.fn() }));

const questoes = [{ enunciado: "2 + 2?", camposValidacao: [{ id: "r", label: "R", respostaCorreta: "4" }], mapeamentoDeErros: [] }];
const inseriu = () => query.mock.calls.some(([sql]) => sql.includes("INSERT"));

describe("salvarRespostaAluno", () => {
  beforeEach(() => {
    query.mockReset();
    query.mockImplementation(async (sql: string) =>
      sql.includes("FROM avaliacoes") ? { rows: [{ ativo: true, conteudo: { questoes } }] } : { rows: [], rowCount: 0 }
    );
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("recusa envio sem histórico completo, sem gravar nada", async () => {
    for (const historico of [undefined, [], { r: "4" }]) {
      expect((await salvarRespostaAluno("1", historico as never)).erro).toBeTruthy();
    }
    expect(inseriu()).toBe(false);
  });

  it("grava quando o histórico percorre a prova toda", async () => {
    expect(await salvarRespostaAluno("1", [{ tipo: "questao", respostas: { r: "4" } }])).toEqual({ ok: true });
    expect(inseriu()).toBe(true);
  });
});
