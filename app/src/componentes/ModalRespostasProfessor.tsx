'use client';

import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import {
  X,
  Users,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  Sparkles,
  ChevronDown,
  Target,
  LifeBuoy,
} from 'lucide-react';
import {
  obterDadosConsolidadosParaAnalise,
  RelatorioConsolidado,
  AnaliseAluno,
} from '@/app/actions/avaliacoes';

type ModalProps = {
  avaliacaoId: string;
  onFechar: () => void;
};

// Faixas de desempenho: sempre cor + ícone + texto, nunca só cor
function faixaDesempenho(pct: number) {
  if (pct >= 70) return { rotulo: 'Bom desempenho', cor: '#1E8449', fundo: '#E8F8F5', Icone: CheckCircle2 };
  if (pct >= 50) return { rotulo: 'Em desenvolvimento', cor: '#9A6200', fundo: '#FFF8E7', Icone: AlertTriangle };
  return { rotulo: 'Precisa de apoio', cor: '#C0392B', fundo: '#FDEDEC', Icone: LifeBuoy };
}

function iniciais(nome: string) {
  return nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('');
}

export default function ModalRespostasProfessor({ avaliacaoId, onFechar }: ModalProps) {
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [relatorio, setRelatorio] = useState<RelatorioConsolidado | null>(null);
  const [alunoExpandido, setAlunoExpandido] = useState<number | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const modal = modalRef.current;
    if (modal) {
      modal.style.marginTop = `${window.scrollY - modal.offsetTop}px`;
    }
  }, []);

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

  return (
    <div
      ref={modalRef}
      className="relative z-50 min-h-screen bg-[#0A2E4A]/60 p-4 backdrop-blur-sm"
    >
      <div className="relative mx-auto my-4 flex w-full max-w-4xl flex-col rounded-[36px] border-[3px] border-[#0A2E4A] bg-white shadow-[0_12px_0_0_#0A2E4A]">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between border-b-2 border-[#0A2E4A]/15 px-6 py-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#0A2E4A] bg-[#FFC53D]">
                <Users className="h-4 w-4 text-[#0A2E4A]" />
              </span>
              <h2 className="font-sans text-2xl font-extrabold text-[#0A2E4A]">
                Respostas da Avaliação #{avaliacaoId.slice(0, 8)}
              </h2>
            </div>
            <p className="text-xs font-semibold text-[#4A6B85]">
              Veja como a turma foi, onde ela mais errou e o que cada aluno respondeu.
            </p>
          </div>

          <button
            type="button"
            onClick={onFechar}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border-2 border-[#0A2E4A] bg-[#FFE3E3] text-[#0A2E4A] transition hover:bg-[#FFC53D]"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Conteúdo */}
        <div className="p-6 font-sans text-[#0A2E4A]">
          {carregando ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#0A2E4A] border-t-[#2496ED]" />
              <p className="mt-3 font-sans text-base font-bold text-[#4A6B85]">
                Carregando respostas...
              </p>
            </div>
          ) : erro ? (
            <div className="rounded-2xl border-2 border-[#0A2E4A] bg-[#FFE3E3] p-6 text-center text-sm font-bold text-[#8A1F1F]">
              {erro}
            </div>
          ) : !relatorio || relatorio.totalRespondentes === 0 ? (
            <div className="rounded-[28px] border-2 border-dashed border-[#0A2E4A]/40 bg-[#F4FAFF] p-12 text-center">
              <Users className="mx-auto mb-3 h-12 w-12 text-[#4A6B85]" />
              <h3 className="font-sans text-xl font-extrabold">Nenhuma resposta registrada ainda</h3>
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
                  <h4 className="flex items-center gap-1.5 font-sans text-sm font-extrabold text-[#9A6200]">
                    <Sparkles className="h-4 w-4" />
                    Onde a turma mais errou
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

              {/* Alunos */}
              <div className="space-y-3">
                {alunos.map((item: AnaliseAluno) => {
                  const expandido = alunoExpandido === item.aluno.id;
                  const faixa = faixaDesempenho(item.porcentagemAcerto);

                  return (
                    <div
                      key={item.aluno.id}
                      className="rounded-[22px] border-2 border-[#0A2E4A] bg-white shadow-[0_4px_0_0_#0A2E4A]"
                    >
                      <button
                        type="button"
                        onClick={() => setAlunoExpandido(expandido ? null : item.aluno.id)}
                        aria-expanded={expandido}
                        className="flex w-full cursor-pointer flex-wrap items-center gap-4 p-4 text-left"
                      >
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-[#0A2E4A] bg-[#BFE3F7] text-sm font-extrabold">
                          {iniciais(item.aluno.nome)}
                        </span>

                        <div className="min-w-0 flex-1">
                          <p className="truncate text-base font-extrabold">{item.aluno.nome}</p>
                          <p className="flex items-center gap-1 text-xs font-semibold text-[#4A6B85]">
                            <Clock className="h-3 w-3" />
                            Matrícula {item.aluno.matricula} · enviado em{' '}
                            {new Date(item.enviadoEm).toLocaleString('pt-BR')}
                          </p>
                        </div>

                        <div className="w-full sm:w-56">
                          <div className="mb-1 flex items-center justify-between text-xs font-extrabold">
                            <span className="inline-flex items-center gap-1" style={{ color: faixa.cor }}>
                              <faixa.Icone className="h-3.5 w-3.5" />
                              {faixa.rotulo}
                            </span>
                            <span className="tabular-nums">
                              {item.totalAcertos}/{item.totalCampos} · {item.porcentagemAcerto}%
                            </span>
                          </div>
                          <span className="block h-2.5 rounded-full bg-[#0A2E4A]/10">
                            <span
                              className="block h-2.5 rounded-full"
                              style={{ width: `${item.porcentagemAcerto}%`, backgroundColor: faixa.cor }}
                            />
                          </span>
                        </div>

                        <ChevronDown
                          className={`h-5 w-5 shrink-0 transition ${expandido ? 'rotate-180' : ''}`}
                          aria-hidden
                        />
                      </button>

                      {item.lacunasIdentificadas.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 px-4 pb-4">
                          {item.lacunasIdentificadas.map((l) => (
                            <span
                              key={l}
                              className="rounded-full border border-[#0A2E4A]/20 bg-[#FDEDEC] px-2.5 py-0.5 text-xs font-bold text-[#0A2E4A]"
                            >
                              {l}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Respostas do aluno */}
                      {expandido && (
                        <div className="space-y-3 border-t-2 border-[#0A2E4A]/10 p-4">
                          {item.diagnostico.map((q) => (
                            <div key={q.questaoIndex} className="rounded-xl border border-[#0A2E4A]/15 bg-[#F9FBFC] p-3 text-xs">
                              <p className="mb-2 font-extrabold text-[#14507F]">
                                Questão {q.questaoIndex}: {q.enunciado}
                              </p>

                              <ul className="space-y-1.5">
                                {q.campos.map((campo) => (
                                  <li
                                    key={campo.campoId}
                                    className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border px-2.5 py-2 ${
                                      campo.correto
                                        ? 'border-[#27AE60]/40 bg-[#E8F8F5]'
                                        : 'border-[#E74C3C]/40 bg-[#FDEDEC]'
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
                                      <span className="ml-auto rounded-full bg-white px-2 py-0.5 font-bold text-[#C0392B]">
                                        {campo.erroProvavelSeIncorreto}
                                      </span>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
