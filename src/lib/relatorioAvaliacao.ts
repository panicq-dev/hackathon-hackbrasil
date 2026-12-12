import type { EstruturaQuestao } from "@/src/types";
import { verificarAcerto } from "./desempenho";
import { canonicalizarCausaRaiz, MINIMO_ERROS_CAUSA_RAIZ } from "./causasRaiz";
import {
  classificarLacunas,
  conclusoesPorCampo,
  Confianca,
  contaComoLacuna,
  EstadoDiagnostico,
} from "./diagnosticoAdaptativo";

/** Causa usada quando a questão não diz qual lacuna aquele campo testa. */
const CAUSA_SEM_MAPEAMENTO = "Conceito Geral do Conteúdo";

export type DiagnosticoCampo = {
  campoId: string;
  label: string;
  respostaEsperada: string | number;
  respostaAluno: string | number | null;
  correto: boolean;
  erroProvavelSeIncorreto: string | null;
  /** Só existe quando o erro foi investigado no fluxo adaptativo. */
  confianca: Confianca | null;
  /** A causa é uma lacuna mais fundamental: a dificuldade que apareceu no erro. */
  observada?: string | null;
  /** Origem mais básica, ainda sem evidência forte. */
  origemSuspeita?: string | null;
};

export type DiagnosticoQuestao = {
  questaoIndex: number;
  enunciado: string;
  campos: DiagnosticoCampo[];
};

export type AnaliseRespostas = {
  diagnostico: DiagnosticoQuestao[];
  totalCampos: number;
  totalAcertos: number;
  porcentagemAcerto: number;
  /** Só evidência forte (confiança alta, ou erro repetido em prova sem investigação). */
  lacunasIdentificadas: string[];
  /** Confiança média: indício, ainda não confirmado. */
  suspeitas: string[];
  /** Causas dos erros com evidência forte, uma vez por erro: somadas, viram o placar da turma. */
  errosFortes: string[];
};

export type AnaliseAluno = AnaliseRespostas & {
  aluno: { id: number; nome: string; email: string; matricula: string; turmaId: string };
  enviadoEm: string;
};

export type RelatorioConsolidado = {
  avaliacao: { id: string; criadoEm: string; turmaId: string | null; totalQuestoes: number };
  totalRespondentes: number;
  dataGeracao: string;
  alunos: AnaliseAluno[];
  lacunasGeraisTurma: Record<string, number>;
  /** Quantos alunos têm cada suspeita (confiança média). */
  suspeitasGeraisTurma: Record<string, number>;
};

/**
 * Corrige as respostas de um aluno e junta o que o diagnóstico adaptativo concluiu.
 * A conclusão da investigação, quando existe, vale mais que o erroProvavel da questão.
 */
export function analisarRespostas(
  questoes: EstruturaQuestao[],
  respostas: Record<string, string | number>,
  estadoDiagnostico: EstadoDiagnostico | null
): AnaliseRespostas {
  const conclusoes = conclusoesPorCampo(estadoDiagnostico);
  const erros: Array<{ causa: string; confianca: Confianca | null }> = [];
  const errosFortes: string[] = [];
  let totalCampos = 0;
  let totalAcertos = 0;

  const diagnostico = questoes.map((questao, indice): DiagnosticoQuestao => {
    const causaPorCampo = new Map<string, string>();
    questao.mapeamentoDeErros?.forEach((m) => causaPorCampo.set(m.id, canonicalizarCausaRaiz(m.erroProvavel)));
    conclusoes.forEach((c, campoId) => causaPorCampo.set(campoId, c.causaRaiz));

    const campos = questao.camposValidacao.map((campo): DiagnosticoCampo => {
      totalCampos++;
      const respostaAluno = respostas[campo.id] ?? null;
      const correto = verificarAcerto(campo.respostaCorreta, respostaAluno);
      const conclusao = conclusoes.get(campo.id);

      if (correto) {
        totalAcertos++;
      } else {
        const causa = causaPorCampo.get(campo.id) ?? CAUSA_SEM_MAPEAMENTO;
        const confianca = conclusao?.confianca ?? null;
        erros.push({ causa, confianca });
        if (conclusao?.origem) erros.push({ causa: conclusao.origem.causa, confianca: conclusao.origem.confianca });
        if (contaComoLacuna(confianca)) errosFortes.push(causa);
      }

      return {
        campoId: campo.id,
        label: campo.label,
        respostaEsperada: campo.respostaCorreta,
        respostaAluno,
        correto,
        erroProvavelSeIncorreto: correto ? null : causaPorCampo.get(campo.id) ?? CAUSA_SEM_MAPEAMENTO,
        confianca: correto ? null : conclusao?.confianca ?? null,
        observada: correto ? null : conclusao?.observada ?? null,
        origemSuspeita: correto ? null : conclusao?.origem?.causa ?? null,
      };
    });

    return { questaoIndex: indice + 1, enunciado: questao.enunciado, campos };
  });

  const { confirmadas, suspeitas } = classificarLacunas(erros, MINIMO_ERROS_CAUSA_RAIZ);
  return {
    diagnostico,
    totalCampos,
    totalAcertos,
    porcentagemAcerto: totalCampos > 0 ? Math.round((totalAcertos / totalCampos) * 100) : 0,
    lacunasIdentificadas: confirmadas,
    suspeitas,
    errosFortes,
  };
}

/** Soma as análises dos alunos no placar da turma. */
export function consolidarTurma(analises: AnaliseRespostas[]): {
  lacunasGeraisTurma: Record<string, number>;
  suspeitasGeraisTurma: Record<string, number>;
} {
  const lacunasGeraisTurma: Record<string, number> = {};
  const suspeitasGeraisTurma: Record<string, number> = {};
  for (const analise of analises) {
    analise.errosFortes.forEach((c) => (lacunasGeraisTurma[c] = (lacunasGeraisTurma[c] ?? 0) + 1));
    analise.suspeitas.forEach((s) => (suspeitasGeraisTurma[s] = (suspeitasGeraisTurma[s] ?? 0) + 1));
  }
  return { lacunasGeraisTurma, suspeitasGeraisTurma };
}
