"use server";

import { obterGroq } from "@/src/lib/groqCliente";
import { ehErroValidacaoJsonGroq } from "@/src/lib/groqErrors";
import { carregarDadosTurma } from "@/src/lib/dadosTurma";
import { periodoLetivoValido } from "@/src/lib/desempenho";
import {
  calcularDificuldadesTurma,
  calcularEstatisticasAluno,
  detalharQuestao,
  DificuldadesTurma,
  EstatisticasAluno,
  QuestaoDetalhada,
} from "@/src/lib/estatisticasAluno";
import { avisoDeFalha, FalhaJson, obterJsonCompleto } from "@/src/lib/groqJson";
import { criarPromptInsightsAluno } from "@/src/lib/insightsPedagogicos";
import type { InsightsAluno } from "@/src/lib/insightsPedagogicos";
import { exigirSessao } from "@/src/lib/session";

export type ResultadoEstatisticasAluno = {
  ok?: boolean;
  erro?: string;
  turma?: { id: string; nome: string };
  aluno?: { id: number; nome: string; matricula: string };
  anosDisponiveis?: number[];
  estatisticas?: EstatisticasAluno;
};

export type ResultadoDificuldadesTurma = {
  ok?: boolean;
  erro?: string;
  dificuldades?: DificuldadesTurma;
};

function validarInsights(dados: unknown): InsightsAluno | null {
  if (!dados || typeof dados !== "object") return null;
  const insights = dados as Partial<InsightsAluno>;
  if (
    typeof insights.resumo !== "string" ||
    !Array.isArray(insights.conteudosParaRetomar) ||
    !insights.conteudosParaRetomar.every((item) => typeof item === "string") ||
    !Array.isArray(insights.recomendacoesDeEstudo) ||
    !insights.recomendacoesDeEstudo.every((item) => typeof item === "string") ||
    typeof insights.proximaPratica !== "string"
  ) return null;
  return insights as InsightsAluno;
}

export async function obterEstatisticasDoAluno(
  turmaId: string,
  alunoId: number,
  ano: number,
  bimestre: number | null
): Promise<ResultadoEstatisticasAluno> {
  try {
    const sessao = await exigirSessao("professor");
    if (!turmaId.trim() || !Number.isInteger(alunoId) || alunoId < 1) {
      return { erro: "Aluno ou turma inválidos." };
    }
    if (!periodoLetivoValido(ano, bimestre)) return { erro: "Período letivo inválido." };

    const dados = await carregarDadosTurma(Number(sessao.id), turmaId, ano, bimestre);
    if (!dados) return { erro: "Turma não encontrada ou acesso não autorizado." };
    const aluno = dados.alunos.find((item) => item.id === alunoId);
    if (!aluno) return { erro: "Aluno não encontrado nesta turma." };

    const estatisticas = calcularEstatisticasAluno(alunoId, dados.alunos, dados.avaliacoes, dados.respostas);
    if (!estatisticas) return { erro: "Não foi possível calcular as estatísticas do aluno." };

    return {
      ok: true,
      turma: dados.turma,
      aluno: { id: aluno.id, nome: aluno.nome, matricula: aluno.matricula },
      anosDisponiveis: dados.anosDisponiveis,
      estatisticas,
    };
  } catch (erro) {
    console.error("Erro ao obter estatísticas do aluno:", erro);
    return { erro: "Não foi possível carregar as estatísticas do aluno." };
  }
}

export async function obterDificuldadesDaTurma(
  turmaId: string,
  ano: number,
  bimestre: number | null
): Promise<ResultadoDificuldadesTurma> {
  try {
    const sessao = await exigirSessao("professor");
    if (!turmaId.trim()) return { erro: "Turma inválida." };
    if (!periodoLetivoValido(ano, bimestre)) return { erro: "Período letivo inválido." };

    const dados = await carregarDadosTurma(Number(sessao.id), turmaId, ano, bimestre);
    if (!dados) return { erro: "Turma não encontrada ou acesso não autorizado." };
    return {
      ok: true,
      dificuldades: calcularDificuldadesTurma(dados.alunos, dados.avaliacoes, dados.respostas),
    };
  } catch (erro) {
    console.error("Erro ao obter dificuldades da turma:", erro);
    return { erro: "Não foi possível carregar as dificuldades da turma." };
  }
}

export type ResultadoQuestaoDetalhada = {
  ok?: boolean;
  erro?: string;
  turma?: { id: string; nome: string };
  aluno?: { id: number; nome: string };
  questao?: QuestaoDetalhada;
};

