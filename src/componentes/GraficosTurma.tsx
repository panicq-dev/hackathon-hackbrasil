"use client";

import { useMemo } from "react";
import { TrendingUp } from "lucide-react";
import type { HistoricoTurma } from "@/app/actions/turmas";
import { aproveitamentoPorPeriodo } from "@/src/lib/desempenho";

type Props = {
  historico: HistoricoTurma;
};

const MAXIMO_PERIODOS = 8;
const META = 80; // mesmo corte de "Acertos recorrentes" em obterFaixa
const L = 40, R = 620, T = 22, B = 200; // área de plotagem do SVG 640x250
const RECUO = 28; // afasta o primeiro e o último período dos eixos

const y = (v: number) => B - ((B - T) * v) / 100;

function Linha({
  valores,
  x,
  cor,
  rotulo,
}: {
  valores: (number | undefined)[];
  x: (i: number) => number;
  cor: string;
  rotulo: string;
}) {
  const pontos = valores.flatMap((v, i) =>
    v === undefined ? [] : [[x(i), y(v), v] as const]
  );
  if (pontos.length === 0) return null;
  return (
    <g>
      <polyline
        points={pontos.map(([px, py]) => `${px},${py}`).join(" ")}
        fill="none"
        stroke={cor}
        strokeWidth={4}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {pontos.map(([px, py, v]) => (
        <g key={px}>
          <circle cx={px} cy={py} r={6} fill={cor} stroke="#0A2E4A" strokeWidth={2.5}>
            <title>{`${rotulo}: ${v}%`}</title>
          </circle>
          <text
            x={px}
            y={py - 12}
            textAnchor="middle"
            className="fill-[#0A2E4A] text-[13px] font-extrabold"
          >
            {v}%
          </text>
        </g>
      ))}
    </g>
  );
}

export default function GraficosTurma({ historico }: Props) {
  const turma = useMemo(
    () => aproveitamentoPorPeriodo(historico.alunos.flatMap((aluno) => aluno.avaliacoes)),
    [historico]
  );
  const periodos = [...turma.keys()].slice(-MAXIMO_PERIODOS);
  const valoresTurma = periodos.map((chave) => turma.get(chave));
  const valores = periodos.map((chave) => turma.get(chave) as number);
  const ultimo = valores.at(-1) ?? 0;
  const variacao = valores.length > 1 ? ultimo - valores[valores.length - 2] : null;
  const melhor = valores.length ? Math.max(...valores) : 0;
  const chaveMelhor = periodos[valores.lastIndexOf(melhor)];
  const naMeta = valores.filter((v) => v >= META).length;
  const estatisticas = [
    {
      rotulo: "Último bimestre",
      valor: `${ultimo}%`,
      detalhe:
        variacao === null ? "primeiro registro" : `${variacao > 0 ? "+" : ""}${variacao} p.p. vs. anterior`,
    },
    { rotulo: "Melhor bimestre", valor: `${melhor}%`, detalhe: chaveMelhor ? `${chaveMelhor.split("-")[1]}º bim ${chaveMelhor.split("-")[0]}` : "" },
    { rotulo: "Bimestres na meta", valor: `${naMeta} de ${valores.length}`, detalhe: `meta de ${META}%` },
  ];

  const passo = periodos.length > 1 ? (R - L - 2 * RECUO) / (periodos.length - 1) : 0;
  const x = (i: number) => (periodos.length > 1 ? L + RECUO + passo * i : (L + R) / 2);

  return (
    <section className="flex h-full flex-col">
      <div className="mb-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            <h3 className="font-sans text-lg font-extrabold">Evolução por bimestre</h3>
          </div>
          <p className="mt-0.5 text-sm font-semibold text-[#4A6B85]">
            Aproveitamento da turma ao longo dos períodos letivos.
          </p>
        </div>
      </div>

      {periodos.length === 0 ? (
        <p className="grid flex-1 place-items-center py-10 text-center text-sm font-semibold text-[#4A6B85]">
          Ainda não há respostas registradas nesta turma.
        </p>
      ) : (
        <>
          <svg
            viewBox="0 0 640 250"
            className="w-full flex-1"
            role="img"
            aria-label={`Aproveitamento da turma por bimestre: ${periodos
              .map((chave) => `${chave.replace("-", ", ")}º bimestre ${turma.get(chave)}%`)
              .join("; ")}`}
          >
            {[0, 25, 50, 75, 100].map((v) => (
              <g key={v}>
                <line x1={L} x2={R} y1={y(v)} y2={y(v)} stroke={v === 0 ? "#0A2E4A" : "#DCECF8"} strokeWidth={v === 0 ? 3 : 1.5} />
                <text x={L - 8} y={y(v) + 4} textAnchor="end" className="fill-[#4A6B85] text-[12px] font-bold">
                  {v}%
                </text>
              </g>
            ))}
            <line x1={L} x2={L} y1={T} y2={B} stroke="#0A2E4A" strokeWidth={3} />
            <line x1={L} x2={R} y1={y(META)} y2={y(META)} stroke="#FFC53D" strokeWidth={3} strokeDasharray="8 6" />
            {periodos.map((chave, i) => {
              const [ano, bimestre] = chave.split("-");
              const inicioDoAno = i === 0 || !periodos[i - 1].startsWith(`${ano}-`);
              return (
                <g key={chave}>
                  {inicioDoAno && i > 0 && (
                    <line x1={x(i) - passo / 2} x2={x(i) - passo / 2} y1={T} y2={B + 44} stroke="#0A2E4A" strokeOpacity={0.15} strokeWidth={2} />
                  )}
                  <text x={x(i)} y={B + 20} textAnchor="middle" className="fill-[#0A2E4A] text-[13px] font-extrabold">
                    {bimestre}º bim
                  </text>
                  {inicioDoAno && (
                    <text x={x(i)} y={B + 40} textAnchor="middle" className="fill-[#4A6B85] text-[12px] font-bold">
                      {ano}
                    </text>
                  )}
                </g>
              );
            })}
            <Linha valores={valoresTurma} x={x} cor="#4ECDC4" rotulo="Turma" />
          </svg>
          <ul className="mt-2 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm font-bold text-[#0A2E4A]">
            <li className="flex items-center gap-2">
              <span className="h-2 w-7 rounded-full bg-[#4ECDC4] ring-2 ring-[#0A2E4A]" /> Média da turma
            </li>
            <li className="flex items-center gap-2">
              <span className="w-7 border-t-[3px] border-dashed border-[#FFC53D]" /> Meta ({META}%)
            </li>
          </ul>
          <dl className="mt-4 grid grid-cols-3 gap-3">
            {estatisticas.map((e) => (
              <div key={e.rotulo} className="rounded-[14px] border-2 border-[#0A2E4A] bg-[#EBF5FF] px-3 py-2 shadow-[0_2px_0_0_#0A2E4A]">
                <dt className="text-xs font-bold text-[#4A6B85]">{e.rotulo}</dt>
                <dd className="font-sans text-xl font-extrabold">{e.valor}</dd>
                <dd className="text-xs font-semibold text-[#4A6B85]">{e.detalhe}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </section>
  );
}
