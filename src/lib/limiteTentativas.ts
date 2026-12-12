// Limita tentativas de login com senha errada por chave (perfil + e-mail), contra força bruta.
// Fica em memória: vale por instância do servidor, o que já freia ataques automatizados simples.
export const MAX_FALHAS = 5;
export const JANELA_MS = 15 * 60 * 1000;

type Registro = { falhas: number; inicio: number };
const registros = new Map<string, Registro>();

function vigente(chave: string, agora: number): Registro | undefined {
  const r = registros.get(chave);
  if (r && agora - r.inicio > JANELA_MS) {
    registros.delete(chave);
    return undefined;
  }
  return r;
}

export function estaBloqueado(chave: string, agora = Date.now()): boolean {
  return (vigente(chave, agora)?.falhas ?? 0) >= MAX_FALHAS;
}

export function registrarFalha(chave: string, agora = Date.now()): void {
  const r = vigente(chave, agora);
  if (r) r.falhas += 1;
  else registros.set(chave, { falhas: 1, inicio: agora });
  if (registros.size > 10_000) registros.delete(registros.keys().next().value!);
}

export function limparFalhas(chave: string): void {
  registros.delete(chave);
}
