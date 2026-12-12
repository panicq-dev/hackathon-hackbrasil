"use client";

import { useMemo, useState } from "react";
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
  outra,
  abaixoNoEmpate = false,
}: {
  valores: (number | undefined)[];
  x: (i: number) => number;
  cor: string;
  rotulo: string;
  outra?: (number | undefined)[]; // linha comparada: o rótulo vai para o lado oposto a ela
  abaixoNoEmpate?: boolean;
}) {
  const pontos = valores.flatMap((v, i) =>
    v === undefined ? [] : [[x(i), y(v), v, (outra?.[i] ?? -1) > v || (abaixoNoEmpate && outra?.[i] === v)] as const]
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
      {pontos.map(([px, py, v, abaixo]) => (
        <g key={px}>
          <circle cx={px} cy={py} r={6} fill={cor} stroke="#0A2E4A" strokeWidth={2.5}>
            <title>{`${rotulo}: ${v}%`}</title>
          </circle>
          <text
            x={px}
            y={abaixo ? py + 22 : py - 12}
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
  const [alunoId, setAlunoId] = useState<number | null>(null);
  const comRespostas = historico.alunos.filter((aluno) => aluno.avaliacoes.length > 0);
  const alunoSelecionado = historico.alunos.find((aluno) => aluno.id === alunoId) ?? null;

  const turma = useMemo(
    () => aproveitamentoPorPeriodo(historico.alunos.flatMap((aluno) => aluno.avaliacoes)),
    [historico]
  );
  const periodos = [...turma.keys()].slice(-MAXIMO_PERIODOS);
  const aluno = alunoSelecionado ? aproveitamentoPorPeriodo(alunoSelecionado.avaliacoes) : null;
  const valoresTurma = periodos.map((chave) => turma.get(chave));
  const valoresAluno = aluno ? periodos.map((chave) => aluno.get(chave)) : undefined;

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
        <label className="rounded-[14px] border-2 border-[#0A2E4A] bg-[#EBF5FF] px-3 py-2 shadow-[0_2px_0_0_#0A2E4A]">
          <span className="sr-only">Comparar aluno</span>
          <select
            aria-label="Comparar aluno"
            value={alunoId ?? ""}
            onChange={(event) => setAlunoId(event.target.value ? Number(event.target.value) : null)}
            className="max-w-[200px] cursor-pointer bg-transparent text-sm font-extrabold outline-none"
          >
            <option value="">Comparar com um aluno</option>
            {comRespostas.map((item) => (
              <option key={item.id} value={item.id}>
                {item.nome}
              </option>
            ))}
          </select>
        </label>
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
            <Linha valores={valoresTurma} outra={valoresAluno} x={x} cor="#4ECDC4" rotulo="Turma" />
            {valoresAluno && alunoSelecionado && (
              <Linha valores={valoresAluno} outra={valoresTurma} x={x} cor="#FF8A65" rotulo={alunoSelecionado.nome} abaixoNoEmpate />
            )}
          </svg>
          <ul className="mt-2 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm font-bold text-[#0A2E4A]">
            <li className="flex items-center gap-2">
              <span className="h-2 w-7 rounded-full bg-[#4ECDC4] ring-2 ring-[#0A2E4A]" /> Média da turma
            </li>
            {alunoSelecionado && (
              <li className="flex items-center gap-2">
                <span className="h-2 w-7 rounded-full bg-[#FF8A65] ring-2 ring-[#0A2E4A]" /> {alunoSelecionado.nome}
              </li>
            )}
            <li className="flex items-center gap-2">
              <span className="w-7 border-t-[3px] border-dashed border-[#FFC53D]" /> Meta ({META}%)
            </li>
          </ul>
        </>
      )}
    </section>
  );
}
