"use server";

import { redirect } from "next/navigation";
import { loginUsuario } from "./login";

// Conta fictícia criada por `npm run db:seed:demo` (scripts/seed-demo-users.mjs).
const CONTA_DEMO = { perfil: "professor", email: "professor.teste1@example.test", senha: "ProfTeste1!" } as const;

/** Botão "Entrar na demo" da landing page: entra como o professor de demonstração e abre o painel. */
export async function entrarNaDemo(): Promise<void> {
  const resultado = await loginUsuario(CONTA_DEMO);
  redirect(resultado.ok ? "/" : "/login");
}
