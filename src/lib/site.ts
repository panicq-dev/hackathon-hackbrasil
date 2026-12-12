// Dados públicos do site, usados em SEO (buscadores) e GEO (motores de IA generativa).
// Endereço oficial do site, sem barra no final. Para trocar de domínio, defina NEXT_PUBLIC_SITE_URL na Vercel:
// canonical, Open Graph, sitemap, robots e JSON-LD passam a usar o novo endereço (o public/llms.txt é estático e muda à mão).
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://iteach-hackbrasil.vercel.app").replace(/\/+$/, "");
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
