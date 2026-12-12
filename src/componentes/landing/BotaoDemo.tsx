'use client';

import { useFormStatus } from 'react-dom';
import { LoaderCircle, Play } from 'lucide-react';
import { entrarNaDemo } from '@/app/actions/demo';

type Props = {
  texto?: string;
  tamanho?: 'normal' | 'compacto';
};

function Conteudo({ texto, tamanho }: Required<Props>) {
  const { pending } = useFormStatus();
  const compacto = tamanho === 'compacto';

  return (
    <button
      type="submit"
      disabled={pending}
      className={[
        'inline-flex cursor-pointer items-center justify-center gap-2 rounded-full border-[3px] border-[#0A2E4A] bg-[#FFC53D]',
        'font-[family-name:var(--font-acao)] font-extrabold text-[#0A2E4A] shadow-[0_4px_0_0_#0A2E4A]',
        'transition motion-safe:duration-150 hover:brightness-105 active:translate-y-0.5 active:shadow-[0_1px_0_0_#0A2E4A]',
        'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1D63ED]/40 disabled:cursor-wait disabled:opacity-80',
        compacto ? 'min-h-11 px-4 text-base' : 'min-h-12 px-6 text-lg',
      ].join(' ')}
    >
      {pending ? (
        <LoaderCircle className="h-5 w-5 motion-safe:animate-spin" strokeWidth={2.6} aria-hidden />
      ) : (
        <Play className="h-5 w-5" strokeWidth={2.6} aria-hidden />
      )}
      <span>{pending ? 'Entrando na demo...' : texto}</span>
    </button>
  );
}

export default function BotaoDemo({ texto = 'Entrar na demo', tamanho = 'normal' }: Props) {
  return (
    <form action={entrarNaDemo}>
      <Conteudo texto={texto} tamanho={tamanho} />
    </form>
  );
}
