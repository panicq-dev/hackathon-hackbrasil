import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { obterSessao } from "@/src/lib/session";
import { lerAno, lerBimestre } from "@/src/lib/filtrosPeriodo";
import QuestoesAlunoView from "./QuestoesAlunoView";

type Props = {
  params: Promise<{ id: string; alunoId: string }>;
  searchParams: Promise<{ ano?: string | string[]; bimestre?: string | string[] }>;
};

async function ConteudoQuestoesAluno({ params, searchParams }: Props) {
  await connection();
  const [rota, filtros, sessao] = await Promise.all([params, searchParams, obterSessao()]);
  if (!sessao || sessao.perfil !== "professor") redirect("/login");

  return (
    <QuestoesAlunoView
      turmaId={rota.id}
      alunoId={Number(rota.alunoId)}
      usuario={sessao}
      ano={lerAno(filtros.ano)}
      bimestre={lerBimestre(filtros.bimestre)}
    />
  );
}

export default function PaginaQuestoesAluno({ params, searchParams }: Props) {
  return (
    <Suspense fallback={null}>
      <ConteudoQuestoesAluno params={params} searchParams={searchParams} />
    </Suspense>
  );
}
