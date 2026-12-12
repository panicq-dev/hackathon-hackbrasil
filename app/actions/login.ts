"use server";

import bcrypt from "bcryptjs";
import { buscarUsuario, paraSessao } from "@/src/lib/contaUsuario";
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
    if (await estaBloqueado(chaveLimite)) {
      return { erro: "Muitas tentativas. Aguarde 15 minutos e tente de novo." };
    }

    const row = await buscarUsuario(d.perfil, email);
    // compara mesmo sem usuário (hash falso) para o tempo de resposta não revelar quais e-mails existem
    const senhaConfere = await bcrypt.compare(senha, row?.senha_hash ?? HASH_FALSO);
    if (!row || !senhaConfere) {
      await registrarFalha(chaveLimite);
      return { erro: MSG_CREDENCIAIS };
    }
    await limparFalhas(chaveLimite);

    const usuario = paraSessao(d.perfil, row);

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