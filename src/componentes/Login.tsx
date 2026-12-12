'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Eye,
  EyeOff,
  Mail,
  Lock,
  Star,
  LogIn,
} from 'lucide-react';
import { Perfil } from '@/src/types';
import { loginUsuario } from '@/app/actions/login';

const INK = '#0A2E4A';

const label =
  "font-sans text-base font-bold text-[#14507F]";

const fieldBase =
  "w-full rounded-[18px] border-[3px] border-[#0A2E4A] bg-[#EBF5FF] py-3 text-xs font-semibold text-[#0A2E4A] " +
  "shadow-[0_3px_0_0_#0A2E4A] transition-shadow placeholder:font-normal placeholder:text-[#5A7C99] " +
  "focus:outline-none focus:shadow-[0_3px_0_0_#0A2E4A,0_0_0_4px_rgba(36,150,237,0.3)]";

const fieldIcon =
  `${fieldBase} pl-[3.1rem] pr-4`;

const iconBubble =
  "pointer-events-none absolute left-[0.7rem] top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center " +
  "rounded-full border-2 border-[#0A2E4A] bg-[#4ECDC4]";

const eyeBtn =
  "absolute right-[0.6rem] top-1/2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center " +
  "rounded-full border-2 border-[#0A2E4A] bg-[#FFC53D] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#2496ED]/30";

const tabBase =
  "rounded-2xl border-2 p-2 font-sans text-base font-extrabold transition-colors " +
  "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#2496ED]/30";

const tabClass = (ativa: boolean) =>
  `${tabBase} ${
    ativa
      ? "border-[#0A2E4A] bg-[#FFC53D] text-[#0A2E4A] shadow-[0_3px_0_0_#0A2E4A]"
      : "border-transparent bg-transparent text-[#4A6B85] hover:bg-[#FFC53D]/35"
  }`;

type LoginProps = {
  onLoginSucesso?: () => void;
};

const CONTAS_DE_TESTE: Record<Perfil, { nome: string; email: string; senha: string }[]> = {
  professor: [
    { nome: 'Professor teste 1', email: 'professor.teste1@example.test', senha: 'ProfTeste1!' },
    { nome: 'Professor teste 2', email: 'professor.teste2@example.test', senha: 'ProfTeste2!' },
    { nome: 'Professor teste 3', email: 'professor.teste3@example.test', senha: 'ProfTeste3!' },
  ],
  aluno: [
    { nome: 'Aluno teste 1', email: 'aluno.teste1@example.test', senha: 'AlunoTeste1!' },
    { nome: 'Aluno teste 2', email: 'aluno.teste2@example.test', senha: 'AlunoTeste2!' },
    { nome: 'Aluno teste 3', email: 'aluno.teste3@example.test', senha: 'AlunoTeste3!' },
  ],
};

