"use server";

import { pool } from "@/src/db";
import { alunoEstaAtivo, buscarAvaliacaoEditavel, garantirTabelaRespostas } from "@/src/db/consultas";
import { obterSessao, exigirSessao } from "@/src/lib/session";
import { EstruturaQuestao, QuestaoSemGabarito, semGabarito } from "@/src/types";
import { normalizarIds } from "@/src/lib/normalizarIds";
import type { EstadoDiagnostico } from "@/src/lib/diagnosticoAdaptativo";
import { EntradaHistorico, ItemSessao, reproduzirSessao } from "@/src/lib/sessaoAdaptativa";
import {
  AnaliseAluno,
  analisarRespostas,
  consolidarTurma,
  RelatorioConsolidado,
} from "@/src/lib/relatorioAvaliacao";

export type AvaliacaoResumida = {
  id: string;
  professorId?: number | null;
  turmaId?: string | null;
  criadoEm: string;
  ativo: boolean;
  /** Rascunho: só o professor vê; alunos não. */
  rascunho?: boolean;
  /** Professor recebe a questão completa; aluno, só o enunciado e os campos. */
  questoes: (EstruturaQuestao | QuestaoSemGabarito)[];
  totalRespostas?: number;
  respondidaPorMim?: boolean;
  minhasRespostas?: Record<string, string | number>;
};

type LinhaAvaliacao = {
  id: string;
  professor_id: number | null;
  turma_id: string | null;
  ativo: boolean;
  rascunho?: boolean;
  criado_em: string;
  conteudo: { questoes?: EstruturaQuestao[] };
};

function resumir(row: LinhaAvaliacao): AvaliacaoResumida {
  return {
    id: String(row.id),
    professorId: row.professor_id,
    turmaId: row.turma_id,
    ativo: row.ativo,
    rascunho: row.rascunho ?? false,
    criadoEm: new Date(row.criado_em).toISOString(),
    questoes: row.conteudo?.questoes ?? [],
  };
}

/** Aluno vê as avaliações da própria turma (ou gerais), sem o gabarito. */
async function listarAvaliacoesDoAluno(alunoId: number, turmaId: string): Promise<AvaliacaoResumida[]> {
  const res = await pool.query<LinhaAvaliacao & { respostas_aluno: Record<string, string | number> | null }>(
    `SELECT a.id, a.professor_id, a.turma_id, a.ativo, a.criado_em, a.conteudo,
            r.respostas as respostas_aluno
       FROM avaliacoes a
  LEFT JOIN respostas_avaliacoes r
         ON r.avaliacao_id = a.id AND r.aluno_id = $1
      WHERE a.ativo = true AND a.rascunho = false
        AND (
          (LENGTH($2) > 0 AND LOWER(TRIM(a.turma_id)) = LOWER($2))
          OR a.turma_id IS NULL
          OR TRIM(a.turma_id) = ''
        )
        AND (
          a.turma_id IS NULL
          OR TRIM(a.turma_id) = ''
          OR EXISTS (
            SELECT 1 FROM turmas t
             WHERE LOWER(t.id) = LOWER(TRIM(a.turma_id))
               AND t.arquivada_em IS NULL
          )
        )
      ORDER BY a.criado_em DESC`,
    [alunoId, turmaId]
  );

  return res.rows.map((row) => ({
    ...resumir(row),
    questoes: (row.conteudo?.questoes ?? []).map(semGabarito),
    respondidaPorMim: Boolean(row.respostas_aluno),
    minhasRespostas: row.respostas_aluno ?? undefined,
  }));
}

/** Professor vê as que criou e as das suas turmas, com o total de respostas. */
async function listarAvaliacoesDoProfessor(professorId: number): Promise<AvaliacaoResumida[]> {
  const res = await pool.query<LinhaAvaliacao & { total_respostas: string }>(
    `SELECT a.id, a.professor_id, a.turma_id, a.ativo, a.rascunho, a.criado_em, a.conteudo,
            (SELECT COUNT(*)::text
               FROM respostas_avaliacoes r
               JOIN alunos al ON al.id = r.aluno_id AND al.ativo = true
               JOIN turmas t ON t.id = al.turma_id AND t.arquivada_em IS NULL
              WHERE r.avaliacao_id = a.id) as total_respostas
       FROM avaliacoes a
      WHERE (
        a.professor_id = $1
        OR a.turma_id IN (
          SELECT id FROM turmas WHERE professor_id = $1 AND arquivada_em IS NULL
        )
        OR (a.professor_id IS NULL AND a.turma_id IS NULL)
      )
        AND a.ativo = true
      ORDER BY a.criado_em DESC`,
    [professorId]
  );

  return res.rows.map((row) => ({
    ...resumir(row),
    totalRespostas: parseInt(row.total_respostas || "0", 10),
  }));
}

