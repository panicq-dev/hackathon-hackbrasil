"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ClipboardList } from "lucide-react";
import { obterEstatisticasDoAluno } from "@/app/actions/alunos";
import type { ResultadoEstatisticasAluno } from "@/app/actions/alunos";
import CartaoQuestaoRevisar from "@/src/componentes/CartaoQuestaoRevisar";
import DashboardChrome from "@/src/componentes/DashboardChrome";
import type { UsuarioSessao } from "@/src/lib/session";

const QUESTOES_POR_AVALIACAO = 3;
const AVALIACOES_POR_VEZ = 4;

const BOTAO_VER_MAIS =
  "mx-auto mt-4 flex w-fit items-center rounded-[14px] border-2 border-[#0A2E4A] bg-white px-5 py-2 font-sans text-sm font-extrabold shadow-[0_2px_0_0_#0A2E4A] transition hover:bg-[#F6FBFF] active:translate-y-0.5";

type Props = {
  turmaId: string;
  alunoId: number;
  usuario: UsuarioSessao;
  ano: number;
  bimestre: number | null;
};

export default function QuestoesAlunoView({ turmaId, alunoId, usuario, ano, bimestre }: Props) {
  const [resultado, setResultado] = useState<ResultadoEstatisticasAluno | null>(null);
  const [causa, setCausa] = useState<string | null>(null);
  const [avaliacoesVisiveis, setAvaliacoesVisiveis] = useState(AVALIACOES_POR_VEZ);
  const [abertas, setAbertas] = useState<Set<string>>(new Set());

  useEffect(() => {
    let ativo = true;
    obterEstatisticasDoAluno(turmaId, alunoId, ano, bimestre)
      .then((dados) => ativo && setResultado(dados))
      .catch(() => ativo && setResultado({ erro: "Não foi possível carregar as questões do aluno." }));
    return () => {
      ativo = false;
    };
  }, [turmaId, alunoId, ano, bimestre]);

  const questoes = useMemo(() => resultado?.estatisticas?.questoesCriticas ?? [], [resultado]);
  const porCausa = useMemo(() => {
    const contagem = new Map<string, number>();
    for (const questao of questoes) contagem.set(questao.causaRaiz, (contagem.get(questao.causaRaiz) ?? 0) + 1);
    return [...contagem].sort((a, b) => b[1] - a[1]);
  }, [questoes]);

  // Agrupa por avaliação, mantendo a ordem (mais recente primeiro) que já vem do servidor.
  const grupos = useMemo(() => {
    const mapa = new Map<string, typeof questoes>();
    for (const questao of questoes) {
      if (causa && questao.causaRaiz !== causa) continue;
      mapa.set(questao.avaliacaoId, [...(mapa.get(questao.avaliacaoId) ?? []), questao]);
    }
    return [...mapa.values()];
  }, [questoes, causa]);

  const periodo = bimestre ? `${bimestre}º bimestre de ${ano}` : `ano letivo de ${ano}`;
  const voltar = `/dashboard/turmas/${encodeURIComponent(turmaId)}/alunos/${alunoId}?ano=${ano}&bimestre=${bimestre ?? "ano"}`;

  return (
    <DashboardChrome usuario={usuario}>
      <main className="relative z-10 mx-auto max-w-7xl">
        <Link href={voltar} className="mb-4 inline-flex items-center gap-2 font-sans text-sm font-bold text-[#4A6B85] hover:text-[#0A2E4A]">
          <ArrowLeft className="h-4 w-4" />
          {resultado?.aluno?.nome ?? "Aluno"}
        </Link>

        <header className="mb-6 flex items-start gap-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-[20px_25px_18px_23px] border-[3px] border-[#0A2E4A] bg-[#FFD3DB]">
            <ClipboardList className="h-7 w-7" />
          </span>
          <div>
            <h1 className="font-sans text-4xl font-extrabold tracking-tight">Questões para revisar</h1>
            <p className="mt-1 text-sm font-semibold text-[#4A6B85]">
              {resultado?.aluno ? `${resultado.aluno.nome} · ${periodo}` : periodo}. Clique em uma questão para vê-la completa.
            </p>
          </div>
        </header>

        {resultado?.erro ? (
          <p role="alert" className="rounded-[20px] border-2 border-[#0A2E4A] bg-[#FFE3E3] px-4 py-3 text-sm font-bold text-[#8A1F1F]">
            {resultado.erro}
          </p>
        ) : !resultado ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, indice) => <div key={indice} className="h-44 animate-pulse rounded-[20px] bg-white" />)}
          </div>
        ) : questoes.length === 0 ? (
          <p className="rounded-[24px] bg-[#D1F2D9]/60 p-6 text-sm font-semibold">Não há respostas incorretas neste período.</p>
        ) : (
          <>
            <div role="group" aria-label="Filtrar por pré-requisito" className="mb-6 flex flex-wrap gap-2">
              {[[null, questoes.length] as const, ...porCausa].map(([nome, total]) => (
                <button
                  key={nome ?? "todas"}
                  type="button"
                  aria-pressed={causa === nome}
                  onClick={() => {
                    setCausa(nome);
                    setAvaliacoesVisiveis(AVALIACOES_POR_VEZ);
                  }}
                  className={`rounded-full border-2 border-[#0A2E4A] px-4 py-1.5 text-sm font-extrabold shadow-[0_2px_0_0_#0A2E4A] transition active:translate-y-0.5 ${causa === nome ? "bg-[#FFC53D]" : "bg-white hover:bg-[#F6FBFF]"}`}
                >
                  {nome ?? "Todas"} <span className="text-[#4A6B85]">{total}</span>
                </button>
              ))}
            </div>

            <div className="space-y-8">
              {grupos.slice(0, avaliacoesVisiveis).map((grupo) => {
                const aberta = abertas.has(grupo[0].avaliacaoId);
                return (
                <section key={grupo[0].avaliacaoId}>
                  <h2 className="mb-3 font-sans text-lg font-extrabold">
                    Avaliação de {new Date(grupo[0].criadoEm).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}
                    <span className="ml-2 text-sm text-[#4A6B85]">{grupo.length} {grupo.length === 1 ? "campo" : "campos"} com erro</span>
                  </h2>
                  <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {(aberta ? grupo : grupo.slice(0, QUESTOES_POR_AVALIACAO)).map((questao, indice) => (
                      <li key={`${questao.campoId}-${indice}`}>
                        <CartaoQuestaoRevisar questao={questao} turmaId={turmaId} alunoId={alunoId} />
                      </li>
                    ))}
                  </ul>
                  {grupo.length > QUESTOES_POR_AVALIACAO && (
                    <button
                      type="button"
                      aria-expanded={aberta}
                      onClick={() =>
                        setAbertas((atual) => {
                          const proximo = new Set(atual);
                          if (aberta) proximo.delete(grupo[0].avaliacaoId);
                          else proximo.add(grupo[0].avaliacaoId);
                          return proximo;
                        })
                      }
                      className={BOTAO_VER_MAIS}
                    >
                      {aberta ? "Ver menos" : `Ver mais ${grupo.length - QUESTOES_POR_AVALIACAO} desta avaliação`}
                    </button>
                  )}
                </section>
                );
              })}
            </div>
            {grupos.length > avaliacoesVisiveis && (
              <button
                type="button"
                onClick={() => setAvaliacoesVisiveis((atual) => atual + AVALIACOES_POR_VEZ)}
                className={`${BOTAO_VER_MAIS} mt-8 bg-[#FFC53D] hover:bg-[#FFC53D] hover:brightness-105`}
              >
                Ver mais avaliações ({grupos.length - avaliacoesVisiveis})
              </button>
            )}
          </>
        )}
      </main>
    </DashboardChrome>
  );
}
