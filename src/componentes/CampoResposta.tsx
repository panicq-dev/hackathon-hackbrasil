'use client';

import { type ReactNode, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Delete } from 'lucide-react';

/** Resposta como árvore: letras/números soltos e três "caixas" (fração, potência, raiz) com espaços dentro. */
type Seq = Item[];
type Item = { k: 'c'; v: string } | { k: 'frac' | 'pow' | 'sqrt'; s: Seq[] };
type Passo = [number, number]; // [posição do item, espaço dentro dele]
type Cursor = { path: Passo[]; i: number };

const NUMERO = /^[\d,.]$/;
const emb = (t: string) => (/^-?[\d,.]+$|^[a-zπ]$/i.test(t) ? t : `(${t})`);

/** Texto guardado/corrigido: 3/4, 2^3, √(9). */
export function serializar(seq: Seq): string {
  return seq
    .map((it) => {
      if (it.k === 'c') return it.v;
      const [a, b] = it.s.map(serializar);
      return it.k === 'frac' ? `${emb(a)}/${emb(b)}` : it.k === 'pow' ? `${emb(a)}^${emb(b)}` : `√(${a})`;
    })
    .join('');
}

const obterSeq = (raiz: Seq, path: Passo[]) =>
  path.reduce((seq, [i, s]) => (seq[i] as Extract<Item, { s: Seq[] }>).s[s], raiz);
const vazio = (it: Item) => it.k !== 'c' && it.s.every((s) => s.length === 0);
const chave = (path: Passo[]) => path.map((p) => p.join('.')).join('/');

type Props = {
  id: string;
  value: string;
  onChange: (valor: string) => void;
  disabled?: boolean;
  maxLength: number;
  rotulo?: string;
  /** false = campo de texto simples (perguntas de resposta aberta) */
  matematico?: boolean;
};

const TECLA = 'flex h-11 cursor-pointer select-none items-center justify-center rounded-[12px] border-2 border-[#0A2E4A] bg-white text-base font-extrabold shadow-[0_2px_0_0_#0A2E4A] active:translate-y-0.5 active:shadow-none';

