import baseCurricular from "./causasRaizBase.json";

export const MINIMO_ERROS_CAUSA_RAIZ = 2;

/**
 * - conceitual: não domina o conteúdo
 * - procedimental: domina o conteúdo, mas errou a execução
 * - interpretacao: não entendeu o que o enunciado pedia
 * - chute: respondeu sem tentar resolver (sinais de tempo/padrão)
 */
export type TipoDificuldade = "conceitual" | "procedimental" | "interpretacao" | "chute";

export interface Dificuldade {
  codigo: string;
  nome: string;
  tipo: TipoDificuldade;
  definicao: string;
  sinonimos?: string[];
  /** Atribuída só pelo sistema (sinais de resposta), nunca pela IA. */
  somenteSistema?: boolean;
}

/** Fonte única de verdade: cada dificuldade tem um código e um nome canônico. */
export const CATALOGO_DIFICULDADES: readonly Dificuldade[] = [
  { codigo: "OPER_BASICAS", nome: "Operações Básicas", tipo: "conceitual", definicao: "adição, subtração, multiplicação e divisão de números inteiros", sinonimos: ["Multiplicação", "Divisão", "Adição", "Subtração", "Tabuada", "Aritmética Básica"] },
  { codigo: "REGRA_SINAIS", nome: "Regra de Sinais", tipo: "conceitual", definicao: "operações com números negativos", sinonimos: ["Números Negativos", "Números Inteiros"] },
  { codigo: "FRAC_SOMA", nome: "Soma de Frações", tipo: "conceitual", definicao: "somar ou subtrair frações (inclui MMC dos denominadores)", sinonimos: ["Adição de Frações", "Subtração de Frações", "MMC"] },
  { codigo: "FRAC_MULT", nome: "Multiplicação de Frações", tipo: "conceitual", definicao: "multiplicar frações e simplificar o resultado" },
  { codigo: "FRAC_DIV", nome: "Divisão de Frações", tipo: "conceitual", definicao: "dividir frações (inverter a segunda e multiplicar)" },
  { codigo: "DECIMAIS", nome: "Operações com Decimais", tipo: "conceitual", definicao: "operar com números decimais e posicionar a vírgula", sinonimos: ["Números Decimais"] },
  { codigo: "RAZAO_PROP", nome: "Razão e Proporção", tipo: "conceitual", definicao: "montar e comparar razões entre grandezas", sinonimos: ["Proporcionalidade", "Escala"] },
  { codigo: "REGRA_TRES", nome: "Regra de Três", tipo: "conceitual", definicao: "regra de três simples ou composta, direta ou inversa", sinonimos: ["Regra de Três Simples", "Regra de Três Composta"] },
  { codigo: "PORCENTAGEM", nome: "Porcentagem", tipo: "conceitual", definicao: "calcular percentuais, aumentos e descontos", sinonimos: ["Percentual", "Cálculo de Porcentagem", "Desconto"] },
  { codigo: "JUROS_SIMPLES", nome: "Juros Simples", tipo: "conceitual", definicao: "juros calculados sempre sobre o capital inicial" },
  { codigo: "JUROS_COMPOSTOS", nome: "Juros Compostos", tipo: "conceitual", definicao: "juros sobre juros, montante M = C(1+i)^t" },
  { codigo: "EQ_1GRAU", nome: "Equação de 1º Grau", tipo: "conceitual", definicao: "isolar a incógnita em equações lineares", sinonimos: ["Equação Linear", "Equação do Primeiro Grau"] },
  { codigo: "EQ_2GRAU", nome: "Equação de 2º Grau", tipo: "conceitual", definicao: "montar e resolver equações quadráticas", sinonimos: ["Equação Quadrática", "Equação do Segundo Grau"] },
  { codigo: "BHASKARA", nome: "Fórmula de Bhaskara", tipo: "conceitual", definicao: "aplicar x = (-b ± √Δ) / 2a", sinonimos: ["Bhaskara"] },
  { codigo: "DISCRIMINANTE", nome: "Cálculo de Discriminante", tipo: "conceitual", definicao: "calcular Δ = b² - 4ac", sinonimos: ["Delta", "Discriminante"] },
  { codigo: "SISTEMAS", nome: "Sistema de Equações", tipo: "conceitual", definicao: "resolver sistemas por substituição ou adição", sinonimos: ["Sistemas Lineares"] },
  { codigo: "FUNC_AFIM", nome: "Função Afim", tipo: "conceitual", definicao: "f(x) = ax + b: coeficientes, raiz e crescimento", sinonimos: ["Função de 1º Grau", "Função Linear"] },
  { codigo: "FUNC_QUAD", nome: "Função Quadrática", tipo: "conceitual", definicao: "f(x) = ax² + bx + c: vértice, raízes e concavidade", sinonimos: ["Função de 2º Grau", "Parábola"] },
  { codigo: "GRAFICO", nome: "Interpretação de Gráfico", tipo: "conceitual", definicao: "ler valores e tendências em gráficos e tabelas", sinonimos: ["Leitura de Gráfico", "Leitura de Tabela"] },
  { codigo: "POTENCIACAO", nome: "Potenciação", tipo: "conceitual", definicao: "calcular potências e aplicar suas propriedades", sinonimos: ["Potência", "Expoentes", "Propriedades de Potência"] },
  { codigo: "RADICIACAO", nome: "Radiciação", tipo: "conceitual", definicao: "calcular raízes e simplificar radicais", sinonimos: ["Raiz Quadrada", "Radicais"] },
  { codigo: "FATORACAO", nome: "Produtos Notáveis e Fatoração", tipo: "conceitual", definicao: "expandir e fatorar expressões algébricas", sinonimos: ["Produtos Notáveis", "Fatoração"] },
  { codigo: "PITAGORAS", nome: "Teorema de Pitágoras", tipo: "conceitual", definicao: "a² = b² + c² em triângulos retângulos", sinonimos: ["Pitágoras"] },
  { codigo: "SEMELHANCA", nome: "Semelhança de Triângulos", tipo: "conceitual", definicao: "proporção entre lados de triângulos semelhantes" },
  { codigo: "AREA", nome: "Área de Figuras Planas", tipo: "conceitual", definicao: "fórmulas de área de figuras planas", sinonimos: ["Área", "Cálculo de Área"] },
  { codigo: "PERIMETRO", nome: "Perímetro", tipo: "conceitual", definicao: "soma dos lados ou comprimento do contorno" },
  { codigo: "VOLUME", nome: "Volume de Sólidos", tipo: "conceitual", definicao: "fórmulas de volume de sólidos geométricos", sinonimos: ["Volume", "Cálculo de Volume"] },
  { codigo: "UNIDADES", nome: "Conversão de Unidades", tipo: "conceitual", definicao: "converter unidades de medida", sinonimos: ["Unidades de Medida"] },
  { codigo: "ESTATISTICA", nome: "Média e Estatística", tipo: "conceitual", definicao: "média, mediana e moda", sinonimos: ["Média Aritmética", "Estatística", "Mediana", "Moda"] },
  { codigo: "PROBABILIDADE", nome: "Probabilidade", tipo: "conceitual", definicao: "casos favoráveis sobre casos possíveis" },
  { codigo: "COMBINATORIA", nome: "Análise Combinatória", tipo: "conceitual", definicao: "princípio multiplicativo, arranjos e combinações", sinonimos: ["Combinatória", "Princípio Fundamental da Contagem"] },
  { codigo: "INTERPRETACAO", nome: "Interpretação de Enunciado", tipo: "interpretacao", definicao: "não identificar o que o problema pede ou quais dados usar", sinonimos: ["Leitura do Enunciado", "Interpretação de Texto", "Interpretação do Problema"] },
  { codigo: "PROCEDIMENTO", nome: "Erro de Procedimento", tipo: "procedimental", definicao: "domina o conteúdo, mas errou a execução (conta, ordem, transcrição)", sinonimos: ["Erro de Cálculo", "Desatenção", "Desatenção ou Erro de Cálculo"], somenteSistema: true },
  { codigo: "CHUTE", nome: "Possível Chute", tipo: "chute", definicao: "resposta rápida demais ou sem padrão de resolução", somenteSistema: true },
];

