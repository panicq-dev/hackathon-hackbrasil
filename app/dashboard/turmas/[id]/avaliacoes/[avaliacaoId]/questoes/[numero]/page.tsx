import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { obterQuestaoDetalhada } from "@/app/actions/alunos";
import { obterSessao } from "@/src/lib/session";
import QuestaoView from "./QuestaoView";

type Props = {
  params: Promise<{ id: string; avaliacaoId: string; numero: string }>;
  searchParams: Promise<{ aluno?: string | string[] }>;
};

async function ConteudoQuestao({ params, searchParams }: Props) {
  await connection();
  const [rota, filtros, sessao] = await Promise.all([params, searchParams, obterSessao()]);
  if (!sessao || sessao.perfil !== "professor") redirect("/login");

  const valorAluno = Array.isArray(filtros.aluno) ? filtros.aluno[0] : filtros.aluno;
  const alunoId = valorAluno ? Number(valorAluno) : null;
  const resultado = await obterQuestaoDetalhada(rota.id, rota.avaliacaoId, Number(rota.numero), alunoId);

  return (
    <QuestaoView usuario={sessao} turmaId={rota.id} avaliacaoId={rota.avaliacaoId} alunoId={alunoId} resultado={resultado} />
  );
}

export default function PaginaQuestao({ params, searchParams }: Props) {
  return (
    <Suspense fallback={null}>
      <ConteudoQuestao params={params} searchParams={searchParams} />
    </Suspense>
  );
}
