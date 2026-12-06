/** Endereço da tela de uma questão; com alunoId, a tela mostra também a resposta do aluno. */
export function linkQuestao(turmaId: string, avaliacaoId: string, numeroQuestao: number, alunoId?: number): string {
  const base = `/dashboard/turmas/${encodeURIComponent(turmaId)}/avaliacoes/${encodeURIComponent(avaliacaoId)}/questoes/${numeroQuestao}`;
  return alunoId === undefined ? base : `${base}?aluno=${alunoId}`;
}
