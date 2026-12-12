/**
 * Textos da landing page. Ficam aqui, separados do layout, para o FAQ da tela e o JSON-LD
 * (lido por buscadores e IAs) saírem sempre da mesma fonte.
 */

import { SITE_URL } from '@/src/lib/site';

export const URL_SITE = SITE_URL;

export const DESCRICAO_CURTA =
  'O iTeach gera provas de Matemática do ensino fundamental com IA e, quando o aluno erra, faz perguntas rápidas para descobrir a causa real do erro. O professor vê o que cada aluno precisa revisar.';

export const PERGUNTAS_FREQUENTES = [
  {
    pergunta: 'O que é o iTeach?',
    resposta:
      'O iTeach é uma plataforma web para professores de Matemática. Ela gera provas com IA e, quando o aluno erra uma etapa, faz perguntas rápidas para descobrir se o erro vem do conteúdo (ou de um conteúdo anterior a ele), da leitura do enunciado, de um deslize na conta ou de um chute.',
  },
  {
    pergunta: 'Para quem é o iTeach?',
    resposta:
      'Para professores de Matemática e escolas do ensino fundamental, do 1º ao 9º ano, que querem saber o que cada aluno precisa revisar, e para alunos que querem entender onde estão errando sem esperar a próxima aula.',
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
    pergunta: 'Como testar o iTeach sem criar conta?',
    resposta:
      'Na página inicial, clique em Demo do professor para ver o painel com a turma de demonstração, ou em Demo do aluno para responder uma prova como estudante dessa mesma turma. As contas de demonstração usam apenas dados fictícios.',
  },
  {
    pergunta: 'O iTeach segue a BNCC?',
    resposta:
      'Sim. A base de Matemática do iTeach cobre as 247 habilidades da BNCC do 1º ao 9º ano, organizadas em 163 conteúdos ligados por 397 relações de pré-requisito, e relaciona cada habilidade aos itens das matrizes do Saeb. Os pré-requisitos são uma proposta pedagógica do iTeach e ainda passam por revisão de professores.',
  },
] as const;

type Integrante = {
  /** Nome como deve aparecer na página (nome e sobrenome). */
  nome: string;
  funcao: string;
  cor: string;
  /** Link público de perfil (LinkedIn, GitHub ou portfólio). Opcional. */
  perfil?: string;
};

export const EQUIPE: readonly Integrante[] = [
  { nome: 'Gabriel Almeida', funcao: 'Full Stack', cor: 'bg-[#FFC53D]' },
  { nome: 'Kaue Tsuyoshi', funcao: 'QA e Prompt Engineering', cor: 'bg-[#4ECDC4]' },
  { nome: 'Roberto Dantas', funcao: 'Dados e Backend', cor: 'bg-[#BFE3F7]' },
];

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
        creator: EQUIPE.map((p) => ({ '@type': 'Person', name: p.nome, jobTitle: p.funcao, ...(p.perfil && { url: p.perfil }) })),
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
