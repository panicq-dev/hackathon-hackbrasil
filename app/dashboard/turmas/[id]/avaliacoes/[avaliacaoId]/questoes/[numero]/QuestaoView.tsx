import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, Users, XCircle } from "lucide-react";
import type { ResultadoQuestaoDetalhada } from "@/app/actions/alunos";
import DashboardChrome from "@/src/componentes/DashboardChrome";
import { CAUSA_GERAL } from "@/src/lib/estatisticasAluno";
import { linkQuestao } from "@/src/lib/rotasQuestao";
import type { UsuarioSessao } from "@/src/lib/session";

type Props = {
  usuario: UsuarioSessao;
  turmaId: string;
  avaliacaoId: string;
  alunoId: number | null;
  resultado: ResultadoQuestaoDetalhada;
};

const CARTAO = "rounded-[28px] border-[3px] border-[#0A2E4A] bg-white p-5 shadow-[0_5px_0_0_#0A2E4A]";

function textoResposta(valor: string | number | null | undefined): string {
  return valor === null || valor === undefined || String(valor).trim() === "" ? "Em branco" : String(valor);
}

export default function QuestaoView({ usuario, turmaId, avaliacaoId, alunoId, resultado }: Props) {
  const voltar = alunoId
    ? { href: `/dashboard/turmas/${encodeURIComponent(turmaId)}/alunos/${alunoId}`, rotulo: resultado.aluno?.nome ?? "Aluno" }
    : { href: `/dashboard/turmas/${encodeURIComponent(turmaId)}`, rotulo: resultado.turma?.nome ?? "Turma" };

  const questao = resultado.questao;
  const navegar = (n: number) => linkQuestao(turmaId, avaliacaoId, n, alunoId ?? undefined);

  return (
    <DashboardChrome usuario={usuario}>
      <main className="relative z-10 mx-auto max-w-6xl">
        <Link href={voltar.href} className="mb-4 inline-flex items-center gap-2 font-sans text-sm font-bold text-[#4A6B85] hover:text-[#0A2E4A]">
          <ArrowLeft className="h-4 w-4" />
          {voltar.rotulo}
        </Link>

        {!questao ? (
          <p role="alert" className="rounded-[20px] border-2 border-[#0A2E4A] bg-[#FFE3E3] px-4 py-3 text-sm font-bold text-[#8A1F1F]">
            {resultado.erro ?? "Não foi possível carregar a questão."}
          </p>
        ) : (
          <>
            <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-sm font-extrabold text-[#4A6B85]">
                  Avaliação de {new Date(questao.criadoEm).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })} · {resultado.turma?.nome}
                </p>
                <h1 className="font-sans text-4xl font-extrabold tracking-tight">
                  Questão {questao.numeroQuestao}
                  <span className="text-2xl text-[#4A6B85]"> de {questao.totalQuestoes}</span>
                </h1>
              </div>
              <nav aria-label="Outras questões da avaliação" className="flex gap-2">
                {questao.numeroQuestao > 1 && (
                  <Link href={navegar(questao.numeroQuestao - 1)} className="inline-flex items-center gap-2 rounded-[14px] border-2 border-[#0A2E4A] bg-white px-4 py-2 text-sm font-extrabold shadow-[0_2px_0_0_#0A2E4A] hover:bg-[#F6FBFF]">
                    <ArrowLeft className="h-4 w-4" /> Anterior
                  </Link>
                )}
                {questao.numeroQuestao < questao.totalQuestoes && (
                  <Link href={navegar(questao.numeroQuestao + 1)} className="inline-flex items-center gap-2 rounded-[14px] border-2 border-[#0A2E4A] bg-[#FFC53D] px-4 py-2 text-sm font-extrabold shadow-[0_2px_0_0_#0A2E4A] hover:brightness-105">
                    Próxima <ArrowRight className="h-4 w-4" />
                  </Link>
                )}
              </nav>
            </header>

            <section className={`${CARTAO} mb-6`}>
              <h2 className="mb-2 text-sm font-extrabold uppercase text-[#4A6B85]">Enunciado</h2>
              <p className="whitespace-pre-line text-lg font-bold leading-relaxed">{questao.enunciado}</p>
              {resultado.aluno && (
                <p className={`mt-4 inline-flex rounded-full border-2 border-[#0A2E4A] px-3 py-1 text-sm font-extrabold ${questao.alunoRespondeu ? "bg-[#EBF5FF]" : "bg-[#FFEFC2]"}`}>
                  {questao.alunoRespondeu ? `Respostas de ${resultado.aluno.nome}` : `${resultado.aluno.nome} não entregou esta avaliação`}
                </p>
              )}
            </section>

            <h2 className="mb-3 font-sans text-xl font-extrabold">Campos de resposta</h2>
            <ul className="grid gap-5 md:grid-cols-2">
              {questao.campos.map((campo) => (
                <li key={campo.id} className={CARTAO}>
                  <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                    <h3 className="font-sans text-lg font-extrabold">{campo.label}</h3>
                    {campo.causaRaiz !== CAUSA_GERAL && (
                      <span className="rounded-full border border-[#0A2E4A] bg-[#FFE3E3] px-2.5 py-0.5 text-xs font-extrabold">{campo.causaRaiz}</span>
                    )}
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="rounded-2xl bg-[#D1F2D9]/70 p-3">
                      <p className="text-xs font-extrabold text-[#4A6B85]">Resposta esperada</p>
                      <p className="break-all font-sans text-lg font-extrabold">{String(campo.respostaEsperada)}</p>
                    </div>
                    {campo.acertouAluno !== undefined && (
                      <div className={`rounded-2xl p-3 ${campo.acertouAluno ? "bg-[#D1F2D9]" : "bg-[#FFE3E3]"}`}>
                        <p className="flex items-center gap-1 text-xs font-extrabold text-[#4A6B85]">
                          {campo.acertouAluno ? <CheckCircle2 className="h-3.5 w-3.5 text-[#0F5132]" /> : <XCircle className="h-3.5 w-3.5 text-[#8A1F1F]" />}
                          Resposta de {resultado.aluno?.nome.split(" ")[0]}
                        </p>
                        <p className="break-all font-sans text-lg font-extrabold">{textoResposta(campo.respostaAluno)}</p>
                      </div>
                    )}
                  </div>

                  <div className="mt-4">
                    <div className="mb-1 flex items-center justify-between text-sm font-bold">
                      <span className="flex items-center gap-1.5"><Users className="h-4 w-4" /> Acerto da turma</span>
                      <span>{campo.percentual === null ? "Sem respostas" : `${campo.percentual}% · ${campo.totalAcertos}/${campo.totalRespostas}`}</span>
                    </div>
                    <div className="h-3 overflow-hidden rounded-full bg-[#EBF5FF]">
                      <div className="h-full rounded-full bg-[#4ECDC4]" style={{ width: `${campo.percentual ?? 0}%` }} />
                    </div>
                  </div>

                  {campo.errosFrequentes.length > 0 && (
                    <div className="mt-4">
                      <p className="mb-2 text-xs font-extrabold text-[#4A6B85]">Respostas erradas mais comuns</p>
                      <ul className="flex flex-wrap gap-2">
                        {campo.errosFrequentes.map((erro) => (
                          <li key={erro.resposta} className="rounded-xl border border-[#0A2E4A]/20 bg-[#FFF6DF] px-3 py-1.5 text-sm font-bold">
                            <span className="break-all">{textoResposta(erro.resposta)}</span>
                            <span className="ml-2 text-[#4A6B85]">{erro.total}×</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </main>
    </DashboardChrome>
  );
}
