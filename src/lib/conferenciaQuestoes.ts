import type { CampoValidacao, EstruturaQuestao } from "@/src/types";
import { CATALOGO_DIFICULDADES, canonicalizarCausaRaiz, normalizarChaveCausaRaiz } from "./causasRaiz";
import { avaliarExpressao } from "./expressaoMatematica";

/**
 * Conferência de questões geradas pela IA, feita pelo código (sem IA).
 *
 * A IA escreve, para cada etapa, a conta que leva à resposta. Aqui o código:
 * - calcula as contas (o gabarito é o resultado, nunca o número que a IA digitou);
 * - exige que cada número da conta venha do enunciado ou de uma etapa anterior (#1, #2...): um número
 *   "de cabeça" é como um resultado antigo continua sendo usado depois que outra etapa mudou;
 * - quando a resposta escrita pela IA não bate com a conta, vale a conta, e o revisor independente (que resolve sem ver
 *   o gabarito) tem de chegar ao mesmo número: a IA costuma errar a própria anotação (escreve b² no lugar de Δ), e era
 *   a falta dessa segunda opinião que tornava a "correção" antiga perigosa;
 * - recusa a raiz ambígua: duas raízes positivas sem dizer qual vale;
 * - recusa a questão que já traz a resposta no enunciado;
 * - recusa a questão que não cobra o conteúdo pedido.
 * O que só um leitor percebe (dados que se contradizem, situação sem sentido) fica para o revisor independente.
 */

type Registro = Record<string, unknown>;
const ehRegistro = (v: unknown): v is Registro => typeof v === "object" && v !== null && !Array.isArray(v);

export type TipoRecusa =
  | "estrutura"
  | "conteudo"
  | "conta"
  | "numero-fora"
  | "arredondamento"
  | "revelada"
  | "ambigua"
  | "revisor";

export type Conferencia =
  /** `notas`: o que a conferência ajustou e o revisor precisa confirmar (ex.: a IA escreveu outro número na etapa). */
  | { ok: true; questao: EstruturaQuestao; notas: string[] }
  | { ok: false; tipo: TipoRecusa; motivo: string };

const recusa = (tipo: TipoRecusa, motivo: string): Conferencia => ({ ok: false, tipo, motivo });

/* ------------------------------------------------------------------ números ------------------------------------------------------------------ */