export default function CampoResposta({ id, value, onChange, disabled, maxLength, rotulo = 'Resposta', matematico = true }: Props) {
  const raizRef = useRef<HTMLDivElement>(null);
  const [arvore, setArvore] = useState<Seq>([]);
  const [cursor, setCursor] = useState<Cursor>({ path: [], i: 0 });
  const [aberto, setAberto] = useState(false);

  // a pergunta seguinte limpa o valor por fora
  if (value === '' && arvore.length > 0) {
    setArvore([]);
    setCursor({ path: [], i: 0 });
  }

  if (!matematico) {
    return (
      <input
        id={id}
        aria-label={rotulo}
        maxLength={maxLength}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        placeholder="Insira sua resposta aqui..."
        className="w-full rounded-[14px] border-2 border-[#0A2E4A] bg-white px-3.5 py-2 text-xs font-semibold shadow-[0_2px_0_0_#0A2E4A] placeholder:font-normal placeholder:text-[#5A7C99] focus:outline-none focus:ring-4 focus:ring-[#2496ED]/30"
      />
    );
  }

  function aplicar(editar: (raiz: Seq, c: Cursor) => void) {
    const raiz = structuredClone(arvore);
    const c = structuredClone(cursor);
    editar(raiz, c);
    if (serializar(raiz).length > maxLength) return;
    setArvore(raiz);
    setCursor(c);
    onChange(serializar(raiz));
  }

  const numeroAntes = (seq: Seq, i: number) => {
    let j = i;
    while (j > 0 && seq[j - 1].k === 'c' && NUMERO.test((seq[j - 1] as { v: string }).v)) j--;
    return j;
  };

  function digitar(v: string) {
    aplicar((raiz, c) => {
      obterSeq(raiz, c.path).splice(c.i++, 0, { k: 'c', v });
    });
  }

  function caixa(tipo: 'frac' | 'pow' | 'quadrado' | 'sqrt') {
    aplicar((raiz, c) => {
      const seq = obterSeq(raiz, c.path);
      if (tipo === 'sqrt') {
        seq.splice(c.i, 0, { k: 'sqrt', s: [[]] });
        c.path.push([c.i, 0]);
        c.i = 0;
        return;
      }
      const j = numeroAntes(seq, c.i);
      const base = seq.splice(j, c.i - j);
      const exp: Seq = tipo === 'quadrado' ? [{ k: 'c', v: '2' }] : [];
      seq.splice(j, 0, { k: tipo === 'frac' ? 'frac' : 'pow', s: [base, exp] });
      if (tipo === 'quadrado') c.i = j + 1;
      else {
        c.path.push([j, base.length ? 1 : 0]);
        c.i = 0;
      }
    });
  }

  function mover(dir: -1 | 1) {
    aplicar((raiz, c) => {
      const seq = obterSeq(raiz, c.path);
      if (dir === 1) {
        const prox = seq[c.i];
        if (prox && prox.k !== 'c') { c.path.push([c.i, 0]); c.i = 0; return; }
        if (c.i < seq.length) { c.i++; return; }
        const ult = c.path.at(-1);
        if (!ult) return;
        const [ii, si] = ult;
        const pai = obterSeq(raiz, c.path.slice(0, -1));
        const item = pai[ii] as Extract<Item, { s: Seq[] }>;
        if (si < item.s.length - 1) { c.path[c.path.length - 1] = [ii, si + 1]; c.i = 0; }
        else { c.path.pop(); c.i = ii + 1; }
      } else {
        const ant = seq[c.i - 1];
        if (ant && ant.k !== 'c') {
          const ultimo = ant.s.length - 1;
          c.path.push([c.i - 1, ultimo]);
          c.i = ant.s[ultimo].length;
          return;
        }
        if (c.i > 0) { c.i--; return; }
        const ult = c.path.at(-1);
        if (!ult) return;
        const [ii, si] = ult;
        if (si > 0) {
          c.path[c.path.length - 1] = [ii, si - 1];
          c.i = obterSeq(raiz, c.path).length;
        } else { c.path.pop(); c.i = ii; }
      }
    });
  }

  function apagar() {
    aplicar((raiz, c) => {
      const seq = obterSeq(raiz, c.path);
      const ant = seq[c.i - 1];
      if (ant?.k === 'c') { seq.splice(--c.i, 1); return; }
      if (ant) {
        if (vazio(ant)) { seq.splice(--c.i, 1); return; }
        const ultimo = ant.s.length - 1;
        c.path.push([c.i - 1, ultimo]);
        c.i = ant.s[ultimo].length;
        return;
      }
      const ult = c.path.at(-1);
      if (!ult) return;
      const [ii] = ult;
      c.path.pop();
      c.i = ii;
      const pai = obterSeq(raiz, c.path);
      if (vazio(pai[ii])) pai.splice(ii, 1); // saiu de uma caixa vazia: remove a caixa
    });
  }

  function teclar(e: React.KeyboardEvent) {
    if (disabled || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (k === 'ArrowLeft') mover(-1);
    else if (k === 'ArrowRight') mover(1);
    else if (k === 'Backspace') apagar();
    else if (k === 'Enter') { (e.currentTarget.closest('form') as HTMLFormElement | null)?.requestSubmit(); }
    else if (k === '/') caixa('frac');
    else if (k === '^') caixa('pow');
    else if (k === '*') digitar('×');
    else if (k === '.') digitar(',');
    else if (k.length === 1 && /[\d,a-zπ+\-=()×÷]/i.test(k)) digitar(k);
    else return;
    e.preventDefault();
  }

  const foco = (e: React.MouseEvent) => { e.preventDefault(); raizRef.current?.focus(); };
  const irPara = (path: Passo[], i: number) => setCursor({ path, i });
  const chaveAtual = chave(cursor.path);

  function desenhar(seq: Seq, path: Passo[]): ReactNode {
    const ativo = aberto && chave(path) === chaveAtual;
    const caret = <span key="caret" className="mx-px inline-block h-[1.1em] w-[2px] translate-y-[0.15em] animate-pulse bg-[#2496ED]" />;
    const filhos: ReactNode[] = [];
    seq.forEach((it, idx) => {
      if (ativo && cursor.i === idx) filhos.push(caret);
      if (it.k === 'c') {
        filhos.push(
          <span
            key={idx}
            onMouseDown={(e) => {
              foco(e);
              e.stopPropagation();
              const r = e.currentTarget.getBoundingClientRect();
              irPara(path, idx + (e.clientX > r.left + r.width / 2 ? 1 : 0));
            }}
          >
            {it.v === '-' ? '−' : it.v}
          </span>
        );
      } else {
        const espaco = (n: number) => (
          <span
            onMouseDown={(e) => { foco(e); e.stopPropagation(); irPara([...path, [idx, n]], it.s[n].length); }}
            className={it.s[n].length === 0 ? 'inline-block min-h-[1em] min-w-[0.8em] rounded-sm border border-dashed border-[#5A7C99] px-0.5' : 'px-0.5'}
          >
            {desenhar(it.s[n], [...path, [idx, n]])}
          </span>
        );
        filhos.push(
          it.k === 'frac' ? (
            <span key={idx} className="mx-1 inline-flex flex-col items-center align-middle text-[0.9em] leading-tight">
              {espaco(0)}
              <span className="my-0.5 h-[2px] w-full bg-[#0A2E4A]" />
              {espaco(1)}
            </span>
          ) : it.k === 'pow' ? (
            <span key={idx} className="inline-flex items-start">
              {espaco(0)}
              <span className="-translate-y-[0.45em] text-[0.7em]">{espaco(1)}</span>
            </span>
          ) : (
            <span key={idx} className="inline-flex items-stretch">
              <span>√</span>
              <span className="border-t-2 border-[#0A2E4A]">{espaco(0)}</span>
            </span>
          )
        );
      }
    });
    if (ativo && cursor.i >= seq.length) filhos.push(caret);
    return filhos;
  }

  const Fracao = (
    <span className="inline-flex flex-col items-center text-xs leading-none">
      <span className="h-2.5 w-2.5 rounded-[2px] border border-dashed border-[#0A2E4A]" />
      <span className="my-0.5 h-[2px] w-4 bg-[#0A2E4A]" />
      <span className="h-2.5 w-2.5 rounded-[2px] border border-dashed border-[#0A2E4A]" />
    </span>
  );
  const Quadro = <span className="inline-block h-3 w-3 rounded-[2px] border border-dashed border-[#0A2E4A]" />;

  const funcoes: { nome: string; rotulo: ReactNode; acao: () => void }[] = [
    { nome: 'Fração', rotulo: Fracao, acao: () => caixa('frac') },
    { nome: 'Ao quadrado', rotulo: <span className="flex items-start gap-0.5">{Quadro}<sup className="text-[10px]">2</sup></span>, acao: () => caixa('quadrado') },
    { nome: 'Potência', rotulo: <span className="flex items-start gap-0.5">{Quadro}<span className="-mt-1 inline-block h-2 w-2 rounded-[2px] border border-dashed border-[#0A2E4A]" /></span>, acao: () => caixa('pow') },
    { nome: 'Raiz quadrada', rotulo: <span>√</span>, acao: () => caixa('sqrt') },
    { nome: 'Pi', rotulo: <span>π</span>, acao: () => digitar('π') },
    { nome: 'Igual', rotulo: <span>=</span>, acao: () => digitar('=') },
    { nome: 'Abre parênteses', rotulo: <span>(</span>, acao: () => digitar('(') },
    { nome: 'Fecha parênteses', rotulo: <span>)</span>, acao: () => digitar(')') },
    { nome: 'x', rotulo: <span className="italic">x</span>, acao: () => digitar('x') },
    { nome: 'y', rotulo: <span className="italic">y</span>, acao: () => digitar('y') },
    { nome: 'Voltar', rotulo: <ArrowLeft className="h-5 w-5" />, acao: () => mover(-1) },
    { nome: 'Avançar', rotulo: <ArrowRight className="h-5 w-5" />, acao: () => mover(1) },
  ];
  const numeros: { nome: string; rotulo: ReactNode; acao: () => void }[] = [
    ...['7', '8', '9'].map((n) => ({ nome: n, rotulo: n, acao: () => digitar(n) })),
    { nome: 'Dividido', rotulo: '÷', acao: () => digitar('÷') },
    ...['4', '5', '6'].map((n) => ({ nome: n, rotulo: n, acao: () => digitar(n) })),
    { nome: 'Vezes', rotulo: '×', acao: () => digitar('×') },
    ...['1', '2', '3'].map((n) => ({ nome: n, rotulo: n, acao: () => digitar(n) })),
    { nome: 'Menos', rotulo: '−', acao: () => digitar('-') },
    { nome: '0', rotulo: '0', acao: () => digitar('0') },
    { nome: 'Vírgula', rotulo: ',', acao: () => digitar(',') },
    { nome: 'Mais', rotulo: '+', acao: () => digitar('+') },
    { nome: 'Apagar', rotulo: <Delete className="h-5 w-5" />, acao: apagar },
  ];

  const botao = (b: { nome: string; rotulo: ReactNode; acao: () => void }, extra = '') => (
    <button key={b.nome} type="button" aria-label={b.nome} onMouseDown={(e) => e.preventDefault()} onClick={b.acao} disabled={disabled} className={`${TECLA} ${extra}`}>
      {b.rotulo}
    </button>
  );

  return (
    <div
      className="space-y-2"
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setAberto(false); }}
    >
      <div
        ref={raizRef}
        id={id}
        role="textbox"
        aria-label={`${rotulo}: ${value || 'vazio'}`}
        aria-disabled={disabled}
        tabIndex={disabled ? -1 : 0}
        onFocus={() => setAberto(true)}
        onKeyDown={teclar}
        onMouseDown={(e) => { foco(e); irPara([], arvore.length); setAberto(true); }}
        className="flex min-h-[3rem] cursor-text flex-wrap items-center rounded-[14px] border-2 border-[#0A2E4A] bg-white px-3.5 py-2 text-xl font-extrabold shadow-[0_2px_0_0_#0A2E4A] focus:outline-none focus:ring-4 focus:ring-[#2496ED]/30 aria-disabled:opacity-60"
      >
        {arvore.length === 0 && !(aberto && cursor.i === 0) && (
          <span className="text-xs font-normal text-[#5A7C99]">Toque aqui e escreva sua resposta...</span>
        )}
        {desenhar(arvore, [])}
      </div>

      {aberto && !disabled && (
        <div className="grid grid-cols-[auto_1fr] gap-3 rounded-[18px] border-[3px] border-[#0A2E4A] bg-[#EBF5FF] p-3 shadow-[0_3px_0_0_#0A2E4A]">
          <div className="grid grid-cols-3 gap-1.5">{funcoes.map((b) => botao(b, 'w-12 bg-[#F4FAFF]'))}</div>
          <div className="grid grid-cols-4 gap-1.5">{numeros.map((b) => botao(b, b.nome === 'Apagar' ? 'bg-[#D6DEE6]' : ''))}</div>
        </div>
      )}
    </div>
  );
}
