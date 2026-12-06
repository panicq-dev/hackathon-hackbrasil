import {
  calcularDesempenhoTurma,
  verificarAcerto,
  AlunoParaDesempenho,
  AvaliacaoParaDesempenho,
  FaixaDesempenho,
  RespostaParaDesempenho,
} from "./desempenho";
import { CampoValidacao, EstruturaQuestao } from "@/src/types";
import {
  agruparCausasRaiz,
  canonicalizarCausaRaiz,
  MINIMO_ERROS_CAUSA_RAIZ,
} from "./causasRaiz";

export const CAUSA_GERAL = "Conceito geral do conteúdo";

export type CausaRaizEstatistica = {
  causaRaiz: string;
  totalErros: number;
  percentualSobreErros: number;
};

export type QuestaoCriticaAluno = {
  avaliacaoId: string;
  criadoEm: string;
  numeroQuestao: number;
  enunciado: string;
  campoId: string;
  campoLabel: string;
  respostaEsperada: string | number;
  respostaDada: string | number | null;
  causaRaiz: string;
};

export type EstatisticaPorTipoCampo = {
  tipo: CampoValidacao["tipo"];
  totalCampos: number;
  totalAcertos: number;
  percentual: number;
};

export type PontoEvolucaoAluno = {
  avaliacaoId: string;
  criadoEm: string;
  percentual: number;
  mediaTurma: number | null;
};

export type EstatisticasAluno = {
  totalAvaliacoes: number;
  totalRespondidas: number;
  pendencias: number;
  taxaEntrega: number | null;
  totalAcertos: number;
  totalCampos: number;
  percentual: number | null;
  mediaTurma: number | null;
  diferencaDaTurma: number | null;
  faixa: FaixaDesempenho;
  tendencia: "melhora" | "queda" | "estavel" | "sem-dados";
  variacaoRecente: number | null;
  evolucao: PontoEvolucaoAluno[];
  causasRaiz: CausaRaizEstatistica[];
  pontosFortes: { campo: string; totalAcertos: number; totalCampos: number; percentual: number }[];
  questoesCriticas: QuestaoCriticaAluno[];
  porTipoCampo: EstatisticaPorTipoCampo[];
  camposEmBranco: number;
};

export type QuestaoCriticaTurma = {
  avaliacaoId: string;
  criadoEm: string;
  numeroQuestao: number;
  enunciado: string;
  totalTentativas: number;
  totalErros: number;
  percentualErros: number;
};

export type PontoEvolucaoTurma = {
  avaliacaoId: string;
  criadoEm: string;
  percentual: number;
};

/** Aluno × habilidade (causa raiz testada pelo campo): % de acertos, null sem tentativas. */
export type MapaHabilidades = {
  habilidades: string[];
  alunos: { id: number; nome: string; valores: (number | null)[] }[];
};

export const MAXIMO_HABILIDADES_MAPA = 6;

export type DificuldadesTurma = {
  causasRaiz: CausaRaizEstatistica[];
  mapaHabilidades: MapaHabilidades;
  questoesCriticas: QuestaoCriticaTurma[];
  evolucao: PontoEvolucaoTurma[];
};

function listarCampos(questoes: EstruturaQuestao[]): { questao: EstruturaQuestao; numeroQuestao: number; campo: CampoValidacao }[] {
  return questoes.flatMap((questao, indice) =>
    (Array.isArray(questao.camposValidacao) ? questao.camposValidacao : []).map((campo) => ({
      questao,
      numeroQuestao: indice + 1,
      campo,
    }))
  );
}

function obterCausaRaiz(questao: EstruturaQuestao, campoId: string): string {
  const mapeamento = questao.mapeamentoDeErros?.find((item) => item.id === campoId);
  return canonicalizarCausaRaiz(mapeamento?.erroProvavel ?? "", CAUSA_GERAL);
}

function calcularRankingCausas(contagens: Map<string, number>): CausaRaizEstatistica[] {
  const confirmadas = agruparCausasRaiz(contagens.entries(), MINIMO_ERROS_CAUSA_RAIZ);
  const totalErrosConfirmados = confirmadas.reduce((total, item) => total + item.totalErros, 0);
  return confirmadas.map((item) => ({
    causaRaiz: item.causaRaiz,
    totalErros: item.totalErros,
    percentualSobreErros: totalErrosConfirmados > 0
      ? Math.round((item.totalErros / totalErrosConfirmados) * 100)
      : 0,
  }));
}