/** Nomes que a IA pode usar no mapeamento de erros (mantido para compatibilidade). */
export const CAUSAS_RAIZ_CANONICAS = CATALOGO_DIFICULDADES.filter((d) => !d.somenteSistema).map((d) => d.nome);

const PREPOSICOES_CONECTORES = new Set([
  "de",
  "da",
  "do",
  "das",
  "dos",
  "e",
  "em",
  "na",
  "no",
  "nas",
  "nos",
  "com",
  "para",
  "por",
]);

function singularizarToken(token: string): string {
  if (token.length <= 3) return token;
  if (token.endsWith("oes") || token.endsWith("aes")) {
    return `${token.slice(0, -3)}ao`;
  }
  if (token.endsWith("ais") && token.length > 4) {
    return `${token.slice(0, -3)}al`;
  }
  if (token.endsWith("eis") && token.length > 4) {
    return `${token.slice(0, -3)}el`;
  }
  if (token.endsWith("ois") && token.length > 4) {
    return `${token.slice(0, -3)}ol`;
  }
  if (token.endsWith("s") && !token.endsWith("ss") && !token.endsWith("us")) {
    return token.slice(0, -1);
  }
  return token;
}

export function normalizarChaveCausaRaiz(texto: string): string {
  const limpo = texto
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/(\d+)[º°o]\b/g, "$1")
    .replace(/[^a-z0-9\s]/g, " ");

  const tokens = limpo
    .split(/\s+/)
    .filter((token) => token.length > 0 && !PREPOSICOES_CONECTORES.has(token))
    .map(singularizarToken);

  return tokens.join(" ");
}

