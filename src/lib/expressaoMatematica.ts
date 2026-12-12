/** Expressões que o aluno escreve: 3/4, 2^3, √(9), √[3](27), 2π, (1+2)×3. */
export type No =
  | { t: "num"; v: number; txt: string }
  | { t: "pi" }
  | { t: "neg"; a: No }
  | { t: "grupo"; a: No }
  | { t: "bin"; op: "+" | "-" | "*" | "×" | "/" | "÷"; a: No; b: No }
  | { t: "pot"; a: No; b: No }
  | { t: "raiz"; indice: No | null; a: No };

export function lerExpressao(texto: string): No | null {
  const s = texto.replace(/\s+/g, "");
  let i = 0;
  const falha = () => { throw new Error("expressão inválida"); };

  function expr(): No {
    let a = termo();
    while (s[i] === "+" || s[i] === "-") {
      const op = s[i++] as "+" | "-";
      a = { t: "bin", op, a, b: termo() };
    }
    return a;
  }
  function termo(): No {
    let a = unario();
    for (;;) {
      if ("*×/÷".includes(s[i] ?? "§")) {
        const op = s[i++] as "*" | "×" | "/" | "÷";
        a = { t: "bin", op, a, b: unario() };
      } else if (s[i] === "π" || s[i] === "(" || s[i] === "√") {
        a = { t: "bin", op: "*", a, b: unario() }; // multiplicação implícita: 2π, 2(3)
      } else return a;
    }
  }
  function unario(): No {
    if (s[i] === "-") { i++; return { t: "neg", a: unario() }; }
    const base = atomo();
    if (s[i] === "^") { i++; return { t: "pot", a: base, b: unario() }; }
    return base;
  }
  function atomo(): No {
    const c = s[i];
    if (c === "π") { i++; return { t: "pi" }; }
    if (c === "(") { i++; const a = expr(); if (s[i++] !== ")") falha(); return { t: "grupo", a }; }
    if (c === "√") {
      i++;
      let indice: No | null = null;
      if (s[i] === "[") { i++; indice = expr(); if (s[i++] !== "]") falha(); }
      if (s[i] !== "(") falha();
      return { t: "raiz", indice, a: atomo() };
    }
    const m = /^\d+(?:[.,]\d+)?/.exec(s.slice(i));
    if (!m) return falha();
    i += m[0].length;
    return { t: "num", v: Number(m[0].replace(",", ".")), txt: m[0] };
  }

  try {
    const r = expr();
    return i === s.length && s.length > 0 ? r : null;
  } catch {
    return null;
  }
}

export function calcular(n: No): number {
  switch (n.t) {
    case "num": return n.v;
    case "pi": return Math.PI;
    case "neg": return -calcular(n.a);
    case "grupo": return calcular(n.a);
    case "pot": return calcular(n.a) ** calcular(n.b);
    case "raiz": {
      const x = calcular(n.a);
      const k = n.indice ? calcular(n.indice) : 2;
      if (k === 0) return NaN;
      if (x < 0) return Number.isInteger(k) && k % 2 !== 0 ? -((-x) ** (1 / k)) : NaN;
      return x ** (1 / k);
    }
    case "bin": {
      const a = calcular(n.a), b = calcular(n.b);
      return n.op === "+" ? a + b : n.op === "-" ? a - b : n.op === "/" || n.op === "÷" ? a / b : a * b;
    }
  }
}

/** Valor numérico, ou null se não for uma expressão válida (ou não for finito). */
export function avaliarExpressao(texto: string): number | null {
  const no = lerExpressao(texto);
  if (!no) return null;
  const v = calcular(no);
  return Number.isFinite(v) ? v : null;
}