export async function listarAvaliacoes(): Promise<{
  ok?: boolean;
  erro?: string;
  avaliacoes?: AvaliacaoResumida[];
}> {
  try {
    await garantirTabelaRespostas();
    const sessao = await obterSessao();
    if (!sessao) return { erro: "Não autenticado." };

    if (sessao.perfil === "professor") {
      return { ok: true, avaliacoes: await listarAvaliacoesDoProfessor(Number(sessao.id)) };
    }

    const alunoId = Number(sessao.id);
    if (!(await alunoEstaAtivo(alunoId))) return { erro: "Sua conta ou turma está inativa." };
    return { ok: true, avaliacoes: await listarAvaliacoesDoAluno(alunoId, (sessao.turmaId ?? "").trim()) };
  } catch (e) {
    console.error("Erro ao listar avaliações:", e);
    return { erro: "Não foi possível carregar as avaliações." };
  }
}

/** Checagens comuns para o aluno responder: conta ativa, avaliação da turma, ativa e ainda não respondida. */
async function carregarAvaliacaoParaResponder(
  avaliacaoId: string
): Promise<{ alunoId: number; questoes: EstruturaQuestao[] } | { erro: string }> {
  await garantirTabelaRespostas();
  const sessao = await exigirSessao("aluno");
  const alunoId = Number(sessao.id);

  if (!avaliacaoId || typeof avaliacaoId !== "string") {
    return { erro: "Identificador da avaliação inválido." };
  }
  if (!(await alunoEstaAtivo(alunoId))) {
    return { erro: "Sua conta ou turma está inativa." };
  }

  const avaliacaoRes = await pool.query<{ ativo: boolean; rascunho: boolean; conteudo: { questoes?: EstruturaQuestao[] } }>(
    `SELECT ativo, rascunho, conteudo FROM avaliacoes
      WHERE id = $1
        AND (
          turma_id IS NULL
          OR TRIM(turma_id) = ''
          OR LOWER(TRIM(turma_id)) = LOWER($2)
        )
      LIMIT 1`,
    [avaliacaoId, sessao.turmaId ?? ""]
  );
  const avaliacao = avaliacaoRes.rows[0];
  if (!avaliacao || avaliacao.rascunho) return { erro: "Avaliação não encontrada." };
  if (!avaliacao.ativo) return { erro: "Esta avaliação não está mais ativa." };

  // Regra de negócio: uma vez respondida, nunca pode ser refeita
  const jaRespondida = await pool.query(
    `SELECT 1 FROM respostas_avaliacoes WHERE avaliacao_id = $1 AND aluno_id = $2 LIMIT 1`,
    [avaliacaoId, alunoId]
  );
  if ((jaRespondida.rowCount ?? 0) > 0) {
    return { erro: "Você já respondeu esta avaliação. Não é possível refazê-la." };
  }

  return { alunoId, questoes: avaliacao.conteudo?.questoes ?? [] };
}

/** Próximo item do fluxo (questão ou pergunta diagnóstica). Valida em segundo plano, sem revelar o acerto. */
export async function obterProximoItem(
  avaliacaoId: string,
  historico: EntradaHistorico[]
): Promise<{ item?: ItemSessao; erro?: string }> {
  try {
    const ctx = await carregarAvaliacaoParaResponder(avaliacaoId);
    if ("erro" in ctx) return ctx;
    return { item: reproduzirSessao(ctx.questoes, historico).proximo };
  } catch (e: unknown) {
    console.error("Erro ao obter próximo item:", e);
    return { erro: "Não foi possível carregar a próxima questão." };
  }
}

export async function salvarRespostaAluno(
  avaliacaoId: string,
  historico: EntradaHistorico[]
): Promise<{ ok?: boolean; erro?: string }> {
  try {
    const ctx = await carregarAvaliacaoParaResponder(avaliacaoId);
    if ("erro" in ctx) return ctx;

    // o servidor refaz todo o fluxo: respostas e diagnóstico nunca vêm prontos do cliente
    const { proximo, respostas, estado } = reproduzirSessao(ctx.questoes, historico);
    if (proximo.tipo !== "fim") return { erro: "Ainda há questões a responder." };

    await pool.query(
      `INSERT INTO respostas_avaliacoes (avaliacao_id, aluno_id, respostas, diagnostico, criado_em)
       VALUES ($1, $2, $3::jsonb, $4::jsonb, NOW())`,
      [avaliacaoId, ctx.alunoId, JSON.stringify(respostas), JSON.stringify(estado)]
    );

    return { ok: true };
  } catch (e: unknown) {
    console.error("Erro ao salvar respostas:", e);
    return { erro: "Não foi possível registrar as respostas." };
  }
}