export function calcularEstatisticasAluno(
  alunoId: number,
  alunos: AlunoParaDesempenho[],
  avaliacoes: AvaliacaoParaDesempenho[],
  respostas: RespostaParaDesempenho[]
): EstatisticasAluno | null {
  const aluno = alunos.find((item) => item.id === alunoId);
  if (!aluno) return null;

  const desempenho = calcularDesempenhoTurma(alunos, avaliacoes, respostas);
  const alunoCalculado = desempenho.alunos.find((item) => item.id === alunoId);
  if (!alunoCalculado) return null;

  const respostasDoAluno = respostas.filter((resposta) => resposta.alunoId === alunoId);
  const avaliacoesPorId = new Map(avaliacoes.map((avaliacao) => [avaliacao.id, avaliacao]));
  const errosPorCausa = new Map<string, number>();
  const acertosPorCampo = new Map<string, { totalAcertos: number; totalCampos: number }>();
  const acertosPorTipo = new Map<CampoValidacao["tipo"], { totalAcertos: number; totalCampos: number }>();
  const questoesCriticas: QuestaoCriticaAluno[] = [];
  let camposEmBranco = 0;

  for (const resposta of respostasDoAluno) {
    const avaliacao = avaliacoesPorId.get(resposta.avaliacaoId);
    if (!avaliacao) continue;

    for (const { questao, numeroQuestao, campo } of listarCampos(avaliacao.questoes)) {
      const respostaDada = resposta.respostas[campo.id] ?? null;
      const emBranco = respostaDada === null || String(respostaDada).trim() === "";
      if (emBranco) camposEmBranco++;

      const acertou = verificarAcerto(campo.respostaCorreta, respostaDada);
      const labelCampo = campo.label.trim() || `Campo ${campo.id}`;
      const porCampo = acertosPorCampo.get(labelCampo) ?? { totalAcertos: 0, totalCampos: 0 };
      porCampo.totalCampos++;
      if (acertou) porCampo.totalAcertos++;
      acertosPorCampo.set(labelCampo, porCampo);

      const porTipo = acertosPorTipo.get(campo.tipo) ?? { totalAcertos: 0, totalCampos: 0 };
      porTipo.totalCampos++;
      if (acertou) porTipo.totalAcertos++;
      acertosPorTipo.set(campo.tipo, porTipo);

      if (!acertou) {
        const causaRaiz = obterCausaRaiz(questao, campo.id);
        errosPorCausa.set(causaRaiz, (errosPorCausa.get(causaRaiz) ?? 0) + 1);
        questoesCriticas.push({
          avaliacaoId: avaliacao.id,
          criadoEm: avaliacao.criadoEm,
          numeroQuestao,
          enunciado: questao.enunciado,
          campoId: campo.id,
          campoLabel: labelCampo,
          respostaEsperada: campo.respostaCorreta,
          respostaDada,
          causaRaiz,
        });
      }
    }
  }

  const evolucao = alunoCalculado.avaliacoes
    .filter((avaliacao) => avaliacao.percentual !== null)
    .map((avaliacao) => {
      const resultadosAlunos = desempenho.alunos.flatMap((alunoDaTurma) =>
        alunoDaTurma.avaliacoes
          .filter((resultado) => resultado.id === avaliacao.id && resultado.percentual !== null)
          .map((resultado) => resultado.percentual as number)
      );
      const mediaTurma = resultadosAlunos.length > 0
        ? Math.round(resultadosAlunos.reduce((total, percentual) => total + percentual, 0) / resultadosAlunos.length)
        : null;
      return {
        avaliacaoId: avaliacao.id,
        criadoEm: avaliacao.criadoEm,
        percentual: avaliacao.percentual as number,
        mediaTurma,
      };
    })
    .sort((a, b) => new Date(a.criadoEm).getTime() - new Date(b.criadoEm).getTime());

  const variacaoRecente = evolucao.length >= 2
    ? evolucao[evolucao.length - 1].percentual - evolucao[evolucao.length - 2].percentual
    : null;
  const tendencia: EstatisticasAluno["tendencia"] = variacaoRecente === null
    ? "sem-dados"
    : variacaoRecente > 5
      ? "melhora"
      : variacaoRecente < -5
        ? "queda"
        : "estavel";

  const totalRespondidas = alunoCalculado.totalRespondidas;

  return {
    totalAvaliacoes: avaliacoes.length,
    totalRespondidas,
    pendencias: Math.max(0, avaliacoes.length - totalRespondidas),
    taxaEntrega: avaliacoes.length > 0 ? Math.round((totalRespondidas / avaliacoes.length) * 100) : null,
    totalAcertos: alunoCalculado.totalAcertos,
    totalCampos: alunoCalculado.totalCampos,
    percentual: alunoCalculado.percentual,
    mediaTurma: desempenho.mediaTurma,
    diferencaDaTurma: alunoCalculado.percentual !== null && desempenho.mediaTurma !== null
      ? alunoCalculado.percentual - desempenho.mediaTurma
      : null,
    faixa: alunoCalculado.faixa,
    tendencia,
    variacaoRecente,
    evolucao,
    causasRaiz: calcularRankingCausas(errosPorCausa),
    pontosFortes: Array.from(acertosPorCampo.entries())
      .filter(([, contagem]) => contagem.totalAcertos > 0)
      .map(([campo, contagem]) => ({
        campo,
        totalAcertos: contagem.totalAcertos,
        totalCampos: contagem.totalCampos,
        percentual: Math.round((contagem.totalAcertos / contagem.totalCampos) * 100),
      }))
      .sort((a, b) => b.percentual - a.percentual || b.totalAcertos - a.totalAcertos)
      .slice(0, 5),
    questoesCriticas: questoesCriticas.sort(
      (a, b) => new Date(b.criadoEm).getTime() - new Date(a.criadoEm).getTime() || a.numeroQuestao - b.numeroQuestao
    ),
    porTipoCampo: Array.from(acertosPorTipo.entries()).map(([tipo, contagem]) => ({
      tipo,
      totalCampos: contagem.totalCampos,
      totalAcertos: contagem.totalAcertos,
      percentual: Math.round((contagem.totalAcertos / contagem.totalCampos) * 100),
    })),
    camposEmBranco,
  };
}

