import { pool } from "./index";
import { lerJson } from "./consultas";
import { removerAcentos } from "@/src/lib/matematicaFiltro";
import type { EstruturaQuestao } from "@/src/types";

/** Argumentos do TRANSLATE do Postgres que tiram acentos, igual a `removerAcentos`. */
export const TRANSLATE_ACENTOS_SQL = `'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc'`;

/** Filtro SQL: só questões com a tag Matemática (com ou sem acento). Espera o alias `m` para materias_tag. */
export const SOMENTE_MATEMATICA_SQL = `TRANSLATE(LOWER(TRIM(COALESCE(m.tag, ''))), ${TRANSLATE_ACENTOS_SQL}) = 'matematica'`;

/** Linha da tabela `questoes` vira a questão completa, marcada como vinda do banco. */
export function questaoDoBanco(row: { id: number; questao: EstruturaQuestao | string }): EstruturaQuestao {
  return { ...lerJson(row.questao), bancoId: row.id, publicadaNaComunidade: true };
}

/**
 * Questões públicas cujo enunciado ou tag combinam com os conteúdos pedidos, das mais bem votadas.
 * Usada só pelo servidor ao gerar uma avaliação: devolve o gabarito, então nunca pode virar server action.
 */
export async function buscarQuestoesParaReaproveitar(
  conteudosPrincipais: string,
  quantidadeDesejada: number
): Promise<EstruturaQuestao[]> {
  try {
    if (!conteudosPrincipais || quantidadeDesejada <= 0) return [];

    const palavras = conteudosPrincipais
      .split(/\s+/)
      .map((p) => removerAcentos(p.replace(/[^a-zA-Z0-9À-ÿ]/g, "").trim()))
      .filter((p) => p.length > 2);
    if (palavras.length === 0) return [];

    const condicoes = palavras
      .map((_, i) => `(
        TRANSLATE(LOWER(COALESCE(q.questao->>'enunciado', '')), ${TRANSLATE_ACENTOS_SQL}) ILIKE $${i + 1}
        OR TRANSLATE(LOWER(COALESCE(m.tag, '')), ${TRANSLATE_ACENTOS_SQL}) ILIKE $${i + 1}
      )`)
      .join(" OR ");
    const params: (string | number)[] = [...palavras.map((p) => `%${p}%`), quantidadeDesejada];

    const { rows } = await pool.query(
      `SELECT q.id, q.questao
         FROM questoes q
         JOIN materias_tag m ON m.id = q.materia_tag_id
    LEFT JOIN questoes_reacoes r ON r.questao_id = q.id
        WHERE q.publica = true
          AND ${SOMENTE_MATEMATICA_SQL}
          AND (${condicoes})
        GROUP BY q.id, q.questao
        ORDER BY (
          COUNT(CASE WHEN r.tipo = 'like' THEN 1 END) -
          COUNT(CASE WHEN r.tipo = 'dislike' THEN 1 END)
        ) DESC, q.criado_em DESC
        LIMIT $${params.length}`,
      params
    );
    return rows.map(questaoDoBanco);
  } catch (error) {
    console.error("Erro ao buscar questões para reaproveitar:", error);
    return [];
  }
}
