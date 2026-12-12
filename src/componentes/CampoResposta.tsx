'use client';

import { type ReactNode, useRef, useState } from 'react';
import { lerExpressao, type No } from '@/src/lib/expressaoMatematica';

type Ferramenta = {
  nome: string;
  rotulo: string;
  campos: string[]; // vazio = insere direto
  montar: (v: string[]) => string;
};

// parênteses só quando o pedaço tem operação: 2^3 mas (a+b)^2
const emb = (t: string) => (/^-?[\d.,]+$|^π$/.test(t) ? t : `(${t})`);

const FERRAMENTAS: Ferramenta[] = [
  { nome: 'Fração', rotulo: 'a⁄b', campos: ['Numerador', 'Denominador'], montar: ([n, d]) => `${emb(n)}/${emb(d)}` },
  { nome: 'Potência', rotulo: 'xⁿ', campos: ['Base', 'Expoente'], montar: ([b, e]) => `${emb(b)}^${emb(e)}` },
  { nome: 'Raiz quadrada', rotulo: '√', campos: ['Dentro da raiz'], montar: ([x]) => `√(${x})` },
  { nome: 'Raiz de índice n', rotulo: 'ⁿ√', campos: ['Índice', 'Dentro da raiz'], montar: ([n, x]) => `√[${n}](${x})` },
  { nome: 'Pi', rotulo: 'π', campos: [], montar: () => 'π' },
  { nome: 'Vezes', rotulo: '×', campos: [], montar: () => '×' },
  { nome: 'Dividido', rotulo: '÷', campos: [], montar: () => '÷' },
  { nome: 'Parênteses', rotulo: '( )', campos: [], montar: () => '()' },
];

const CAIXA = 'w-20 rounded-lg border-2 border-[#0A2E4A] bg-white px-2 py-1 text-center text-sm font-extrabold focus:outline-none focus:ring-4 focus:ring-[#2496ED]/30';
const BOTAO = 'cursor-pointer rounded-[12px] border-2 border-[#0A2E4A] bg-[#EBF5FF] px-2.5 py-1 text-sm font-extrabold shadow-[0_2px_0_0_#0A2E4A] active:translate-y-0.5 active:shadow-none disabled:opacity-60';

function Frac({ a, b }: { a: ReactNode; b: ReactNode }) {
  return (
    <span className="mx-0.5 inline-flex flex-col items-center align-middle leading-tight">
      <span className="px-1">{a}</span>
      <span className="h-[2px] w-full bg-[#0A2E4A]" />
      <span className="px-1">{b}</span>
    </span>
  );
}

/** Desenha a expressão como no caderno: fração empilhada, expoente em cima, radical. */
function desenhar(n: No): ReactNode {
  switch (n.t) {
    case 'num': return n.txt;
    case 'pi': return 'π';
    case 'neg': return <>−{desenhar(n.a)}</>;
    case 'grupo': return <>({desenhar(n.a)})</>;
    case 'pot': return <>{desenhar(n.a)}<sup className="text-[0.7em]">{desenhar(n.b)}</sup></>;
    case 'raiz': {
      const dentro = n.a.t === 'grupo' ? n.a.a : n.a;
      return (
        <>
          {n.indice && <sup className="text-[0.6em]">{desenhar(n.indice)}</sup>}
          √<span className="border-t-2 border-[#0A2E4A] px-0.5">{desenhar(dentro)}</span>
        </>
      );
    }
    case 'bin':
      if (n.op === '/') {
        const solto = (x: No) => (x.t === 'grupo' ? x.a : x);
        return <Frac a={desenhar(solto(n.a))} b={desenhar(solto(n.b))} />;
      }
      return <>{desenhar(n.a)} {n.op === '*' ? '×' : n.op} {desenhar(n.b)}</>;
  }
}

type Props = {
  id: string;
  value: string;
  onChange: (valor: string) => void;
  disabled?: boolean;
  maxLength: number;
};

/** Campo de resposta com barra de formatação matemática. O valor guardado é texto (3/4, 2^3, √(9)). */
export default function CampoResposta({ id, value, onChange, disabled, maxLength }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [aberta, setAberta] = useState<Ferramenta | null>(null);
  const [valores, setValores] = useState<string[]>([]);
  const completo = aberta !== null && valores.length === aberta.campos.length && valores.every((v) => v.trim() !== '');

  function inserir(texto: string, cursorDentro = false) {
    const ini = inputRef.current?.selectionStart ?? value.length;
    const fim = inputRef.current?.selectionEnd ?? value.length;
    onChange((value.slice(0, ini) + texto + value.slice(fim)).slice(0, maxLength));
    const pos = ini + texto.length - (cursorDentro ? 1 : 0);
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.setSelectionRange(pos, pos);
    });
  }

  function escolher(f: Ferramenta) {
    if (f.campos.length === 0) return inserir(f.montar([]), f.nome === 'Parênteses');
    setAberta(aberta?.nome === f.nome ? null : f);
    setValores(f.campos.map(() => ''));
  }

  function confirmar() {
    if (!aberta || !completo) return;
    inserir(aberta.montar(valores.map((v) => v.trim())));
    setAberta(null);
  }

  const arvore = lerExpressao(value);
  const mostrarPrevia = arvore !== null && /[/^√π×÷(]/.test(value);

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        id={id}
        maxLength={maxLength}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        placeholder="Insira sua resposta aqui..."
        className="w-full rounded-[14px] border-2 border-[#0A2E4A] bg-white px-3.5 py-2 text-xs font-semibold shadow-[0_2px_0_0_#0A2E4A] placeholder:font-normal placeholder:text-[#5A7C99] focus:outline-none focus:ring-4 focus:ring-[#2496ED]/30"
      />

      <div className="flex flex-wrap gap-1.5" role="toolbar" aria-label="Formatar resposta matemática">
        {FERRAMENTAS.map((f) => (
          <button
            key={f.nome}
            type="button"
            title={f.nome}
            aria-label={f.nome}
            aria-pressed={aberta?.nome === f.nome}
            disabled={disabled}
            onClick={() => escolher(f)}
            className={`${BOTAO} ${aberta?.nome === f.nome ? 'bg-[#BFE0FF]' : ''}`}
          >
            {f.rotulo}
          </button>
        ))}
      </div>

      {aberta && (
        <div className="flex flex-wrap items-end gap-3 rounded-xl border-2 border-[#0A2E4A] bg-[#EBF5FF] p-3">
          {aberta.campos.map((rotulo, i) => (
            <label key={rotulo} className="flex flex-col items-center gap-1 text-[11px] font-extrabold text-[#4A6B85]">
              {rotulo}
              <input
                value={valores[i] ?? ''}
                onChange={(e) => setValores((v) => v.map((x, j) => (j === i ? e.target.value : x)))}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); confirmar(); } }}
                autoFocus={i === 0}
                className={CAIXA}
              />
            </label>
          ))}
          <button type="button" onClick={confirmar} disabled={!completo} className={`${BOTAO} bg-white`}>
            Inserir
          </button>
        </div>
      )}

      {mostrarPrevia && (
        <p className="flex flex-wrap items-center gap-1.5 text-base font-extrabold">
          <span className="text-xs font-bold text-[#4A6B85]">Como vai aparecer:</span>
          <span>{desenhar(arvore)}</span>
        </p>
      )}
    </div>
  );
}