/** Questão inteira de uma avaliação da turma; com alunoId, inclui a resposta desse aluno. */
export async function obterQuestaoDetalhada(
  turmaId: string,
  avaliacaoId: string,
  numeroQuestao: number,
  alunoId: number | null
): Promise<ResultadoQuestaoDetalhada> {
  try {
    const sessao = await exigirSessao("professor");
    if (!turmaId.trim() || !avaliacaoId.trim() || !Number.isInteger(numeroQuestao) || numeroQuestao < 1) {
      return { erro: "Questão inválida." };
    }
    if (alunoId !== null && (!Number.isInteger(alunoId) || alunoId < 1)) return { erro: "Aluno inválido." };

    const dados = await carregarDadosTurma(Number(sessao.id), turmaId, null, null);
    if (!dados) return { erro: "Turma não encontrada ou acesso não autorizado." };
    const avaliacao = dados.avaliacoes.find((item) => item.id === avaliacaoId);
    if (!avaliacao) return { erro: "Avaliação não encontrada nesta turma." };
    const aluno = alunoId === null ? undefined : dados.alunos.find((item) => item.id === alunoId);
    if (alunoId !== null && !aluno) return { erro: "Aluno não encontrado nesta turma." };

    const questao = detalharQuestao(avaliacao, numeroQuestao, dados.respostas, alunoId);
    if (!questao) return { erro: "Questão não encontrada nesta avaliação." };

    return {
      ok: true,
      turma: dados.turma,
      aluno: aluno ? { id: aluno.id, nome: aluno.nome } : undefined,
      questao,
    };
  } catch (erro) {
    console.error("Erro ao carregar a questão:", erro);
    return { erro: "Não foi possível carregar a questão." };
  }
}

export async function gerarInsightsAluno(
  turmaId: string,
  alunoId: number,
  ano: number,
  bimestre: number | null
): Promise<{ ok?: boolean; erro?: string; insights?: InsightsAluno }> {
  try {
    const sessao = await exigirSessao("professor");
    if (!turmaId.trim() || !Number.isInteger(alunoId) || alunoId < 1) {
      return { erro: "Aluno ou turma inválidos." };
    }
    if (!periodoLetivoValido(ano, bimestre)) return { erro: "Período letivo inválido." };

    const dados = await carregarDadosTurma(Number(sessao.id), turmaId, ano, bimestre);
    if (!dados) return { erro: "Turma não encontrada ou acesso não autorizado." };
    if (!dados.alunos.some((aluno) => aluno.id === alunoId)) {
      return { erro: "Aluno não encontrado nesta turma." };
    }

    const estatisticas = calcularEstatisticasAluno(alunoId, dados.alunos, dados.avaliacoes, dados.respostas);
    if (!estatisticas || estatisticas.totalCampos === 0 || estatisticas.totalRespondidas === 0) {
      return { erro: "Ainda não há respostas suficientes para gerar insights." };
    }

    const apiKeyGroq = process.env.GROQ_API_KEY;
    if (!apiKeyGroq) {
      return { erro: "Configure GROQ_API_KEY para habilitar os insights por IA." };
    }

    const prompt = criarPromptInsightsAluno(estatisticas);
    let insights: InsightsAluno | null = null;
    let ultimoErro: unknown = null;

    try {
      const groq = obterGroq();
      const mensagensGroq = [
        {
          role: "system" as const,
          content: 'Responda apenas com JSON válido, sem markdown, no formato {"resumo":"...","conteudosParaRetomar":["..."],"recomendacoesDeEstudo":["..."],"proximaPratica":"..."}.',
        },
        { role: "user" as const, content: prompt },
      ];
      const pedir = (model: string, falha: FalhaJson | null) => groq.chat.completions.create({
        model,
        messages: falha ? [...mensagensGroq, { role: "system" as const, content: avisoDeFalha(falha) }] : mensagensGroq,
        response_format: { type: "json_object" as const },
        reasoning_effort: "low" as const,
        reasoning_format: "hidden" as const,
        temperature: falha ? 0.2 : 0.4,
        max_completion_tokens: falha ? 1800 : 1200,
      });
      insights = await obterJsonCompleto(
        // Modelo reserva só aqui: insights não alimentam o diagnóstico nem o gabarito.
        (falha) => pedir("openai/gpt-oss-120b", falha).catch((erro) => {
          if (ehErroValidacaoJsonGroq(erro)) throw erro;
          console.warn("Groq 120b indisponível para insights, usando modelo reserva:", erro);
          return pedir("openai/gpt-oss-20b", falha);
        }),
        validarInsights
      );
    } catch (erroGroq) {
      ultimoErro = erroGroq;
    }

    if (!insights) {
      console.error("Groq não conseguiu gerar insights:", ultimoErro);
      return { erro: "A IA está temporariamente indisponível. Tente novamente mais tarde." };
    }
    return { ok: true, insights };
  } catch (erro) {
    console.error("Erro ao gerar insights do aluno:", erro);
    return { erro: "Não foi possível gerar os insights agora. Tente novamente." };
  }
}