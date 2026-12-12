"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { AlertTriangle, PieChart, Target } from "lucide-react";
import type { DesempenhoTurma, HistoricoTurma } from "@/app/actions/turmas";
import { CAUSA_GERAL, type DificuldadesTurma } from "@/src/lib/estatisticasAluno";
import GraficosTurma from "@/src/componentes/GraficosTurma";
import MapaCalorTurma from "@/src/componentes/MapaCalorTurma";
import { linkQuestao } from "@/src/lib/rotasQuestao";
import CurriculoCausa from "@/src/componentes/CurriculoCausa";

type Props = {
  turmaId: string;
  desempenho: DesempenhoTurma | null;
  carregando: boolean;
  historico: HistoricoTurma | null;
  dificuldades: DificuldadesTurma | null;
  carregandoDificuldades: boolean;
  erroDificuldades: string;
};

const CARTAO = "rounded-[28px] border-[3px] border-[#0A2E4A] bg-white p-5 shadow-[0_5px_0_0_#0A2E4A]";
const ESQUELETO = "animate-pulse rounded-2xl bg-[#EBF5FF]";

const FAIXAS = [
  { chave: "consolidado", rotulo: "Acertos recorrentes", cor: "#4ECDC4" },
  { chave: "desenvolvimento", rotulo: "Prática em andamento", cor: "#FFC53D" },
  { chave: "apoio", rotulo: "Conteúdos para retomar", cor: "#FF8A65" },
  { chave: "sem-avaliacao", rotulo: "Sem respostas", cor: "#DCECF8" },
] as const;

function Titulo({ icone, children, detalhe }: { icone: ReactNode; children: ReactNode; detalhe?: ReactNode }) {
  return (
    <div className="mb-4">
      <div className="flex items-center gap-2">
        {icone}
        <h3 className="font-sans text-lg font-extrabold">{children}</h3>
      </div>
      {detalhe && <p className="mt-0.5 text-sm font-semibold text-[#4A6B85]">{detalhe}</p>}
    </div>
  );
}

function Anel({ percentual }: { percentual: number | null }) {
  const raio = 52;
  const volta = 2 * Math.PI * raio;
  return (
    <svg viewBox="0 0 128 128" className="h-36 w-36 shrink-0" role="img" aria-label={`Aproveitamento médio: ${percentual ?? "sem dados"}%`}>
      <circle cx="64" cy="64" r={raio} fill="none" stroke="#EBF5FF" strokeWidth="14" />
      {percentual !== null && (
        <circle
          cx="64" cy="64" r={raio} fill="none" stroke="#4ECDC4" strokeWidth="14" strokeLinecap="round"
          strokeDasharray={`${(volta * percentual) / 100} ${volta}`} transform="rotate(-90 64 64)"
        />
      )}
      <circle cx="64" cy="64" r={raio + 7} fill="none" stroke="#0A2E4A" strokeWidth="2.5" />
      <circle cx="64" cy="64" r={raio - 7} fill="none" stroke="#0A2E4A" strokeWidth="2.5" />
      <text x="64" y="70" textAnchor="middle" className="fill-[#0A2E4A] font-sans text-[26px] font-extrabold">
        {percentual === null ? "—" : `${percentual}%`}
      </text>
    </svg>
  );
}

