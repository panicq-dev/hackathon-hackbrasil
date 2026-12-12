"use server";

import { redirect } from "next/navigation";
import { loginUsuario } from "./login";

export type PerfilDemo = "professor" | "aluno";

export type EstadoDemo = { erro?: string };

/**
 * Contas fictícias criadas por `npm run db:seed:demo` (scripts/seed-demo-users.mjs). São públicas de propósito,
 * para quem avalia o iTeach entrar sem cadastro. O navegador só escolhe o perfil; e-mail e senha ficam no servidor.
 * O seed matricula aluno.teste2 na "Turma de demonstração" de professor.teste2, então os dois lados da demo
 * mostram a mesma turma: o que o aluno responde aparece no painel do professor.
 */
const CONTAS_DEMO: Record<PerfilDemo, { email: string; senha: string }> = {
  professor: { email: "professor.teste2@example.test", senha: "ProfTeste2!" },
  aluno: { email: "aluno.teste2@example.test", senha: "AlunoTeste2!" },
};

/** Mensagem que loginUsuario devolve quando o banco respondeu, mas o e-mail ou a senha não conferem. */
const ERRO_CREDENCIAIS = "E-mail ou senha incorretos.";

/** Botões de demo da landing page: entram como professor ou aluno de teste e abrem o painel. */
export async function entrarNaDemo(_estadoAnterior: EstadoDemo, formData: FormData): Promise<EstadoDemo> {
  const perfil: PerfilDemo = formData.get("perfil") === "aluno" ? "aluno" : "professor";
  const conta = CONTAS_DEMO[perfil];

  const resultado = await loginUsuario({ perfil, email: conta.email, senha: conta.senha });
  if (resultado.ok) {
    redirect("/");
  }

  if (resultado.erro === ERRO_CREDENCIAIS) {
    console.error(`Demo indisponível: a conta ${conta.email} não existe ou a senha mudou. Rode npm run db:seed:demo no banco usado pelo app.`);
    return { erro: "A demonstração está indisponível agora. Crie uma conta grátis para testar." };
  }

  console.error(`Demo indisponível: falha ao consultar o banco ao entrar como ${perfil}. Veja o "Erro no login" acima.`);
  return { erro: "Não foi possível conectar ao servidor agora. Tente de novo em instantes." };
}
