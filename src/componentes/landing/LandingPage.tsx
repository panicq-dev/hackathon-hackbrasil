import type { CSSProperties, ReactNode } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Baloo_2, Bricolage_Grotesque, Nunito } from 'next/font/google';
import {
  BookOpenCheck,
  Check,
  ClipboardCheck,
  Clock3,
  Database,
  Eye,
  GraduationCap,
  Layers,
  Library,
  Lock,
  Repeat,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import BotaoDemo from './BotaoDemo';
import { EQUIPE, PERGUNTAS_FREQUENTES, jsonLdLanding } from './conteudo';

/* Fontes do design system, carregadas só nesta página e servidas pelo próprio app (sem pedido extra ao Google). */
const titulo = Bricolage_Grotesque({ subsets: ['latin'], weight: ['700', '800'], variable: '--font-titulo', display: 'swap' });
const acao = Baloo_2({ subsets: ['latin'], weight: ['700', '800'], variable: '--font-acao', display: 'swap' });
const corpo = Nunito({ subsets: ['latin'], weight: ['600', '700', '800'], variable: '--font-corpo', display: 'swap' });

/* Classes repetidas (design.md, seção 6) */
const F_TITULO = 'font-[family-name:var(--font-titulo)]';
const F_ACAO = 'font-[family-name:var(--font-acao)]';
const BORDA = 'border-[3px] border-[#0A2E4A]';
const TATIL =
  'cursor-pointer transition motion-safe:duration-150 hover:brightness-105 active:translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1D63ED]/40';
const LINK_CONTA = `${F_ACAO} text-base font-bold text-[#14507F] underline decoration-2 underline-offset-4 hover:text-[#0A2E4A] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1D63ED]/40 rounded-full`;
const H2 = `${F_TITULO} text-[clamp(30px,4.4vw,46px)] font-extrabold leading-[1.05] tracking-tight`;
const LEAD = 'mt-4 max-w-[62ch] text-[clamp(17px,1.6vw,19px)] text-[#4A6B85]';
const SECAO = 'relative px-5 py-20 md:py-24';
const WRAP = 'relative z-10 mx-auto max-w-6xl';

function Bolha({ cor, children, tamanho = 'h-11 w-11' }: { cor: string; children: ReactNode; tamanho?: string }) {
  return (
    <span className={`flex flex-none items-center justify-center rounded-full border-2 border-[#0A2E4A] ${cor} ${tamanho}`}>
      {children}
    </span>
  );
}

const ic = 'h-5 w-5 text-[#0A2E4A]';

/* ---------- Simulação do diagnóstico (dados fictícios) ---------- */

const SUSPEITAS = [
  { nome: 'Juros compostos', de: '50%', ate: '86%', cor: 'bg-[#BFE3F7]', estado: 'Onde o erro apareceu', chip: 'bg-white' },
  { nome: 'Interpretação', de: '40%', ate: '22%', cor: 'bg-[#C6EFE9]', estado: 'Descartada', chip: 'bg-white' },
  { nome: 'Potenciação', de: '30%', ate: '74%', cor: 'bg-[#FFC53D]', estado: 'Origem do erro', chip: 'bg-[#FFC53D]' },
];

function Simulacao() {
  return (
    <div>
      <figure
        aria-label="Simulação de um diagnóstico do iTeach"
        className={`m-0 rounded-[30px_38px_28px_40px] ${BORDA} bg-white p-5 shadow-[0_8px_0_0_#0A2E4A] sm:p-6 md:rotate-[0.6deg]`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Bolha cor="bg-[#4ECDC4]" tamanho="h-10 w-10">
              <GraduationCap className={ic} strokeWidth={2.4} aria-hidden />
            </Bolha>
            <div>
              <p className={`${F_ACAO} text-base font-extrabold leading-tight`}>Aluno Exemplo</p>
              <p className="text-[13px] font-bold text-[#4A6B85]">Juros compostos, etapa do montante</p>
            </div>
          </div>
          <span className={`rounded-full border-2 border-[#0A2E4A] bg-[#D1F2D9] px-3 py-0.5 ${F_ACAO} text-[13px] font-extrabold text-[#0F5132]`}>
            Investigando
          </span>
        </div>

        <p className="mt-4 rounded-[18px] border-2 border-[#0A2E4A] bg-[#FFE3E3] px-4 py-3 text-[15px] text-[#8A1F1F]">
          <b className={F_ACAO}>Errou o montante final.</b> Em vez de adivinhar, o iTeach pergunta:
        </p>

        <ul className="mt-3 grid list-none gap-2 p-0">
          {['Quanto rende R$ 10 a 10% ao mês por 2 meses?', 'Quanto é 5²?'].map((q) => (
            <li
              key={q}
              className="flex items-center justify-between gap-3 rounded-full border-2 border-[#0A2E4A] bg-[#EBF5FF] py-1.5 pl-4 pr-1.5 text-[15px]"
            >
              {q}
              <span className={`flex-none rounded-full border-2 border-[#0A2E4A] bg-white px-2.5 ${F_ACAO} text-xs font-extrabold`}>
                errou
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-5 grid gap-3">
          <p className={`${F_ACAO} text-[15px] font-extrabold`}>Suspeitas do motor</p>
          {SUSPEITAS.map((s) => (
            <div key={s.nome} className="grid grid-cols-[7.5em_minmax(0,1fr)] items-center gap-x-3 gap-y-1 text-sm font-bold sm:grid-cols-[8.5em_minmax(0,1fr)_10.5em]">
              <span>{s.nome}</span>
              <div className="h-[18px] overflow-hidden rounded-full border-2 border-[#0A2E4A] bg-white">
                <div
                  className={`h-full rounded-full border-r-2 border-[#0A2E4A] ${s.cor} motion-safe:animate-[iteach-barra_1.4s_ease-out_0.6s_both]`}
                  style={{ '--de': s.de, '--ate': s.ate, width: 'var(--ate)' } as CSSProperties}
                />
              </div>
              <span
                className={`col-start-2 justify-self-start rounded-full border border-[#0A2E4A] ${s.chip} px-2 ${F_ACAO} text-xs font-extrabold sm:col-start-auto`}
              >
                {s.estado}
              </span>
            </div>
          ))}
        </div>

        <div className={`mt-5 rounded-[20px] ${BORDA} bg-[#FFC53D] px-4 py-3 shadow-[0_3px_0_0_#0A2E4A]`}>
          <p className={`${F_TITULO} text-lg font-extrabold leading-tight`}>A origem é potenciação</p>
          <p className="mt-1 text-[15px]">
            O erro apareceu em juros, mas a lacuna é mais antiga. Ação sugerida: revisar potência antes de insistir em juros.
          </p>
        </div>
      </figure>
      <p className="mt-4 text-center text-[13px] font-bold text-[#4A6B85]">Simulação ilustrativa, com aluno e respostas fictícios.</p>
    </div>
  );
}

/* ---------- Conteúdo das seções ---------- */

const DESTAQUES = [
  { icone: ScanSearch, titulo: 'A causa, não só o erro', texto: 'Cada erro vira uma investigação curta com o aluno.' },
  { icone: ShieldCheck, titulo: 'Questões conferidas', texto: 'O código e um revisor independente checam cada questão.' },
  { icone: Lock, titulo: 'Gabarito protegido', texto: 'O aluno nunca recebe a resposta no navegador.' },
  { icone: Repeat, titulo: 'Resultado estável', texto: 'Mesmas respostas, mesmo diagnóstico, sempre.' },
];

const COMPARACAO = {
  antes: ['Mostra só certo ou errado', 'O professor adivinha a causa', 'Revisão igual para a turma toda', 'Lacunas antigas passam despercebidas'],
  depois: ['Mostra a causa de cada erro', 'Só confirma com evidência', 'Revisão certa para cada aluno', 'Encontra a origem da dificuldade'],
};

const PASSOS = [
  {
    titulo: 'O professor pede a prova',
    texto: 'Escolhe o conteúdo, a quantidade de questões e dá orientações. A IA escreve as questões e as perguntas que vão investigar cada erro.',
    selo: 'IA entra aqui',
    cor: 'bg-[#FFEFC2]',
  },
  {
    titulo: 'Cada questão é conferida',
    texto: 'O código refaz as contas e um segundo modelo resolve a questão sem ver o gabarito. A prova sai com a quantidade pedida, ou não sai.',
    selo: 'Dupla conferência',
    cor: 'bg-[#EBF5FF]',
  },
  {
    titulo: 'O aluno responde',
    texto: 'Uma questão por vez, sem ver se acertou. Quando ele erra, o motor escolhe a pergunta rápida que mais esclarece a dúvida.',
    selo: 'Sem IA na correção',
    cor: 'bg-[#D1F2D9]',
  },
  {
    titulo: 'O professor vê as lacunas',
    texto: 'Painel por turma, por aluno e por questão: dificuldades confirmadas, suspeitas e de onde cada uma vem.',
    selo: 'Pronto para agir',
    cor: 'bg-[#C6EFE9]',
  },
];

const CAUSAS = [
  {
    nome: 'Conteúdo',
    texto: 'Não domina o assunto da questão ou um conteúdo anterior a ele. O iTeach aponta qual dos dois.',
    exemplo: 'Erra juros porque não sabe potência.',
    cor: 'bg-[#FFC53D]',
    icone: BookOpenCheck,
  },
  { nome: 'Interpretação', texto: 'Não entendeu o que o enunciado pedia.', exemplo: 'Copiou um número do enunciado.', cor: 'bg-[#BFE3F7]', icone: Eye },
  { nome: 'Procedimento', texto: 'Sabe o conteúdo, mas errou a execução.', exemplo: 'Errou uma conta no meio do caminho.', cor: 'bg-[#4ECDC4]', icone: ClipboardCheck },
  { nome: 'Chute', texto: 'Respondeu sem tentar resolver.', exemplo: 'Rápido demais para o próprio ritmo.', cor: 'bg-[#FFE3E3]', icone: Clock3 },
];

const PROFESSOR = [
  'Gera provas de Matemática a partir do conteúdo e das suas orientações',
  'Cria turmas com um código para os alunos entrarem',
  'Vê desempenho por bimestre e quem precisa de apoio',
  'Recebe resumo e recomendações de estudo para cada aluno',
  'Monta provas com o banco de questões aprovado por outros professores',
];

const ALUNO = [
  'Entra na turma com o código que o professor passou',
  'Responde uma questão por vez, no celular ou no computador',
  'Recebe perguntas rápidas que ajudam a achar a dúvida real',
  'Vê no final o que foi investigado em cada erro',
];

const DIFERENCIAIS = [
  { icone: ShieldCheck, titulo: 'Questões que respeitam o pedido', texto: 'Nenhuma questão com resposta errada, fora do conteúdo pedido ou com a resposta no enunciado.' },
  { icone: Repeat, titulo: 'Diagnóstico explicável', texto: 'Regras fixas no servidor, sem IA durante a prova. Dá para auditar cada conclusão.' },
  { icone: Lock, titulo: 'Nada é aceito pronto do navegador', texto: 'O servidor refaz a correção a cada passo e nunca envia o gabarito ao aluno.' },
  { icone: Library, titulo: 'Banco de questões compartilhado', texto: 'Questões bem votadas são reaproveitadas, o que economiza IA e tempo do professor.' },
  { icone: Database, titulo: 'Engenharia de verdade', texto: 'Regras de negócio cobertas por testes unitários e testes de mutação.' },
  { icone: Sparkles, titulo: 'Stack moderna', texto: 'Next.js, React, PostgreSQL e modelos abertos no Groq, com deploy na Vercel.' },
];

const BASE_CURRICULAR = [
  { valor: '247', rotulo: 'habilidades da BNCC', detalhe: 'Toda a Matemática do 1º ao 9º ano, com os itens do Saeb correspondentes.', cor: 'bg-[#FFEFC2]' },
  { valor: '163', rotulo: 'conteúdos de Matemática', detalhe: 'Organizam as habilidades em temas que o professor reconhece.', cor: 'bg-[#C6EFE9]' },
  { valor: '397', rotulo: 'relações de pré-requisito', detalhe: 'Dizem qual conteúdo depende de qual. É por elas que o iTeach acha a origem de um erro.', cor: 'bg-[#BFE3F7]' },
];

/* ---------- Página ---------- */

export default function LandingPage() {
  const jsonLd = JSON.stringify(jsonLdLanding()).replace(/</g, '\\u003c');

  return (
    <div
      className={`${titulo.variable} ${acao.variable} ${corpo.variable} min-h-screen overflow-x-clip bg-[#F6FBFF] font-[family-name:var(--font-corpo)] text-[17px] font-semibold leading-relaxed text-[#0A2E4A]`}
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />

      <a
        href="#conteudo"
        className={`sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2 ${BORDA}`}
      >
        Pular para o conteúdo
      </a>

      {/* Barra superior */}
      <header className="sticky top-3 z-30 px-4">
        <nav
          aria-label="Navegação principal"
          className={`mx-auto flex max-w-6xl items-center justify-between gap-3 rounded-[26px] ${BORDA} bg-white py-2.5 pl-4 pr-2.5 shadow-[0_5px_0_0_#0A2E4A]`}
        >
          <Link href="/" className={`flex items-center gap-2.5 ${F_TITULO} text-2xl font-extrabold no-underline`} aria-label="iTeach, início">
            <Image src="/logo.png" alt="" width={40} height={40} priority className="h-10 w-10 rounded-full border-[3px] border-[#0A2E4A] object-cover" />
            iTeach
          </Link>
          <ul className="m-0 hidden list-none gap-1 p-0 lg:flex">
            {[
              ['#problema', 'O problema'],
              ['#como-funciona', 'Como funciona'],
              ['#diferenciais', 'Diferenciais'],
              ['#bncc', 'BNCC'],
              ['#equipe', 'Equipe'],
            ].map(([href, texto]) => (
              <li key={href}>
                <a href={href} className={`block rounded-full px-3.5 py-2 ${F_ACAO} text-base font-bold no-underline hover:bg-[#C6EFE9]`}>
                  {texto}
                </a>
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-2">
            <Link href="/login" className={`hidden rounded-full px-3.5 py-2 ${F_ACAO} text-base font-bold no-underline hover:bg-[#C6EFE9] sm:block`}>
              Entrar
            </Link>
            <BotaoDemo perfil="professor" tamanho="compacto" texto="Ver demo" />
          </div>
        </nav>
      </header>

      <main id="conteudo">
        {/* Hero */}
        <section aria-labelledby="titulo-hero" className="relative px-5 pb-20 pt-14 md:pb-24 md:pt-16">
          <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute -left-24 top-10 h-72 w-72 rounded-[60%_40%_55%_45%] bg-[#BFE3F7]/70 blur-2xl" />
            <div className="absolute right-[-60px] top-1/3 h-80 w-80 rounded-[45%_55%_40%_60%] bg-[#C6EFE9]/70 blur-2xl" />
            <div className="absolute bottom-[-40px] left-1/3 h-64 w-64 rounded-[55%_45%_60%_40%] bg-[#FFEFC2]/80 blur-2xl" />
          </div>
          <div className={`${WRAP} grid items-center gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]`}>
            <div>
              <span className={`inline-flex items-center gap-1.5 rounded-full border-2 border-[#0A2E4A] bg-[#FFEFC2] px-3 py-1 ${F_ACAO} text-sm font-extrabold`}>
                <Trophy className="h-4 w-4" strokeWidth={2.4} aria-hidden />
                Finalista do HackBrasil 2026
              </span>
              <h1 id="titulo-hero" className={`${F_TITULO} mt-5 text-[clamp(40px,5.6vw,66px)] font-extrabold leading-[1.02] tracking-tight`}>
                Seu aluno errou. O iTeach descobre por quê.
              </h1>
              <p className="mt-5 max-w-[60ch] text-[clamp(18px,1.8vw,21px)] text-[#4A6B85]">
                Provas de Matemática do ensino fundamental, geradas com IA, que a cada erro fazem perguntas rápidas ao aluno para achar a causa real: falta de conteúdo
                (às vezes de um conteúdo anterior), leitura errada do enunciado, deslize na conta ou chute. O professor recebe o que precisa revisar,
                aluno por aluno.
              </p>
              <div className="mt-8 flex flex-wrap items-start gap-3.5">
                <BotaoDemo perfil="professor" texto="Demo do professor" />
                <BotaoDemo perfil="aluno" texto="Demo do aluno" />
              </div>
              <p className="mt-4 text-base text-[#4A6B85]">
                Quer outra conta de teste?{' '}
                <Link href="/login" className={LINK_CONTA}>
                  Veja todas no modo de teste
                </Link>
                . Para usar com a sua turma,{' '}
                <Link href="/register" className={LINK_CONTA}>
                  crie uma conta grátis
                </Link>
                .
              </p>
              <ul className="mt-7 flex list-none flex-wrap gap-x-6 gap-y-2.5 p-0 text-[15px] font-bold text-[#4A6B85]">
                {['Demo sem cadastro', 'Funciona no navegador e no celular', 'Gabarito nunca exposto ao aluno'].map((t) => (
                  <li key={t} className="flex items-center gap-2">
                    <Check className="h-[18px] w-[18px] text-[#0F5132]" strokeWidth={2.8} aria-hidden />
                    {t}
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-[15px] text-[#4A6B85]">
                Alinhado à BNCC e ao Saeb: 397 relações de pré-requisito entre 163 conteúdos, ligados às 247 habilidades de Matemática do ensino
                fundamental. Acesso direto: <a href="/demo" className="font-bold underline">iteach-hackbrasil.vercel.app/demo</a> (demo sem cadastro).
              </p>
            </div>
            <Simulacao />
          </div>
        </section>

        {/* Destaques */}
        <section aria-label="O que o iTeach entrega" className="px-5">
          <div className={`${WRAP} grid gap-[3px] overflow-hidden rounded-[32px] ${BORDA} bg-[#0A2E4A] shadow-[0_5px_0_0_#0A2E4A] sm:grid-cols-2 lg:grid-cols-4`}>
            {DESTAQUES.map(({ icone: Icone, titulo: t, texto }) => (
              <div key={t} className="flex gap-3.5 bg-white p-5">
                <Bolha cor="bg-[#C6EFE9]" tamanho="h-10 w-10">
                  <Icone className={ic} strokeWidth={2.4} aria-hidden />
                </Bolha>
                <div>
                  <p className={`${F_ACAO} text-lg font-extrabold leading-tight`}>{t}</p>
                  <p className="mt-1 text-[15px] text-[#4A6B85]">{texto}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Problema */}
        <section id="problema" aria-labelledby="titulo-problema" className={SECAO}>
          <div className={`${WRAP} grid items-start gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]`}>
            <div>
              <h2 id="titulo-problema" className={H2}>
                A nota diz que o aluno errou. Não diz o que ensinar.
              </h2>
              <p className={LEAD}>
                Dois alunos podem errar a mesma questão por motivos opostos: um não sabe o conteúdo, o outro só leu rápido demais. Revisar a matéria
                inteira com a turma gasta aula e não resolve nenhum dos dois.
              </p>
              <p className={LEAD}>
                Para o iTeach, o erro é um sintoma. Como um médico que pede o exame certo antes de fechar o diagnóstico, ele testa as suspeitas uma a
                uma até encontrar a causa.
              </p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <article className={`rounded-[28px] ${BORDA} bg-white p-6`}>
                <h3 className={`${F_ACAO} mb-3 text-xl font-extrabold`}>Correção comum</h3>
                <ul className="m-0 grid list-none gap-2.5 p-0 text-base">
                  {COMPARACAO.antes.map((t) => (
                    <li key={t} className="flex gap-2.5">
                      <X className="mt-1 h-5 w-5 flex-none text-[#8A1F1F]" strokeWidth={2.6} aria-hidden />
                      {t}
                    </li>
                  ))}
                </ul>
              </article>
              <article className={`rounded-[28px] ${BORDA} bg-[#D1F2D9] p-6 shadow-[0_5px_0_0_#0A2E4A]`}>
                <h3 className={`${F_ACAO} mb-3 text-xl font-extrabold`}>Com o iTeach</h3>
                <ul className="m-0 grid list-none gap-2.5 p-0 text-base">
                  {COMPARACAO.depois.map((t) => (
                    <li key={t} className="flex gap-2.5">
                      <Check className="mt-1 h-5 w-5 flex-none text-[#0F5132]" strokeWidth={2.8} aria-hidden />
                      {t}
                    </li>
                  ))}
                </ul>
              </article>
            </div>
          </div>
        </section>

        {/* Para quem */}
        <section aria-labelledby="titulo-quem" className={`${SECAO} border-y-[3px] border-[#0A2E4A] bg-white`}>
          <div className={WRAP}>
            <h2 id="titulo-quem" className={H2}>
              Feito para quem ensina e para quem aprende
            </h2>
            <p className={LEAD}>Professores de Matemática do ensino fundamental, do 1º ao 9º ano, as escolas onde eles dão aula e os alunos de cada turma.</p>
            <div className="mt-10 grid gap-7 md:grid-cols-2">
              {[
                { nome: 'Professor', frase: 'Pare de montar prova do zero e de adivinhar por que a turma foi mal.', itens: PROFESSOR, fundo: 'bg-[#FFEFC2]', bolha: 'bg-[#FFC53D]', forma: 'rounded-[30px_38px_28px_40px]', Icone: ShieldCheck },
                { nome: 'Aluno', frase: 'Entenda onde está errando sem esperar a próxima aula.', itens: ALUNO, fundo: 'bg-[#C6EFE9]', bolha: 'bg-[#4ECDC4]', forma: 'rounded-[38px_28px_40px_30px]', Icone: GraduationCap },
              ].map(({ nome, frase, itens, fundo, bolha, forma, Icone }) => (
                <article key={nome} className={`${forma} ${BORDA} ${fundo} p-7 shadow-[0_8px_0_0_#0A2E4A]`}>
                  <div className="mb-4 flex items-center gap-3.5">
                    <Bolha cor={bolha} tamanho="h-12 w-12">
                      <Icone className="h-6 w-6 text-[#0A2E4A]" strokeWidth={2.4} aria-hidden />
                    </Bolha>
                    <h3 className={`${F_TITULO} text-[28px] font-extrabold leading-none`}>{nome}</h3>
                  </div>
                  <p className="text-lg">{frase}</p>
                  <ul className="m-0 mt-4 grid list-none gap-3 p-0">
                    {itens.map((t) => (
                      <li key={t} className="flex items-start gap-3">
                        <span className="mt-2 h-3 w-3 flex-none rounded-full border-2 border-[#0A2E4A] bg-white" aria-hidden />
                        {t}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Como funciona */}
        <section id="como-funciona" aria-labelledby="titulo-como" className={SECAO}>
          <div className={WRAP}>
            <h2 id="titulo-como" className={H2}>
              Como funciona
            </h2>
            <p className={LEAD}>A IA trabalha antes da prova. Durante a prova, quem decide é um motor de regras no servidor.</p>
            <ol className="m-0 mt-14 grid list-none gap-10 p-0 md:grid-cols-2 md:gap-x-6 lg:grid-cols-4">
              {PASSOS.map((p, i) => (
                <li key={p.titulo} className={`relative rounded-[28px] ${BORDA} bg-white px-6 pb-6 pt-8 shadow-[0_5px_0_0_#0A2E4A]`}>
                  <span
                    aria-hidden
                    className={`absolute -top-6 left-6 grid h-11 w-11 place-items-center rounded-full ${BORDA} bg-[#FFC53D] ${F_TITULO} text-xl font-extrabold shadow-[0_3px_0_0_#0A2E4A]`}
                  >
                    {i + 1}
                  </span>
                  <h3 className={`${F_ACAO} mb-2 mt-1 text-xl font-extrabold leading-tight`}>{p.titulo}</h3>
                  <p className="text-base text-[#4A6B85]">{p.texto}</p>
                  <span className={`mt-4 inline-block rounded-full border-2 border-[#0A2E4A] ${p.cor} px-3 ${F_ACAO} text-[13px] font-extrabold leading-6`}>
                    {p.selo}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Causas */}
        <section aria-labelledby="titulo-causas" className={`${SECAO} bg-[#0A2E4A] text-white`}>
          <div className={WRAP}>
            <h2 id="titulo-causas" className={`${H2} text-white`}>
              Cada erro cai em uma causa que o professor consegue tratar
            </h2>
            <p className={`${LEAD} text-[#C6EFE9]`}>Cada causa pede uma ação diferente na sala de aula. Por isso o iTeach separa uma da outra.</p>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {CAUSAS.map(({ nome, texto, exemplo, cor, icone: Icone }) => (
                <article key={nome} className="rounded-[26px] border-[3px] border-white bg-white p-5 text-[#0A2E4A] shadow-[0_6px_0_0_#FFC53D]">
                  <Bolha cor={cor}>
                    <Icone className={ic} strokeWidth={2.4} aria-hidden />
                  </Bolha>
                  <h3 className={`${F_ACAO} mb-1 mt-3.5 text-xl font-extrabold`}>{nome}</h3>
                  <p className="text-[15px] text-[#4A6B85]">{texto}</p>
                  <p className="mt-3 border-t-2 border-dashed border-[#0A2E4A] pt-2.5 text-sm">{exemplo}</p>
                </article>
              ))}
            </div>
            <ul aria-label="Níveis de confiança" className="m-0 mt-9 flex list-none flex-wrap gap-3 p-0 text-[15px]">
              {[
                ['Confiança alta', 'vira dificuldade confirmada'],
                ['Média', 'aparece como suspeita'],
                ['Baixa', 'fica só no detalhe'],
              ].map(([n, t]) => (
                <li key={n} className="rounded-full border-2 border-white px-4 py-1.5">
                  <b className={F_ACAO}>{n}:</b> {t}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Diferenciais */}
        <section id="diferenciais" aria-labelledby="titulo-diferenciais" className={SECAO}>
          <div className={WRAP}>
            <h2 id="titulo-diferenciais" className={H2}>
              Feito para ser confiável na sala de aula
            </h2>
            <p className={LEAD}>IA na sala de aula só ajuda se o professor puder confiar nela. Por isso o iTeach confere tudo o que a IA produz.</p>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {DIFERENCIAIS.map(({ icone: Icone, titulo: t, texto }) => (
                <article key={t} className={`flex gap-4 rounded-[26px] ${BORDA} bg-white p-5 shadow-[0_3px_0_0_#0A2E4A]`}>
                  <Bolha cor="bg-[#D1F2D9]" tamanho="h-10 w-10">
                    <Icone className={ic} strokeWidth={2.4} aria-hidden />
                  </Bolha>
                  <div>
                    <h3 className={`${F_ACAO} text-lg font-extrabold leading-tight`}>{t}</h3>
                    <p className="mt-1 text-[15px] text-[#4A6B85]">{texto}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* BNCC e Saeb */}
        <section id="bncc" aria-labelledby="titulo-bncc" className={`${SECAO} border-y-[3px] border-[#0A2E4A] bg-white`}>
          <div className={WRAP}>
            <h2 id="titulo-bncc" className={H2}>
              Alinhado à BNCC e ao Saeb
            </h2>
            <p className={LEAD}>
              As provas e os pré-requisitos que o iTeach investiga vêm de uma base curricular de Matemática montada pelo time a partir dos documentos
              oficiais do MEC e do INEP.
            </p>
            <dl className="m-0 mt-10 grid gap-5 sm:grid-cols-3">
              {BASE_CURRICULAR.map((n) => (
                <div key={n.rotulo} className={`rounded-[28px] ${BORDA} ${n.cor} p-6 shadow-[0_5px_0_0_#0A2E4A]`}>
                  <dt className="sr-only">{n.rotulo}</dt>
                  <dd className="m-0">
                    <span className={`${F_TITULO} block text-[clamp(44px,5vw,60px)] font-extrabold leading-none`}>{n.valor}</span>
                    <span className={`${F_ACAO} mt-2 block text-lg font-extrabold leading-snug`}>{n.rotulo}</span>
                    <span className="mt-1 block text-[15px] text-[#4A6B85]">{n.detalhe}</span>
                  </dd>
                </div>
              ))}
            </dl>
            <div className={`mt-8 grid items-center gap-4 rounded-[26px] ${BORDA} bg-[#EBF5FF] p-6 md:grid-cols-[auto_minmax(0,1fr)]`}>
              <Bolha cor="bg-[#4ECDC4]" tamanho="h-12 w-12">
                <Layers className="h-6 w-6 text-[#0A2E4A]" strokeWidth={2.4} aria-hidden />
              </Bolha>
              <p className="text-base">
                <b className={F_ACAO}>Exemplo de pré-requisito:</b> &ldquo;Operações com números inteiros&rdquo; (EF07MA04, 7º ano) depende de
                &ldquo;Adição e subtração com naturais&rdquo; (EF03MA05, 3º ano), porque os cálculos com os módulos são feitos com números naturais.
                Se o aluno erra uma conta com inteiros, o iTeach também testa essa base.
              </p>
            </div>
            <p className="mt-5 max-w-[80ch] text-sm text-[#4A6B85]">
              Fontes: BNCC, versão homologada (MEC, 2018), e matrizes de referência de Matemática do Saeb (INEP). Os pré-requisitos são uma proposta
              pedagógica do iTeach e ainda passam por revisão de professores.
            </p>
          </div>
        </section>

        {/* Equipe e prova social */}
        <section id="equipe" aria-labelledby="titulo-equipe" className={SECAO}>
          <div className={`${WRAP} grid items-center gap-12 lg:grid-cols-2`}>
            <div className={`rounded-[34px_42px_30px_36px] ${BORDA} bg-[#FFC53D] p-9 text-center shadow-[0_8px_0_0_#0A2E4A]`}>
              <Trophy className="mx-auto h-16 w-16 text-[#0A2E4A]" strokeWidth={2} aria-hidden />
              <p className={`${F_TITULO} mt-3 text-[clamp(30px,3.6vw,42px)] font-extrabold leading-[1.05]`}>Finalista do HackBrasil 2026</p>
              <p className={`${F_ACAO} mt-2.5 text-lg font-bold`}>Selecionado para a final presencial do maior hackathon em premiações do Brasil</p>
            </div>
            <div>
              <h2 id="titulo-equipe" className={H2}>
                Quem faz o iTeach
              </h2>
              <p className={LEAD}>Um time de estudantes que transformou a pergunta &ldquo;por que meu aluno errou?&rdquo; em produto.</p>
              <ul className="m-0 mt-7 grid list-none gap-4 p-0">
                {EQUIPE.map((p) => (
                  <li key={p.nome} className={`flex items-center gap-4 rounded-full ${BORDA} bg-white py-2 pl-2 pr-5 shadow-[0_3px_0_0_#0A2E4A]`}>
                    <span
                      aria-hidden
                      className={`grid h-12 w-12 flex-none place-items-center rounded-full border-2 border-[#0A2E4A] ${p.cor} ${F_TITULO} text-xl font-extrabold`}
                    >
                      {p.nome[0]}
                    </span>
                    <span>
                      {p.perfil ? (
                        <a
                          href={p.perfil}
                          rel="noopener"
                          className={`${F_ACAO} block text-lg font-extrabold leading-tight underline decoration-2 underline-offset-4 hover:text-[#14507F]`}
                        >
                          {p.nome}
                        </a>
                      ) : (
                        <span className={`${F_ACAO} block text-lg font-extrabold leading-tight`}>{p.nome}</span>
                      )}
                      <span className="text-[15px] text-[#4A6B85]">{p.funcao}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Piloto */}
        <section aria-labelledby="titulo-piloto" className="px-5 pb-20">
          <div className={`${WRAP} grid items-center gap-7 rounded-[32px] ${BORDA} bg-[#EBF5FF] p-8 shadow-[0_8px_0_0_#0A2E4A] md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]`}>
            <div>
              <h2 id="titulo-piloto" className={`${F_TITULO} text-[clamp(26px,3.2vw,36px)] font-extrabold leading-[1.05]`}>
                Procuramos professores e escolas para o piloto
              </h2>
              <p className="mt-2.5 text-[#4A6B85]">
                Use o iTeach com uma turma de verdade e ajude a calibrar o diagnóstico. Os relatos dos primeiros professores vão aparecer aqui.
              </p>
            </div>
            <Link
              href="/register"
              className={`inline-flex min-h-12 w-full items-center justify-center rounded-full ${BORDA} bg-[#FFC53D] px-6 ${F_ACAO} text-lg font-extrabold text-[#0A2E4A] no-underline shadow-[0_4px_0_0_#0A2E4A] ${TATIL}`}
            >
              Quero testar com minha turma
            </Link>
          </div>
        </section>

        {/* FAQ */}
        <section id="perguntas" aria-labelledby="titulo-faq" className={`${SECAO} border-t-[3px] border-[#0A2E4A] bg-white`}>
          <div className="relative z-10 mx-auto max-w-3xl">
            <h2 id="titulo-faq" className={H2}>
              Perguntas frequentes
            </h2>
            <div className="mt-9 grid gap-4">
              {PERGUNTAS_FREQUENTES.map((f, i) => (
                <details key={f.pergunta} open={i === 0} className={`group rounded-[22px] ${BORDA} bg-[#F6FBFF] shadow-[0_3px_0_0_#0A2E4A]`}>
                  <summary
                    className={`flex cursor-pointer list-none items-center justify-between gap-3 rounded-[20px] px-5 py-4 ${F_ACAO} text-lg font-extrabold leading-snug focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1D63ED]/40 [&::-webkit-details-marker]:hidden`}
                  >
                    {f.pergunta}
                    <span
                      aria-hidden
                      className={`grid h-8 w-8 flex-none place-items-center rounded-full border-2 border-[#0A2E4A] bg-[#FFC53D] ${F_TITULO} text-xl font-extrabold transition motion-safe:duration-200 group-open:rotate-45`}
                    >
                      +
                    </span>
                  </summary>
                  <p className="px-5 pb-5 text-[#4A6B85]">{f.resposta}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* CTA final */}
        <section aria-labelledby="titulo-final" className="relative px-5 py-24 text-center">
          <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute left-[6%] top-5 h-64 w-64 rounded-[60%_40%_55%_45%] bg-[#FFEFC2]/90 blur-2xl" />
            <div className="absolute bottom-0 right-[8%] h-72 w-72 rounded-[45%_55%_40%_60%] bg-[#C6EFE9]/80 blur-2xl" />
          </div>
          <div className={WRAP}>
            <h2 id="titulo-final" className={`${F_TITULO} mx-auto max-w-[16ch] text-[clamp(34px,5vw,56px)] font-extrabold leading-[1.05]`}>
              Ensine o que cada aluno realmente precisa
            </h2>
            <p className={`${LEAD} mx-auto`}>Entre como professor ou como aluno e veja o iTeach por dentro, sem criar conta.</p>
            <div className="mt-8 flex flex-wrap items-start justify-center gap-3.5">
              <BotaoDemo perfil="professor" texto="Demo do professor" />
              <BotaoDemo perfil="aluno" texto="Demo do aluno" />
            </div>
            <p className="mt-4 text-base text-[#4A6B85]">
              Também dá para{' '}
              <Link href="/login" className={LINK_CONTA}>
                entrar com outra conta de teste
              </Link>{' '}
              ou{' '}
              <Link href="/register" className={LINK_CONTA}>
                criar uma conta grátis
              </Link>{' '}
              para usar com a sua turma.
            </p>
          </div>
        </section>
      </main>

      <footer className="bg-[#0A2E4A] px-5 py-9 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
          <Link href="/" className={`flex items-center gap-2.5 ${F_TITULO} text-2xl font-extrabold text-white no-underline`}>
            <Image src="/logo.png" alt="" width={40} height={40} priority className="h-10 w-10 rounded-full border-[3px] border-[#0A2E4A] object-cover" />
            iTeach
          </Link>
          <p className="text-[15px] text-[#C6EFE9]">Projeto finalista do HackBrasil 2026. Feito por estudantes, para professores.</p>
        </div>
      </footer>
    </div>
  );
}
