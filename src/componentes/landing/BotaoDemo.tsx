'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { GraduationCap, LoaderCircle, ShieldCheck } from 'lucide-react';
import { entrarNaDemo, type EstadoDemo, type PerfilDemo } from '@/app/actions/demo';

type Props = {
  perfil: PerfilDemo;
  texto: string;
  tamanho?: 'normal' | 'compacto';
};

/* Cores de perfil do design system: Professor = amarelo, Aluno = menta. */
const COR: Record<PerfilDemo, string> = {
  professor: 'bg-[#FFC53D]',
  aluno: 'bg-[#4ECDC4]',
};

function Botao({ perfil, texto, tamanho = 'normal' }: Props) {
  const { pending } = useFormStatus();
  const Icone = perfil === 'aluno' ? GraduationCap : ShieldCheck;

  return (
    <button
      type="submit"
      disabled={pending}
      className={[
        'inline-flex cursor-pointer items-center justify-center gap-2 rounded-full border-[3px] border-[#0A2E4A]',
        COR[perfil],
        'font-[family-name:var(--font-acao)] font-extrabold text-[#0A2E4A] shadow-[0_4px_0_0_#0A2E4A]',
        'transition motion-safe:duration-150 hover:brightness-105 active:translate-y-0.5 active:shadow-[0_1px_0_0_#0A2E4A]',
        'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1D63ED]/40 disabled:cursor-wait disabled:opacity-80',
        tamanho === 'compacto' ? 'min-h-11 px-4 text-base' : 'min-h-12 px-6 text-lg',
      ].join(' ')}
    >
      {pending ? (
        <LoaderCircle className="h-5 w-5 motion-safe:animate-spin" strokeWidth={2.6} aria-hidden />
      ) : (
        <Icone className="h-5 w-5" strokeWidth={2.6} aria-hidden />
      )}
      <span>{pending ? 'Entrando...' : texto}</span>
    </button>
  );
}

export default function BotaoDemo(props: Props) {
  const [estado, acao] = useActionState<EstadoDemo, FormData>(entrarNaDemo, {});

  return (
    <form action={acao} className="flex flex-col items-start gap-2">
      <input type="hidden" name="perfil" value={props.perfil} />
      <Botao {...props} />
      {estado.erro && (
        <p role="alert" className="max-w-[28ch] text-sm font-bold text-[#8A1F1F]">
          {estado.erro}
        </p>
      )}
    </form>
  );
}
