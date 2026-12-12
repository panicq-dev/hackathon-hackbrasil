"use server";

import bcrypt from "bcryptjs";
import { pool } from "@/src/db";
import {
  criarSessao,
  destruirSessao,
  obterSessao,
  Perfil,
  UsuarioSessao,
} from "@/src/lib/session";
import { estaBloqueado, limparFalhas, registrarFalha } from "@/src/lib/limiteTentativas";

export type DadosLogin = {
  perfil: Perfil;
  email: string;
  senha: string;
};

export type ResultadoLogin = {
  ok?: boolean;
  erro?: string;
  usuario?: Omit<UsuarioSessao, "exp">;
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HASH_FALSO =
  "$2a$10$CwTycUXWue0Thq9StjUM0uJ8.9Q8e3Q0xZ0m7vQv8Zk5eQ1Q1Q1Qy";

const MSG_CREDENCIAIS = "E-mail ou senha incorretos.";

export async function loginUsuario(d: DadosLogin): Promise<ResultadoLogin> {
  try {
    if (!d || typeof d !== "object") return { erro: "Dados inválidos." };

    if (d.perfil !== "professor" && d.perfil !== "aluno") {
      return { erro: "Perfil inválido." };
    }

    if (typeof d.email !== "string" || typeof d.senha !== "string") {
      return { erro: "Preencha todos os campos." };
    }

    const email = d.email.trim().toLowerCase();
    const senha = d.senha;

    if (!email || !senha) return { erro: "Preencha todos os campos." };
    if (!EMAIL_REGEX.test(email) || email.length > 254) {
      return { erro: MSG_CREDENCIAIS };
    }
    if (Buffer.byteLength(senha, "utf8") > 72) {
      return { erro: MSG_CREDENCIAIS };
    }

    const chaveLimite = `${d.perfil}:${email}`;
    if (estaBloqueado(chaveLimite)) {
      return { erro: "Muitas tentativas. Aguarde 15 minutos e tente de novo." };
    }

    // aluno só entra se a conta e a turma estiverem ativas
    const consulta = d.perfil === "professor"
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
    const { rows } = await pool.query<{
      id: number;
      nome: string;
      email: string;
      senha_hash: string;
      avatar_id: string;
      matricula: string | null;
      turma_id: string | null;
    }>(consulta, [email]);

    const row = rows[0];
    // compara mesmo sem usuário (hash falso) para o tempo de resposta não revelar quais e-mails existem
    const senhaConfere = await bcrypt.compare(senha, row?.senha_hash ?? HASH_FALSO);
    if (!row || !senhaConfere) {
      registrarFalha(chaveLimite);
      return { erro: MSG_CREDENCIAIS };
    }
    limparFalhas(chaveLimite);

    const usuario: Omit<UsuarioSessao, "exp"> = {
      id: row.id,
      nome: row.nome,
      email: row.email,
      perfil: d.perfil,
      avatarId: row.avatar_id,
      ...(d.perfil === "aluno" && { turmaId: row.turma_id ?? undefined, matricula: row.matricula ?? undefined }),
    };

    await criarSessao(usuario);
    return { ok: true, usuario };
  } catch (e) {
    console.error("Erro no login:", e);
    return { erro: "Não foi possível entrar. Tente novamente." };
  }
}

export async function obterUsuarioAtual(): Promise<UsuarioSessao | null> {
  return await obterSessao();
}

export async function logoutUsuario(): Promise<void> {
  await destruirSessao();
}