import { pool } from "@/src/db";
import type { Perfil, UsuarioSessao } from "@/src/lib/session";

export type LinhaUsuario = {
  id: number;
  nome: string;
  email: string;
  senha_hash: string;
  avatar_id: string;
  matricula: string | null;
  turma_id: string | null;
};

// Arquivo comum (sem "use server"): nada aqui vira endpoint chamável pelo navegador.

/** Busca a conta pelo e-mail; aluno só aparece se a conta e a turma estiverem ativas. */
export async function buscarUsuario(perfil: Perfil, email: string): Promise<LinhaUsuario | undefined> {
  const consulta = perfil === "professor"
    ? `SELECT id, nome, email, senha_hash, avatar_id, NULL AS matricula, NULL AS turma_id
         FROM professores
        WHERE lower(email) = $1
        LIMIT 1`
    : `SELECT a.id, a.nome, a.email, a.senha_hash, a.avatar_id, a.matricula, a.turma_id
         FROM alunos a
         JOIN turmas t ON t.id = a.turma_id
        WHERE lower(a.email) = $1
          AND a.ativo = true
          AND t.arquivada_em IS NULL
        LIMIT 1`;
  const { rows } = await pool.query<LinhaUsuario>(consulta, [email]);
  return rows[0];
}

export function paraSessao(perfil: Perfil, row: LinhaUsuario): Omit<UsuarioSessao, "exp"> {
  return {
    id: row.id,
    nome: row.nome,
    email: row.email,
    perfil,
    avatarId: row.avatar_id,
    ...(perfil === "aluno" && { turmaId: row.turma_id ?? undefined, matricula: row.matricula ?? undefined }),
  };
}
