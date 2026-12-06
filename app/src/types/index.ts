export type Perfil = 'professor' | 'aluno';

export interface CampoValidacao {
  id: string;               
  label: string;            
  tipo: 'texto' | 'numero' | 'alternativa';
  respostaCorreta: string | number; 
}

export interface MapeamentoErro {
  id: string;
  erroProvavel: string;
  /** Questão que investiga se o erroProvavel é mesmo a causa raiz (hipótese, não veredito). */
  diagnostico?: NoDiagnostico;
  /** Respostas erradas típicas e o que cada uma revela (ex.: 2³ → "6" = multiplicou base e expoente). */
  errosComuns?: ErroComum[];
  /** Perguntas geradas para pré-requisitos que a árvore não testa: assim a origem pode ser investigada. */
  perguntasPrerequisito?: NoDiagnostico[];
}

export interface ErroComum {
  valor: string | number;
  causa: string;
}

/**
 * Um nó da árvore de investigação: testa UMA hipótese com UMA pergunta curta.
 * - errou  → hipótese confirmada; segue para `seErrar` (aprofundar numa lacuna mais básica)
 * - acertou → hipótese descartada; segue para `seAcertar` (testar uma causa alternativa)
 */
export interface NoDiagnostico {
  hipotese: string;
  pergunta: string;
  respostaCorreta: string | number;
  /** Segunda pergunta da mesma hipótese, com outros números: um erro só não confirma nada. */
  confirmacao?: { pergunta: string; respostaCorreta: string | number };
  seErrar?: NoDiagnostico;
  seAcertar?: NoDiagnostico;
}

export interface Avaliacoes{
    id: string;
    questoes: EstruturaQuestao[];
}

export interface EstruturaQuestao {
  id?: string;
  bancoId?: number;
  enunciado: string;
  camposValidacao: CampoValidacao[];
  mapeamentoDeErros: MapeamentoErro[];
  publicadaNaComunidade?: boolean;
}

/** Questão como o aluno a recebe: sem gabarito nem mapa de erros (a correção é no servidor). */
export type QuestaoSemGabarito = Pick<EstruturaQuestao, 'id' | 'enunciado'> & {
  camposValidacao: Omit<CampoValidacao, 'respostaCorreta'>[];
};

export function semGabarito(q: EstruturaQuestao): QuestaoSemGabarito {
  return {
    id: q.id,
    enunciado: q.enunciado,
    camposValidacao: (q.camposValidacao ?? []).map(({ id, label, tipo }) => ({ id, label, tipo })),
  };
}

export interface QuestaoComunidade {
  id: number;
  questao: EstruturaQuestao;
  materiaTag: string;
  professorNome: string;
  professorId: number;
  criadoEm: string;
  likesCount: number;
  dislikesCount: number;
  meuVoto: 'like' | 'dislike' | null;
  ehMinha: boolean;
}

export interface AvaliacaoProps {
  avaliacao?: Avaliacoes | null;
}