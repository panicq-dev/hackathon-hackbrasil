import { avaliarExpressao } from "@/src/lib/expressaoMatematica";
import { CampoValidacao, EstruturaQuestao } from "@/src/types";

export type PeriodoLetivo = {
  ano: number;
  bimestre: 1 | 2 | 3 | 4;
};

export type AvaliacaoParaDesempenho = {
  id: string;
  criadoEm: string;
  questoes: EstruturaQuestao[];
};

export type AlunoParaDesempenho = {
  id: number;
  nome: string;
  matricula: string;
};

export type RespostaParaDesempenho = {
  avaliacaoId: string;
  alunoId: number;
  respostas: Record<string, string | number>;
};

export type FaixaDesempenho =
  | "consolidado"
  | "desenvolvimento"
  | "apoio"
  | "sem-avaliacao";

export type ResultadoAvaliacaoAluno = {
  id: string;
  criadoEm: string;
  totalAcertos: number;
  totalCampos: number;
  percentual: number | null;
};

export type AlunoComDesempenho = AlunoParaDesempenho & {
  totalAvaliacoes: number;
  totalRespondidas: number;
  totalAcertos: number;
  totalCampos: number;
  percentual: number | null;
  faixa: FaixaDesempenho;
  avaliacoes: ResultadoAvaliacaoAluno[];
};

export function obterPeriodoLetivo(data: string | Date): PeriodoLetivo {
  const dataValida = data instanceof Date ? data : new Date(data);
  if (Number.isNaN(dataValida.getTime())) {
    throw new Error("Data inválida ao calcular o período letivo.");
  }

  const partesData = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "numeric",
  }).formatToParts(dataValida);
  const ano = Number(partesData.find((parte) => parte.type === "year")?.value);
  const mes = Number(partesData.find((parte) => parte.type === "month")?.value);

  return {
    ano,
    bimestre: (Math.floor((mes - 1) / 3) + 1) as PeriodoLetivo["bimestre"],
  };
}

/** Ano de 2000 a 9999 e bimestre de 1 a 4 (null = ano inteiro). */
export function periodoLetivoValido(ano: number, bimestre: number | null): boolean {
  return Number.isInteger(ano) && ano >= 2000 && ano <= 9999 &&
    (bimestre === null || [1, 2, 3, 4].includes(bimestre));
}

function normalizarTexto(valor: string | number | null | undefined): string {
  if (valor === null || valor === undefined) return "";
  return String(valor).trim().toLowerCase().replace(/,/g, ".");
}

function avaliarFracao(valor: string): number | null {
  const match = valor.trim().match(/^(-?\d+)\s*\/\s*(\d+)$/);
  if (!match) return null;

  const numerador = Number(match[1]);
  const denominador = Number(match[2]);
  if (denominador === 0) return null;

  return numerador / denominador;
}

export function verificarAcerto(
  esperado: string | number,
  informado: string | number | null | undefined
): boolean {
  if (informado === null || informado === undefined || String(informado).trim() === "") {
    return false;
  }

  const esperadoTexto = String(esperado).trim();
  const informadoTexto = String(informado).trim();
  if (normalizarTexto(esperadoTexto) === normalizarTexto(informadoTexto)) {
    return true;
  }

  const esperadoFracao = avaliarFracao(esperadoTexto);
  const informadoFracao = avaliarFracao(informadoTexto);
  const esperadoNumero =
    esperadoFracao !== null
      ? esperadoFracao
      : Number(esperadoTexto.replace(/,/g, "."));
  const informadoNumero =
    informadoFracao !== null
      ? informadoFracao
      : Number(informadoTexto.replace(/,/g, "."));

  if (
    !Number.isNaN(esperadoNumero) &&
    !Number.isNaN(informadoNumero) &&
    Math.abs(esperadoNumero - informadoNumero) < 0.0001
  ) {
    return true;
  }

  // potência, raiz, π, parênteses…: compara pelo valor
  const esperadoValor = avaliarExpressao(esperadoTexto);
  const informadoValor = avaliarExpressao(informadoTexto);
  return esperadoValor !== null && informadoValor !== null && Math.abs(esperadoValor - informadoValor) < 0.0001;
}

function extrairCampos(questoes: EstruturaQuestao[]): CampoValidacao[] {
  return questoes.flatMap((questao) =>
    Array.isArray(questao.camposValidacao) ? questao.camposValidacao : []
  );
}

function obterFaixa(percentual: number | null): FaixaDesempenho {
  if (percentual === null) return "sem-avaliacao";
  if (percentual >= 80) return "consolidado";
  if (percentual >= 50) return "desenvolvimento";
  return "apoio";
}

