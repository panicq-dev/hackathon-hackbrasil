'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, Share2, Check, Globe, ChevronDown } from 'lucide-react';
import { Avaliacoes, EstruturaQuestao, MapeamentoErro, NoDiagnostico, QuestaoSemGabarito } from '@/src/types';
import { publicarQuestaoComunidade } from '@/app/actions/questoes';
import InvestigacaoDiagnostica from './InvestigacaoDiagnostica';
import FluxoAvaliacaoAluno from './FluxoAvaliacaoAluno';

const LIMITE_CARACTERES_RESPOSTA = 100;

const comGabarito = (q: EstruturaQuestao | QuestaoSemGabarito): q is EstruturaQuestao =>
  'mapeamentoDeErros' in q;

function QuestaoDiagnostica({ no }: { no: NoDiagnostico }) {
  const [expandida, setExpandida] = useState(false);
  const temDetalhes = Boolean(no.confirmacao || no.seErrar || no.seAcertar);

  return (
    <div className="rounded-lg border border-[#0A2E4A]/15 bg-white text-xs">
      <button
        type="button"
        aria-expanded={expandida}
        onClick={() => setExpandida((atual) => !atual)}
        className="flex w-full items-center justify-between gap-3 rounded-lg p-3 text-left outline-none transition hover:bg-[#F4FAFF] focus-visible:ring-4 focus-visible:ring-[#1D63ED]/30"
      >
        <span>
          <span className="block font-extrabold text-[#14507F]">{no.hipotese}</span>
          <span className="mt-1 block"><strong>Pergunta:</strong> {no.pergunta}</span>
          <span className="mt-1 block text-[11px] font-bold text-[#4A6B85]">
            {expandida
              ? 'Clique para recolher'
              : temDetalhes
                ? 'Clique para ver questão(ões) de aprofundamento'
                : 'Clique para ver a resposta esperada'}
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`h-4 w-4 shrink-0 transition-transform ${expandida ? 'rotate-180' : ''}`}
        />
      </button>

      {expandida && (
        <div className="space-y-2 border-t border-[#0A2E4A]/10 p-3">
          <p><strong>Resposta esperada:</strong> {String(no.respostaCorreta)}</p>
          {no.confirmacao && (
            <details className="rounded-lg border border-[#0A2E4A]/10 bg-[#F4FAFF] p-2">
              <summary className="cursor-pointer font-bold">
                Questão de confirmação: {no.confirmacao.pergunta}
              </summary>
              <p className="mt-2 text-[#4A6B85]">
                <strong>Resposta esperada:</strong> {String(no.confirmacao.respostaCorreta)}
              </p>
            </details>
          )}
          {(no.seErrar || no.seAcertar) && (
            <div className="space-y-2 border-l-2 border-[#2496ED]/40 pl-3">
              {no.seErrar && (
                <div>
                  <p className="mb-1 font-extrabold text-[#8A1F1F]">Se errar:</p>
                  <QuestaoDiagnostica no={no.seErrar} />
                </div>
              )}
              {no.seAcertar && (
                <div>
                  <p className="mb-1 font-extrabold text-[#0F5132]">Se acertar:</p>
                  <QuestaoDiagnostica no={no.seAcertar} />
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export type AvaliacaoCompleta = Omit<Avaliacoes, 'questoes'> & {
  /** Para o aluno chegam sem gabarito. */
  questoes: (EstruturaQuestao | QuestaoSemGabarito)[];
  respondidaPorMim?: boolean;
  minhasRespostas?: Record<string, string | number>;
};

export interface AvaliacaoProps {
  avaliacao?: AvaliacaoCompleta | null;
  perfilUsuario?: 'professor' | 'aluno';
  onRespostasEnviadas?: (avaliacaoId: string) => void | Promise<void>;
}

export default function Avaliacao({
  avaliacao = null,
  perfilUsuario = 'aluno',
  onRespostasEnviadas,
}: AvaliacaoProps) {
  const [respostas, setRespostas] = useState<Record<string, string | number>>(
    avaliacao?.minhasRespostas ?? {}
  );
  const [mensagemSucesso, setMensagemSucesso] = useState(
    avaliacao?.respondidaPorMim ? 'Você já enviou suas respostas para esta avaliação.' : ''
  );
  const [erro, setErro] = useState('');
  const [enviada, setEnviada] = useState(Boolean(avaliacao?.respondidaPorMim));

  useEffect(() => {
    if (!mensagemSucesso || mensagemSucesso === 'Você já enviou suas respostas para esta avaliação.') return;
    const timeout = window.setTimeout(() => setMensagemSucesso(''), 4000);
    return () => window.clearTimeout(timeout);
  }, [mensagemSucesso]);
  
  const [publicadas, setPublicadas] = useState<Record<number, boolean>>({});
  const [publicandoIndice, setPublicandoIndice] = useState<number | null>(null);
  const [publicandoTodas, setPublicandoTodas] = useState(false);

  if (!avaliacao || !avaliacao.questoes?.length) {
    return (
      <div className="rounded-[24px] border-[3px] border-[#0A2E4A] bg-[#EBF5FF] p-6 text-center text-sm font-bold text-[#4A6B85]">
        Nenhuma questão encontrada...
      </div>
    );
  }

  function handleValorChange(campoId: string, valor: string) {
    setRespostas((prev) => ({
      ...prev,
      [campoId]: valor.slice(0, LIMITE_CARACTERES_RESPOSTA),
    }));
  }

  async function handlePublicarQuestao(index: number, questao: EstruturaQuestao) {
    setPublicandoIndice(index);
    setErro('');
    try {
      const res = await publicarQuestaoComunidade(questao, 'Matemática');
      if (res.sucesso) {
        setPublicadas((prev) => ({ ...prev, [index]: true }));
        setMensagemSucesso(`Questão #${index + 1} publicada no banco de questões com sucesso!`);
      } else {
        setErro(res.erro || 'Falha ao publicar questão.');
      }
    } catch {
      setErro('Erro ao publicar questão.');
    } finally {
      setPublicandoIndice(null);
    }
  }

  async function handlePublicarTodas() {
    if (!avaliacao?.questoes) return;
    setPublicandoTodas(true);
    setErro('');
    try {
      let count = 0;
      for (let i = 0; i < avaliacao.questoes.length; i++) {
        const q = avaliacao.questoes[i];
        if (!publicadas[i] && comGabarito(q) && !q.publicadaNaComunidade) {
          const res = await publicarQuestaoComunidade(q, 'Matemática');
          if (res.sucesso) {
            count++;
            setPublicadas((prev) => ({ ...prev, [i]: true }));
          }
        }
      }
      setMensagemSucesso(`${count} questão(ões) publicada(s) no banco de questões com sucesso!`);
    } catch {
      setErro('Erro ao publicar questões em lote.');
    } finally {
      setPublicandoTodas(false);
    }
  }

  async function handleFluxoConcluido(respostasFluxo: Record<string, string>) {
    setRespostas(respostasFluxo);
    setEnviada(true);
    setMensagemSucesso('Respostas salvas e enviadas com sucesso!');
    if (avaliacao?.id && onRespostasEnviadas) await onRespostasEnviadas(avaliacao.id);
  }

  const isProfessor = perfilUsuario === 'professor';
  const jaRespondida = !isProfessor && enviada;

  return (
    <div className="space-y-5">
    <div className="space-y-5 font-sans text-[#0A2E4A]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#0A2E4A]/15 pb-4">
        <div>
          <h2 className="font-sans text-2xl font-extrabold text-[#0A2E4A]">
            Avaliação #{avaliacao.id.slice(0, 8)}
          </h2>
          <p className="text-xs font-bold text-[#4A6B85]">
            {isProfessor ? (
              'Gabarito e estrutura da avaliação gerada'
            ) : jaRespondida ? (
              'Avaliacao concluida. Suas respostas foram registradas e nao podem ser alteradas.'
            ) : (
              'Responda aos campos de cada questão com atenção.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isProfessor ? (
            <>
              <button
                type="button"
                onClick={handlePublicarTodas}
                disabled={publicandoTodas}
                className="flex cursor-pointer items-center gap-1.5 rounded-full border-2 border-[#0A2E4A] bg-[#FFC53D] px-3.5 py-1.5 font-sans text-xs font-extrabold text-[#0A2E4A] shadow-[0_2px_0_0_#0A2E4A] transition hover:brightness-105 active:translate-y-0.5 disabled:opacity-60"
              >
                <Globe className="h-3.5 w-3.5 text-[#0A2E4A]" />
                <span>{publicandoTodas ? 'Publicando todas...' : 'Publicar todas no Banco'}</span>
              </button>

              <span className="rounded-xl border-2 border-[#0A2E4A] bg-[#FFEFC2] px-3 py-1 font-sans text-xs font-extrabold text-[#0A2E4A] shadow-[0_2px_0_0_#0A2E4A]">
                Modo Professor
              </span>
            </>
          ) : (
            <span className="rounded-xl border-2 border-[#0A2E4A] bg-[#4ECDC4] px-3 py-1 font-sans text-xs font-extrabold text-[#0A2E4A] shadow-[0_2px_0_0_#0A2E4A]">
              #BoraEstudar!
            </span>
          )}

          <span className="rounded-xl border-2 border-[#0A2E4A] bg-[#BFE3F7] px-3 py-1 font-sans text-xs font-extrabold shadow-[0_2px_0_0_#0A2E4A]">
            {avaliacao.questoes.length} questões
          </span>
        </div>
      </div>

      {mensagemSucesso && (
        <div className="flex items-center gap-2.5 rounded-[18px] border-2 border-[#0A2E4A] bg-[#D1F2D9] px-4 py-3 text-xs font-extrabold text-[#0F5132] shadow-[0_3px_0_0_#0A2E4A]">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>{mensagemSucesso}</span>
        </div>
      )}

      {erro && (
        <div className="flex items-center gap-2.5 rounded-[18px] border-2 border-[#0A2E4A] bg-[#FFE3E3] px-4 py-3 text-xs font-extrabold text-[#8A1F1F] shadow-[0_3px_0_0_#0A2E4A]">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{erro}</span>
        </div>
      )}

      {(isProfessor || enviada) && avaliacao.questoes.map((item, index: number) => {
        const questao = comGabarito(item) ? item : null;
        const errosMap = new Map<string, MapeamentoErro>();
        questao?.mapeamentoDeErros?.forEach((m) => {
          errosMap.set(m.id, m);
        });

        const jaPublicada = publicadas[index] || questao?.publicadaNaComunidade || Boolean(questao?.bancoId);

        return (
          <div
            key={index}
            className="rounded-[22px] border-[3px] border-[#0A2E4A] bg-[#F4FAFF] p-5 shadow-[0_4px_0_0_#0A2E4A]"
          >
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
              <h3 className="font-sans text-base font-extrabold leading-snug text-[#14507F] flex-1">
                {index + 1}. {item.enunciado}
              </h3>

              {isProfessor && questao && (
                <div className="shrink-0">
                  {jaPublicada ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#0A2E4A] bg-[#D1F2D9] px-3 py-1 font-sans text-xs font-extrabold text-[#0F5132] shadow-[0_2px_0_0_#0A2E4A]">
                      <Check className="h-3.5 w-3.5" />
                      Publicada no Banco
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={publicandoIndice === index}
                      onClick={() => handlePublicarQuestao(index, questao)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-2 border-[#0A2E4A] bg-[#FFC53D] px-3 py-1 font-sans text-xs font-extrabold text-[#0A2E4A] shadow-[0_2px_0_0_#0A2E4A] transition hover:brightness-105 active:translate-y-0.5 disabled:opacity-60"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      <span>{publicandoIndice === index ? 'Publicando...' : 'Publicar no Banco'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-3">
              {item.camposValidacao.map((campo) => {
                const erroMapeado = errosMap.get(campo.id);

                return (
                  <div key={campo.id} className="space-y-1.5 rounded-xl bg-white/70 p-3 border border-[#0A2E4A]/10">
                    <label className="block text-xs font-extrabold text-[#0A2E4A]">
                      {campo.label}
                    </label>

                    {isProfessor && 'respostaCorreta' in campo ? (
                      <div className="flex flex-wrap items-center gap-2 pt-1 text-xs font-semibold">
                        <span className="rounded-md border border-[#0A2E4A]/30 bg-[#E8F5E9] px-2 py-1 text-[#1B5E20]">
                          <strong>Resposta Esperada:</strong> {String(campo.respostaCorreta)}
                        </span>

                        {erroMapeado && (
                          <span className="rounded-md border border-[#0A2E4A]/30 bg-[#FFF3E0] px-2 py-1 text-[#E65100]">
                            <strong>Gap de aprendizagem mapeado:</strong> {erroMapeado.erroProvavel}
                          </span>
                        )}
                      </div>
                    ) : (
                      <input
                        type={campo.tipo === 'numero' ? 'text' : 'text'}
                        maxLength={LIMITE_CARACTERES_RESPOSTA}
                        value={respostas[campo.id] ?? ''}
                        onChange={(e) => handleValorChange(campo.id, e.target.value)}
                        disabled={jaRespondida}
                        readOnly={jaRespondida}
                        placeholder={jaRespondida ? '' : 'Insira sua resposta aqui...'}
                        className={[
                          'w-full rounded-[14px] border-2 border-[#0A2E4A] bg-white px-3.5 py-2 text-xs font-semibold text-[#0A2E4A]',
                          'shadow-[0_2px_0_0_#0A2E4A] placeholder:font-normal placeholder:text-[#5A7C99]',
                          'focus:outline-none focus:ring-4 focus:ring-[#2496ED]/30',
                          jaRespondida ? 'cursor-not-allowed opacity-70 bg-[#F4FAFF]' : '',
                        ].join(' ')}
                      />
                    )}

                    {isProfessor && erroMapeado && (
                      <div className="mt-3 space-y-3 rounded-xl border border-[#0A2E4A]/15 bg-[#FFFDF7] p-3">
                        {Boolean(erroMapeado.errosComuns?.length) && (
                          <div>
                            <p className="mb-2 text-xs font-extrabold text-[#0A2E4A]">
                              Alternativas incorretas e erros que identificam
                            </p>
                            <ul className="space-y-1.5">
                              {erroMapeado.errosComuns?.map((erroComum, erroIndex) => (
                                <li
                                  key={`${campo.id}-erro-${erroIndex}`}
                                  className="rounded-lg border border-[#0A2E4A]/10 bg-white px-3 py-2 text-xs"
                                >
                                  <strong>{String(erroComum.valor)}</strong>
                                  <span className="text-[#4A6B85]"> — {erroComum.causa}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {erroMapeado.diagnostico && (
                          <div>
                            <p className="mb-2 text-xs font-extrabold text-[#0A2E4A]">
                              Questões diagnósticas geradas
                            </p>
                            <QuestaoDiagnostica no={erroMapeado.diagnostico} />
                          </div>
                        )}

                        {Boolean(erroMapeado.perguntasPrerequisito?.length) && (
                          <div>
                            <p className="mb-2 text-xs font-extrabold text-[#0A2E4A]">
                              Questões de pré-requisito geradas
                            </p>
                            <div className="space-y-2">
                              {erroMapeado.perguntasPrerequisito?.map((no, noIndex) => (
                                <QuestaoDiagnostica
                                  key={`${campo.id}-prerequisito-${noIndex}`}
                                  no={no}
                                />
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* Aluno responde uma questão por vez; a validação fica no servidor */}
      {!isProfessor && !enviada && (
        <FluxoAvaliacaoAluno avaliacaoId={avaliacao.id} onConcluir={handleFluxoConcluido} />
      )}
    </div>
    {!isProfessor && enviada && <InvestigacaoDiagnostica avaliacaoId={avaliacao.id} />}
    </div>
  );
}
