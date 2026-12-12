/**
 * Textos da landing page. Ficam aqui, separados do layout, para o FAQ da tela e o JSON-LD
 * (lido por buscadores e IAs) saírem sempre da mesma fonte.
 */

export const URL_SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://iteach-hackbrasil.vercel.app';

export const DESCRICAO_CURTA =
  'O iTeach gera provas de Matemática com IA e, quando o aluno erra, faz perguntas rápidas para descobrir a causa real do erro. O professor vê o que cada aluno precisa revisar.';

export const PERGUNTAS_FREQUENTES = [
  {
    pergunta: 'O que é o iTeach?',
    resposta:
      'O iTeach é uma plataforma web para professores de Matemática. Ela gera provas com IA e, quando o aluno erra uma etapa, faz perguntas rápidas para descobrir se o erro vem do conteúdo, de um conteúdo mais antigo, da leitura do enunciado, de um deslize na conta ou de um chute.',
  },
  {
    pergunta: 'Para quem é o iTeach?',
    resposta:
      'Para professores e escolas do ensino fundamental e médio que querem saber o que cada aluno precisa revisar, e para alunos que querem entender onde estão errando sem esperar a próxima aula.',
  },
  {
    pergunta: 'A IA corrige a prova do aluno?',
    resposta:
      'Não. A IA escreve as questões e as perguntas de investigação antes da prova. A correção e o diagnóstico rodam no servidor com regras fixas, sem IA, então o mesmo conjunto de respostas sempre gera o mesmo resultado.',
  },
  {
    pergunta: 'Como saber se as questões geradas pela IA estão certas?',
    resposta:
      'Cada questão passa por duas conferências antes de chegar ao aluno. O próprio código refaz as contas e recusa questões com dados soltos ou com a resposta no enunciado. Depois, um segundo modelo de IA resolve a questão sem ver o gabarito e só aprova se chegar ao mesmo resultado.',
  },
  {
    pergunta: 'O aluno vê o gabarito durante a prova?',
    resposta:
      'Não. O navegador recebe só a próxima pergunta. O gabarito fica no servidor, que refaz toda a correção a cada resposta.',
  },
  {
    pergunta: 'O iTeach segue a BNCC?',
    resposta:
      'Sim. As avaliações são de Matemática e cada dificuldade é ligada às habilidades da BNCC do ensino fundamental e aos descritores do Saeb. Para descobrir de onde vem um erro, o iTeach usa uma base própria com 397 relações de pré-requisito entre 163 conteúdos, ligados às 247 habilidades de Matemática da BNCC do 1º ao 9º ano. Exemplo: somar e subtrair números naturais (EF03MA05) vem antes de operar com números inteiros (EF07MA04).',
  },
  {
    pergunta: 'Quanto custa o iTeach?',
    resposta:
      'O plano grátis permite gerar cerca de uma avaliação a cada dois minutos. Os planos pagos, para professores e para instituições como escolas, terão preço calculado pelo uso da IA na geração das provas. Aplicar e corrigir provas não usa IA.',
  },
] as const;

export const EQUIPE = [
  { nome: 'Gabriel', funcao: 'Full Stack', cor: 'bg-[#FFC53D]' },
  { nome: 'Kaue', funcao: 'QA e Prompt Engineering', cor: 'bg-[#4ECDC4]' },
  { nome: 'Roberto', funcao: 'Dados e Backend', cor: 'bg-[#BFE3F7]' },
] as const;

export function jsonLdLanding() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareApplication',
        '@id': `${URL_SITE}/#app`, // mesmo nó do JSON-LD do layout (app/layout.tsx)
        name: 'iTeach',
        url: URL_SITE,
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Web',
        inLanguage: 'pt-BR',
        description: DESCRICAO_CURTA,
        audience: { '@type': 'EducationalAudience', educationalRole: 'teacher' },
        award: 'Finalista do HackBrasil 2026',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL', description: 'Plano grátis' },
        creator: EQUIPE.map((p) => ({ '@type': 'Person', name: p.nome, jobTitle: p.funcao })),
      },
      {
        '@type': 'FAQPage',
        mainEntity: PERGUNTAS_FREQUENTES.map((f) => ({
          '@type': 'Question',
          name: f.pergunta,
          acceptedAnswer: { '@type': 'Answer', text: f.resposta },
        })),
      },
    ],
  };
}
