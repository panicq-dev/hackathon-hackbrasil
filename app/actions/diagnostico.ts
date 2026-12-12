"use server";

import { pool } from "@/app/src/db";
import { exigirSessao } from "@/app/src/lib/session";
import { EstruturaQuestao } from "@/app/src/types";
import { garantirTabelaRespostas } from "./avaliacoes";
import {
  Conclusao,
  EstadoDiagnostico,
  iniciarDiagnostico,
  perguntaAtual,
  responderDiagnostico,
} from "@/app/src/lib/diagnosticoAdaptativo";

const LIMITE_CARACTERES_RESPOSTA = 100;

/** O que o aluno vê: nunca inclui gabarito nem a hipótese (para não induzir a resposta). */
export type PassoDiagnostico =
  | { status: "pergunta"; pergunta: string; investigacoesRestantes: number }
  | { status: "concluido"; conclusoes: Conclusao[] };

type Contexto = { alunoId: number; estado: EstadoDiagnostico };

function paraPasso(estado: EstadoDiagnostico): PassoDiagnostico {
  const pergunta = perguntaAtual(estado);
  return pergunta
    ? { status: "pergunta", pergunta, investigacoesRestantes: estado.pendentes.length }
    : { status: "concluido", conclusoes: estado.concluidas };
}

/** Carrega (ou cria, na primeira vez) o checkpoint do diagnóstico do aluno logado. */
async function carregarEstado(avaliacaoId: string): Promise<Contexto | { erro: string }> {
  await garantirTabelaRespostas();
  const sessao = await exigirSessao("aluno");
  const alunoId = Number(sessao.id);

  if (!avaliacaoId || typeof avaliacaoId !== "string") {
    return { erro: "Identificador da avaliação inválido." };
  }

  const { rows } = await pool.query<{
    respostas: Record<string, string | number>;
    diagnostico: EstadoDiagnostico | null;
    conteudo: { questoes?: EstruturaQuestao[] };
  }>(
    `SELECT r.respostas, r.diagnostico, a.conteudo
       FROM respostas_avaliacoes r
       JOIN avaliacoes a ON a.id = r.avaliacao_id AND a.ativo = true
       JOIN alunos al ON al.id = r.aluno_id AND al.ativo = true
       JOIN turmas t ON t.id = al.turma_id AND t.arquivada_em IS NULL
      WHERE r.avaliacao_id = $1 AND r.aluno_id = $2
      LIMIT 1`,
    [avaliacaoId, alunoId]
  );
  if (rows.length === 0) return { erro: "Responda a avaliação antes do diagnóstico." };

  if (rows[0].diagnostico) return { alunoId, estado: rows[0].diagnostico };

  const estado = iniciarDiagnostico(rows[0].conteudo?.questoes ?? [], rows[0].respostas ?? {});
  await pool.query(
    `UPDATE respostas_avaliacoes SET diagnostico = $3::jsonb
      WHERE avaliacao_id = $1 AND aluno_id = $2 AND diagnostico IS NULL`,
    [avaliacaoId, alunoId, JSON.stringify(estado)]
  );
  return { alunoId, estado };
}

export async function obterPassoDiagnostico(
  avaliacaoId: string
): Promise<{ passo?: PassoDiagnostico; erro?: string }> {
  try {
    const ctx = await carregarEstado(avaliacaoId);
    if ("erro" in ctx) return ctx;
    return { passo: paraPasso(ctx.estado) };
  } catch (e) {
    console.error("Erro ao obter diagnóstico:", e);
    return { erro: "Não foi possível carregar o diagnóstico." };
  }
}

export async function responderPassoDiagnostico(
  avaliacaoId: string,
  resposta: string
): Promise<{ passo?: PassoDiagnostico; erro?: string }> {
  try {
    if (typeof resposta !== "string" || !resposta.trim()) return { erro: "Digite uma resposta." };

    const ctx = await carregarEstado(avaliacaoId);
    if ("erro" in ctx) return ctx;
    if (!perguntaAtual(ctx.estado)) return { passo: paraPasso(ctx.estado) };

    const novo = responderDiagnostico(ctx.estado, resposta.slice(0, LIMITE_CARACTERES_RESPOSTA));
    // o filtro pelo passo impede que dois envios simultâneos avancem o grafo duas vezes
    const atualizado = await pool.query(
      `UPDATE respostas_avaliacoes SET diagnostico = $3::jsonb
        WHERE avaliacao_id = $1 AND aluno_id = $2 AND (diagnostico->>'passo')::int = $4`,
      [avaliacaoId, ctx.alunoId, JSON.stringify(novo), ctx.estado.passo]
    );
    if (atualizado.rowCount === 0) return { erro: "Essa pergunta já foi respondida. Recarregue a página." };

    return { passo: paraPasso(novo) };
  } catch (e) {
    console.error("Erro ao responder diagnóstico:", e);
    return { erro: "Não foi possível registrar a resposta." };
  }
}
