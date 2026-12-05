"use server";

import { pool } from "@/app/src/db";
import { exigirSessao } from "@/app/src/lib/session";
import { garantirTabelaRespostas } from "./avaliacoes";
import { Conclusao, EstadoDiagnostico } from "@/app/src/lib/diagnosticoAdaptativo";

/**
 * Só leitura: o diagnóstico é feito durante a prova (sessaoAdaptativa) e salvo junto com as respostas.
 * Aqui o aluno apenas consulta o resultado depois de terminar.
 */
export async function obterResultadoDiagnostico(
  avaliacaoId: string
): Promise<{ conclusoes?: Conclusao[]; erro?: string }> {
  try {
    await garantirTabelaRespostas();
    const sessao = await exigirSessao("aluno");

    if (!avaliacaoId || typeof avaliacaoId !== "string") {
      return { erro: "Identificador da avaliação inválido." };
    }

    const { rows } = await pool.query<{ diagnostico: EstadoDiagnostico | null }>(
      `SELECT r.diagnostico
         FROM respostas_avaliacoes r
         JOIN alunos al ON al.id = r.aluno_id AND al.ativo = true
         JOIN turmas t ON t.id = al.turma_id AND t.arquivada_em IS NULL
        WHERE r.avaliacao_id = $1 AND r.aluno_id = $2
        LIMIT 1`,
      [avaliacaoId, Number(sessao.id)]
    );
    // provas enviadas antes do fluxo adaptativo não têm diagnóstico: nada a mostrar
    return { conclusoes: rows[0]?.diagnostico?.concluidas ?? [] };
  } catch (e) {
    console.error("Erro ao obter diagnóstico:", e);
    return { erro: "Não foi possível carregar o diagnóstico." };
  }
}
