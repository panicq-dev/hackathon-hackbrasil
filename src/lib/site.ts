// Dados públicos do site, usados em SEO (buscadores) e GEO (motores de IA generativa).
export const SITE_URL = "https://iteach-hackbrasil.vercel.app";
export const SITE_NOME = "iTeach";
export const SITE_TITULO = "iTeach | Avaliações de Matemática com IA e diagnóstico de aprendizagem";
export const SITE_DESCRICAO =
  "O iTeach gera avaliações de Matemática alinhadas à BNCC com inteligência artificial e descobre por que cada aluno errou, " +
  "com perguntas diagnósticas curtas. O professor recebe um mapa das lacunas de aprendizagem por turma, aluno e questão.";

// Páginas que exigem login: não devem ser indexadas nem rastreadas.
export const ROTAS_PRIVADAS = [
  "/dashboard",
  "/avaliacoes",
  "/banco-de-questoes",
  "/configuracoes",
  "/lixeira",
];
