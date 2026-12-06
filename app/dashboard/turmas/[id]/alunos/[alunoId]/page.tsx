import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { obterSessao } from "@/src/lib/session";
import { lerAno, lerBimestre } from "@/src/lib/filtrosPeriodo";
import AlunoDetalheView from "./AlunoDetalheView";

type Props = {
  params: Promise<{ id: string; alunoId: string }>;
  searchParams: Promise<{ ano?: string | string[]; bimestre?: string | string[] }>;
};

async function ConteudoDetalheAluno({ params, searchParams }: Props) {
  await connection();
  const [rota, filtros, sessao] = await Promise.all([
    params,
    searchParams,
    obterSessao(),
  ]);

  if (!sessao || sessao.perfil !== "professor") redirect("/login");

  return (
    <AlunoDetalheView
      turmaId={rota.id}
      alunoId={rota.alunoId}
      usuario={sessao}
      anoInicial={lerAno(filtros.ano)}
      bimestreInicial={lerBimestre(filtros.bimestre)}
    />
  );
}

export default function PaginaDetalheAluno({ params, searchParams }: Props) {
  return (
    <Suspense fallback={null}>
      <ConteudoDetalheAluno params={params} searchParams={searchParams} />
    </Suspense>
  );
}