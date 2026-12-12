"use server";

import { redirect } from "next/navigation";
import { buscarUsuario, paraSessao } from "@/src/lib/contaUsuario";
import { criarSessao } from "@/src/lib/session";

export type PerfilDemo = "professor" | "aluno";

export type EstadoDemo = { erro?: string };

/**
 * Contas fictícias criadas por `npm run db:seed:demo` (scripts/seed-demo-users.mjs). O navegador só escolhe o perfil;
 * o servidor entra numa destas duas contas fixas, sem senha. Nenhuma senha fica no código: o seed grava senhas
 * aleatórias, então essas contas só abrem por aqui. O seed matricula aluno.teste2 na "Turma de demonstração"
 * de professor.teste2: o que o aluno responde aparece no painel do professor.
 */
const EMAILS_DEMO: Record<PerfilDemo, string> = {
  professor: "professor.teste2@example.test",
  aluno: "aluno.teste2@example.test",
};

/** Botões de demo: entram como professor ou aluno de teste e abrem o painel. */
export async function entrarNaDemo(_estadoAnterior: EstadoDemo, formData: FormData): Promise<EstadoDemo> {
  const perfil: PerfilDemo = formData.get("perfil") === "aluno" ? "aluno" : "professor";
  const email = EMAILS_DEMO[perfil];

  let conta;
  try {
    conta = await buscarUsuario(perfil, email);
  } catch (e) {
    console.error(`Demo indisponível: falha ao consultar o banco ao entrar como ${perfil}.`, e);
    return { erro: "Não foi possível conectar ao servidor agora. Tente de novo em instantes." };
  }

  if (!conta) {
    console.error(`Demo indisponível: a conta ${email} não existe. Rode npm run db:seed:demo no banco usado pelo app.`);
    return { erro: "A demonstração está indisponível agora. Crie uma conta grátis para testar." };
  }

  await criarSessao(paraSessao(perfil, conta));
  redirect("/");
}
