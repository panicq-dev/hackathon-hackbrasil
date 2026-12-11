import { pool } from "./index";
import type { EstruturaQuestao } from "@/src/types";

/**
 * Consultas reaproveitadas por várias server actions.
 * Ficam fora de app/actions de propósito: tudo que é exportado de um arquivo "use server"
 * vira um endpoint público, e estas funções não checam sessão sozinhas.
 */

/** O Postgres devolve JSONB como objeto, mas linhas antigas podem estar salvas como texto. */
export function lerJson<T>(valor: T | string): T {
  return typeof valor === "string" ? (JSON.parse(valor) as T) : valor;
}

/** Turma não arquivada que pertence ao professor, ou null. */
export async function buscarTurmaAtivaDoProfessor(
  turmaId: string,
  professorId: number
): Promise<{ id: string; nome: string } | null> {
  const { rows } = await pool.query<{ id: string; nome: string }>(
    `SELECT id, nome
       FROM turmas
      WHERE id = $1 AND professor_id = $2 AND arquivada_em IS NULL
      LIMIT 1`,
    [turmaId, professorId]
  );
  return rows[0] ?? null;
}

/** Aluno ativo numa turma que não está na lixeira. */
export async function alunoEstaAtivo(alunoId: number): Promise<boolean> {
  const { rowCount } = await pool.query(
    `SELECT 1
       FROM alunos a
       JOIN turmas t ON t.id = a.turma_id
      WHERE a.id = $1 AND a.ativo = true AND t.arquivada_em IS NULL
      LIMIT 1`,
    [alunoId]
  );
  return (rowCount ?? 0) > 0;
}

/** Grava a avaliação como rascunho (alunos não veem) e devolve o id gerado pelo banco. */
export async function inserirAvaliacao(
  questoes: EstruturaQuestao[],
  professorId: number,
  turmaId: string | null
): Promise<string> {
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO avaliacoes (conteudo, professor_id, turma_id, rascunho)
     VALUES ($1::jsonb, $2, $3, true)
     RETURNING id`,
    [JSON.stringify({ questoes }), professorId, turmaId]
  );
  return String(rows[0].id);
}

/** Avaliação ativa que o professor pode editar (criada por ele ou de uma turma dele), ou null. */
export async function buscarAvaliacaoEditavel(
  avaliacaoId: string,
  professorId: number
): Promise<{ rascunho: boolean; conteudo: Record<string, unknown>; questoes: EstruturaQuestao[] } | null> {
  if (!avaliacaoId || typeof avaliacaoId !== "string") return null;
  const { rows } = await pool.query<{ rascunho: boolean; conteudo: { questoes?: EstruturaQuestao[] } | string }>(
    `SELECT a.rascunho, a.conteudo
       FROM avaliacoes a
  LEFT JOIN turmas t ON t.id = a.turma_id
      WHERE a.id = $1 AND a.ativo = true
        AND (a.professor_id = $2 OR (t.professor_id = $2 AND t.arquivada_em IS NULL))
      LIMIT 1`,
    [avaliacaoId, professorId]
  );
  if (!rows[0]) return null;
  const conteudo = lerJson(rows[0].conteudo) ?? {};
  return { rascunho: rows[0].rascunho, conteudo, questoes: conteudo.questoes ?? [] };
}

let tabelaRespostasPronta = false;

/** Cria a tabela de respostas na primeira chamada (bancos antigos não a têm). */
export async function garantirTabelaRespostas(): Promise<void> {
  if (tabelaRespostasPronta) return;
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS respostas_avaliacoes (
        id SERIAL PRIMARY KEY,
        avaliacao_id UUID NOT NULL REFERENCES avaliacoes(id) ON DELETE CASCADE,
        aluno_id INTEGER NOT NULL REFERENCES alunos(id) ON DELETE CASCADE,
        respostas JSONB NOT NULL,
        criado_em TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
        UNIQUE(avaliacao_id, aluno_id)
      );
    `);
    // checkpoint do diagnóstico adaptativo, salvo junto com as respostas
    await pool.query(`ALTER TABLE respostas_avaliacoes ADD COLUMN IF NOT EXISTS diagnostico JSONB`);
    tabelaRespostasPronta = true;
  } catch (err) {
    console.error("Erro ao inicializar tabela de respostas:", err);
  }
}
