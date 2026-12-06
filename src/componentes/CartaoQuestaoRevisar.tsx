import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { CAUSA_GERAL, type QuestaoCriticaAluno } from "@/src/lib/estatisticasAluno";
import { linkQuestao } from "@/src/lib/rotasQuestao";

type Props = {
  questao: QuestaoCriticaAluno;
  turmaId: string;
  alunoId: number;
};

export default function CartaoQuestaoRevisar({ questao, turmaId, alunoId }: Props) {
  const emBranco = questao.respostaDada === null || String(questao.respostaDada).trim() === "";
  return (
    <Link
      href={linkQuestao(turmaId, questao.avaliacaoId, questao.numeroQuestao, alunoId)}
      className="group block h-full rounded-[20px] border-2 border-[#0A2E4A]/20 bg-[#FFF9ED] p-4 outline-none transition hover:border-[#0A2E4A] hover:shadow-[0_3px_0_0_#0A2E4A] focus-visible:ring-4 focus-visible:ring-[#1D63ED]/40"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
        <span>
          Avaliação {new Date(questao.criadoEm).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })} · Questão {questao.numeroQuestao}
        </span>
        {questao.causaRaiz !== CAUSA_GERAL && <span className="rounded-full bg-[#FFE3E3] px-2 py-1">{questao.causaRaiz}</span>}
      </div>
      <p className="mt-2 line-clamp-2 text-sm font-bold">{questao.enunciado}</p>
      <p className="mt-1 text-xs font-semibold text-[#4A6B85]">{questao.campoLabel}</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <p className="min-w-0 overflow-hidden rounded-xl bg-white p-2 text-xs">
          <span className="block font-extrabold text-[#4A6B85]">Resposta dada</span>
          <span className="block break-all font-bold">{emBranco ? "Em branco" : String(questao.respostaDada)}</span>
        </p>
        <p className="min-w-0 overflow-hidden rounded-xl bg-[#D1F2D9]/70 p-2 text-xs">
          <span className="block font-extrabold text-[#4A6B85]">Resposta esperada</span>
          <span className="block break-all font-bold">{String(questao.respostaEsperada)}</span>
        </p>
      </div>
      <p className="mt-3 flex items-center gap-1 text-xs font-extrabold text-[#14507F] group-hover:underline">
        Ver questão completa <ChevronRight className="h-3.5 w-3.5" />
      </p>
    </Link>
  );
}
