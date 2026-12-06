// Gera avaliações e respostas de bimestres anteriores para as turmas que já têm avaliações,
// reaproveitando as questões reais de cada turma. Só insere dados (sem mudar estrutura).
// Uso:  node scripts/gerar-historico-turmas.mjs            (gera / regera)
//       node scripts/gerar-historico-turmas.mjs --remover  (apaga só o que este script criou)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import pg from 'pg';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(scriptDir, '..', '.env'), quiet: true });

const MARCA = 'historico-gerado'; // vai em conteudo.origem; o app ignora campos extras
const REMOVER = process.argv.includes('--remover');

// Duas avaliações por bimestre (mês 0-11, dia), de 2025 até o 3º bimestre de 2026.
const DATAS = [2025, 2026].flatMap((ano) =>
  [[1, 20], [2, 18], [4, 12], [5, 16], [7, 13], [8, 17], [9, 21], [10, 19]]
    .map(([mes, dia]) => new Date(Date.UTC(ano, mes, dia, 14)))
).filter((data) => data < new Date(Date.UTC(2026, 9, 1)));

function semente(texto) {
  let h = 2166136261;
  for (const c of texto) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

function aleatorio(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function respostaErrada(correta, rnd) {
  if (rnd() < 0.3) return '';
  const texto = String(correta).trim();
  const fracao = texto.match(/^(-?\d+)\s*\/\s*(\d+)$/);
  if (fracao) return rnd() < 0.5 ? `${fracao[2]}/${fracao[1]}` : `${Number(fracao[1]) + 1}/${fracao[2]}`;
  const numero = Number(texto.replace(',', '.'));
  if (texto !== '' && !Number.isNaN(numero)) return String(numero + (rnd() < 0.5 ? 1 : -2));
  return 'não sei';
}

const lerJson = (valor) => (typeof valor === 'string' ? JSON.parse(valor) : valor);

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL não está configurada no arquivo .env.');
  process.exit(1);
}

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const client = await pool.connect();

try {
  await client.query('BEGIN');
  const removidas = await client.query(
    `DELETE FROM avaliacoes WHERE conteudo::jsonb ->> 'origem' = $1`, [MARCA]
  ); // respostas caem junto (ON DELETE CASCADE)
  console.log(`Removidas ${removidas.rowCount} avaliações geradas anteriormente.`);

  if (!REMOVER) {
    const turmas = await client.query(
      `SELECT t.id, t.nome, t.professor_id
         FROM turmas t
        WHERE t.arquivada_em IS NULL
          AND EXISTS (SELECT 1 FROM avaliacoes v WHERE v.turma_id = t.id AND v.ativo)
          AND EXISTS (SELECT 1 FROM alunos a WHERE a.turma_id = t.id AND a.ativo)`
    );

    for (const turma of turmas.rows) {
      const [modelos, alunos] = await Promise.all([
        client.query(`SELECT conteudo FROM avaliacoes WHERE turma_id = $1 AND ativo ORDER BY criado_em`, [turma.id]),
        client.query(`SELECT id FROM alunos WHERE turma_id = $1 AND ativo`, [turma.id]),
      ]);
      const conteudos = modelos.rows.map((linha) => lerJson(linha.conteudo)).filter((c) => c?.questoes?.length);
      if (conteudos.length === 0) continue;

      // Perfil fixo por aluno: nível base e facilidade por habilidade.
      const perfis = new Map(alunos.rows.map(({ id }) => {
        const rnd = aleatorio(semente(`${turma.id}:${id}`));
        return [id, { base: 0.3 + rnd() * 0.5, ritmo: rnd() * 0.035, habilidade: new Map(), rnd }];
      }));

      let respostasInseridas = 0;
      for (const [indice, data] of DATAS.entries()) {
        const conteudo = { ...conteudos[indice % conteudos.length], origem: MARCA };
        const { rows: [avaliacao] } = await client.query(
          `INSERT INTO avaliacoes (professor_id, turma_id, ativo, criado_em, conteudo)
           VALUES ($1, $2, true, $3, $4) RETURNING id`,
          [turma.professor_id, turma.id, data.toISOString(), JSON.stringify(conteudo)]
        );

        for (const { id: alunoId } of alunos.rows) {
          const perfil = perfis.get(alunoId);
          const { rnd } = perfil;
          const respostas = {};
          for (const questao of conteudo.questoes) {
            for (const campo of questao.camposValidacao ?? []) {
              const causa = questao.mapeamentoDeErros?.find((m) => m.id === campo.id)?.erroProvavel ?? '';
              if (!perfil.habilidade.has(causa)) perfil.habilidade.set(causa, (rnd() - 0.5) * 0.4);
              const chance = perfil.base + perfil.habilidade.get(causa) + perfil.ritmo * indice + (rnd() - 0.5) * 0.15;
              respostas[campo.id] = rnd() < Math.min(0.97, Math.max(0.05, chance))
                ? String(campo.respostaCorreta)
                : respostaErrada(campo.respostaCorreta, rnd);
            }
          }
          const entregueEm = new Date(data.getTime() + (1 + Math.floor(rnd() * 3)) * 86400000);
          await client.query(
            `INSERT INTO respostas_avaliacoes (avaliacao_id, aluno_id, respostas, criado_em) VALUES ($1, $2, $3, $4)`,
            [avaliacao.id, alunoId, JSON.stringify(respostas), entregueEm.toISOString()]
          );
          respostasInseridas++;
        }
      }
      console.log(`${turma.nome} (${turma.id}): ${DATAS.length} avaliações, ${respostasInseridas} respostas.`);
    }
  }

  await client.query('COMMIT');
} catch (erro) {
  await client.query('ROLLBACK');
  console.error('Nada foi gravado:', erro.message);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
