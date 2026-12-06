'use client';

import { useState, useEffect, useRef } from 'react';
import {
  X,
  Users,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Clock,
  Sparkles,
  Target,
  LifeBuoy,
  ChevronRight,
} from 'lucide-react';
import {
  obterDadosConsolidadosParaAnalise,
} from '@/app/actions/avaliacoes';
import type { AnaliseAluno, RelatorioConsolidado } from '@/src/lib/relatorioAvaliacao';
import type { Confianca } from '@/src/lib/diagnosticoAdaptativo';

type PainelProps = {
  avaliacaoId: string;
  onFechar: () => void;
};

// Faixas de desempenho: sempre cor + ícone + texto, nunca só cor
function faixaDesempenho(pct: number) {
  if (pct >= 70) return { rotulo: 'Bom desempenho', cor: '#1E8449', Icone: CheckCircle2 };
  if (pct >= 50) return { rotulo: 'Em desenvolvimento', cor: '#9A6200', Icone: AlertTriangle };
  return { rotulo: 'Precisa de apoio', cor: '#C0392B', Icone: LifeBuoy };
}

const ROTULO_CONFIANCA: Record<Confianca, string> = {
  alta: 'confiança alta',
  media: 'confiança média',
  baixa: 'confiança baixa',
};

function iniciais(nome: string) {
  return nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('');
}

function BarraAcerto({ pct, cor }: { pct: number; cor: string }) {
  return (
    <span className="block h-2.5 rounded-full bg-[#0A2E4A]/10">
      <span className="block h-2.5 rounded-full" style={{ width: `${pct}%`, backgroundColor: cor }} />
    </span>
  );
}

