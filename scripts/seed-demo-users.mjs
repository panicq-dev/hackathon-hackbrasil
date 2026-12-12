import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config({ path: new URL('../.env', import.meta.url) });

const { Pool } = pg;

// Dono da "Turma de demonstração": professor.teste2. Os botões de demo da landing (app/actions/demo.ts)
// entram como professor.teste2 e aluno.teste2, então o aluno precisa estar na turma desse professor.
// Senhas aleatórias a cada execução: nenhuma senha fica no código, e as contas só abrem pelos botões de demo.
const INDICE_PROFESSOR_DA_TURMA = 1;
const CONTAS_DE_TESTE = {
  professores: [
    { nome: 'Professor teste 1', email: 'professor.teste1@example.test' },
    { nome: 'Professor teste 2', email: 'professor.teste2@example.test' },
    { nome: 'Professor teste 3', email: 'professor.teste3@example.test' },
  ],
  alunos: [
    { nome: 'Aluno teste 1', email: 'aluno.teste1@example.test', matricula: 'DEMO-ALUNO-01', avatarId: 'avatar-01' },
    { nome: 'Aluno teste 2', email: 'aluno.teste2@example.test', matricula: 'DEMO-ALUNO-02', avatarId: 'avatar-02' },
    { nome: 'Aluno teste 3', email: 'aluno.teste3@example.test', matricula: 'DEMO-ALUNO-03', avatarId: 'avatar-03' },
  ],
};

function obterUrlBancoDemo() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('A criação de contas fictícias está bloqueada em produção.');
  }
  if (process.env.ALLOW_DEMO_USERS !== 'true') {
    throw new Error('Defina ALLOW_DEMO_USERS=true para confirmar a criação das contas fictícias.');
  }
  if (!process.env.DEMO_DATABASE_URL) {
    throw new Error('Defina DEMO_DATABASE_URL para apontar a um banco separado de testes.');
  }

  const url = new URL(process.env.DEMO_DATABASE_URL);
  const hostLocal = ['localhost', '127.0.0.1', '::1'].includes(url.hostname);
  if (!hostLocal && process.env.ALLOW_REMOTE_DEMO_DATABASE !== 'true') {
    throw new Error('Para permitir um banco remoto de testes, defina ALLOW_REMOTE_DEMO_DATABASE=true.');
  }

  return process.env.DEMO_DATABASE_URL;
}

async function salvarProfessor(client, conta, senhaHash) {
  const existente = await client.query(
    'SELECT id FROM professores WHERE LOWER(email) = LOWER($1) LIMIT 1 FOR UPDATE',
    [conta.email]
  );
  if (existente.rows[0]) {
    await client.query(
      'UPDATE professores SET nome = $1, senha_hash = $2, avatar_id = $3 WHERE id = $4',
      [conta.nome, senhaHash, 'avatar-01', existente.rows[0].id]
    );
    return existente.rows[0].id;
  }

  const inserido = await client.query(
    `INSERT INTO professores (nome, email, senha_hash, avatar_id)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [conta.nome, conta.email, senhaHash, 'avatar-01']
  );
  return inserido.rows[0].id;
}

async function obterTurmaDemo(client, professorId) {
  const nome = 'Turma de demonstração';
  const existente = await client.query(
    `SELECT id FROM turmas
      WHERE professor_id = $1 AND LOWER(BTRIM(nome)) = LOWER($2)
      LIMIT 1 FOR UPDATE`,
    [professorId, nome]
  );

  if (existente.rows[0]) {
    await client.query(
      `UPDATE turmas
          SET arquivada_em = NULL, lixeira_id = NULL
        WHERE id = $1`,
      [existente.rows[0].id]
    );
    return existente.rows[0].id;
  }

  const inserida = await client.query(
    `INSERT INTO turmas (professor_id, nome)
     VALUES ($1, $2)
     RETURNING id`,
    [professorId, nome]
  );
  return inserida.rows[0].id;
}

async function salvarAluno(client, conta, senhaHash, turmaId) {
  const existente = await client.query(
    'SELECT id FROM alunos WHERE LOWER(email) = LOWER($1) LIMIT 1 FOR UPDATE',
    [conta.email]
  );
  if (existente.rows[0]) {
    await client.query(
      `UPDATE alunos
          SET nome = $1, senha_hash = $2, turma_id = $3, matricula = $4,
              avatar_id = $5, ativo = TRUE, arquivada_em = NULL, lixeira_id = NULL
        WHERE id = $6`,
      [conta.nome, senhaHash, turmaId, conta.matricula, conta.avatarId, existente.rows[0].id]
    );
    return;
  }

  await client.query(
    `INSERT INTO alunos (nome, email, senha_hash, turma_id, matricula, avatar_id)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [conta.nome, conta.email, senhaHash, turmaId, conta.matricula, conta.avatarId]
  );
}

async function main() {
  const connectionString = obterUrlBancoDemo();
  const pool = new Pool({ connectionString });
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const avatares = await client.query(
      'SELECT id FROM avatares_perfil WHERE id = ANY($1::varchar[])',
      [CONTAS_DE_TESTE.alunos.map((aluno) => aluno.avatarId)]
    );
    if (avatares.rowCount !== CONTAS_DE_TESTE.alunos.length) {
      throw new Error('Catálogo de avatares ausente ou incompleto; aplique as migrações no banco de testes.');
    }

    const hashes = await Promise.all(
      [...CONTAS_DE_TESTE.professores, ...CONTAS_DE_TESTE.alunos]
        .map(() => bcrypt.hash(crypto.randomBytes(24).toString('base64url'), 10))
    );
    const professores = await Promise.all(
      CONTAS_DE_TESTE.professores.map((conta, index) =>
        salvarProfessor(client, conta, hashes[index])
      )
    );
    const turmaId = await obterTurmaDemo(client, professores[INDICE_PROFESSOR_DA_TURMA]);

    for (let index = 0; index < CONTAS_DE_TESTE.alunos.length; index += 1) {
      await salvarAluno(
        client,
        CONTAS_DE_TESTE.alunos[index],
        hashes[CONTAS_DE_TESTE.professores.length + index],
        turmaId
      );
    }

    await client.query('COMMIT');
    console.log('Contas fictícias de teste criadas/atualizadas em um único banco de demonstração.');
    console.log(`Código da turma dos alunos: ${turmaId}`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error(`Não foi possível preparar as contas fictícias: ${error.message}`);
  process.exitCode = 1;
});