// aceita nome, código ou sinônimo e devolve sempre o nome canônico
const MAPA_CANONICO = new Map<string, string>(
  CATALOGO_DIFICULDADES.flatMap((d) =>
    [d.nome, d.codigo, ...(d.sinonimos ?? [])].map((rotulo) => [normalizarChaveCausaRaiz(rotulo), d.nome] as const)
  )
);
const POR_NOME = new Map(CATALOGO_DIFICULDADES.map((d) => [d.nome, d]));

/** Tipo da dificuldade; causas fora do catálogo são tratadas como conceituais. */
export function tipoDaCausa(nome: string): TipoDificuldade {
  return POR_NOME.get(canonicalizarCausaRaiz(nome))?.tipo ?? "conceitual";
}

export function canonicalizarCausaRaiz(texto: string, fallback = "Conceito Geral"): string {
  const tratado = texto.trim();
  if (!tratado) return fallback;

  const chave = normalizarChaveCausaRaiz(tratado);
  if (!chave) return fallback;

  return MAPA_CANONICO.get(chave) ?? tratado;
}

export function agruparCausasRaiz(
  ocorrencias: Iterable<readonly [string, number]>,
  minimoErros: number = MINIMO_ERROS_CAUSA_RAIZ
): Array<{ causaRaiz: string; totalErros: number }> {
  const agrupado = new Map<string, { causaRaiz: string; totalErros: number; melhorContagem: number }>();

  for (const [bruto, quantidade] of ocorrencias) {
    if (quantidade <= 0) continue;
    const rotulo = canonicalizarCausaRaiz(bruto);
    const chave = normalizarChaveCausaRaiz(rotulo) || rotulo.toLowerCase();
    const existente = agrupado.get(chave);

    if (!existente) {
      agrupado.set(chave, {
        causaRaiz: rotulo,
        totalErros: quantidade,
        melhorContagem: quantidade,
      });
      continue;
    }

    existente.totalErros += quantidade;
    if (MAPA_CANONICO.has(chave) || quantidade > existente.melhorContagem) {
      existente.causaRaiz = MAPA_CANONICO.get(chave) ?? rotulo;
      existente.melhorContagem = quantidade;
    }
  }

  return Array.from(agrupado.values())
    .filter((item) => item.totalErros >= minimoErros)
    .map(({ causaRaiz, totalErros }) => ({ causaRaiz, totalErros }))
    .sort((a, b) => b.totalErros - a.totalErros || a.causaRaiz.localeCompare(b.causaRaiz, "pt-BR"));
}

/**
 * Pré-requisitos por código, derivados do grafo de habilidades BNCC/Saeb da base curricular.
 * Não edite o JSON à mão: rode "data/base_matematica/scripts/gerar_causas_raiz.py".
 */
export const PREREQUISITOS: Readonly<Record<string, readonly string[]>> = baseCurricular.prerequisitos;

const NOME_POR_CODIGO = new Map(CATALOGO_DIFICULDADES.map((d) => [d.codigo, d.nome]));

/** Pré-requisitos diretos de uma dificuldade, pelo nome canônico. Fora do catálogo: nenhum. */
export function prerequisitosDe(causa: string): string[] {
  const codigo = POR_NOME.get(canonicalizarCausaRaiz(causa))?.codigo;
  return (codigo ? PREREQUISITOS[codigo] ?? [] : []).map((c) => NOME_POR_CODIGO.get(c) as string);
}

// ---------- BNCC: habilidades, conteúdos e relações que sustentam cada pré-requisito

export interface HabilidadeBncc {
  codigo: string;
  ano: number;
  descricao: string;
}

export interface ConteudoIteach {
  id: string;
  nome: string;
  anos: number[];
  /** Códigos BNCC que o conteúdo decompõe. */
  habilidades: string[];
}

/** "O CONTEÚDO/HABILIDADE de é necessário para o para", com a justificativa pedagógica. */
export interface Relacao<T> {
  de: T;
  para: T;
  justificativa: string;
}

export interface RelacaoPrerequisito {
  /** Nome canônico do pré-requisito. */
  prerequisito: string;
  conteudos: Relacao<ConteudoIteach>[];
  habilidades: Relacao<HabilidadeBncc>[];
}

