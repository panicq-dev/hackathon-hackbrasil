'use server';

import { revalidatePath } from 'next/cache';
import { pool } from '@/src/db';
import { buscarAvaliacaoEditavel, buscarTurmaAtivaDoProfessor, inserirAvaliacao, lerJson } from '@/src/db/consultas';
import {
  questaoDoBanco,
  SOMENTE_MATEMATICA_SQL,
  TRANSLATE_ACENTOS_SQL,
} from '@/src/db/bancoQuestoes';
import { obterSessao } from '@/src/lib/session';
import { EstruturaQuestao, QuestaoComunidade } from '@/src/types';
import { ehTagMatematica, removerAcentos } from '@/src/lib/matematicaFiltro';
import { normalizarIds } from '@/src/lib/normalizarIds';
import { completarPrerequisitos } from '@/src/lib/perguntasPrerequisito';

type Voto = 'like' | 'dislike';

/** Id do professor logado, ou null para qualquer outro (aluno ou anônimo). */
async function professorLogado(): Promise<number | null> {
  const sessao = await obterSessao();
  return sessao?.perfil === 'professor' ? Number(sessao.id) : null;
}

async function obterOuCriarMateriaTagId(): Promise<number> {
  const busca = await pool.query(
    'SELECT id FROM materias_tag WHERE LOWER(tag) IN ($1, $2) LIMIT 1',
    ['matemática', 'matematica']
  );
  if (busca.rows.length > 0) return busca.rows[0].id;

  const insercao = await pool.query(
    'INSERT INTO materias_tag (tag) VALUES ($1) ON CONFLICT (tag) DO UPDATE SET tag = EXCLUDED.tag RETURNING id',
    ['matemática']
  );
  return insercao.rows[0].id;
}

export async function publicarQuestaoComunidade(
  questao: EstruturaQuestao,
  tagMateria: string = 'Matemática'
): Promise<{ sucesso: boolean; questaoId?: number; erro?: string }> {
  try {
    const professorId = await professorLogado();
    if (professorId === null) {
      return { sucesso: false, erro: 'Apenas professores podem publicar questões na comunidade.' };
    }
    if (!ehTagMatematica(tagMateria)) {
      return { sucesso: false, erro: 'Apenas questões de Matemática são aceitas.' };
    }

    const materiaTagId = await obterOuCriarMateriaTagId();

    // questão que já está no banco e é do professor: só torna pública
    if (questao.bancoId) {
      const atualizada = await pool.query(
        'UPDATE questoes SET publica = true, materia_tag_id = $1 WHERE id = $2 AND professor_id = $3 RETURNING id',
        [materiaTagId, questao.bancoId, professorId]
      );
      if (atualizada.rows.length > 0) {
        revalidatePath('/banco-de-questoes');
        return { sucesso: true, questaoId: atualizada.rows[0].id };
      }
    }

    const inserida = await pool.query(
      `INSERT INTO questoes (professor_id, materia_tag_id, questao, publica)
       VALUES ($1, $2, $3::jsonb, true)
       RETURNING id`,
      [professorId, materiaTagId, JSON.stringify(questao)]
    );

    revalidatePath('/banco-de-questoes');
    return { sucesso: true, questaoId: inserida.rows[0].id };
  } catch (error) {
    console.error('Erro ao publicar questão:', error);
    return { sucesso: false, erro: 'Falha ao salvar questão no banco de dados.' };
  }
}

export async function despublicarQuestaoComunidade(
  questaoId: number
): Promise<{ sucesso: boolean; erro?: string }> {
  try {
    const professorId = await professorLogado();
    if (professorId === null) {
      return { sucesso: false, erro: 'Apenas professores podem alterar questões.' };
    }

    await pool.query(
      'UPDATE questoes SET publica = false WHERE id = $1 AND professor_id = $2',
      [questaoId, professorId]
    );

    revalidatePath('/banco-de-questoes');
    return { sucesso: true };
  } catch (error) {
    console.error('Erro ao despublicar questão:', error);
    return { sucesso: false, erro: 'Falha ao despublicar questão.' };
  }
}

