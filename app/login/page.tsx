import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { obterUsuarioAtual } from "@/app/actions/login";
import Login from "@/src/componentes/Login";

export const metadata: Metadata = {
  title: "Entrar",
  description: "Acesse o iTeach como professor ou aluno para criar avaliações de Matemática com IA ou responder às atividades da sua turma.",
  alternates: { canonical: "/login" },
};

async function ConteudoLogin() {
  await connection();
  const usuario = await obterUsuarioAtual();

  if (usuario) {
    redirect("/");
  }

  return <Login />;
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <ConteudoLogin />
    </Suspense>
  );
}
