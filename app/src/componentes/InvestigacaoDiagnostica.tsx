'use client';

import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { obterResultadoDiagnostico } from '@/app/actions/diagnostico';
import type { Conclusao } from '@/app/src/lib/diagnosticoAdaptativo';

/** Resultado da investigação feita durante a prova: suspeita inicial → dificuldade real. */
export default function InvestigacaoDiagnostica({ avaliacaoId }: { avaliacaoId: string }) {
  const [conclusoes, setConclusoes] = useState<Conclusao[]>([]);
  const [erro, setErro] = useState('');

  useEffect(() => {
    obterResultadoDiagnostico(avaliacaoId).then((res) => {
      if (res.erro) setErro(res.erro);
      else setConclusoes(res.conclusoes ?? []);
    });
  }, [avaliacaoId]);

  // nada investigado (acertou tudo ou prova antiga)
  if (!erro && conclusoes.length === 0) return null;

  return (
    <section
      aria-live="polite"
      className="space-y-3 rounded-[22px] border-[3px] border-[#0A2E4A] bg-[#FFF8E6] p-5 shadow-[0_4px_0_0_#0A2E4A]"
    >
      <h3 className="flex items-center gap-2 font-sans text-base font-extrabold text-[#0A2E4A]">
        <Search className="h-5 w-5" />
        O que investigamos nos seus erros
      </h3>

      {erro && <p role="alert" className="text-xs font-extrabold text-[#8A1F1F]">{erro}</p>}

      <ul className="space-y-1.5 text-xs font-semibold text-[#0A2E4A]">
        {conclusoes.map((c) => (
          <li key={c.campoId} className="rounded-xl border border-[#0A2E4A]/15 bg-white/80 px-3 py-2">
            Suspeita inicial: <strong>{c.hipoteseInicial}</strong> → dificuldade real:{' '}
            <strong>{c.causaRaiz}</strong>
            {c.observada && <> (apareceu como {c.observada})</>}
            {c.origem && <> · pode vir de <strong>{c.origem.causa}</strong></>}
          </li>
        ))}
      </ul>
    </section>
  );
}
