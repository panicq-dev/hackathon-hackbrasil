"use server";

import { pool } from "@/src/db";
import { exigirSessao, obterSessao } from "@/src/lib/session";
import { carregarDadosTurma } from "@/src/lib/dadosTurma";
import { AlunoComDesempenho, calcularDesempenhoTurma, periodoLetivoValido } from "@/src/lib/desempenho";

export type TurmaItem = {
  id: string; // Código de 8 caracteres (ex: N9AD154Z)
  nome: string;
  professorId: number;
  criadoEm: string;
  totalAlunos: number;
  totalAvaliacoes: number;
};

export type DesempenhoTurma = {
  id: string;
  nome: string;
  ano: number;
  bimestre: number | null;
  anosDisponiveis: number[];
  totalAvaliacoes: number;
  mediaTurma: number | null;
  consolidados: number;
  emDesenvolvimento: number;
  precisamDeApoio: number;
  alunos: (AlunoComDesempenho & { avatarId: string })[];
};

export async function obterDesempenhoDaTurma(
  turmaId: string,
  ano: number,
  bimestre: number | null
): Promise<{ ok?: boolean; erro?: string; desempenho?: DesempenhoTurma }> {
  try {
    const sessao = await exigirSessao("professor");
    if (!turmaId.trim()) return { erro: "Turma inválida." };
    if (!periodoLetivoValido(ano, bimestre)) return { erro: "Período letivo inválido." };

    const dados = await carregarDadosTurma(Number(sessao.id), turmaId, ano, bimestre);
    if (!dados) return { erro: "Turma não encontrada ou acesso não autorizado." };

    return {
      ok: true,
      desempenho: {
        ...dados.turma,
        ano,
        bimestre,
        anosDisponiveis: dados.anosDisponiveis,
        totalAvaliacoes: dados.avaliacoes.length,
        ...calcularDesempenhoTurma(dados.alunos, dados.avaliacoes, dados.respostas),
      },
    };
  } catch (e: unknown) {
    console.error("Erro ao calcular desempenho da turma:", e);
    return { erro: "Não foi possível carregar o desempenho da turma." };
  }
}

export type HistoricoTurma = {
  alunos: { id: number; nome: string; avaliacoes: AlunoComDesempenho["avaliacoes"] }[];
};

/** Resultados de todas as avaliações da turma, de todos os anos, para o gráfico por período. */
export async function obterHistoricoDaTurma(
  turmaId: string
): Promise<{ ok?: boolean; erro?: string; historico?: HistoricoTurma }> {
  try {
    const sessao = await exigirSessao("professor");
    if (!turmaId.trim()) return { erro: "Turma inválida." };

    const dados = await carregarDadosTurma(Number(sessao.id), turmaId, null, null);
    if (!dados) return { erro: "Turma não encontrada ou acesso não autorizado." };

    const { alunos } = calcularDesempenhoTurma(dados.alunos, dados.avaliacoes, dados.respostas);
    return {
      ok: true,
      historico: { alunos: alunos.map(({ id, nome, avaliacoes }) => ({ id, nome, avaliacoes })) },
    };
  } catch (e: unknown) {
    console.error("Erro ao carregar histórico da turma:", e);
    return { erro: "Não foi possível carregar o histórico da turma." };
  }
}

