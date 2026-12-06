import Link from "next/link";
import { Grid3x3 } from "lucide-react";
import type { MapaHabilidades } from "@/src/lib/estatisticasAluno";

type Props = {
  mapa: MapaHabilidades;
  turmaId: string;
  ano: number;
};

// Escala do sistema: coral (retomar) → creme (em desenvolvimento) → turquesa (domínio).
const PARADAS: [number, [number, number, number]][] = [
  [0, [0xff, 0x8a, 0x65]],
  [50, [0xff, 0xef, 0xc2]],
  [100, [0x4e, 0xcd, 0xc4]],
];

export function corDoPercentual(percentual: number): string {
  const v = Math.min(100, Math.max(0, percentual));
  const i = v <= 50 ? 0 : 1;
  const [inicio, de] = PARADAS[i];
  const [fim, ate] = PARADAS[i + 1];
  const t = (v - inicio) / (fim - inicio);
  const [r, g, b] = de.map((c, k) => Math.round(c + (ate[k] - c) * t));
  return `rgb(${r}, ${g}, ${b})`;
}

export default function MapaCalorTurma({ mapa, turmaId, ano }: Props) {
  const cabecalho = (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
      <div>
        <div className="flex items-center gap-2">
          <Grid3x3 className="h-5 w-5" />
          <h3 className="font-sans text-lg font-extrabold">Habilidades × alunos</h3>
        </div>
        <p className="mt-0.5 text-sm font-semibold text-[#4A6B85]">
          {mapa.daSemana ? "Habilidades avaliadas nos últimos 7 dias" : "Habilidades das avaliações mais recentes"} · acertos de cada aluno em {ano}.
        </p>
      </div>
    </div>
  );

  if (mapa.habilidades.length === 0) {
    return (
      <>
        {cabecalho}
        <p className="py-8 text-center text-sm font-semibold text-[#4A6B85]">
          O mapa aparece quando os alunos entregarem avaliações.
        </p>
      </>
    );
  }

  return (
    <div className="flex h-full flex-col">
      {cabecalho}
      {/* rola dentro do cartão: a página não cresce com o número de alunos */}
      <div className="relative max-h-[360px] min-h-0 flex-1 overflow-auto">
        <table className="w-full table-fixed border-separate border-spacing-[3px]" style={{ minWidth: 150 + mapa.habilidades.length * 84 }}>
          <caption className="sr-only">Mapa de calor de habilidades por aluno</caption>
          <colgroup>
            <col className="w-[150px]" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 top-0 z-20 bg-white"><span className="sr-only">Aluno</span></th>
              {mapa.habilidades.map((habilidade) => (
                <th key={habilidade} scope="col" className="sticky top-0 z-10 bg-white px-1 pb-2 align-bottom text-xs font-extrabold leading-tight text-[#0A2E4A]">
                  <span className="line-clamp-2" title={habilidade}>{habilidade}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {mapa.alunos.map((aluno) => (
              <tr key={aluno.id}>
                <th scope="row" className="sticky left-0 z-10 truncate bg-white pr-3 text-right text-sm font-extrabold">
                  <Link
                    href={`/dashboard/turmas/${encodeURIComponent(turmaId)}/alunos/${aluno.id}?ano=${ano}&bimestre=ano`}
                    className="hover:underline"
                    title={aluno.nome}
                  >
                    {aluno.nome}
                  </Link>
                </th>
                {aluno.valores.map((valor, i) => {
                  const descricao = `${aluno.nome} • ${mapa.habilidades[i]}: ${valor === null ? "sem tentativas" : `${valor}% de acertos`}`;
                  return (
                    <td
                      key={mapa.habilidades[i]}
                      title={descricao}
                      className={`h-10 rounded-md ${valor === null ? "bg-[#F1F6FB]" : ""}`}
                      style={valor === null ? undefined : { backgroundColor: corDoPercentual(valor) }}
                    >
                      <span className="sr-only">{descricao}</span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="ml-auto mt-4 w-full sm:w-[calc(100%-150px)]">
        <div
          aria-hidden
          className="h-3 rounded-full"
          style={{ background: `linear-gradient(90deg, ${corDoPercentual(0)}, ${corDoPercentual(50)}, ${corDoPercentual(100)})` }}
        />
        <div className="mt-1.5 grid grid-cols-3 text-xs font-extrabold">
          <span>Conteúdo para retomar</span>
          <span className="text-center">Em desenvolvimento</span>
          <span className="text-right">Domina</span>
        </div>
      </div>
    </div>
  );
}