type Tripla = readonly [string, string, string];
type Evidencia = { habilidades: readonly Tripla[]; conteudos: readonly Tripla[] };

const BNCC = baseCurricular.bncc as Readonly<Record<string, { ano: number; descricao: string }>>;
const CONTEUDOS_ITEACH = baseCurricular.conteudosIteach as Readonly<
  Record<string, { nome: string; anos: number[]; habilidades: string[] }>
>;
const HABILIDADES_POR_CODIGO = baseCurricular.habilidades as Readonly<Record<string, readonly string[]>>;
const CONTEUDOS_POR_CODIGO = baseCurricular.conteudos as Readonly<Record<string, readonly string[]>>;
const EVIDENCIAS = baseCurricular.evidencias as unknown as Readonly<Record<string, Readonly<Record<string, Evidencia>>>>;

const codigoDe = (causa: string) => POR_NOME.get(canonicalizarCausaRaiz(causa))?.codigo;

export function habilidadeBncc(codigo: string): HabilidadeBncc | null {
  const h = BNCC[codigo];
  return h ? { codigo, ano: h.ano, descricao: h.descricao } : null;
}

export function conteudoIteach(id: string): ConteudoIteach | null {
  const c = CONTEUDOS_ITEACH[id];
  return c ? { id, nome: c.nome, anos: c.anos, habilidades: c.habilidades } : null;
}

/** Habilidades BNCC (EF) da dificuldade, aceitando sinônimos. Fora do catálogo ou fora da BNCC EF: nenhuma. */
export function habilidadesBnccDe(causa: string): HabilidadeBncc[] {
  const codigo = codigoDe(causa);
  return (codigo ? HABILIDADES_POR_CODIGO[codigo] ?? [] : []).flatMap((h) => habilidadeBncc(h) ?? []);
}

/** Conteúdos iTeach (decomposição das habilidades BNCC) que formam a dificuldade. */
export function conteudosIteachDe(causa: string): ConteudoIteach[] {
  const codigo = codigoDe(causa);
  return (codigo ? CONTEUDOS_POR_CODIGO[codigo] ?? [] : []).flatMap((c) => conteudoIteach(c) ?? []);
}

/**
 * Por que cada pré-requisito direto vem antes da dificuldade: as relações BNCC (habilidade → habilidade) e
 * entre conteúdos (conteúdo → conteúdo) que o sustentam. Pré-requisitos escritos à mão (fora da BNCC EF)
 * aparecem sem relações.
 */
export function relacoesDePrerequisito(causa: string): RelacaoPrerequisito[] {
  const codigo = codigoDe(causa);
  if (!codigo) return [];
  const porPre = EVIDENCIAS[codigo] ?? {};
  const montar = <T>(triplas: readonly Tripla[], achar: (x: string) => T | null): Relacao<T>[] =>
    triplas.flatMap(([de, para, justificativa]) => {
      const a = achar(de);
      const b = achar(para);
      return a && b ? [{ de: a, para: b, justificativa }] : [];
    });
  return (PREREQUISITOS[codigo] ?? []).map((pre) => ({
    prerequisito: NOME_POR_CODIGO.get(pre) as string,
    conteudos: montar(porPre[pre]?.conteudos ?? [], conteudoIteach),
    habilidades: montar(porPre[pre]?.habilidades ?? [], habilidadeBncc),
  }));
}

const listaBncc = (codigos: readonly string[]) => (codigos.length ? ` (${codigos.join(", ")})` : "");

/**
 * Uma frase por relação: "CONTEÚDO X (códigos) é necessário para CONTEÚDO Y (códigos): justificativa".
 * Prefere as relações entre conteúdos, que têm nome; sem elas, usa as relações entre habilidades.
 */
export function explicarPrerequisitos(causa: string, maximoPorPrerequisito = 1): string[] {
  return relacoesDePrerequisito(causa).flatMap((r) => {
    const frases = r.conteudos.length
      ? r.conteudos.map(
          (c) =>
            `${c.de.nome}${listaBncc(c.de.habilidades)} é necessário para ${c.para.nome}${listaBncc(c.para.habilidades)}: ${c.justificativa}`
        )
      : r.habilidades.map((h) => `${h.de.codigo} é necessária para ${h.para.codigo}: ${h.justificativa}`);
    return (frases.length ? frases : [`${r.prerequisito} vem antes de ${canonicalizarCausaRaiz(causa)}.`])
      .slice(0, maximoPorPrerequisito)
      .map((f) => `[${r.prerequisito} → ${canonicalizarCausaRaiz(causa)}] ${f}`);
  });
}
