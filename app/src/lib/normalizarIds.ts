import { EstruturaQuestao } from "@/app/src/types";

/**
 * Renumera questões e campos (q1, q1_c1, ...) ao montar uma prova. As respostas do aluno são
 * guardadas pelo id do campo, então ids repetidos entre questões (banco + IA) se sobrescreveriam.
 * O mapeamento de erros acompanha o campo pelo id antigo, dentro da mesma questão.
 */
export function normalizarIds(questoes: EstruturaQuestao[]): EstruturaQuestao[] {
  return questoes.map((q, i) => {
    const prefixo = `q${i + 1}`;
    const novoId = new Map<string, string>();
    const camposValidacao = (q.camposValidacao ?? []).map((c, j) => {
      const id = `${prefixo}_c${j + 1}`;
      if (!novoId.has(c.id)) novoId.set(c.id, id);
      return { ...c, id };
    });
    const mapeamentoDeErros = (q.mapeamentoDeErros ?? []).map((m) => ({
      ...m,
      id: novoId.get(m.id) ?? `${prefixo}_${m.id}`,
    }));
    return { ...q, id: prefixo, camposValidacao, mapeamentoDeErros };
  });
}