/** Número escrito pela IA ou pelo aluno: "72000", "72.000", "1,75", "-3", "R$ 12,00". */
export function lerNumero(texto: unknown): number | null {
  if (typeof texto === "number") return Number.isFinite(texto) ? texto : null;
  if (typeof texto !== "string") return null;
  const limpo = texto.replace(/R\$|\s| /g, "").replace(/[−–—‑]/g, "-");
  // ponto de milhar só depois de um grupo que não começa com 0: "1.500" é 1500, mas "0.015" é 0,015
  if (/^-?[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(limpo)) return Number(limpo.replace(/\./g, "").replace(",", "."));
  if (/^-?\d+(,\d+)?$/.test(limpo)) return Number(limpo.replace(",", "."));
  if (/^-?\d+(\.\d+)?$/.test(limpo)) return Number(limpo);
  return calcularConta(limpo); // "5/6", "√2"...
}

// Número → gabarito no formato brasileiro ("3,5"). Exato com até 3 casas fica como está (3/8 · 45 = 16,875, comum
// em frações); o resto é arredondado para 2 casas, e o rótulo avisa o aluno.
export function formatarGabarito(valor: number): { resposta: string; arredondado: boolean } {
  const milesimos = Math.round(valor * 1000);
  if (Math.abs(valor * 1000 - milesimos) <= 1e-6) {
    return { resposta: String(milesimos / 1000 || 0).replace(".", ","), arredondado: false };
  }
  const centesimos = Math.round(valor * 100);
  const arredondado = Math.abs(valor * 100 - centesimos) > 1e-6;
  const numero = centesimos / 100 || 0; // evita "-0"
  return { resposta: String(numero).replace(".", ","), arredondado };
}

const formatar = (n: number) => formatarGabarito(n).resposta;

function quase(a: number, b: number): boolean {
  if (Number.isInteger(a) && Number.isInteger(b)) return a === b;
  return Math.abs(a - b) <= Math.max(0.01, 0.001 * Math.abs(b));
}

/* ------------------------------------------------------------------ contas ------------------------------------------------------------------- */

const SOBRESCRITOS: Record<string, string> = { "²": "^2", "³": "^3" };

function normalizarConta(conta: string): string {
  return conta
    .replace(/sqrt\s*\(/gi, "√(")
    .replace(/raiz\s*\(/gi, "√(")
    .replace(/\*\*/g, "^")
    .replace(/[·⋅]/g, "*")
    .replace(/[−–—‑]/g, "-")
    .replace(/[²³]/g, (s) => SOBRESCRITOS[s])
    .replace(/√\s*(\d+(?:[.,]\d+)?|#\d+)/g, "√($1)") // √256 → √(256)
    .replace(/\s+/g, "");
}

// sem notação científica: o leitor de expressões não entende "1e-7"
const paraExpressao = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(10));

interface AnaliseConta {
  valor: number;
  /** Números escritos na conta (sem sinal), para conferir de onde vieram. */
  literais: number[];
  /** Etapas anteriores usadas com #n (1 = primeira). */
  refs: number[];
  /** A conta é só um número, sem operação. */
  soUmNumero: boolean;
}

function analisarParte(parte: string, anteriores: readonly number[]): AnaliseConta | null {
  const normalizada = normalizarConta(parte);
  if (!normalizada) return null;
  const refs: number[] = [];
  let refInvalida = false;
  const substituida = normalizada.replace(/#(\d+)/g, (_, n: string) => {
    const k = Number(n);
    if (k < 1 || k > anteriores.length) refInvalida = true;
    else refs.push(k);
    return refInvalida ? "0" : `(${paraExpressao(anteriores[k - 1])})`;
  });
  if (refInvalida) return null;
  const valor = avaliarExpressao(substituida);
  if (valor === null) return null;
  const semRefs = normalizada.replace(/#\d+/g, "");
  const literais = [...semRefs.matchAll(/\d+(?:[.,]\d+)?/g)].map((m) => Number(m[0].replace(",", ".")));
  return { valor, literais, refs, soUmNumero: /^\(*-?\d+(?:[.,]\d+)?\)*$/.test(normalizada) };
}

function analisarConta(conta: string, anteriores: readonly number[] = []): AnaliseConta | null {
  // "x = (4+16)/4" ou "(4+16)/4 = 5": vale o primeiro lado que é conta
  for (const parte of conta.split("=")) {
    const analise = analisarParte(parte, anteriores);
    if (analise) return analise;
  }
  return null;
}

/**
 * Conta escrita pela IA → número. Aceita as grafias comuns (sqrt, **, ·, ², √256, sinal de menos tipográfico)
 * e #n para o resultado da etapa n (`anteriores` são os resultados das etapas já calculadas).
 */
export function calcularConta(conta: string, anteriores: readonly number[] = []): number | null {
  return analisarConta(conta, anteriores)?.valor ?? null;
}

/**
 * Pergunta de diagnóstico que é uma conta pura ("Quanto é 2³ − 4·1·6?") → o resultado certo.
 * Perguntas com texto ("Quanto é 10% de 50?", "Escreva 5% na forma decimal") devolvem null: ninguém confere.
 */
export function resultadoDaPerguntaDeConta(pergunta: string): number | null {
  const m = /^(?:quanto\s+(?:é|vale|dá)|calcule|qual\s+(?:é\s+)?o\s+(?:valor|resultado)\s+de)\s*:?\s*(.+?)\s*[?.]?\s*$/i.exec(pergunta.trim());
  return m ? calcularConta(m[1]) : null;
}

/** A resposta de uma pergunta de conta pura é o resultado da conta: se a IA escreveu outro número, vale a conta. */
/** O número exato em formato brasileiro ("0,015"), ou null se não tem até 4 casas decimais (1 ÷ 3 = 0,333...). */
function respostaExata(valor: number): string | null {
  const limpo = Number(valor.toFixed(10)); // tira o ruído do ponto flutuante (0.1 + 0.2)
  if (Math.abs(limpo * 10_000 - Math.round(limpo * 10_000)) > 1e-6) return null;
  return String(limpo || 0).replace(".", ",");
}

/**
 * Resposta de uma pergunta de diagnóstico "Quanto é <conta>?", conferida pelo código. Vale a conta, nunca um
 * arredondamento: o aluno é comparado com tolerância de 0,0001, então "0,02" no lugar de 0,015 marcaria como
 * lacuna quem acertou. null = descartar a pergunta (dízima, como 1 ÷ 3, não tem resposta decimal única).
 */
export function respostaConferidaDaPergunta(pergunta: string, resposta: string | number): string | number | null {
  const certa = resultadoDaPerguntaDeConta(pergunta);
  if (certa === null) return resposta;
  const escrita = lerNumero(resposta);
  if (escrita !== null && Math.abs(escrita - certa) < 0.0001) return resposta;
  const exata = respostaExata(certa);
  if (exata === null) {
    console.info(`[diagnóstico] pergunta "${pergunta}" descartada: a resposta é uma dízima, sem valor decimal único.`);
    return null;
  }
  console.info(`[diagnóstico] resposta de "${pergunta}" corrigida de "${resposta}" para "${exata}".`);
  return exata;
}

/** Para a raiz "(-b+√Δ)/(2a)", a outra raiz "(-b−√Δ)/(2a)": troca o sinal antes do √. null se a conta não tem essa forma. */
function outraRaiz(conta: string, anteriores: readonly number[]): number | null {
  for (const parte of conta.split("=")) {
    const normalizada = normalizarConta(parte);
    const sinal = /[+-](?=√)/.exec(normalizada);
    if (!sinal) continue;
    const trocada = `${normalizada.slice(0, sinal.index)}${sinal[0] === "+" ? "-" : "+"}${normalizada.slice(sinal.index + 1)}`;
    const analise = analisarParte(trocada, anteriores);
    if (analise) return analise.valor;
  }
  return null;
}

const usaRaiz = (conta: string) => normalizarConta(conta).includes("√");
const usaDiscriminante = (conta: string) => /\^2-4\*/.test(normalizarConta(conta));

/* --------------------------------------------------------------- números do enunciado --------------------------------------------------------------- */

// dígitos com separador de milhar (ponto ou espaço antes de 3 dígitos) e vírgula/ponto decimal: 1.200 · 18 000,00 · 1,75 · 2.5
const RE_TRECHO = /\d+(?:(?:[.,]|[  ](?=\d{3}\b))\d+)*/g;

function leiturasDoTrecho(trecho: string): number[] {
  const leituras: number[] = [];
  const grupos = trecho.split(/[  ]/);
  const junto = grupos.join("");
  if (junto.includes(",")) {
    const v = Number(junto.replace(/\./g, "").replace(",", "."));
    if (Number.isFinite(v)) leituras.push(v);
  } else if (/^\d{1,3}(\.\d{3})+$/.test(junto)) {
    leituras.push(Number(junto.replace(/\./g, "")), Number(junto)); // 1.200 = mil e duzentos (ou 1,2)
  } else {
    const v = Number(junto);
    if (Number.isFinite(v)) leituras.push(v);
  }
  if (grupos.length > 1) grupos.forEach((g) => leiturasDoTrecho(g).forEach((v) => leituras.push(v)));
  return leituras;
}

/**
 * Um número do enunciado e de onde ele saiu ("1,75 kg", "20%").
 * - escrito: como está no texto;
 * - derivado: o mesmo dado escrito de outro jeito (120 mil → 120000, 20% → 0,2, 3/4 → 0,75);
 * - fator: 1 ± porcentagem (20% → 1,2 e 0,8), que só serve para conferir de onde vem um número da conta.
 */
interface NumeroDoTexto {
  valor: number;
  origem: string;
  tipo: "escrito" | "derivado" | "fator";
  /** Vem com unidade de medida (kg, km, L...): pode reaparecer convertido (1,75 kg → 1750 g). */
  comUnidade: boolean;
}

// unidades em que a conversão é por 1000: kg ↔ g, km ↔ m, L ↔ mL, t ↔ kg.
// Unidade de uma letra só conta separada do número e sem expoente: "3 m" é medida, "5t²" e "60 m²" não.
const RE_UNIDADE =
  /^(?:\s*(?:kg|km|ml|quilos?|quilogramas?|gramas?|quil[oô]metros?|metros?|litros?|mililitros?|toneladas?)\b|\s+(?:m|l|t|g)\b(?![²³(]))/i;

function numerosComOrigem(texto: string): NumeroDoTexto[] {
  const numeros: NumeroDoTexto[] = [];
  const guardar = (valor: number, origem: string, tipo: NumeroDoTexto["tipo"], comUnidade = false) =>
    numeros.push({ valor: Math.round(valor * 1e9) / 1e9, origem, tipo, comUnidade });

  for (const m of texto.matchAll(RE_TRECHO)) {
    const depois = texto.slice((m.index ?? 0) + m[0].length);
    const sufixo = /^\s*(mil\b|milh(ão|ões|ao|oes)|bilh(ão|ões|ao|oes)|%)/i.exec(depois)?.[0] ?? RE_UNIDADE.exec(depois)?.[0] ?? "";
    const origem = `${m[0]}${sufixo}`.trim();
    const comUnidade = RE_UNIDADE.test(depois);
    for (const v of leiturasDoTrecho(m[0])) {
      guardar(v, origem, "escrito", comUnidade);
      if (/^\s*mil\b/i.test(depois)) guardar(v * 1e3, origem, "derivado");
      if (/^\s*milh(ão|ões|ao|oes)/i.test(depois)) guardar(v * 1e6, origem, "derivado");
      if (/^\s*bilh(ão|ões|ao|oes)/i.test(depois)) guardar(v * 1e9, origem, "derivado");
      if (/^\s*%/.test(depois)) {
        guardar(v / 100, origem, "derivado");
        guardar(1 + v / 100, origem, "fator");
        guardar(1 - v / 100, origem, "fator");
      }
    }
  }
  for (const m of texto.matchAll(/(\d+)\s*\/\s*(\d+)/g)) {
    const b = Number(m[2]);
    if (b !== 0) guardar(Number(m[1]) / b, m[0], "derivado");
  }
  return numeros;
}

/** Todos os números de um texto, do jeito que um brasileiro escreve ("120 mil", "1.200", "R$ 18 000,00", "5%", "3/4"). */
export function numerosDoTexto(texto: string): number[] {
  return [...new Set(numerosComOrigem(texto).map((n) => n.valor))];
}

const contem = (numeros: readonly number[], n: number) => numeros.some((x) => Math.abs(x - n) < 1e-9);

/** Constantes que uma conta pode usar sem estarem no enunciado (2a e 4ac de Bhaskara, porcentagem, conversão de unidade). */
const CONSTANTES_DA_CONTA = [0, 0.5, 1, 2, 3, 4, 10, 100, 1000];

/**
 * Onde o valor pedido já aparece no enunciado ("R$ 30,00"; "1,75 kg", em outra unidade), ou null.
 * Ficam de fora, porque coincidem à toa com coeficientes de equação:
 * - inteiros pequenos (raiz 2 em "2x² − 10x + 12 = 0");
 * - respostas negativas, que são raízes ou coordenadas (raiz −0,2 e um "0,2" no texto não entregam a resposta);
 * - 1 ± porcentagem (20% → 0,8), que só existe para conferir as contas.
 */
// rótulo de massa, comprimento ou volume ("Farinha por fornada (g)"); taxa não é: a unidade depois de "por" ou "/"
// ("dólares por kg", "R$/m³") ou um coeficiente
const UNIDADES_DE_MEDIDA = "(?:kg|g|t|km|m|cm|mm|l|ml|quilos?|quilogramas?|gramas?|toneladas?|metros?|quil[oô]metros?|litros?|mililitros?)";
const RE_ROTULO_DE_MEDIDA = new RegExp(`\\b${UNIDADES_DE_MEDIDA}\\b`, "i");
const RE_ROTULO_DE_TAXA = new RegExp(`coeficiente|taxa|(?:\\bpor\\s+|\\/\\s*)${UNIDADES_DE_MEDIDA}\\b`, "i");

/**
 * A resposta já aparece no enunciado? Também em outra unidade (1,75 kg → 1750 g), mas só quando a etapa pede uma
 * medida: "0,5 dólar por kg" não é "500 kg" em toneladas.
 */
function respostaNoEnunciado(valor: number, numeros: readonly NumeroDoTexto[], rotulo?: string): string | null {
  if (valor < 0 || (Number.isInteger(valor) && valor < 10)) return null;
  const podeSerConversao = rotulo === undefined || (RE_ROTULO_DE_MEDIDA.test(rotulo) && !RE_ROTULO_DE_TAXA.test(rotulo));
  for (const n of numeros) {
    if (n.tipo === "fator") continue;
    if (quase(n.valor, valor)) return `"${n.origem}"`;
    if (podeSerConversao && n.comUnidade && (quase(n.valor * 1000, valor) || quase(n.valor / 1000, valor))) {
      return `"${n.origem}", em outra unidade`;
    }
  }
  return null;
}

/** Diferenças entre dois dados do enunciado: a IA costuma escrever (300−100) já feito como 200, na taxa de variação. */
function diferencasDosDados(numeros: readonly NumeroDoTexto[]): number[] {
  const escritos = [...new Set(numeros.filter((n) => n.tipo === "escrito").map((n) => n.valor))];
  return escritos.flatMap((a, i) => escritos.slice(i + 1).map((b) => Math.abs(a - b))).filter((d) => d > 0);
}

/* ----------------------------------------------------------------- conteúdo pedido ----------------------------------------------------------------- */

/**
 * Etapas que contam como "do conteúdo" quando o professor pede cada conteúdo.
 * Resolver uma equação do 2º grau passa por Δ e Bhaskara; o resto (perímetro, conversão) é apoio.
 */
const NUCLEO_DO_CONTEUDO: Readonly<Record<string, readonly string[]>> = {
  EQ_2GRAU: ["EQ_2GRAU", "BHASKARA", "DISCRIMINANTE"],
  BHASKARA: ["BHASKARA", "DISCRIMINANTE", "EQ_2GRAU"],
  DISCRIMINANTE: ["DISCRIMINANTE", "BHASKARA", "EQ_2GRAU"],
  FUNC_QUAD: ["FUNC_QUAD", "EQ_2GRAU", "BHASKARA", "DISCRIMINANTE"],
  FUNC_AFIM: ["FUNC_AFIM", "EQ_1GRAU"],
  SISTEMAS: ["SISTEMAS", "EQ_1GRAU"],
};
/** Conteúdos cuja questão tem de RESOLVER a equação: alguma conta usa √ (fórmula de Bhaskara). */
const EXIGE_RAIZ = new Set(["EQ_2GRAU", "BHASKARA"]);
/** Conteúdo cuja questão tem de calcular Δ = b² − 4ac. */
const EXIGE_DISCRIMINANTE = new Set(["DISCRIMINANTE"]);

export interface ConteudoPedido {
  codigo: string;
  nome: string;
  /** Nomes canônicos das etapas que mostram que a questão cobra este conteúdo. */
  nucleo: ReadonlySet<string>;
  exigeRaiz: boolean;
  exigeDiscriminante: boolean;
}

export interface CriteriosConteudo {
  /** O que o professor pediu, como ele escreveu. */
  texto: string;
  /** Conteúdos do catálogo reconhecidos no pedido. Vazio = só o revisor independente confere o conteúdo. */
  conteudos: ConteudoPedido[];
}

export const SEM_CRITERIO: CriteriosConteudo = { texto: "", conteudos: [] };

/** O pedido é de resolver equação do 2º grau: a geração sorteia a equação de cada questão (ver sortearMoldes). */
export const pedeEquacaoDoSegundoGrau = (criterios: CriteriosConteudo) =>
  criterios.conteudos.some((c) => c.exigeRaiz || c.exigeDiscriminante);

const NOME_POR_CODIGO = new Map(CATALOGO_DIFICULDADES.map((d) => [d.codigo, d.nome]));
const tokens = (texto: string) => normalizarChaveCausaRaiz(texto).split(" ").filter(Boolean);
const contemSequencia = (texto: string[], trecho: string[]) =>
  trecho.length > 0 && texto.some((_, i) => trecho.every((t, j) => texto[i + j] === t));

/** Conteúdos do catálogo citados no pedido do professor ("Equação do Segundo Grau", "equações do 2º grau e Bhaskara"). */
export function criteriosDoConteudo(texto: string): CriteriosConteudo {
  const pedido = tokens(texto);
  const conteudos = CATALOGO_DIFICULDADES.filter((d) => !d.somenteSistema && d.tipo === "conceitual")
    .filter((d) => [d.nome, ...(d.sinonimos ?? [])].some((rotulo) => contemSequencia(pedido, tokens(rotulo))))
    .map((d) => ({
      codigo: d.codigo,
      nome: d.nome,
      nucleo: new Set((NUCLEO_DO_CONTEUDO[d.codigo] ?? [d.codigo]).map((c) => NOME_POR_CODIGO.get(c) ?? c)),
      exigeRaiz: EXIGE_RAIZ.has(d.codigo),
      exigeDiscriminante: EXIGE_DISCRIMINANTE.has(d.codigo),
    }));
  return { texto, conteudos };
}

/** Por que a questão está fora do conteúdo pedido; null se cobra algum dos conteúdos. `contas` null = questão sem contas (banco). */
function motivoForaDoConteudo(categorias: string[], contas: string[] | null, criterios: CriteriosConteudo): string | null {
  if (criterios.conteudos.length === 0) return null;
  const nomes = criterios.conteudos.map((c) => c.nome).join(" ou ");
  const comEtapa = criterios.conteudos.filter((c) => categorias.some((cat) => c.nucleo.has(cat)));
  if (comEtapa.length === 0) {
    const cobradas = [...new Set(categorias.filter(Boolean))].join(", ") || "nenhuma lacuna";
    return `fora do conteúdo pedido: nenhuma etapa é de ${nomes} (as etapas cobram ${cobradas})`;
  }
  if (contas === null) return null;
  const atende = comEtapa.some(
    (c) => (!c.exigeRaiz || contas.some(usaRaiz)) && (!c.exigeDiscriminante || contas.some(usaDiscriminante))
  );
  return atende ? null : `fora do conteúdo pedido (${nomes}): nenhuma conta resolve a equação pela fórmula de Bhaskara`;
}

/* ------------------------------------------------------------------ conferência ------------------------------------------------------------------ */

/**
 * Mínimo de etapas, como a main já pedia: com 2, a IA reduzia toda questão a "Δ e raiz positiva" e a situação virava
 * enfeite. A 3ª etapa usa o resultado na situação (perímetro, custo total, tempo).
 */
export const MINIMO_ETAPAS = 3;

/** Etapas que calculam a raiz de uma equação do 2º grau: nelas a outra raiz também precisa ser descartada. */
const CATEGORIAS_DE_RAIZ = new Set(["Fórmula de Bhaskara", "Equação de 2º Grau"]);

function respostaBateComConta(escrita: unknown, valor: number): boolean {
  const daIa = lerNumero(escrita);
  if (daIa === null) return false;
  if (Math.abs(daIa - valor) <= 0.005) return true;
  // "333,3" para 333,333...: mesma conta, com menos casas
  const casas = (String(escrita).split(/[.,]/)[1] ?? "").length;
  return casas >= 1 && Math.abs(daIa - Number(valor.toFixed(casas))) < 1e-9;
}

function categoriaDoCampo(mapeamentos: Registro[], id: unknown): string {
  const erro = mapeamentos.find((m) => m.id === id)?.erroProvavel;
  return typeof erro === "string" ? canonicalizarCausaRaiz(erro, "") : "";
}

/** Tira de cada mapeamento os erros comuns iguais à resposta certa: senão o acerto viraria diagnóstico de erro. */
function semErroComumIgualAoGabarito(mapeamentos: Registro[], gabaritos: Map<unknown, number>): Registro[] {
  return mapeamentos
    .filter((m) => gabaritos.has(m.id))
    .map((m) => {
      if (!Array.isArray(m.errosComuns)) return m;
      const certo = gabaritos.get(m.id)!;
      const errosComuns = m.errosComuns.filter((e) => {
        const v = ehRegistro(e) ? lerNumero(String(e.valor ?? "")) : null;
        return v === null || Math.abs(v - certo) > 0.0001;
      });
      return { ...m, errosComuns };
    });
}

/**
 * Confere uma questão da IA (já no formato completo, com a "conta" de cada campo).
 * Devolve a questão pronta (gabarito calculado, sem as contas) ou o motivo da recusa.
 */
export function conferirQuestao(entrada: unknown, criterios: CriteriosConteudo = SEM_CRITERIO): Conferencia {
  if (!ehRegistro(entrada)) return recusa("estrutura", "não é um objeto");
  const enunciado = typeof entrada.enunciado === "string" ? entrada.enunciado.trim() : "";
  if (!enunciado) return recusa("estrutura", "sem enunciado");
  const campos = Array.isArray(entrada.camposValidacao) ? entrada.camposValidacao.filter(ehRegistro) : [];
  if (campos.length === 0) return recusa("estrutura", "sem etapas");
  const mapeamentos = Array.isArray(entrada.mapeamentoDeErros) ? entrada.mapeamentoDeErros.filter(ehRegistro) : [];

  const contas = campos.map((c) => (typeof c.conta === "string" ? c.conta : ""));
  const semConta = contas.findIndex((c) => !c.trim());
  if (semConta >= 0) return recusa("conta", `a etapa ${semConta + 1} veio sem conta`);
  // o conteúdo vem antes das contas: é o defeito que mais importa para o professor
  const foraDoConteudo = motivoForaDoConteudo(campos.map((c) => categoriaDoCampo(mapeamentos, c.id)), contas, criterios);
  if (foraDoConteudo) return recusa("conteudo", foraDoConteudo);

  const doEnunciado = numerosComOrigem(enunciado);
  const numeros = [...new Set(doEnunciado.map((n) => n.valor))];
  const diferencas = diferencasDosDados(doEnunciado);
  const valores: number[] = [];
  const exatos: boolean[] = [];
  const conferidos: CampoValidacao[] = [];
  const notas: string[] = [];

  for (const [j, campo] of campos.entries()) {
    const etapa = j + 1;
    const analise = analisarConta(contas[j], valores);
    if (!analise) return recusa("conta", `a conta da etapa ${etapa} não é uma expressão válida: "${contas[j]}"`);

    const refArredondada = analise.refs.find((k) => !exatos[k - 1]);
    if (refArredondada) return recusa("arredondamento", `a etapa ${etapa} usa o resultado arredondado da etapa ${refArredondada}`);
    for (const n of analise.literais) {
      if (CONSTANTES_DA_CONTA.includes(n) || contem(numeros, n) || contem(diferencas, n)) continue;
      const k = valores.findIndex((v) => Math.abs(v - n) <= 0.005);
      if (k >= 0 && exatos[k]) continue; // o mesmo resultado, redigitado
      if (k >= 0) return recusa("arredondamento", `a etapa ${etapa} usa ${formatar(n)}, o resultado arredondado da etapa ${k + 1}`);
      return recusa("numero-fora", `a conta da etapa ${etapa} usa ${formatar(n)}, que não está no enunciado nem é resultado de etapa anterior`);
    }

    const { resposta, arredondado } = formatarGabarito(analise.valor);
    // a etapa que só repete um dado ("conta": "30") também entrega a resposta, mesmo com número pequeno
    const revelada = respostaNoEnunciado(analise.valor, doEnunciado, String(campo.label ?? "")) ?? (analise.soUmNumero && contem(numeros, Math.abs(analise.valor)) ? "como dado" : null);
    if (revelada) return recusa("revelada", `a resposta da etapa ${etapa} (${resposta}) já está no enunciado (${revelada})`);

    // "Raiz positiva" de x² − 7x + 12 = 0: 3 e 4 servem, e o aluno que responder 3 seria marcado errado
    if (CATEGORIAS_DE_RAIZ.has(categoriaDoCampo(mapeamentos, campo.id)) && analise.valor > 0 && !/maior|menor/i.test(String(campo.label))) {
      const outra = outraRaiz(contas[j], valores);
      if (outra !== null && outra > 0.005 && Math.abs(outra - analise.valor) > 0.005) {
        return recusa("ambigua", `a etapa ${etapa} pede uma raiz, mas ${resposta} e ${formatar(outra)} são positivas e nada diz qual vale`);
      }
    }
    if (!respostaBateComConta(campo.respostaCorreta, analise.valor)) {
      notas.push(`a IA escreveu ${String(campo.respostaCorreta)} na etapa ${etapa}, mas a conta dá ${resposta}: vale a conta, se o revisor chegar a ela`);
    }

    valores.push(analise.valor);
    exatos.push(!arredondado);
    const semConta = { ...campo };
    delete semConta.conta; // a conta revela a resposta: não vai para o banco nem para o aluno
    conferidos.push({
      ...semConta,
      id: String(campo.id),
      label: arredondado ? `${String(campo.label)} (com 2 casas decimais)` : String(campo.label),
      tipo: "numero",
      respostaCorreta: resposta,
    } as CampoValidacao);
  }

  if (conferidos.length < MINIMO_ETAPAS) return recusa("estrutura", `só ${conferidos.length} etapa(s); o mínimo é ${MINIMO_ETAPAS}`);

  const gabaritos = new Map<unknown, number>(conferidos.map((c) => [c.id, lerNumero(c.respostaCorreta) as number]));
  return {
    ok: true,
    notas,
    questao: {
      ...(entrada as unknown as EstruturaQuestao),
      enunciado,
      camposValidacao: conferidos,
      mapeamentoDeErros: semErroComumIgualAoGabarito(mapeamentos, gabaritos) as unknown as EstruturaQuestao["mapeamentoDeErros"],
    },
  };
}

/**
 * Questão do banco da comunidade: a conta não é guardada, então confere só o que dá sem ela
 * (estrutura, gabarito numérico, resposta fora do enunciado, conteúdo pelas lacunas). O resto fica com o revisor.
 */
export function conferirQuestaoSemConta(questao: EstruturaQuestao, criterios: CriteriosConteudo = SEM_CRITERIO): Conferencia {
  const enunciado = typeof questao?.enunciado === "string" ? questao.enunciado.trim() : "";
  if (!enunciado) return recusa("estrutura", "sem enunciado");
  const campos = Array.isArray(questao.camposValidacao) ? questao.camposValidacao : [];
  if (campos.length === 0) return recusa("estrutura", "sem etapas");
  const mapeamentos = (Array.isArray(questao.mapeamentoDeErros) ? questao.mapeamentoDeErros : []) as unknown as Registro[];

  const foraDoConteudo = motivoForaDoConteudo(campos.map((c) => categoriaDoCampo(mapeamentos, c.id)), null, criterios);
  if (foraDoConteudo) return recusa("conteudo", foraDoConteudo);

  const doEnunciado = numerosComOrigem(enunciado);
  for (const [j, campo] of campos.entries()) {
    const valor = lerNumero(campo.respostaCorreta);
    if (valor === null) return recusa("estrutura", `o gabarito da etapa ${j + 1} ("${String(campo.respostaCorreta)}") não é um número conferível`);
    const revelada = respostaNoEnunciado(valor, doEnunciado, String(campo.label ?? ""));
    if (revelada) return recusa("revelada", `a resposta da etapa ${j + 1} (${formatar(valor)}) já está no enunciado (${revelada})`);
  }
  if (campos.length < MINIMO_ETAPAS) return recusa("estrutura", `só ${campos.length} etapa(s); o mínimo é ${MINIMO_ETAPAS}`);
  return { ok: true, questao, notas: [] };
}