function Resumo({ desempenho }: { desempenho: DesempenhoTurma }) {
  const total = desempenho.alunos.length;
  const contagem = (faixa: (typeof FAIXAS)[number]["chave"]) => desempenho.alunos.filter((aluno) => aluno.faixa === faixa).length;
  const entregas = desempenho.alunos.reduce((soma, aluno) => soma + aluno.totalRespondidas, 0);
  const taxaEntrega = desempenho.totalAvaliacoes > 0 && total > 0
    ? `${Math.round((entregas / (desempenho.totalAvaliacoes * total)) * 100)}%`
    : "—";

  return (
    <>
      <Titulo icone={<PieChart className="h-5 w-5" />} detalhe={`Ano letivo ${desempenho.ano}`}>
        Resumo da turma
      </Titulo>
      <div className="flex items-center gap-5">
        <div className="text-center">
          <Anel percentual={desempenho.mediaTurma} />
          <p className="text-sm font-bold text-[#4A6B85]">Aproveitamento médio</p>
        </div>
        <dl className="space-y-4">
          <div>
            <dd className="font-sans text-3xl font-extrabold leading-none">{taxaEntrega}</dd>
            <dt className="text-sm font-bold text-[#4A6B85]">Taxa de entrega</dt>
          </div>
          <div>
            <dd className="font-sans text-3xl font-extrabold leading-none">{desempenho.totalAvaliacoes}</dd>
            <dt className="text-sm font-bold text-[#4A6B85]">Avaliações no ano</dt>
          </div>
        </dl>
      </div>

      <div className="mt-5">
        <div className="flex h-5 overflow-hidden rounded-full border-2 border-[#0A2E4A]" role="img"
          aria-label={FAIXAS.map((faixa) => `${faixa.rotulo}: ${contagem(faixa.chave)}`).join(", ")}>
          {total > 0 && FAIXAS.map((faixa) => (
            <span key={faixa.chave} style={{ width: `${(contagem(faixa.chave) / total) * 100}%`, backgroundColor: faixa.cor }} />
          ))}
        </div>
        <ul className="mt-3 space-y-1.5 text-sm font-bold">
          {FAIXAS.map((faixa) => (
            <li key={faixa.chave} className="flex items-center gap-2">
              <span className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-[#0A2E4A]" style={{ backgroundColor: faixa.cor }} />
              <span className="truncate">{faixa.rotulo}</span>
              <span className="ml-auto font-extrabold">{contagem(faixa.chave)}</span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

export default function PainelDesempenhoTurma({
  turmaId,
  desempenho,
  carregando,
  historico,
  dificuldades,
  carregandoDificuldades,
  erroDificuldades,
}: Props) {
  // "Conceito geral" é o rótulo de campo sem pré-requisito mapeado: não orienta a retomada.
  const causas = dificuldades?.causasRaiz.filter((causa) => causa.causaRaiz !== CAUSA_GERAL) ?? [];

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        <div className={`${CARTAO} lg:col-span-4`}>
          {carregando || !desempenho ? <div className={`${ESQUELETO} h-72`} /> : <Resumo desempenho={desempenho} />}
        </div>
        <div className={`${CARTAO} lg:col-span-8`}>
          {historico ? <GraficosTurma historico={historico} /> : <div className={`${ESQUELETO} h-72`} />}
        </div>
      </div>

      {erroDificuldades ? (
        <p role="alert" className="rounded-2xl border-2 border-[#0A2E4A] bg-[#FFE3E3] p-4 text-sm font-bold text-[#8A1F1F]">
          {erroDificuldades}
        </p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className={`${CARTAO} lg:col-span-8`}>
            {carregandoDificuldades || !dificuldades || !desempenho ? (
              <div className={`${ESQUELETO} h-96`} />
            ) : (
              <MapaCalorTurma mapa={dificuldades.mapaHabilidades} turmaId={turmaId} ano={desempenho.ano} />
            )}
          </div>

          <div className={`${CARTAO} flex flex-col lg:col-span-4`}>
            <Titulo icone={<Target className="h-5 w-5" />} detalhe="Pré-requisitos com mais erros">
              Onde a turma mais erra
            </Titulo>
            {carregandoDificuldades ? (
              <div className={`${ESQUELETO} h-40`} />
            ) : causas.length === 0 ? (
              <p className="py-4 text-sm font-semibold text-[#4A6B85]">Nenhuma dificuldade recorrente identificada.</p>
            ) : (
              <ul className="space-y-3">
                {causas.slice(0, 5).map((causa) => (
                  <li key={causa.causaRaiz}>
                    <div className="mb-1 flex justify-between gap-2 text-sm font-bold">
                      <span className="truncate" title={causa.causaRaiz}>{causa.causaRaiz}</span>
                      <span className="shrink-0">{causa.totalErros}</span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-[#EBF5FF]">
                      <div className="h-full rounded-full bg-[#FF8A65]" style={{ width: `${(causa.totalErros / causas[0].totalErros) * 100}%` }} />
                    </div>
                    <CurriculoCausa habilidadesBncc={causa.habilidadesBncc} preRequisitos={causa.preRequisitos} />
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-5 border-t-2 border-[#0A2E4A]/10 pt-4">
              <div className="mb-2 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4" />
                <h4 className="font-sans font-extrabold">Questões críticas</h4>
              </div>
              {!carregandoDificuldades && !dificuldades?.questoesCriticas.length ? (
                <p className="text-sm font-semibold text-[#4A6B85]">Sem questões com erros neste ano.</p>
              ) : (
                <ul className="space-y-2">
                  {(dificuldades?.questoesCriticas ?? []).slice(0, 3).map((questao) => (
                    <li key={`${questao.avaliacaoId}-${questao.numeroQuestao}`}>
                      <Link
                        href={linkQuestao(turmaId, questao.avaliacaoId, questao.numeroQuestao)}
                        className="flex items-center gap-3 rounded-xl border-2 border-transparent bg-[#FFF6DF] px-3 py-2 outline-none transition hover:border-[#0A2E4A] focus-visible:ring-4 focus-visible:ring-[#1D63ED]/40"
                      >
                        <span className="font-sans text-lg font-extrabold text-[#8A1F1F]">{questao.percentualErros}%</span>
                        <p className="line-clamp-2 text-sm font-semibold leading-snug" title={questao.enunciado}>{questao.enunciado}</p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
