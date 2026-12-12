'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import {
  ClipboardCheck,
  LayoutDashboard,
  Library,
  LogOut,
  Settings,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import { logoutUsuario } from '@/app/actions/login';
import AvatarPerfil from '@/src/componentes/AvatarPerfil';
import type { UsuarioSessao } from '@/src/lib/session';

/**
 * Moldura comum das telas logadas: fundo, barra com o usuário e o botão Sair,
 * e o menu de bolinhas (embaixo no celular, à esquerda no desktop).
 */

const BOLINHA =
  'flex h-14 w-14 items-center justify-center rounded-full border-[3px] border-[#0A2E4A] transition motion-safe:duration-200 group-hover:scale-110 group-active:scale-95';

const ROTULO = [
  'pointer-events-none absolute whitespace-nowrap rounded-full border-2 border-[#0A2E4A] bg-[#0A2E4A] px-3 py-1',
  'font-sans text-xs font-extrabold text-white',
  'opacity-0 transition motion-safe:duration-150 group-hover:opacity-100 group-focus-visible:opacity-100',
  'bottom-[calc(100%+12px)] left-1/2 -translate-x-1/2 group-hover:-translate-y-1',
  'md:bottom-auto md:left-[calc(100%+14px)] md:top-1/2 md:-translate-y-1/2 md:translate-x-0 md:group-hover:translate-x-1 md:group-hover:-translate-y-1/2',
].join(' ');

const FOCO =
  'group relative cursor-pointer rounded-full outline-none focus-visible:ring-4 focus-visible:ring-[#1D63ED]/40';

const ATIVO = '-translate-y-0.5 bg-[#FFC53D] shadow-[0_4px_0_0_#0A2E4A]';

type ItemMenu = {
  href: string;
  rotulo: string;
  Icone: LucideIcon;
  /** Cores da bolinha quando a página não é a atual. */
  inativo: string;
  /** Cores quando é a atual (padrão: amarelo). */
  ativo?: string;
  somenteProfessor?: boolean;
  estaAqui: (pathname: string) => boolean;
};

const MENU: ItemMenu[] = [
  {
    href: '/dashboard',
    rotulo: 'Dashboard',
    Icone: LayoutDashboard,
    inativo: 'bg-white group-hover:bg-[#C6EFE9]',
    estaAqui: (p) => p === '/' || p === '/dashboard' || p.startsWith('/dashboard/turmas/'),
  },
  {
    href: '/avaliacoes',
    rotulo: 'Avaliações',
    Icone: ClipboardCheck,
    inativo: 'bg-white group-hover:bg-[#C6EFE9]',
    estaAqui: (p) => p === '/avaliacoes',
  },
  {
    href: '/banco-de-questoes',
    rotulo: 'Banco de Questões',
    Icone: Library,
    inativo: 'bg-white group-hover:bg-[#FFD3DB]',
    somenteProfessor: true,
    estaAqui: (p) => p === '/banco-de-questoes',
  },
  {
    href: '/configuracoes',
    rotulo: 'Configurações',
    Icone: Settings,
    inativo: 'bg-white group-hover:bg-[#C6EFE9]',
    estaAqui: (p) => p === '/configuracoes',
  },
  {
    href: '/lixeira',
    rotulo: 'Lixeira',
    Icone: Trash2,
    inativo: 'bg-[#FFE3E3] text-red-700 group-hover:bg-[#FFD3DB]',
    ativo: '-translate-y-0.5 bg-red-600 text-white shadow-[0_4px_0_0_#0A2E4A]',
    somenteProfessor: true,
    estaAqui: (p) => p === '/lixeira',
  },
];

export default function DashboardChrome({
  usuario,
  children,
  onLogout,
  onClicarPaginaAtual,
}: {
  usuario: UsuarioSessao;
  children: ReactNode;
  onLogout?: () => void;
  /** Chamado ao clicar no item da página em que o usuário já está (ex.: voltar à lista). */
  onClicarPaginaAtual?: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const isProfessor = usuario.perfil === 'professor';

  async function handleLogout() {
    await logoutUsuario();
    onLogout?.();
    router.refresh();
    router.push('/login');
  }

  return (
    <div
      className={[
        'relative min-h-screen overflow-x-clip bg-[#F6FBFF]',
        'font-sans text-[#0A2E4A]',
        'px-5 pb-32 pt-6 md:pl-32 md:pr-10 md:pb-16',
      ].join(' ')}
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-24 top-10 h-72 w-72 rounded-[60%_40%_55%_45%] bg-[#BFE3F7]/70 blur-2xl" />
        <div className="absolute right-[-60px] top-1/3 h-80 w-80 rounded-[45%_55%_40%_60%] bg-[#C6EFE9]/70 blur-2xl" />
        <div className="absolute bottom-[-40px] left-1/3 h-64 w-64 rounded-[55%_45%_60%_40%] bg-[#FFEFC2]/80 blur-2xl" />
      </div>

      <div className="relative z-30 mx-auto mb-8 max-w-5xl">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[26px] border-[3px] border-[#0A2E4A] bg-white px-5 py-3 shadow-[0_5px_0_0_#0A2E4A]">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#0A2E4A]">
              <AvatarPerfil avatarId={usuario.avatarId} className="h-full w-full" />
            </span>

            <div>
              <div className="flex items-center gap-2">
                <span className="font-sans text-base font-extrabold leading-none text-[#0A2E4A]">
                  {usuario.nome}
                </span>
                <span
                  className={`rounded-full border border-[#0A2E4A] px-2.5 py-0.5 font-sans text-xs font-extrabold ${
                    isProfessor ? 'bg-[#FFEFC2] text-[#0A2E4A]' : 'bg-[#D1F2D9] text-[#0F5132]'
                  }`}
                >
                  {isProfessor ? 'Professor' : 'Aluno'}
                </span>
              </div>
              <p className="text-sm font-bold text-[#4A6B85]">
                {isProfessor
                  ? usuario.email
                  : `Turma: ${usuario.turmaId || 'Geral'} • Matrícula: ${usuario.matricula || '-'}`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            title="Encerrar sessão"
            className="flex cursor-pointer items-center gap-1 rounded-full border-2 border-[#0A2E4A] bg-[#FFE3E3] px-3.5 py-1.5 font-sans text-sm font-extrabold text-[#8A1F1F] shadow-[0_2px_0_0_#0A2E4A] transition hover:brightness-105 active:translate-y-0.5"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sair</span>
          </button>
        </div>
      </div>

      <nav
        aria-label="Navegação principal"
        className={[
          'fixed z-40 flex gap-2 md:gap-4',
          'bottom-5 left-1/2 -translate-x-1/2 flex-row rounded-full border-[3px] border-[#0A2E4A] bg-white/90 px-4 py-3 shadow-[0_5px_0_0_#0A2E4A] backdrop-blur',
          'md:bottom-auto md:left-6 md:top-1/2 md:-translate-y-1/2 md:translate-x-0 md:flex-col md:px-3 md:py-4',
        ].join(' ')}
      >
        {MENU.filter((item) => isProfessor || !item.somenteProfessor).map((item) => {
          const atual = item.estaAqui(pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.rotulo}
              aria-current={atual ? 'page' : undefined}
              onClick={atual ? onClicarPaginaAtual : undefined}
              className={FOCO}
            >
              <span className={`${BOLINHA} ${atual ? item.ativo ?? ATIVO : item.inativo}`}>
                <item.Icone className="h-6 w-6" strokeWidth={2.4} />
              </span>
              <span className={ROTULO}>{item.rotulo}</span>
            </Link>
          );
        })}
      </nav>

      {children}
    </div>
  );
}