/** Genérico para preservar campos extras do aluno (ex.: avatarId) no resultado. */
export function calcularDesempenhoTurma<A extends AlunoParaDesempenho>(
  alunos: A[],
  avaliacoes: AvaliacaoParaDesempenho[],
  respostas: RespostaParaDesempenho[]
): {
  alunos: (A & AlunoComDesempenho)[];
  mediaTurma: number | null;
  consolidados: number;
  emDesenvolvimento: number;
  precisamDeApoio: number;
} {
  const avaliacoesPorId = new Map(avaliacoes.map((avaliacao) => [avaliacao.id, avaliacao]));
  const respostasPorAluno = new Map<number, RespostaParaDesempenho[]>();

  for (const resposta of respostas) {
    const respostasDoAluno = respostasPorAluno.get(resposta.alunoId) ?? [];
    respostasDoAluno.push(resposta);
    respostasPorAluno.set(resposta.alunoId, respostasDoAluno);
  }

  const alunosCalculados = alunos.map((aluno): A & AlunoComDesempenho => {
    const respostasDoAluno = respostasPorAluno.get(aluno.id) ?? [];
    const resultadosAvaliacao: ResultadoAvaliacaoAluno[] = [];

    for (const resposta of respostasDoAluno) {
      const avaliacao = avaliacoesPorId.get(resposta.avaliacaoId);
      if (!avaliacao) continue;

      const campos = extrairCampos(avaliacao.questoes);
      const totalAcertos = campos.reduce(
        (total, campo) =>
          total + (verificarAcerto(campo.respostaCorreta, resposta.respostas[campo.id]) ? 1 : 0),
        0
      );
      const totalCampos = campos.length;

      resultadosAvaliacao.push({
        id: avaliacao.id,
        criadoEm: avaliacao.criadoEm,
        totalAcertos,
        totalCampos,
        percentual:
          totalCampos > 0 ? Math.round((totalAcertos / totalCampos) * 100) : null,
      });
    }

    resultadosAvaliacao.sort(
      (a, b) => new Date(b.criadoEm).getTime() - new Date(a.criadoEm).getTime()
    );

    const totalAcertos = resultadosAvaliacao.reduce(
      (total, avaliacao) => total + avaliacao.totalAcertos,
      0
    );
    const totalCampos = resultadosAvaliacao.reduce(
      (total, avaliacao) => total + avaliacao.totalCampos,
      0
    );
    const percentual =
      totalCampos > 0 ? Math.round((totalAcertos / totalCampos) * 100) : null;

    return {
      ...aluno,
      totalAvaliacoes: avaliacoes.length,
      totalRespondidas: resultadosAvaliacao.length,
      totalAcertos,
      totalCampos,
      percentual,
      faixa: obterFaixa(percentual),
      avaliacoes: resultadosAvaliacao,
    };
  });

  const alunosComResultado = alunosCalculados.filter(
    (aluno) => aluno.percentual !== null
  );
  const mediaTurma =
    alunosComResultado.length > 0
      ? Math.round(
          alunosComResultado.reduce(
            (total, aluno) => total + (aluno.percentual ?? 0),
            0
          ) / alunosComResultado.length
        )
      : null;

  return {
    alunos: alunosCalculados,
    mediaTurma,
    consolidados: alunosCalculados.filter((aluno) => aluno.faixa === "consolidado").length,
    emDesenvolvimento: alunosCalculados.filter(
      (aluno) => aluno.faixa === "desenvolvimento"
    ).length,
    precisamDeApoio: alunosCalculados.filter((aluno) => aluno.faixa === "apoio").length,
  };
}

/** Chave ordenável de um período letivo, ex.: "2026-3". */
export const chavePeriodo = (periodo: PeriodoLetivo) => `${periodo.ano}-${periodo.bimestre}`;

/** Aproveitamento por período letivo, ponderado pelos campos. Períodos sem campos ficam de fora. */
export function aproveitamentoPorPeriodo(
  resultados: Pick<ResultadoAvaliacaoAluno, "criadoEm" | "totalAcertos" | "totalCampos">[]
): Map<string, number> {
  const somas = new Map<string, [number, number]>();
  for (const resultado of resultados) {
    const chave = chavePeriodo(obterPeriodoLetivo(resultado.criadoEm));
    const [acertos, campos] = somas.get(chave) ?? [0, 0];
    somas.set(chave, [acertos + resultado.totalAcertos, campos + resultado.totalCampos]);
  }
  const resultado = new Map<string, number>();
  for (const [chave, [acertos, campos]] of [...somas].sort(([a], [b]) => a.localeCompare(b))) {
    if (campos > 0) resultado.set(chave, Math.round((acertos / campos) * 100));
  }
  return resultado;
}
