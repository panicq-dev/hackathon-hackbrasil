"use server";

import { pool } from "@/app/src/db";
import { obterSessao, exigirSessao } from "@/app/src/lib/session";
import { verificarAcerto } from "@/app/src/lib/desempenho";
import {
  agruparCausasRaiz,
  canonicalizarCausaRaiz,
  MINIMO_ERROS_CAUSA_RAIZ,
} from "@/app/src/lib/causasRaiz";
import { EstruturaQuestao, QuestaoSemGabarito, semGabarito } from "@/app/src/types";
import {
  classificarLacunas,
  conclusoesPorCampo,
  Confianca,
  contaComoLacuna,
  EstadoDiagnostico,
} from "@/app/src/lib/diagnosticoAdaptativo";
import { EntradaHistorico, ItemSessao, reproduzirSessao } from "@/app/src/lib/sessaoAdaptativa";

let tabelaInicializada = false;

export async function garantirTabelaRespostas(): Promise<void> {
  if (tabelaInicializada) return;
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS respostas_avaliacoes (
        id SERIAL PRIMARY KEY,
        avaliacao_id UUID NOT NULL REFERENCES avaliacoes(id) ON DELETE CASCADE,
        aluno_id INTEGER NOT NULL REFERENCES alunos(id) ON DELETE CASCADE,
        respostas JSONB NOT NULL,
        criado_em TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
        UNIQUE(avaliacao_id, aluno_id)
      );
    `);
    // checkpoint do diagnóstico adaptativo (ver app/actions/diagnostico.ts)
    await pool.query(`ALTER TABLE respostas_avaliacoes ADD COLUMN IF NOT EXISTS diagnostico JSONB`);
    tabelaInicializada = true;
  } catch (err) {
    console.error("Erro ao inicializar tabela de respostas:", err);
  }
}

export type AvaliacaoResumida = {
  id: string;
  professorId?: number | null;
  turmaId?: string | null;
  criadoEm: string;
  ativo: boolean;
  /** Professor recebe a questão completa; aluno, só o enunciado e os campos. */
  questoes: (EstruturaQuestao | QuestaoSemGabarito)[];
  totalRespostas?: number;
  respondidaPorMim?: boolean;
  minhasRespostas?: Record<string, string | number>;
};

export type RespondenteInfo = {
  alunoId: number;
  nome: string;
  email: string;
  matricula: string;
  turmaId: string;
  enviadoEm: string;
  respostas: Record<string, string | number>;
};

export type DiagnosticoCampo = {
  campoId: string;
  label: string;
  respostaEsperada: string | number;
  respostaAluno: string | number | null;
  correto: boolean;
  erroProvavelSeIncorreto: string | null;
  /** Só existe quando o erro foi investigado no fluxo adaptativo. */
  confianca: Confianca | null;
  /** A causa é uma lacuna mais fundamental: a dificuldade que apareceu no erro. */
  observada?: string | null;
  /** Origem mais básica, ainda sem evidência forte. */
  origemSuspeita?: string | null;
};

export type DiagnosticoQuestao = {
  questaoIndex: number;
  enunciado: string;
  campos: DiagnosticoCampo[];
};

export type AnaliseAluno = {
  aluno: {
    id: number;
    nome: string;
    email: string;
    matricula: string;
    turmaId: string;
  };
  enviadoEm: string;
  diagnostico: DiagnosticoQuestao[];
  totalCampos: number;
  totalAcertos: number;
  porcentagemAcerto: number;
  /** Só evidência forte (confiança alta, ou erro repetido em prova sem investigação). */
  lacunasIdentificadas: string[];
  /** Confiança média: indício, ainda não confirmado. */
  suspeitas: string[];
};

export type RelatorioConsolidado = {
  avaliacao: {
    id: string;
    criadoEm: string;
    turmaId: string | null;
    totalQuestoes: number;
  };
  totalRespondentes: number;
  dataGeracao: string;
  alunos: AnaliseAluno[];
  lacunasGeraisTurma: Record<string, number>;
  /** Quantos alunos têm cada suspeita (confiança média). */
  suspeitasGeraisTurma: Record<string, number>;
};

export type RankingCausaRaiz = {
  causaRaiz: string;
  totalErros: number;
  porcentagemSobreTotalErros: number;
};

export type RegistroAnalise = {
  alunoId: number;
  alunoNome: string;
  alunoMatricula: string;
  turmaId: string;
  avaliacaoId: string;
  questaoNumero: number;
  enunciado: string;
  campoId: string;
  campoLabel: string;
  respostaAluno: string | number | null;
  respostaEsperada: string | number;
  acertou: boolean;
  causaRaiz: string | null;
  enviadoEm: string;
};

export type FeedbackQuestaoAluno = {
  questaoIndex: number;
  enunciado: string;
  campos: {
    campoId: string;
    label: string;
    respostaInformada: string | number | null;
    acertou: boolean;
    causaRaizSeIncorreto: string | null;
  }[];
};

export type FeedbackAlunoResultado = {
  avaliacaoId: string;
  totalCampos: number;
  totalAcertos: number;
  porcentagemAcerto: number;
  questoes: FeedbackQuestaoAluno[];
  lacunasIdentificadas: string[];
};

export async function listarAvaliacoes(): Promise<{
  ok?: boolean;
  erro?: string;
  avaliacoes?: AvaliacaoResumida[];
}> {
  try {
    await garantirTabelaRespostas();
    const sessao = await obterSessao();

    if (!sessao) {
      return { erro: "Não autenticado." };
    }

    if (sessao.perfil === "aluno") {
      const alunoId = Number(sessao.id);
      const turmaId = (sessao.turmaId ?? "").trim();
      const alunoAtivo = await pool.query(
        `SELECT 1
           FROM alunos a
           JOIN turmas t ON t.id = a.turma_id
          WHERE a.id = $1 AND a.ativo = true AND t.arquivada_em IS NULL
          LIMIT 1`,
        [alunoId]
      );
      if (alunoAtivo.rowCount === 0) {
        return { erro: "Sua conta ou turma está inativa." };
      }

      const res = await pool.query<{
        id: string;
        professor_id: number | null;
        turma_id: string | null;
        ativo: boolean;
        criado_em: string;
        conteudo: { questoes?: EstruturaQuestao[] };
        respostas_aluno: Record<string, string | number> | null;
      }>(
        `SELECT a.id, a.professor_id, a.turma_id, a.ativo, a.criado_em, a.conteudo,
                r.respostas as respostas_aluno
           FROM avaliacoes a
      LEFT JOIN respostas_avaliacoes r
             ON r.avaliacao_id = a.id AND r.aluno_id = $1
          WHERE a.ativo = true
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

      const avaliacoes: AvaliacaoResumida[] = res.rows.map((row) => ({
        id: String(row.id),
        professorId: row.professor_id,
        turmaId: row.turma_id,
        ativo: row.ativo,
        criadoEm: new Date(row.criado_em).toISOString(),
        questoes: (row.conteudo?.questoes ?? []).map(semGabarito),
        respondidaPorMim: Boolean(row.respostas_aluno),
        minhasRespostas: row.respostas_aluno ?? undefined,
      }));

      return { ok: true, avaliacoes };
    } else {
      const professorId = Number(sessao.id);

      const res = await pool.query<{
        id: string;
        professor_id: number | null;
        turma_id: string | null;
        ativo: boolean;
        criado_em: string;
        conteudo: { questoes?: EstruturaQuestao[] };
        total_respostas: string;
      }>(
        `SELECT a.id, a.professor_id, a.turma_id, a.ativo, a.criado_em, a.conteudo,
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

      const avaliacoes: AvaliacaoResumida[] = res.rows.map((row) => ({
        id: String(row.id),
        professorId: row.professor_id,
        turmaId: row.turma_id,
        ativo: row.ativo,
        criadoEm: new Date(row.criado_em).toISOString(),
        questoes: row.conteudo?.questoes ?? [],
        totalRespostas: parseInt(row.total_respostas || "0", 10),
      }));

      return { ok: true, avaliacoes };
    }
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

  const alunoAtivo = await pool.query(
    `SELECT 1
       FROM alunos a
       JOIN turmas t ON t.id = a.turma_id
      WHERE a.id = $1 AND a.ativo = true AND t.arquivada_em IS NULL
      LIMIT 1`,
    [alunoId]
  );
  if (alunoAtivo.rowCount === 0) {
    return { erro: "Sua conta ou turma está inativa." };
  }

  const avaliacaoRes = await pool.query<{
    id: string;
    ativo: boolean;
    turma_id: string | null;
    conteudo: { questoes?: EstruturaQuestao[] };
  }>(
    `SELECT id, ativo, turma_id, conteudo FROM avaliacoes
      WHERE id = $1
        AND (
          turma_id IS NULL
          OR TRIM(turma_id) = ''
          OR LOWER(TRIM(turma_id)) = LOWER($2)
        )
      LIMIT 1`,
    [avaliacaoId, sessao.turmaId ?? ""]
  );

  if (avaliacaoRes.rowCount === 0) {
    return { erro: "Avaliação não encontrada." };
  }

  if (!avaliacaoRes.rows[0].ativo) {
    return { erro: "Esta avaliação não está mais ativa." };
  }

  // Regra de negócio: uma vez respondida, nunca pode ser refeita
  const jaRespondida = await pool.query<{ existe: boolean }>(
    `SELECT EXISTS(
       SELECT 1 FROM respostas_avaliacoes
       WHERE avaliacao_id = $1 AND aluno_id = $2
     ) AS existe`,
    [avaliacaoId, alunoId]
  );

  if (jaRespondida.rows[0].existe) {
    return { erro: "Você já respondeu esta avaliação. Não é possível refazê-la." };
  }

  return { alunoId, questoes: avaliacaoRes.rows[0].conteudo?.questoes ?? [] };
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
  respostas: Record<string, string | number>,
  historico?: EntradaHistorico[]
): Promise<{ ok?: boolean; erro?: string }> {
  try {
    if (!historico && (!respostas || typeof respostas !== "object")) {
      return { erro: "Respostas inválidas." };
    }

    const ctx = await carregarAvaliacaoParaResponder(avaliacaoId);
    if ("erro" in ctx) return ctx;

    let respostasFinais = respostas;
    let diagnostico: EstadoDiagnostico | null = null;
    if (historico) {
      // o servidor refaz todo o fluxo: respostas e diagnóstico nunca vêm prontos do cliente
      const sessao = reproduzirSessao(ctx.questoes, historico);
      if (sessao.proximo.tipo !== "fim") return { erro: "Ainda há questões a responder." };
      respostasFinais = sessao.respostas;
      diagnostico = sessao.estado;
    }

    await pool.query(
      `INSERT INTO respostas_avaliacoes (avaliacao_id, aluno_id, respostas, diagnostico, criado_em)
       VALUES ($1, $2, $3::jsonb, $4::jsonb, NOW())`,
      [avaliacaoId, ctx.alunoId, JSON.stringify(respostasFinais), diagnostico && JSON.stringify(diagnostico)]
    );

    return { ok: true };
  } catch (e: unknown) {
    const err = e as Error;
    console.error("Erro ao salvar respostas:", err);
    return { erro: err.message || "Não foi possível registrar as respostas." };
  }
}

export async function obterRespondentes(avaliacaoId: string): Promise<{
  ok?: boolean;
  erro?: string;
  respondentes?: RespondenteInfo[];
}> {
  try {
    await garantirTabelaRespostas();
    await exigirSessao("professor");

    if (!avaliacaoId || typeof avaliacaoId !== "string") {
      return { erro: "Identificador da avaliação inválido." };
    }

    const res = await pool.query<{
      aluno_id: number;
      nome: string;
      email: string;
      matricula: string;
      turma_id: string;
      criado_em: string;
      respostas: Record<string, string | number>;
    }>(
      `SELECT r.aluno_id,
              al.nome,
              al.email,
              al.matricula,
              al.turma_id,
              r.criado_em,
              r.respostas
         FROM respostas_avaliacoes r
         JOIN alunos al ON al.id = r.aluno_id
         JOIN turmas t ON t.id = al.turma_id AND t.arquivada_em IS NULL
        WHERE r.avaliacao_id = $1 AND al.ativo = true
        ORDER BY r.criado_em DESC`,
      [avaliacaoId]
    );

    const respondentes: RespondenteInfo[] = res.rows.map((r) => ({
      alunoId: r.aluno_id,
      nome: r.nome,
      email: r.email,
      matricula: r.matricula,
      turmaId: r.turma_id,
      enviadoEm: new Date(r.criado_em).toISOString(),
      respostas: r.respostas ?? {},
    }));

    return { ok: true, respondentes };
  } catch (e: unknown) {
    const err = e as Error;
    console.error("Erro ao obter respondentes:", err);
    return { erro: err.message || "Não foi possível carregar os alunos que responderam." };
  }
}

export async function obterDadosConsolidadosParaAnalise(avaliacaoId: string): Promise<{
  ok?: boolean;
  erro?: string;
  relatorio?: RelatorioConsolidado;
}> {
  try {
    await garantirTabelaRespostas();
    await exigirSessao("professor");

    if (!avaliacaoId || typeof avaliacaoId !== "string") {
      return { erro: "Identificador da avaliação inválido." };
    }

    const avaliacaoRes = await pool.query<{
      id: string;
      criado_em: string;
      turma_id: string | null;
      conteudo: { questoes?: EstruturaQuestao[] };
    }>(
      `SELECT id, criado_em, turma_id, conteudo
         FROM avaliacoes
        WHERE id = $1 AND ativo = true
        LIMIT 1`,
      [avaliacaoId]
    );

    if (avaliacaoRes.rowCount === 0) {
      return { erro: "Avaliação não encontrada." };
    }

    const avaliacaoRow = avaliacaoRes.rows[0];
    const questoes: EstruturaQuestao[] = avaliacaoRow.conteudo?.questoes ?? [];

    const respostasRes = await pool.query<{
      aluno_id: number;
      nome: string;
      email: string;
      matricula: string;
      turma_id: string;
      criado_em: string;
      respostas: Record<string, string | number>;
      diagnostico: EstadoDiagnostico | null;
    }>(
      `SELECT r.aluno_id,
              al.nome,
              al.email,
              al.matricula,
              al.turma_id,
              r.criado_em,
              r.respostas,
              r.diagnostico
         FROM respostas_avaliacoes r
         JOIN alunos al ON al.id = r.aluno_id
         JOIN turmas t ON t.id = al.turma_id AND t.arquivada_em IS NULL
        WHERE r.avaliacao_id = $1 AND al.ativo = true
        ORDER BY al.nome ASC`,
      [avaliacaoId]
    );

    const lacunasGerais: Record<string, number> = {};
    const suspeitasGerais: Record<string, number> = {};

    const alunosAnalise: AnaliseAluno[] = respostasRes.rows.map((row) => {
      const respostasAluno = row.respostas ?? {};
      const conclusoes = conclusoesPorCampo(row.diagnostico);
      let totalCampos = 0;
      let totalAcertos = 0;
      const errosDoAluno: Array<{ causa: string; confianca: Confianca | null }> = [];

      const diagnosticoQuestoes: DiagnosticoQuestao[] = questoes.map((q, qIndex) => {
        const mapaErros = new Map<string, string>();
        q.mapeamentoDeErros?.forEach((m) => {
          mapaErros.set(m.id, canonicalizarCausaRaiz(m.erroProvavel));
        });
        conclusoes.forEach((c, campoId) => mapaErros.set(campoId, c.causaRaiz));

        const camposDiagnostico: DiagnosticoCampo[] = q.camposValidacao.map((campo) => {
          totalCampos++;
          const respostaDada = respostasAluno[campo.id] ?? null;
          const acertou = verificarAcerto(campo.respostaCorreta, respostaDada);

          if (acertou) {
            totalAcertos++;
          } else {
            const erroProvavel = mapaErros.get(campo.id) ?? "Conceito Geral do Conteúdo";
            const confianca = conclusoes.get(campo.id)?.confianca ?? null;
            errosDoAluno.push({ causa: erroProvavel, confianca });
            const origem = conclusoes.get(campo.id)?.origem;
            if (origem) errosDoAluno.push({ causa: origem.causa, confianca: origem.confianca });
            // só evidência forte entra na contagem da turma; média e baixa ficam no detalhe
            if (contaComoLacuna(confianca)) {
              lacunasGerais[erroProvavel] = (lacunasGerais[erroProvavel] || 0) + 1;
            }
          }

          return {
            campoId: campo.id,
            label: campo.label,
            respostaEsperada: campo.respostaCorreta,
            respostaAluno: respostaDada,
            correto: acertou,
            erroProvavelSeIncorreto: acertou ? null : (mapaErros.get(campo.id) ?? "Conceito Geral"),
            confianca: acertou ? null : conclusoes.get(campo.id)?.confianca ?? null,
            observada: acertou ? null : conclusoes.get(campo.id)?.observada ?? null,
            origemSuspeita: acertou ? null : conclusoes.get(campo.id)?.origem?.causa ?? null,
          };
        });

        return {
          questaoIndex: qIndex + 1,
          enunciado: q.enunciado,
          campos: camposDiagnostico,
        };
      });

      const porcentagem = totalCampos > 0 ? Math.round((totalAcertos / totalCampos) * 100) : 0;
      const { confirmadas: lacunasConfirmadas, suspeitas } = classificarLacunas(errosDoAluno, MINIMO_ERROS_CAUSA_RAIZ);
      suspeitas.forEach((s) => (suspeitasGerais[s] = (suspeitasGerais[s] || 0) + 1));

      return {
        aluno: {
          id: row.aluno_id,
          nome: row.nome,
          email: row.email,
          matricula: row.matricula,
          turmaId: row.turma_id,
        },
        enviadoEm: new Date(row.criado_em).toISOString(),
        diagnostico: diagnosticoQuestoes,
        totalCampos,
        totalAcertos,
        porcentagemAcerto: porcentagem,
        lacunasIdentificadas: lacunasConfirmadas,
        suspeitas,
      };
    });

    const relatorio: RelatorioConsolidado = {
      avaliacao: {
        id: avaliacaoRow.id,
        criadoEm: new Date(avaliacaoRow.criado_em).toISOString(),
        turmaId: avaliacaoRow.turma_id,
        totalQuestoes: questoes.length,
      },
      totalRespondentes: alunosAnalise.length,
      dataGeracao: new Date().toISOString(),
      alunos: alunosAnalise,
      lacunasGeraisTurma: lacunasGerais,
      suspeitasGeraisTurma: suspeitasGerais,
    };

    return { ok: true, relatorio };
  } catch (e: unknown) {
    const err = e as Error;
    console.error("Erro ao consolidar análise:", err);
    return { erro: err.message || "Erro ao preparar os dados de análise." };
  }
}

export async function obterMatrizAnaliseDados(avaliacaoId: string): Promise<{
  ok?: boolean;
  erro?: string;
  relatorio?: RelatorioConsolidado;
  linhasAnalise?: RegistroAnalise[];
  rankingCausasRaiz?: RankingCausaRaiz[];
  estatisticas?: {
    totalAlunos: number;
    totalCamposAvaliados: number;
    totalErrosGerais: number;
    taxaAcertoGeral: number;
  };
}> {
  const dados = await obterDadosConsolidadosParaAnalise(avaliacaoId);
  if (dados.erro || !dados.relatorio) {
    return { erro: dados.erro || "Falha ao obter dados para matriz." };
  }

  const rel = dados.relatorio;
  const linhas: RegistroAnalise[] = [];
  let totalCamposAvaliados = 0;
  let totalAcertosGerais = 0;

  for (const itemAluno of rel.alunos) {
    for (const q of itemAluno.diagnostico) {
      for (const campo of q.campos) {
        totalCamposAvaliados++;
        if (campo.correto) {
          totalAcertosGerais++;
        }

        linhas.push({
          alunoId: itemAluno.aluno.id,
          alunoNome: itemAluno.aluno.nome,
          alunoMatricula: itemAluno.aluno.matricula,
          turmaId: itemAluno.aluno.turmaId,
          avaliacaoId,
          questaoNumero: q.questaoIndex,
          enunciado: q.enunciado,
          campoId: campo.campoId,
          campoLabel: campo.label,
          respostaAluno: campo.respostaAluno,
          respostaEsperada: campo.respostaEsperada,
          acertou: campo.correto,
          causaRaiz: campo.erroProvavelSeIncorreto,
          enviadoEm: itemAluno.enviadoEm,
        });
      }
    }
  }

  const totalErrosGerais = totalCamposAvaliados - totalAcertosGerais;
  const ranking: RankingCausaRaiz[] = agruparCausasRaiz(
    Object.entries(rel.lacunasGeraisTurma),
    MINIMO_ERROS_CAUSA_RAIZ
  ).map(({ causaRaiz, totalErros }) => ({
    causaRaiz,
    totalErros,
    porcentagemSobreTotalErros:
      totalErrosGerais > 0 ? Math.round((totalErros / totalErrosGerais) * 100) : 0,
  }));

  const taxaAcertoGeral =
    totalCamposAvaliados > 0
      ? Math.round((totalAcertosGerais / totalCamposAvaliados) * 100)
      : 0;

  return {
    ok: true,
    relatorio: rel,
    linhasAnalise: linhas,
    rankingCausasRaiz: ranking,
    estatisticas: {
      totalAlunos: rel.totalRespondentes,
      totalCamposAvaliados,
      totalErrosGerais,
      taxaAcertoGeral,
    },
  };
}

export async function obterFeedbackAluno(avaliacaoId: string): Promise<{
  ok?: boolean;
  erro?: string;
  feedback?: FeedbackAlunoResultado;
}> {
  try {
    await garantirTabelaRespostas();
    const sessao = await exigirSessao("aluno");
    const alunoId = Number(sessao.id);

    if (!avaliacaoId || typeof avaliacaoId !== "string") {
      return { erro: "Identificador da avaliação inválido." };
    }

    const alunoAtivo = await pool.query(
      `SELECT 1
         FROM alunos a
         JOIN turmas t ON t.id = a.turma_id
        WHERE a.id = $1 AND a.ativo = true AND t.arquivada_em IS NULL
        LIMIT 1`,
      [alunoId]
    );
    if (alunoAtivo.rowCount === 0) {
      return { erro: "Sua conta ou turma está inativa." };
    }

    const avaliacaoRes = await pool.query<{
      id: string;
      conteudo: { questoes?: EstruturaQuestao[] };
    }>(
      `SELECT id, conteudo FROM avaliacoes WHERE id = $1 AND ativo = true LIMIT 1`,
      [avaliacaoId]
    );

    if (avaliacaoRes.rowCount === 0) {
      return { erro: "Avaliação não encontrada." };
    }

    const questoes = avaliacaoRes.rows[0].conteudo?.questoes ?? [];

    const respostaRes = await pool.query<{
      respostas: Record<string, string | number>;
      diagnostico: EstadoDiagnostico | null;
    }>(
      `SELECT respostas, diagnostico FROM respostas_avaliacoes WHERE avaliacao_id = $1 AND aluno_id = $2 LIMIT 1`,
      [avaliacaoId, alunoId]
    );

    if (respostaRes.rowCount === 0) {
      return { erro: "Você ainda não respondeu a esta avaliação." };
    }

    const respostasDadas = respostaRes.rows[0].respostas ?? {};
    const conclusoes = conclusoesPorCampo(respostaRes.rows[0].diagnostico);
    let totalCampos = 0;
    let totalAcertos = 0;
    const errosDoAluno: Array<{ causa: string; confianca: Confianca | null }> = [];

    const questoesFeedback: FeedbackQuestaoAluno[] = questoes.map((q, qIndex) => {
      const mapaErros = new Map<string, string>();
      q.mapeamentoDeErros?.forEach((m) => {
        mapaErros.set(m.id, canonicalizarCausaRaiz(m.erroProvavel));
      });
      conclusoes.forEach((c, campoId) => mapaErros.set(campoId, c.causaRaiz));

      const campos = q.camposValidacao.map((c) => {
        totalCampos++;
        const resposta = respostasDadas[c.id] ?? null;
        const acertou = verificarAcerto(c.respostaCorreta, resposta);

        let causaRaiz: string | null = null;
        if (acertou) {
          totalAcertos++;
        } else {
          causaRaiz = mapaErros.get(c.id) ?? "Conceito Geral";
          errosDoAluno.push({ causa: causaRaiz, confianca: conclusoes.get(c.id)?.confianca ?? null });
        }

        return {
          campoId: c.id,
          label: c.label,
          respostaInformada: resposta,
          acertou,
          causaRaizSeIncorreto: causaRaiz,
        };
      });

      return {
        questaoIndex: qIndex + 1,
        enunciado: q.enunciado,
        campos,
      };
    });

    const porcentagem = totalCampos > 0 ? Math.round((totalAcertos / totalCampos) * 100) : 0;
    const lacunasConfirmadas = classificarLacunas(errosDoAluno, MINIMO_ERROS_CAUSA_RAIZ).confirmadas;

    return {
      ok: true,
      feedback: {
        avaliacaoId,
        totalCampos,
        totalAcertos,
        porcentagemAcerto: porcentagem,
        questoes: questoesFeedback,
        lacunasIdentificadas: lacunasConfirmadas,
      },
    };
  } catch (e: unknown) {
    const err = e as Error;
    console.error("Erro ao obter feedback do aluno:", err);
    return { erro: err.message || "Erro ao consultar feedback." };
  }
}