/** Relatório do professor: correção e diagnóstico de cada aluno, mais o placar de lacunas da turma. */
export async function obterDadosConsolidadosParaAnalise(avaliacaoId: string): Promise<{
  ok?: boolean;
  erro?: string;
  relatorio?: RelatorioConsolidado;
}> {
  try {
    await garantirTabelaRespostas();
    const sessao = await exigirSessao("professor");

    if (!avaliacaoId || typeof avaliacaoId !== "string") {
      return { erro: "Identificador da avaliação inválido." };
    }

    // mesmas avaliações que o professor vê na listagem: as dele, as das turmas dele e as gerais sem dono
    const avaliacaoRes = await pool.query<{
      id: string;
      criado_em: string;
      turma_id: string | null;
      conteudo: { questoes?: EstruturaQuestao[] };
    }>(
      `SELECT a.id, a.criado_em, a.turma_id, a.conteudo
         FROM avaliacoes a
    LEFT JOIN turmas t ON t.id = a.turma_id
        WHERE a.id = $1 AND a.ativo = true
          AND (a.professor_id = $2 OR t.professor_id = $2 OR (a.professor_id IS NULL AND a.turma_id IS NULL))
        LIMIT 1`,
      [avaliacaoId, Number(sessao.id)]
    );
    const avaliacao = avaliacaoRes.rows[0];
    if (!avaliacao) return { erro: "Avaliação não encontrada." };
    const questoes = avaliacao.conteudo?.questoes ?? [];

    const respostasRes = await pool.query<{
      aluno_id: number;
      nome: string;
      email: string;
      matricula: string;
      turma_id: string;
      criado_em: string;
      respostas: Record<string, string | number> | null;
      diagnostico: EstadoDiagnostico | null;
    }>(
      `SELECT r.aluno_id, al.nome, al.email, al.matricula, al.turma_id,
              r.criado_em, r.respostas, r.diagnostico
         FROM respostas_avaliacoes r
         JOIN alunos al ON al.id = r.aluno_id
         JOIN turmas t ON t.id = al.turma_id AND t.arquivada_em IS NULL
        WHERE r.avaliacao_id = $1 AND al.ativo = true
        ORDER BY al.nome ASC`,
      [avaliacaoId]
    );

    const analises = respostasRes.rows.map((row) =>
      analisarRespostas(questoes, row.respostas ?? {}, row.diagnostico)
    );
    const alunos: AnaliseAluno[] = respostasRes.rows.map((row, i) => ({
      aluno: { id: row.aluno_id, nome: row.nome, email: row.email, matricula: row.matricula, turmaId: row.turma_id },
      enviadoEm: new Date(row.criado_em).toISOString(),
      ...analises[i],
    }));

    return {
      ok: true,
      relatorio: {
        avaliacao: {
          id: avaliacao.id,
          criadoEm: new Date(avaliacao.criado_em).toISOString(),
          turmaId: avaliacao.turma_id,
          totalQuestoes: questoes.length,
        },
        totalRespondentes: alunos.length,
        dataGeracao: new Date().toISOString(),
        alunos,
        ...consolidarTurma(analises),
      },
    };
  } catch (e: unknown) {
    console.error("Erro ao consolidar análise:", e);
    return { erro: "Erro ao preparar os dados de análise." };
  }
}

/** Publica (rascunho = false) ou volta para rascunho (rascunho = true) uma avaliação do professor. */
export async function definirRascunho(avaliacaoId: string, rascunho: boolean): Promise<{ ok?: boolean; erro?: string }> {
  try {
    const sessao = await exigirSessao("professor");
    const avaliacao = await buscarAvaliacaoEditavel(avaliacaoId, Number(sessao.id));
    if (!avaliacao) return { erro: "Avaliação não encontrada." };
    if (!rascunho && avaliacao.questoes.length === 0) return { erro: "Adicione ao menos uma questão antes de publicar." };
    await pool.query(`UPDATE avaliacoes SET rascunho = $2 WHERE id = $1`, [avaliacaoId, rascunho === true]);
    return { ok: true };
  } catch (e: unknown) {
    console.error("Erro ao alterar rascunho:", e);
    return { erro: "Não foi possível atualizar a avaliação." };
  }
}

/** Tira uma questão (pela posição) de uma avaliação em rascunho. */
export async function removerQuestaoDoRascunho(
  avaliacaoId: string,
  indice: number
): Promise<{ ok?: boolean; erro?: string; questoes?: EstruturaQuestao[] }> {
  try {
    const sessao = await exigirSessao("professor");
    const avaliacao = await buscarAvaliacaoEditavel(avaliacaoId, Number(sessao.id));
    if (!avaliacao) return { erro: "Avaliação não encontrada." };
    if (!avaliacao.rascunho) return { erro: "Coloque a avaliação em edição antes de alterar as questões." };
    if (!Number.isSafeInteger(indice) || indice < 0 || indice >= avaliacao.questoes.length) {
      return { erro: "Questão inválida." };
    }
    const questoes = normalizarIds(avaliacao.questoes.filter((_, i) => i !== indice));
    await pool.query(`UPDATE avaliacoes SET conteudo = $2::jsonb WHERE id = $1`, [
      avaliacaoId,
      JSON.stringify({ ...avaliacao.conteudo, questoes }),
    ]);
    return { ok: true, questoes };
  } catch (e: unknown) {
    console.error("Erro ao remover questão:", e);
    return { erro: "Não foi possível remover a questão." };
  }
}
