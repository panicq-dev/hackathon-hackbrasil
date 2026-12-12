import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { obterUsuarioAtual } from "@/app/actions/login";
import Register from "@/src/componentes/Register";

export const metadata: Metadata = {
  title: "Criar conta",
  description: "Crie sua conta gratuita no iTeach: professores geram avaliações de Matemática com IA e alunos entram na turma com o código do professor.",
  alternates: { canonical: "/register" },
};

async function ConteudoRegister() {
  await connection();
  const usuario = await obterUsuarioAtual();

  if (usuario) {
    redirect("/");
  }

  return <Register />;
}

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <ConteudoRegister />
    </Suspense>
  );
}
