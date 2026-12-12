'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowRight } from 'lucide-react';
import { obterProximoItem, salvarRespostaAluno } from '@/app/actions/avaliacoes';
import type { EntradaHistorico, ItemSessao } from '@/app/src/lib/sessaoAdaptativa';

const LIMITE_CARACTERES_RESPOSTA = 100;

interface Props {
  avaliacaoId: string;
  onConcluir: (respostas: Record<string, string>) => void | Promise<void>;
}

/** Uma questão por vez. A validação acontece no servidor e nunca é mostrada ao aluno. */
export default function FluxoAvaliacaoAluno({ avaliacaoId, onConcluir }: Props) {
  const chaveRascunho = `fluxo-avaliacao-${avaliacaoId}`;
  // guarda o progresso para não perder tudo se a página recarregar
  const [historico, setHistorico] = useState<EntradaHistorico[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      return JSON.parse(window.localStorage.getItem(chaveRascunho) ?? '[]');
    } catch {
      return [];
    }
  });
  const [item, setItem] = useState<ItemSessao | null>(null);
  const [valores, setValores] = useState<Record<string, string>>({});
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const inicioRef = useRef(0);

  async function avancar(novoHistorico: EntradaHistorico[]) {
    aplicar(novoHistorico, await obterProximoItem(avaliacaoId, novoHistorico));
  }

  async function aplicar(novoHistorico: EntradaHistorico[], res: Awaited<ReturnType<typeof obterProximoItem>>) {
    if (res.erro || !res.item) {
      setCarregando(false);
      setErro(res.erro ?? 'Não foi possível carregar a próxima questão.');
      return;
    }

    if (res.item.tipo === 'fim') {
      const salvo = await salvarRespostaAluno(avaliacaoId, {}, novoHistorico);
      setCarregando(false);
      if (salvo.erro) return setErro(salvo.erro);
      window.localStorage.removeItem(chaveRascunho);
      const respostas = Object.assign(
        {},
        ...novoHistorico.map((h) => (h.tipo === 'questao' ? h.respostas : {}))
      );
      await onConcluir(respostas);
      return;
    }

    window.localStorage.setItem(chaveRascunho, JSON.stringify(novoHistorico));
    setHistorico(novoHistorico);
    setItem(res.item);
    setValores({});
    setCarregando(false);
    inicioRef.current = Date.now();
  }

  useEffect(() => {
    obterProximoItem(avaliacaoId, historico).then((res) => {
      if (!res.erro || historico.length === 0) return aplicar(historico, res);
      // rascunho salvo não bate mais com a avaliação: recomeça do zero
      window.localStorage.removeItem(chaveRascunho);
      return obterProximoItem(avaliacaoId, []).then((inicio) => aplicar([], inicio));
    });
    // só no carregamento: o histórico salvo é o ponto de partida
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avaliacaoId]);

  function handleProxima(e: React.FormEvent) {
    e.preventDefault();
    if (!item || item.tipo === 'fim') return;
    const tempoMs = Date.now() - inicioRef.current;
    const entrada: EntradaHistorico =
      item.tipo === 'questao'
        ? { tipo: 'questao', respostas: valores, tempoMs }
        : { tipo: 'diagnostico', resposta: valores.diagnostico ?? '', tempoMs };
    setCarregando(true);
    setErro('');
    avancar([...historico, entrada]);
  }

  const campos =
    item?.tipo === 'questao'
      ? item.campos
      : item?.tipo === 'diagnostico'
        ? [{ id: 'diagnostico', label: 'Sua resposta' }]
        : [];
  const respondeuAlgo = campos.some((c) => (valores[c.id] ?? '').trim() !== '');

  return (
    <form onSubmit={handleProxima} className="space-y-4 font-sans text-[#0A2E4A]">
      {erro && (
        <div role="alert" className="flex items-center gap-2.5 rounded-[18px] border-2 border-[#0A2E4A] bg-[#FFE3E3] px-4 py-3 text-xs font-extrabold text-[#8A1F1F] shadow-[0_3px_0_0_#0A2E4A]">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{erro}</span>
        </div>
      )}

      {item && item.tipo !== 'fim' && (
        <div className="rounded-[22px] border-[3px] border-[#0A2E4A] bg-[#F4FAFF] p-5 shadow-[0_4px_0_0_#0A2E4A]">
          <p className="mb-2 text-xs font-extrabold text-[#4A6B85]">
            {item.tipo === 'questao' ? `Questão ${item.numero} de ${item.total}` : 'Pergunta rápida'}
          </p>
          <h3 className="mb-3 text-base font-extrabold leading-snug text-[#14507F]">
            {item.tipo === 'questao' ? item.enunciado : item.pergunta}
          </h3>

          <div className="space-y-3">
            {campos.map((campo) => (
              <div key={campo.id} className="space-y-1.5 rounded-xl border border-[#0A2E4A]/10 bg-white/70 p-3">
                <label htmlFor={`campo-${campo.id}`} className="block text-xs font-extrabold">
                  {campo.label}
                </label>
                <input
                  id={`campo-${campo.id}`}
                  maxLength={LIMITE_CARACTERES_RESPOSTA}
                  value={valores[campo.id] ?? ''}
                  onChange={(e) => setValores((v) => ({ ...v, [campo.id]: e.target.value }))}
                  disabled={carregando}
                  placeholder="Insira sua resposta aqui..."
                  className="w-full rounded-[14px] border-2 border-[#0A2E4A] bg-white px-3.5 py-2 text-xs font-semibold shadow-[0_2px_0_0_#0A2E4A] placeholder:font-normal placeholder:text-[#5A7C99] focus:outline-none focus:ring-4 focus:ring-[#2496ED]/30"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      <button
        type="submit"
        disabled={carregando || !respondeuAlgo}
        className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-[18px] border-[3px] border-[#0A2E4A]
          bg-[linear-gradient(160deg,#5AA9E6_0%,#2496ED_45%,#1D63ED_100%)] px-6 py-3.5
          text-base font-extrabold text-white
          shadow-[0_6px_0_0_#16457E] transition hover:brightness-105 active:translate-y-1 active:shadow-[0_2px_0_0_#16457E]
          disabled:opacity-60"
      >
        {carregando ? 'Carregando...' : 'Próxima questão'}
        {!carregando && <ArrowRight className="h-5 w-5" />}
      </button>
    </form>
  );
}