export default function Login({ onLoginSucesso }: LoginProps) {
  const router = useRouter();
  const [perfil, setPerfil] = useState<Perfil>('aluno');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [mostrarModoTeste, setMostrarModoTeste] = useState(false);
  const mostrarContasDeTeste = true; // exibido também em produção (demo do hackathon)

  function preencherContaDeTeste(conta: (typeof CONTAS_DE_TESTE)[Perfil][number], perfilConta: Perfil) {
    setPerfil(perfilConta);
    setEmail(conta.email);
    setSenha(conta.senha);
    setErro('');
    setMostrarModoTeste(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro('');
    setCarregando(true);

    try {
      const res = await loginUsuario({ perfil, email, senha });
      if (res.erro) {
        setErro(res.erro);
      } else if (res.ok) {
        setEmail('');
        setSenha('');
        if (onLoginSucesso) {
          onLoginSucesso();
        } else {
          router.replace('/');
        }
      }
    } catch {
      setErro('Erro inesperado ao realizar login.');
    } finally {
      setCarregando(false);
    }
  }

  return (
    <main
      className="relative flex min-h-screen flex-col items-center justify-start overflow-hidden bg-[#F4FAFF]
        bg-[image:radial-gradient(circle_at_12%_8%,#BFE3F7_0%,transparent_42%),radial-gradient(circle_at_88%_92%,#C6EFE9_0%,transparent_40%),radial-gradient(circle_at_78%_12%,#FFEFC2_0%,transparent_30%)]
        px-4 py-8 font-sans text-[#0A2E4A] xl:justify-center xl:py-12"
    >
      <form
        onSubmit={handleSubmit}
        className="relative z-20 w-full max-w-xl rounded-[44px] border-[3px] border-[#0A2E4A] bg-white p-7
          shadow-[0_8px_0_0_#0A2E4A,0_24px_45px_-18px_rgba(20,80,140,0.45)] sm:p-9"
      >
        {/* Etiqueta */}
        <div className="absolute -right-3 -top-4 -rotate-6 rounded-2xl border-2 border-[#0A2E4A] bg-[#4ECDC4] px-3 py-1.5 font-sans text-xs font-extrabold text-[#0A2E4A] shadow-[0_3px_0_0_#0A2E4A]">
          que bom te ver!
        </div>

        {/* Título */}
        <h1 className="text-center font-sans text-3xl font-extrabold">
          Bem-vindo de volta!
        </h1>

        <svg
          viewBox="0 0 220 14"
          className="mx-auto mb-2 mt-1 w-48"
          aria-hidden
        >
          <path
            d="M4 9c18-8 34 6 52-1s34 6 52-1 34 6 52-1 34 6 52-1"
            fill="none"
            stroke="#2496ED"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </svg>

        <p className="mb-6 text-center text-sm font-bold text-[#4A6B85]">
          {perfil === 'professor'
            ? 'Entre com suas credenciais para gerenciar suas turmas e avaliações.'
            : 'Entre com suas credenciais para acessar suas atividades e responder avaliações.'}
        </p>

        <div className="space-y-5 text-sm">
          {/* Perfil */}
          <div
            role="tablist"
            aria-label="Tipo de conta"
            className="grid grid-cols-2 gap-2 rounded-[22px] border-[3px] border-[#0A2E4A] bg-[#EBF5FF] p-[0.35rem] shadow-[0_3px_0_0_#0A2E4A]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={perfil === 'professor'}
              onClick={() => {
                setPerfil('professor');
                setMostrarModoTeste(false);
                setEmail('');
                setSenha('');
                setErro('');
              }}
              className={tabClass(perfil === 'professor')}
            >
              Professor
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={perfil === 'aluno'}
              onClick={() => {
                setPerfil('aluno');
                setMostrarModoTeste(false);
                setEmail('');
                setSenha('');
                setErro('');
              }}
              className={tabClass(perfil === 'aluno')}
            >
              Aluno
            </button>
          </div>

          {/* E-mail */}
          <div className="space-y-2">
            <label htmlFor="email" className={label}>
              E-mail
            </label>

            <div className="relative">
              <span className={iconBubble}>
                <Mail className="h-4 w-4" color={INK} />
              </span>

              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@email.com"
                autoComplete="email"
                className={fieldIcon}
                required
              />
            </div>
          </div>

          {/* Senha */}
          <div className="space-y-2">
            <label htmlFor="senha" className={label}>
              Senha
            </label>

            <div className="relative">
              <span className={iconBubble}>
                <Lock className="h-4 w-4" color={INK} />
              </span>

              <input
                id="senha"
                type={mostrarSenha ? 'text' : 'password'}
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                placeholder="Digite sua senha"
                autoComplete="current-password"
                className={`${fieldBase} pl-[3.1rem] pr-[3.2rem]`}
                required
              />

              <button
                type="button"
                onClick={() => setMostrarSenha((v) => !v)}
                className={eyeBtn}
                aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
              >
                {mostrarSenha ? (
                  <EyeOff className="h-4 w-4" color={INK} />
                ) : (
                  <Eye className="h-4 w-4" color={INK} />
                )}
              </button>
            </div>
          </div>

          {/* Erro */}
          {erro && (
            <p
              role="alert"
              className="rounded-[18px] border-[3px] border-[#0A2E4A] bg-[#FFE3E3] px-4 py-2.5 text-xs font-extrabold text-[#8A1F1F] shadow-[0_3px_0_0_#0A2E4A]"
            >
              {erro}
            </p>
          )}

          {/* Botão de login */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={carregando}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-[18px] border-[3px] border-[#0A2E4A]
                bg-[linear-gradient(160deg,#5AA9E6_0%,#2496ED_45%,#1D63ED_100%)] px-4 py-[0.9rem]
                font-sans text-[1.15rem] font-extrabold text-white
                shadow-[0_7px_0_0_#16457E,0_18px_30px_-14px_rgba(29,99,237,0.65)]
                transition hover:brightness-105 active:translate-y-1.5 active:shadow-[0_1px_0_0_#16457E]
                disabled:cursor-not-allowed disabled:opacity-70"
            >
              <LogIn className="h-5 w-5" />
              {carregando ? 'Entrando...' : 'Entrar na conta'}
            </button>
          </div>

          {mostrarContasDeTeste && (
            <div className="space-y-3">
              <button
                type="button"
                aria-expanded={mostrarModoTeste}
                aria-controls="contas-modo-teste"
                onClick={() => setMostrarModoTeste((aberto) => !aberto)}
                className="w-full rounded-[18px] border-2 border-dashed border-[#0A2E4A]/40 px-4 py-2.5 text-sm font-extrabold text-[#14507F] transition hover:border-[#0A2E4A] hover:bg-[#EBF5FF] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#2496ED]/30"
              >
                {mostrarModoTeste ? 'Fechar modo teste' : 'Modo teste'}
              </button>

              {mostrarModoTeste && (
                <section
                  id="contas-modo-teste"
                  aria-label={`Escolha uma conta de teste de ${perfil === 'professor' ? 'professor' : 'aluno'}`}
                  className="space-y-3 rounded-[18px] border-2 border-[#0A2E4A]/20 bg-[#F6FBFF] p-3"
                >
                  <h2 className="text-xs font-extrabold uppercase tracking-wide text-[#4A6B85]">
                    {perfil === 'professor' ? 'Professores' : 'Alunos'}
                  </h2>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {CONTAS_DE_TESTE[perfil].map((conta) => (
                      <button
                        key={conta.email}
                        type="button"
                        onClick={() => preencherContaDeTeste(conta, perfil)}
                        className="rounded-xl border border-[#0A2E4A]/20 bg-white px-3 py-2 text-left text-xs font-bold text-[#14507F] transition hover:border-[#0A2E4A] hover:bg-[#EBF5FF] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#2496ED]/30"
                      >
                        {conta.nome}
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* Cadastro */}
          <p className="flex items-center justify-center gap-1.5 pt-1 text-center text-xs font-extrabold text-[#4A6B85]">
            <Star className="h-3.5 w-3.5 fill-[#FFC53D] text-[#FFC53D]" />
            Ainda não tem conta?{' '}
            <a
              href="/register"
              className="font-black text-[#1D63ED] underline underline-offset-[3px] hover:text-[#0A2E4A]"
            >
              Cadastre-se
            </a>
          </p>
        </div>
      </form>
    </main>
  );
}
