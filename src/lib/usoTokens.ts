/** Tokens gastos numa geração de avaliação, somando todas as chamadas à IA. */
export interface UsoTokens {
  chamadas: number;
  entrada: number;
  /** Parte da entrada que o Groq reaproveitou do cache: não conta no limite de tokens por minuto. */
  emCache: number;
  saida: number;
}

export const novoUsoTokens = (): UsoTokens => ({ chamadas: 0, entrada: 0, emCache: 0, saida: 0 });

type RespostaComUso = {
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_time?: number;
    prompt_tokens_details?: { cached_tokens?: number } | null;
  } | null;
};

/** Loga uma chamada (separando o tempo gerando do tempo esperando a cota do Groq) e soma no total. */
export function registrarUso(rotulo: string, resposta: RespostaComUso, inicio: number, uso?: UsoTokens): void {
  const u = resposta.usage;
  const emCache = u?.prompt_tokens_details?.cached_tokens ?? 0;
  console.info(
    `[IA] ${rotulo}: resposta em ${((Date.now() - inicio) / 1000).toFixed(1)}s, ${u?.total_time?.toFixed(1) ?? "?"}s gerando, ` +
      `${u?.prompt_tokens ?? "?"} tokens in (${emCache} em cache) / ${u?.completion_tokens ?? "?"} out`
  );
  if (!uso) return;
  uso.chamadas += 1;
  uso.entrada += u?.prompt_tokens ?? 0;
  uso.emCache += emCache;
  uso.saida += u?.completion_tokens ?? 0;
}

export function resumoUso(uso: UsoTokens): string {
  return `${uso.chamadas} chamadas à IA, ${uso.entrada} tokens in (${uso.emCache} em cache) / ${uso.saida} out`;
}

/**
 * Limite de tokens por minuto de CADA modelo no Groq. Plano gratuito: 8 mil. Em outro plano, defina GROQ_LIMITE_TPM
 * (ex.: 250000 no Developer) e os pedidos voltam a ter o teto cheio.
 */
export const LIMITE_TOKENS_POR_MINUTO = Number(process.env.GROQ_LIMITE_TPM) || 8000;
const MAXIMO_SAIDA = 8192;
const MINIMO_SAIDA = 1024;

/**
 * Estimativa POR CIMA dos tokens de entrada: o prompt em português dá ~3,5 caracteres por token, e o Groq ainda
 * soma o molde do chat. Dividir por 3 deu 3.316 para uma entrada que o Groq contou como 3.007.
 */
export function estimarTokensEntrada(mensagens: readonly { content: string }[]): number {
  return mensagens.reduce((total, m) => total + Math.ceil(m.content.length / 3) + 20, 0);
}

/**
 * max_completion_tokens que, somado à entrada, cabe no limite por minuto. O Groq conta o pedido como
 * entrada + max_completion_tokens; com 8192 fixo o pedido passava de 8 mil e voltava 413 ("Request too large")
 * sem gerar nada, e a rodada inteira se perdia.
 */
export function tetoDeSaida(mensagens: readonly { content: string }[], limite = LIMITE_TOKENS_POR_MINUTO): number {
  return Math.max(MINIMO_SAIDA, Math.min(MAXIMO_SAIDA, limite - estimarTokensEntrada(mensagens) - 100));
}

const esperarMs = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** 413 "Request too large ... tokens per minute": não é pedido grande demais para sempre, é a cota do minuto em uso. */
function ehCotaDoMinuto(erro: unknown): boolean {
  const e = erro as { status?: number; message?: string } | null;
  return e?.status === 413 && /tokens per minute|rate_limit_exceeded/i.test(String(e.message ?? ""));
}

/**
 * Faz a chamada e, se o Groq devolver 413 pela cota de tokens do minuto (acontece quando outra prova acabou de
 * gastar a cota), espera a janela do minuto andar e tenta de novo, até 2 vezes. O 429 o próprio groq-sdk já repete.
 */
export async function comEsperaDaCota<T>(chamar: () => Promise<T>, esperar = esperarMs, esperaMs = 30_000): Promise<T> {
  for (let tentativa = 0; ; tentativa++) {
    try {
      return await chamar();
    } catch (erro) {
      if (!ehCotaDoMinuto(erro) || tentativa >= 2) throw erro;
      console.info(`[IA] cota de tokens do minuto em uso (413): esperando ${esperaMs / 1000}s para tentar de novo`);
      await esperar(esperaMs);
    }
  }
}
