'use client';

import { useEffect, useState } from 'react';
import { Search, Send } from 'lucide-react';
import {
  obterPassoDiagnostico,
  responderPassoDiagnostico,
  PassoDiagnostico,
} from '@/app/actions/diagnostico';

export default function InvestigacaoDiagnostica({ avaliacaoId }: { avaliacaoId: string }) {
  const [passo, setPasso] = useState<PassoDiagnostico | null>(null);
  const [resposta, setResposta] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    obterPassoDiagnostico(avaliacaoId).then((res) => {
      if (res.erro) setErro(res.erro);
      else setPasso(res.passo ?? null);
    });
  }, [avaliacaoId]);

  async function handleResponder(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro('');
    const res = await responderPassoDiagnostico(avaliacaoId, resposta);
    setEnviando(false);
    if (res.erro) return setErro(res.erro);
    setPasso(res.passo ?? null);
    setResposta('');
  }

  // nada a investigar (acertou tudo ou avaliação antiga sem perguntas diagnósticas)
  if (!erro && (!passo || (passo.status === 'concluido' && passo.conclusoes.length === 0))) return null;

  return (
    <section
      aria-live="polite"
      className="space-y-3 rounded-[22px] border-[3px] border-[#0A2E4A] bg-[#FFF8E6] p-5 shadow-[0_4px_0_0_#0A2E4A]"
    >
      <h3 className="flex items-center gap-2 font-sans text-base font-extrabold text-[#0A2E4A]">
        <Search className="h-5 w-5" />
        Vamos entender seus erros
      </h3>

      {erro && <p role="alert" className="text-xs font-extrabold text-[#8A1F1F]">{erro}</p>}

      {passo?.status === 'pergunta' && (
        <form onSubmit={handleResponder} className="space-y-2">
          <p className="text-xs font-bold text-[#4A6B85]">
            Responda rapidinho, sem calculadora. Faltam {passo.investigacoesRestantes} ponto(s) para investigar.
          </p>
          <label htmlFor="resposta-diagnostica" className="block text-sm font-extrabold text-[#14507F]">
            {passo.pergunta}
          </label>
          <div className="flex gap-2">
            <input
              id="resposta-diagnostica"
              value={resposta}
              maxLength={100}
              onChange={(e) => setResposta(e.target.value)}
              className="flex-1 rounded-[14px] border-2 border-[#0A2E4A] bg-white px-3.5 py-2 text-xs font-semibold shadow-[0_2px_0_0_#0A2E4A] focus:outline-none focus:ring-4 focus:ring-[#2496ED]/30"
            />
            <button
              type="submit"
              disabled={enviando || !resposta.trim()}
              className="flex cursor-pointer items-center gap-1.5 rounded-[14px] border-2 border-[#0A2E4A] bg-[#2496ED] px-4 py-2 text-xs font-extrabold text-white shadow-[0_2px_0_0_#0A2E4A] disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              {enviando ? 'Enviando...' : 'Responder'}
            </button>
          </div>
        </form>
      )}

      {passo?.status === 'concluido' && (
        <ul className="space-y-1.5 text-xs font-semibold text-[#0A2E4A]">
          {passo.conclusoes.map((c) => (
            <li key={c.campoId} className="rounded-xl border border-[#0A2E4A]/15 bg-white/80 px-3 py-2">
              Suspeita inicial: <strong>{c.hipoteseInicial}</strong> → dificuldade real:{' '}
              <strong>{c.causaRaiz}</strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