export async function criarTurma(nome: string): Promise<{
  ok?: boolean;
  erro?: string;
  turma?: TurmaItem;
}> {
  try {
    const sessao = await exigirSessao("professor");
    const professorId = Number(sessao.id);

    const nomeFormatado = typeof nome === "string" ? nome.trim() : "";
    if (!nomeFormatado) {
      return { erro: "Informe o nome da turma (ex: 7º ano A)." };
    }

    if (nomeFormatado.length > 80) {
      return { erro: "O nome da turma deve ter no máximo 80 caracteres." };
    }

    const nomeExistente = await pool.query(
      `SELECT 1
         FROM turmas
        WHERE professor_id = $1
          AND LOWER(BTRIM(nome)) = LOWER(BTRIM($2))
        LIMIT 1`,
      [professorId, nomeFormatado]
    );
    if (nomeExistente.rows.length > 0) {
      return { erro: "Você já possui uma turma com esse nome, inclusive na lixeira." };
    }

    const res = await pool.query<{
      id: string;
      professor_id: number;
      nome: string;
      criado_em: string;
    }>(
      `INSERT INTO turmas (professor_id, nome)
       VALUES ($1, $2)
       RETURNING id, professor_id, nome, criado_em`,
      [professorId, nomeFormatado]
    );

    const row = res.rows[0];

    return {
      ok: true,
      turma: {
        id: row.id,
        nome: row.nome,
        professorId: row.professor_id,
        criadoEm: new Date(row.criado_em).toISOString(),
        totalAlunos: 0,
        totalAvaliacoes: 0,
      },
    };
  } catch (e: unknown) {
    const erroBanco = e as { code?: string; constraint?: string };
    if (erroBanco.code === "23505" && erroBanco.constraint === "turmas_professor_nome_unico_idx") {
      return { erro: "Você já possui uma turma com esse nome, inclusive na lixeira." };
    }
    console.error("Erro ao criar turma:", e);
    return { erro: "Não foi possível criar a turma." };
  }
}

export async function listarTurmasProfessor(): Promise<{
  ok?: boolean;
  erro?: string;
  turmas?: TurmaItem[];
}> {
  try {
    const sessao = await exigirSessao("professor");
    const professorId = Number(sessao.id);

    const res = await pool.query<{
      id: string;
      nome: string;
      professor_id: number;
      criado_em: string;
      total_alunos: string;
      total_avaliacoes: string;
    }>(
      `SELECT t.id,
              t.nome,
              t.professor_id,
              t.criado_em,
              COUNT(DISTINCT a.id)::text AS total_alunos,
              COUNT(DISTINCT av.id)::text AS total_avaliacoes
         FROM turmas t
    LEFT JOIN alunos a ON a.turma_id = t.id AND a.ativo = true
    LEFT JOIN avaliacoes av ON av.turma_id = t.id AND av.ativo = true AND av.rascunho = false
        WHERE t.professor_id = $1 AND t.arquivada_em IS NULL
        GROUP BY t.id, t.nome, t.professor_id, t.criado_em
        ORDER BY t.criado_em DESC`,
      [professorId]
    );

    const turmas: TurmaItem[] = res.rows.map((r) => ({
      id: r.id,
      nome: r.nome,
      professorId: r.professor_id,
      criadoEm: new Date(r.criado_em).toISOString(),
      totalAlunos: parseInt(r.total_alunos || "0", 10),
      totalAvaliacoes: parseInt(r.total_avaliacoes || "0", 10),
    }));

    return { ok: true, turmas };
  } catch (e: unknown) {
    console.error("Erro ao listar turmas do professor:", e);
    return { erro: "Não foi possível buscar as turmas." };
  }
}

export async function obterTurmaDoAluno(): Promise<{
  ok?: boolean;
  erro?: string;
  turma?: { id: string; nome: string };
}> {
  try {
    const sessao = await obterSessao();
    if (!sessao || sessao.perfil !== "aluno" || !sessao.turmaId) {
      return { erro: "Aluno não possui turma vinculada." };
    }

    const res = await pool.query<{ id: string; nome: string }>(
      `SELECT t.id, t.nome
         FROM turmas t
         JOIN alunos a ON a.turma_id = t.id
        WHERE t.id = $1 AND t.arquivada_em IS NULL AND a.id = $2 AND a.ativo = true
        LIMIT 1`,
      [sessao.turmaId, Number(sessao.id)]
    );

    if (res.rowCount === 0) {
      return { erro: "Turma não encontrada." };
    }

    return { ok: true, turma: res.rows[0] };
  } catch (e: unknown) {
    console.error("Erro ao obter turma do aluno:", e);
    return { erro: "Erro ao consultar turma." };
  }
}