export async function listarQuestoesComunidade(filtros?: {
  busca?: string;
  tag?: string;
  apenasMinhas?: boolean;
  ordenarPor?: 'recentes' | 'populares';
}): Promise<{ sucesso: boolean; questoes?: QuestaoComunidade[]; erro?: string }> {
  try {
    if (filtros?.tag && filtros.tag !== 'todas' && !ehTagMatematica(filtros.tag)) {
      return { sucesso: true, questoes: [] };
    }

    // as questões trazem o gabarito: aluno nunca pode listá-las
    const professorId = await professorLogado();
    if (professorId === null) {
      return { sucesso: false, erro: 'Apenas professores podem ver o banco de questões.' };
    }

    const params: (string | number)[] = [professorId];
    const condicoes = ['(q.publica = true OR q.professor_id = $1)', SOMENTE_MATEMATICA_SQL];

    if (filtros?.apenasMinhas) condicoes.push('q.professor_id = $1');

    const busca = filtros?.busca?.trim();
    if (busca) {
      params.push(`%${removerAcentos(busca)}%`);
      const semAcento = (coluna: string) => `TRANSLATE(LOWER(COALESCE(${coluna}, '')), ${TRANSLATE_ACENTOS_SQL}) ILIKE $2`;
      condicoes.push(`(
        ${semAcento("q.questao->>'enunciado'")}
        OR ${semAcento('q.questao::text')}
        OR ${semAcento('m.tag')}
        OR ${semAcento('p.nome')}
      )`);
    }

    const ordem = filtros?.ordenarPor === 'populares'
      ? `COUNT(CASE WHEN r.tipo = 'like' THEN 1 END) - COUNT(CASE WHEN r.tipo = 'dislike' THEN 1 END) DESC, q.criado_em DESC`
      : 'q.criado_em DESC';

    const { rows } = await pool.query(
      `SELECT q.id,
              q.questao,
              q.criado_em as "criadoEm",
              q.professor_id as "professorId",
              COALESCE(p.nome, 'Professor') as "professorNome",
              COALESCE(m.tag, 'Matemática') as "materiaTag",
              COUNT(CASE WHEN r.tipo = 'like' THEN 1 END)::int as "likesCount",
              COUNT(CASE WHEN r.tipo = 'dislike' THEN 1 END)::int as "dislikesCount",
              MAX(CASE WHEN r.professor_id = $1 THEN r.tipo ELSE NULL END) as "meuVoto"
         FROM questoes q
    LEFT JOIN professores p ON p.id = q.professor_id
    LEFT JOIN materias_tag m ON m.id = q.materia_tag_id
    LEFT JOIN questoes_reacoes r ON r.questao_id = q.id
        WHERE ${condicoes.join(' AND ')}
        GROUP BY q.id, q.questao, q.criado_em, q.professor_id, p.nome, m.tag
        ORDER BY ${ordem}`,
      params
    );

    const questoes: QuestaoComunidade[] = rows.map((r) => ({
      id: r.id,
      questao: lerJson(r.questao),
      materiaTag: r.materiaTag,
      professorNome: r.professorNome,
      professorId: r.professorId,
      criadoEm: new Date(r.criadoEm).toISOString(),
      likesCount: Number(r.likesCount),
      dislikesCount: Number(r.dislikesCount),
      meuVoto: r.meuVoto,
      ehMinha: r.professorId === professorId,
    }));

    return { sucesso: true, questoes };
  } catch (error) {
    console.error('Erro ao listar questões da comunidade:', error);
    return { sucesso: false, erro: 'Falha ao buscar questões da comunidade.' };
  }
}

/** Clicar no mesmo voto desfaz; clicar no outro troca. */
export async function votarQuestao(
  questaoId: number,
  tipo: Voto
): Promise<{
  sucesso: boolean;
  likesCount?: number;
  dislikesCount?: number;
  meuVoto?: Voto | null;
  erro?: string;
}> {
  try {
    const professorId = await professorLogado();
    if (professorId === null) {
      return { sucesso: false, erro: 'Apenas professores logados podem votar em questões.' };
    }
    if (tipo !== 'like' && tipo !== 'dislike') {
      return { sucesso: false, erro: 'Voto inválido.' };
    }

    const votoAtual = await pool.query<{ tipo: Voto }>(
      'SELECT tipo FROM questoes_reacoes WHERE questao_id = $1 AND professor_id = $2',
      [questaoId, professorId]
    );

    let novoVoto: Voto | null = tipo;
    if (votoAtual.rows[0]?.tipo === tipo) {
      await pool.query(
        'DELETE FROM questoes_reacoes WHERE questao_id = $1 AND professor_id = $2',
        [questaoId, professorId]
      );
      novoVoto = null;
    } else if (votoAtual.rows[0]) {
      await pool.query(
        'UPDATE questoes_reacoes SET tipo = $1, criado_em = NOW() WHERE questao_id = $2 AND professor_id = $3',
        [tipo, questaoId, professorId]
      );
    } else {
      await pool.query(
        'INSERT INTO questoes_reacoes (questao_id, professor_id, tipo) VALUES ($1, $2, $3)',
        [questaoId, professorId, tipo]
      );
    }

    const totais = await pool.query(
      `SELECT COUNT(CASE WHEN tipo = 'like' THEN 1 END)::int as "likes",
              COUNT(CASE WHEN tipo = 'dislike' THEN 1 END)::int as "dislikes"
         FROM questoes_reacoes WHERE questao_id = $1`,
      [questaoId]
    );

    return {
      sucesso: true,
      likesCount: Number(totais.rows[0]?.likes ?? 0),
      dislikesCount: Number(totais.rows[0]?.dislikes ?? 0),
      meuVoto: novoVoto,
    };
  } catch (error) {
    console.error('Erro ao votar na questão:', error);
    return { sucesso: false, erro: 'Falha ao computar reação.' };
  }
}

