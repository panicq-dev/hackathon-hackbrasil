import { pool } from "@/src/db";

// Limita tentativas de login com senha errada por chave (perfil + e-mail), contra força bruta.
// Guardado no Postgres (tabela tentativas_login): vale para todas as instâncias serverless ao mesmo tempo.
export const MAX_FALHAS = 5;
export const JANELA_MS = 15 * 60 * 1000;

type Consulta = (sql: string, params: unknown[]) => Promise<{ rows: { falhas: number }[] }>;

/** Se a tabela ainda não foi criada (npm run db:migrate), o limite fica desligado e o login segue funcionando. */
const consultaPadrao: Consulta = async (sql, params) => {
  try {
    return await pool.query(sql, params);
  } catch (e) {
    if ((e as { code?: string }).code === "42P01") {
      console.error("Limite de tentativas desligado: falta a tabela tentativas_login. Rode npm run db:migrate.");
      return { rows: [] };
    }
    throw e;
  }
};

export async function estaBloqueado(chave: string, agora = Date.now(), q: Consulta = consultaPadrao): Promise<boolean> {
  const { rows } = await q(
    `SELECT falhas FROM tentativas_login WHERE chave = $1 AND inicio > $2`,
    [chave, new Date(agora - JANELA_MS)],
  );
  return (rows[0]?.falhas ?? 0) >= MAX_FALHAS;
}

/** Soma uma falha numa única instrução atômica; a janela recomeça se a anterior já venceu. */
export async function registrarFalha(chave: string, agora = Date.now(), q: Consulta = consultaPadrao): Promise<void> {
  await q(
    `INSERT INTO tentativas_login (chave, falhas, inicio) VALUES ($1, 1, $2)
     ON CONFLICT (chave) DO UPDATE SET
       falhas = CASE WHEN tentativas_login.inicio <= $3 THEN 1 ELSE tentativas_login.falhas + 1 END,
       inicio = CASE WHEN tentativas_login.inicio <= $3 THEN $2 ELSE tentativas_login.inicio END`,
    [chave, new Date(agora), new Date(agora - JANELA_MS)],
  );
}

export async function limparFalhas(chave: string, q: Consulta = consultaPadrao): Promise<void> {
  await q(`DELETE FROM tentativas_login WHERE chave = $1`, [chave]);
}