/** Pop-up com o desempenho de um aluno nesta avaliação. */
function PopupAluno({ item, onFechar }: { item: AnaliseAluno; onFechar: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const faixa = faixaDesempenho(item.porcentagemAcerto);

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      onClose={onFechar}
      onClick={(e) => e.target === dialogRef.current && dialogRef.current?.close()}
      aria-labelledby="popup-aluno-titulo"
      className="m-auto max-h-[88vh] w-[94vw] max-w-2xl overflow-y-auto rounded-[28px] border-[3px] border-[#0A2E4A] bg-white p-0 text-[#0A2E4A] shadow-[0_10px_0_0_#0A2E4A] backdrop:bg-[#EBF5FF]/70 backdrop:backdrop-blur-[2px]"
    >
      <div className="sticky top-0 z-10 flex items-center gap-3 border-b-2 border-[#0A2E4A]/10 bg-white px-5 py-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-[#0A2E4A] bg-[#BFE3F7] text-sm font-extrabold">
          {iniciais(item.aluno.nome)}
        </span>
        <div className="min-w-0 flex-1">
          <h3 id="popup-aluno-titulo" className="truncate text-lg font-extrabold">{item.aluno.nome}</h3>
          <p className="flex items-center gap-1 text-xs font-semibold text-[#4A6B85]">
            <Clock className="h-3 w-3" />
            Matrícula {item.aluno.matricula} · enviado em {new Date(item.enviadoEm).toLocaleString('pt-BR')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Fechar"
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-[#0A2E4A] bg-[#FFE3E3] transition hover:bg-[#FFC53D]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-4 p-5 text-xs">
        <div className="rounded-[20px] border-2 border-[#0A2E4A] bg-[#F4FAFF] p-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <p className="text-4xl font-extrabold tabular-nums">{item.porcentagemAcerto}%</p>
            <p className="text-sm font-extrabold">
              {item.totalAcertos} de {item.totalCampos} etapas certas
            </p>
          </div>
          <p className="mb-2 mt-1 inline-flex items-center gap-1 font-extrabold" style={{ color: faixa.cor }}>
            <faixa.Icone className="h-4 w-4" />
            {faixa.rotulo}
          </p>
          <BarraAcerto pct={item.porcentagemAcerto} cor={faixa.cor} />
        </div>

        {item.lacunasIdentificadas.length > 0 && (
          <div>
            <p className="mb-1.5 font-extrabold text-[#4A6B85]">Dificuldades confirmadas</p>
            <div className="flex flex-wrap gap-1.5">
              {item.lacunasIdentificadas.map((l) => (
                <span key={l} className="rounded-full border border-[#0A2E4A]/20 bg-[#FDEDEC] px-2.5 py-0.5 font-bold">
                  {l}
                </span>
              ))}
            </div>
          </div>
        )}

        {(item.suspeitas ?? []).length > 0 && (
          <div>
            <p className="mb-1.5 font-extrabold text-[#4A6B85]">Suspeitas (ainda sem evidência forte)</p>
            <div className="flex flex-wrap gap-1.5">
              {item.suspeitas.map((l) => (
                <span key={l} className="rounded-full border border-dashed border-[#0A2E4A]/40 bg-white px-2.5 py-0.5 font-bold text-[#4A6B85]">
                  {l}
                </span>
              ))}
            </div>
          </div>
        )}

        {item.diagnostico.map((q) => (
          <div key={q.questaoIndex} className="rounded-xl border border-[#0A2E4A]/15 bg-[#F9FBFC] p-3">
            <p className="mb-2 font-extrabold text-[#14507F]">
              Questão {q.questaoIndex}: {q.enunciado}
            </p>
            <ul className="space-y-1.5">
              {q.campos.map((campo) => (
                <li
                  key={campo.campoId}
                  className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border px-2.5 py-2 ${
                    campo.correto ? 'border-[#27AE60]/40 bg-[#E8F8F5]' : 'border-[#E74C3C]/40 bg-[#FDEDEC]'
                  }`}
                >
                  {campo.correto ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1E8449]" aria-label="Correto" />
                  ) : (
                    <XCircle className="h-4 w-4 shrink-0 text-[#C0392B]" aria-label="Incorreto" />
                  )}
                  <span className="font-bold">{campo.label}</span>
                  <span className="text-[#4A6B85]">
                    Respondeu{' '}
                    <strong className="text-[#0A2E4A]">
                      {campo.respostaAluno !== null && String(campo.respostaAluno).trim() !== ''
                        ? String(campo.respostaAluno)
                        : '(em branco)'}
                    </strong>
                  </span>
                  {!campo.correto && (
                    <span className="text-[#4A6B85]">
                      Certo: <strong className="text-[#0A2E4A]">{String(campo.respostaEsperada)}</strong>
                    </span>
                  )}
                  {!campo.correto && campo.erroProvavelSeIncorreto && (
                    <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-white px-2 py-0.5 font-bold text-[#C0392B]">
                      {campo.erroProvavelSeIncorreto}
                      {campo.confianca && (
                        <span className="font-semibold text-[#4A6B85]">· {ROTULO_CONFIANCA[campo.confianca]}</span>
                      )}
                    </span>
                  )}
                  {!campo.correto && (campo.observada || campo.origemSuspeita) && (
                    <span className="w-full text-[11px] font-semibold text-[#4A6B85]">
                      {campo.observada
                        ? `Apareceu como ${campo.observada}; a origem é a lacuna mais básica.`
                        : `Possível origem mais básica: ${campo.origemSuspeita} (suspeita).`}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </dialog>
  );
}

export default function PainelRespostasProfessor({ avaliacaoId, onFechar }: PainelProps) {
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [relatorio, setRelatorio] = useState<RelatorioConsolidado | null>(null);
  const [alunoAberto, setAlunoAberto] = useState<AnaliseAluno | null>(null);

  useEffect(() => {
    async function carregar() {
      setCarregando(true);
      setErro('');
      try {
        const res = await obterDadosConsolidadosParaAnalise(avaliacaoId);
        if (res.erro) {
          setErro(res.erro);
        } else if (res.relatorio) {
          setRelatorio(res.relatorio);
        }
      } catch {
        setErro('Erro ao carregar respostas.');
      } finally {
        setCarregando(false);
      }
    }

    carregar();
  }, [avaliacaoId]);

  const alunos = relatorio?.alunos ?? [];
  const mediaAcerto = alunos.length
    ? Math.round(alunos.reduce((soma, a) => soma + a.porcentagemAcerto, 0) / alunos.length)
    : 0;
  const precisamApoio = alunos.filter((a) => a.porcentagemAcerto < 50).length;
  const lacunas = Object.entries(relatorio?.lacunasGeraisTurma ?? {}).sort((a, b) => b[1] - a[1]);
  const maiorLacuna = lacunas[0]?.[1] ?? 1;
  const suspeitas = Object.entries(relatorio?.suspeitasGeraisTurma ?? {}).sort((a, b) => b[1] - a[1]);

  return (
    <div className="rounded-[40px_34px_42px_36px] border-[3px] border-[#0A2E4A] bg-white p-6 font-sans text-[#0A2E4A] shadow-[0_8px_0_0_#0A2E4A] sm:p-8">
      <button
        type="button"
        onClick={onFechar}
        className="mb-5 inline-flex cursor-pointer items-center gap-2 rounded-full border-2 border-[#0A2E4A] bg-[#FFC53D] px-4 py-2 text-xs font-extrabold shadow-[0_3px_0_0_#0A2E4A] transition hover:brightness-105 active:translate-y-0.5"
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar para avaliações
      </button>

      <div className="mb-5">
        <h2 className="text-2xl font-extrabold">Respostas da Avaliação #{avaliacaoId.slice(0, 8)}</h2>
        <p className="text-xs font-semibold text-[#4A6B85]">
          Veja como a turma foi e onde ela mais errou. Clique num aluno para ver o desempenho dele.
        </p>
      </div>

      {carregando ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#0A2E4A] border-t-[#2496ED]" />
          <p className="mt-3 text-base font-bold text-[#4A6B85]">Carregando respostas...</p>
        </div>
      ) : erro ? (
        <div className="rounded-2xl border-2 border-[#0A2E4A] bg-[#FFE3E3] p-6 text-center text-sm font-bold text-[#8A1F1F]">
          {erro}
        </div>
      ) : !relatorio || relatorio.totalRespondentes === 0 ? (
        <div className="rounded-[28px] border-2 border-dashed border-[#0A2E4A]/40 bg-[#F4FAFF] p-12 text-center">
          <Users className="mx-auto mb-3 h-12 w-12 text-[#4A6B85]" />
          <h3 className="text-xl font-extrabold">Nenhuma resposta registrada ainda</h3>
          <p className="mt-1 text-sm font-semibold text-[#4A6B85]">
            Assim que os alunos enviarem suas resoluções, o diagnóstico e respostas aparecerão aqui.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Resumo da turma */}
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { titulo: 'Responderam', valor: String(relatorio.totalRespondentes), Icone: Users, fundo: '#EBF5FF' },
              { titulo: 'Média de acerto', valor: `${mediaAcerto}%`, Icone: Target, fundo: '#E8F8F5' },
              { titulo: 'Precisam de apoio', valor: String(precisamApoio), Icone: LifeBuoy, fundo: '#FDEDEC' },
            ].map(({ titulo, valor, Icone, fundo }) => (
              <div
                key={titulo}
                className="rounded-[22px] border-2 border-[#0A2E4A] p-4 shadow-[0_4px_0_0_#0A2E4A]"
                style={{ backgroundColor: fundo }}
              >
                <p className="flex items-center gap-1.5 text-xs font-extrabold text-[#4A6B85]">
                  <Icone className="h-4 w-4" />
                  {titulo}
                </p>
                <p className="mt-1 text-3xl font-extrabold">{valor}</p>
              </div>
            ))}
          </div>

          {/* Onde a turma mais errou */}
          {lacunas.length > 0 && (
            <div className="rounded-[22px] border-2 border-[#0A2E4A] bg-[#FFF8E7] p-4 shadow-[0_4px_0_0_#0A2E4A]">
              <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-[#9A6200]">
                <Sparkles className="h-4 w-4" />
                Dificuldades confirmadas na turma
              </h4>
              <ul className="mt-3 space-y-2">
                {lacunas.map(([lacuna, total]) => (
                  <li
                    key={lacuna}
                    title={`${lacuna}: ${total} erro(s)`}
                    className="grid grid-cols-[minmax(0,11rem)_1fr_auto] items-center gap-3 text-xs font-bold"
                  >
                    <span className="truncate">{lacuna}</span>
                    <span className="h-3 rounded-full bg-[#0A2E4A]/10">
                      <span
                        className="block h-3 rounded-full bg-[#E67E22]"
                        style={{ width: `${Math.max(4, (total / maiorLacuna) * 100)}%` }}
                      />
                    </span>
                    <span className="tabular-nums text-[#4A6B85]">{total} erro(s)</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Suspeitas: indícios de confiança média, separados das dificuldades confirmadas */}
          {suspeitas.length > 0 && (
            <div className="rounded-[22px] border-2 border-dashed border-[#0A2E4A]/40 bg-[#F4FAFF] p-4">
              <h4 className="text-sm font-extrabold text-[#14507F]">Suspeitas (ainda sem evidência forte)</h4>
              <p className="text-xs font-semibold text-[#4A6B85]">
                Indícios que o diagnóstico não conseguiu confirmar. Vale observar, mas não são dificuldades confirmadas.
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {suspeitas.map(([s, total]) => (
                  <span key={s} className="rounded-full border border-dashed border-[#0A2E4A]/40 bg-white px-2.5 py-0.5 text-xs font-bold">
                    {s} · {total} aluno(s)
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Alunos: clique abre o pop-up */}
          <div className="grid gap-3 sm:grid-cols-2">
            {alunos.map((item) => {
              const faixa = faixaDesempenho(item.porcentagemAcerto);
              return (
                <button
                  key={item.aluno.id}
                  type="button"
                  onClick={() => setAlunoAberto(item)}
                  className="flex cursor-pointer items-center gap-3 rounded-[22px] border-2 border-[#0A2E4A] bg-white p-4 text-left shadow-[0_4px_0_0_#0A2E4A] transition hover:-translate-y-0.5 hover:bg-[#F4FAFF] active:translate-y-0.5"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-[#0A2E4A] bg-[#BFE3F7] text-sm font-extrabold">
                    {iniciais(item.aluno.nome)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-extrabold">{item.aluno.nome}</span>
                    <span className="mb-1 mt-0.5 flex items-center justify-between gap-2 text-xs font-extrabold">
                      <span className="inline-flex items-center gap-1" style={{ color: faixa.cor }}>
                        <faixa.Icone className="h-3.5 w-3.5" />
                        {faixa.rotulo}
                      </span>
                      <span className="tabular-nums">{item.porcentagemAcerto}%</span>
                    </span>
                    <BarraAcerto pct={item.porcentagemAcerto} cor={faixa.cor} />
                  </span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-[#4A6B85]" aria-hidden />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {alunoAberto && <PopupAluno item={alunoAberto} onFechar={() => setAlunoAberto(null)} />}
    </div>
  );
}
