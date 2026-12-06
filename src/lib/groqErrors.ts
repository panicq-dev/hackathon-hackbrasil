function ehRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null;
}

export function ehErroValidacaoJsonGroq(erro: unknown): boolean {
  if (!ehRegistro(erro) || erro.status !== 400 || !ehRegistro(erro.error)) return false;
  const body = erro.error;
  return ehRegistro(body.error) && body.error.code === "json_validate_failed";
}

/** Segundos a esperar quando o Groq barra por limite de uso (429); null se o erro for outro. */
export function esperaRateLimitGroq(erro: unknown): number | null {
  if (!ehRegistro(erro) || erro.status !== 429) return null;
  const header = ehRegistro(erro.headers) && typeof erro.headers.get === "function" ? erro.headers.get("retry-after") : null;
  const segundos = Number(header);
  return Number.isFinite(segundos) && segundos > 0 ? segundos : 20;
}
