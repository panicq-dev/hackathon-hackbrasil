-- avaliações novas nascem em rascunho (invisíveis para alunos); as que já existem seguem publicadas
ALTER TABLE avaliacoes
  ADD COLUMN IF NOT EXISTS rascunho boolean NOT NULL DEFAULT false;
