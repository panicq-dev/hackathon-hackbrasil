ALTER TABLE alunos
  DROP CONSTRAINT IF EXISTS alunos_matricula_key;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_constraint
     WHERE conname = 'alunos_turma_matricula_key'
       AND conrelid = 'alunos'::regclass
  ) THEN
    ALTER TABLE alunos
      ADD CONSTRAINT alunos_turma_matricula_key
      UNIQUE (turma_id, matricula);
  END IF;
END $$;
