import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { obterUsuarioAtual } from "@/app/actions/login";
import DashboardView from "./dashboard/DashboardView";
import LandingPage from "@/src/componentes/landing/LandingPage";
import { DESCRICAO_CURTA } from "@/src/componentes/landing/conteudo";

export const metadata: Metadata = {
  title: { absolute: "iTeach: descubra por que o aluno errou, não só que ele errou" },
  description: DESCRICAO_CURTA,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "iTeach",
    url: "/",
    title: "iTeach: descubra por que o aluno errou",
    description: "Provas de Matemática geradas com IA e diagnóstico automático da causa de cada erro. Finalista do HackBrasil 2026.",
  },
  twitter: {
    card: "summary_large_image",
    title: "iTeach: descubra por que o aluno errou",
    description: "Provas de Matemática geradas com IA e diagnóstico automático da causa de cada erro.",
  },
};

/** Visitante sem sessão vê a landing page; professor ou aluno logado continua indo direto para o painel. */
async function ConteudoHome() {
  await connection();
  const usuario = await obterUsuarioAtual();

  if (!usuario) {
    return <LandingPage />;
  }

  return <DashboardView usuario={usuario} />;
}

export default function Home() {
  return (
    <Suspense fallback={null}>
      <ConteudoHome />
    </Suspense>
  );
}
