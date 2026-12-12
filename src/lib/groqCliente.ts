import Groq from "groq-sdk";

let cliente: Groq | null = null;

/**
 * Cliente único do Groq. Timeout explícito (o padrão do SDK é 60 s) e retentativa com backoff
 * exponencial para 429/5xx/timeout. 45 s dá folga: 8k tokens saem em ~15-20 s no Groq.
 */
export function obterGroq(): Groq {
  cliente ??= new Groq({ apiKey: process.env.GROQ_API_KEY, timeout: 45_000, maxRetries: 2 });
  return cliente;
}