export function calcularDificuldadesTurma(
  alunos: AlunoParaDesempenho[],
  avaliacoes: AvaliacaoParaDesempenho[],
  respostas: RespostaParaDesempenho[]
): DificuldadesTurma {
  const errosPorCausa = new Map<string, number>();
  const questoes = new Map<string, QuestaoCriticaTurma>();
  const avaliacoesPorId = new Map(avaliacoes.map((avaliacao) => [avaliacao.id, avaliacao]));
  // chave `${alunoId}|${habilidade}` → [acertos, tentativas]
  const porAlunoHabilidade = new Map<string, [number, number]>();
  const tentativasPorHabilidade = new Map<string, number>();

  for (const resposta of respostas) {
    const avaliacao = avaliacoesPorId.get(resposta.avaliacaoId);
    if (!avaliacao) continue;

    for (const { questao, numeroQuestao, campo } of listarCampos(avaliacao.questoes)) {
      const respostaDada = resposta.respostas[campo.id] ?? null;
      const habilidade = obterCausaRaiz(questao, campo.id);
      const celula = porAlunoHabilidade.get(`${resposta.alunoId}|${habilidade}`) ?? [0, 0];
      celula[1]++;
      if (verificarAcerto(campo.respostaCorreta, respostaDada)) celula[0]++;
      porAlunoHabilidade.set(`${resposta.alunoId}|${habilidade}`, celula);
      tentativasPorHabilidade.set(habilidade, (tentativasPorHabilidade.get(habilidade) ?? 0) + 1);
      const chaveQuestao = `${avaliacao.id}:${numeroQuestao}`;
      const item = questoes.get(chaveQuestao) ?? {
        avaliacaoId: avaliacao.id,
        criadoEm: avaliacao.criadoEm,
        numeroQuestao,
        enunciado: questao.enunciado,
        totalTentativas: 0,
        totalErros: 0,
        percentualErros: 0,
      };
      item.totalTentativas++;

      if (!verificarAcerto(campo.respostaCorreta, respostaDada)) {
        item.totalErros++;
        const causaRaiz = obterCausaRaiz(questao, campo.id);
        errosPorCausa.set(causaRaiz, (errosPorCausa.get(causaRaiz) ?? 0) + 1);
      }
      item.percentualErros = Math.round((item.totalErros / item.totalTentativas) * 100);
      questoes.set(chaveQuestao, item);
    }
  }

  const desempenho = calcularDesempenhoTurma(alunos, avaliacoes, respostas);
  const evolucao = avaliacoes.map((avaliacao) => {
    const percentuais = desempenho.alunos.flatMap((aluno) =>
      aluno.avaliacoes
        .filter((resultado) => resultado.id === avaliacao.id && resultado.percentual !== null)
        .map((resultado) => resultado.percentual as number)
    );
    return {
      avaliacaoId: avaliacao.id,
      criadoEm: avaliacao.criadoEm,
      percentual: percentuais.length > 0
        ? Math.round(percentuais.reduce((total, percentual) => total + percentual, 0) / percentuais.length)
        : null,
    };
  })
    .filter((item): item is PontoEvolucaoTurma => item.percentual !== null)
    .sort((a, b) => new Date(a.criadoEm).getTime() - new Date(b.criadoEm).getTime());

  const habilidades = [...tentativasPorHabilidade]
    .filter(([habilidade]) => habilidade !== CAUSA_GERAL) // rótulo de campo sem pré-requisito: não é habilidade
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "pt-BR"))
    .slice(0, MAXIMO_HABILIDADES_MAPA)
    .map(([habilidade]) => habilidade);
  const mapaHabilidades: MapaHabilidades = {
    habilidades,
    alunos: alunos.map((aluno) => ({
      id: aluno.id,
      nome: aluno.nome,
      valores: habilidades.map((habilidade) => {
        const celula = porAlunoHabilidade.get(`${aluno.id}|${habilidade}`);
        return celula ? Math.round((celula[0] / celula[1]) * 100) : null;
      }),
    })),
  };

  return {
    causasRaiz: calcularRankingCausas(errosPorCausa),
    mapaHabilidades,
    questoesCriticas: Array.from(questoes.values())
      .filter((item) => item.totalErros > 0)
      .sort((a, b) => b.percentualErros - a.percentualErros || b.totalErros - a.totalErros),
    evolucao,
  };
}