/** Questões do banco (públicas ou do próprio professor), já com os pré-requisitos completos. */
async function carregarQuestoesDoBanco(questoesBancoIds: number[], professorId: number): Promise<EstruturaQuestao[]> {
  const { rows } = await pool.query(
    `SELECT q.id, q.questao
       FROM questoes q
       JOIN materias_tag m ON m.id = q.materia_tag_id
      WHERE q.id = ANY($1::int[])
        AND (q.publica = true OR q.professor_id = $2)
        AND ${SOMENTE_MATEMATICA_SQL}`,
    [questoesBancoIds, professorId]
  );
  return rows.length ? completarPrerequisitos(rows.map(questaoDoBanco)) : [];
}

export async function criarAvaliacaoComQuestoesBanco(
  questoesBancoIds: number[],
  turmaId?: string
): Promise<{ sucesso: boolean; avaliacaoId?: string; erro?: string }> {
  try {
    const professorId = await professorLogado();
    if (professorId === null) {
      return { sucesso: false, erro: 'Apenas professores podem criar avaliações.' };
    }
    if (!Array.isArray(questoesBancoIds) || questoesBancoIds.length === 0) {
      return { sucesso: false, erro: 'Nenhuma questão selecionada.' };
    }
    if (!questoesBancoIds.every(Number.isSafeInteger)) {
      return { sucesso: false, erro: 'Questões inválidas.' };
    }

    const turmaFinal = turmaId?.trim() || null;
    if (turmaFinal && !(await buscarTurmaAtivaDoProfessor(turmaFinal, professorId))) {
      return { sucesso: false, erro: 'Turma não encontrada ou inativa.' };
    }

    const doBanco = await carregarQuestoesDoBanco(questoesBancoIds, professorId);
    if (doBanco.length === 0) {
      return { sucesso: false, erro: 'Questões não encontradas.' };
    }

    const questoes = normalizarIds(doBanco);
    const avaliacaoId = await inserirAvaliacao(questoes, professorId, turmaFinal);
    return { sucesso: true, avaliacaoId };
  } catch (error) {
    console.error('Erro ao criar avaliação com questões do banco:', error);
    return { sucesso: false, erro: 'Falha ao salvar avaliação.' };
  }
}

/** Acrescenta questões do banco ao fim de uma avaliação em rascunho. */
export async function adicionarQuestoesBancoAoRascunho(
  avaliacaoId: string,
  questoesBancoIds: number[]
): Promise<{ sucesso: boolean; erro?: string }> {
  try {
    const professorId = await professorLogado();
    if (professorId === null) {
      return { sucesso: false, erro: 'Apenas professores podem editar avaliações.' };
    }
    if (!Array.isArray(questoesBancoIds) || questoesBancoIds.length === 0 || !questoesBancoIds.every(Number.isSafeInteger)) {
      return { sucesso: false, erro: 'Questões inválidas.' };
    }
    const avaliacao = await buscarAvaliacaoEditavel(avaliacaoId, professorId);
    if (!avaliacao) return { sucesso: false, erro: 'Avaliação não encontrada.' };
    if (!avaliacao.rascunho) return { sucesso: false, erro: 'A avaliação precisa estar em rascunho para receber questões.' };

    const novas = await carregarQuestoesDoBanco(questoesBancoIds, professorId);
    if (novas.length === 0) return { sucesso: false, erro: 'Questões não encontradas.' };

    const questoes = normalizarIds([...avaliacao.questoes, ...novas]);
    await pool.query(`UPDATE avaliacoes SET conteudo = $2::jsonb WHERE id = $1`, [
      avaliacaoId,
      JSON.stringify({ ...avaliacao.conteudo, questoes }),
    ]);
    return { sucesso: true };
  } catch (error) {
    console.error('Erro ao adicionar questões do banco:', error);
    return { sucesso: false, erro: 'Falha ao adicionar questões.' };
  }
}
