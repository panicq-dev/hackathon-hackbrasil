"use server";

import { redirect } from "next/navigation";
import { loginUsuario } from "@/app/actions/login";

/**
 * Contas fictícias criadas por scripts/seed-demo-users.mjs. São públicas de propósito, para quem avalia
 * o iTeach entrar sem cadastro. O navegador só escolhe o perfil; e-mail e senha nunca saem do servidor.
 */
type ContaDemo = { email: string; senha: string };

export type PerfilDemo = "professor" | "aluno";

const CONTAS_DEMO: Record<PerfilDemo, readonly ContaDemo[]> = {
  professor: [
    { email: "professor.teste1@example.test", senha: "ProfTeste1!" },
    { email: "professor.teste2@example.test", senha: "ProfTeste2!" },
    { email: "professor.teste3@example.test", senha: "ProfTeste3!" },
  ],
  aluno: [
    { email: "aluno.teste1@example.test", senha: "AlunoTeste1!" },
    { email: "aluno.teste2@example.test", senha: "AlunoTeste2!" },
    { email: "aluno.teste3@example.test", senha: "AlunoTeste3!" },
  ],
};

export type EstadoDemo = { erro?: string };

/** Ordem aleatória: se várias pessoas testam ao mesmo tempo, elas se espalham entre as três contas. */
function embaralhar<T>(lista: readonly T[]): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

/** Mensagem que loginUsuario devolve quando só o e-mail ou a senha estão errados (o banco respondeu). */
const ERRO_CREDENCIAIS = "E-mail ou senha incorretos.";

export async function entrarNaDemo(_estadoAnterior: EstadoDemo, formData: FormData): Promise<EstadoDemo> {
  const perfil: PerfilDemo = formData.get("perfil") === "aluno" ? "aluno" : "professor";

  // Usa o mesmo login da tela de entrada (com senha).
  for (const conta of embaralhar(CONTAS_DEMO[perfil])) {
    const resultado = await loginUsuario({ perfil, email: conta.email, senha: conta.senha });
    if (resultado.ok) {
      redirect("/");
    }

    // Conta inexistente ou senha diferente: vale tentar a próxima conta.
    // Qualquer outro erro (banco fora do ar, sem conexão) também afetaria as próximas, então para aqui.
    if (resultado.erro !== ERRO_CREDENCIAIS) {
      console.error(`Demo indisponível: falha ao consultar o banco ao entrar como ${perfil}. Veja o "Erro no login" acima.`);
      return { erro: "Não foi possível conectar ao servidor agora. Tente de novo em instantes." };
    }
  }

  console.error(`Demo indisponível: nenhuma conta de ${perfil} de teste existe com essa senha. Rode scripts/seed-demo-users.mjs no banco usado pelo app.`);
  return { erro: "A demonstração está indisponível agora. Crie uma conta grátis para testar." };
}
