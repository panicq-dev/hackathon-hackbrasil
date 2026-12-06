/** Leitura dos filtros ?ano= e ?bimestre= vindos da URL (searchParams). */
type ValorBusca = string | string[] | undefined;

function primeiroValor(valor: ValorBusca): string | undefined {
  return Array.isArray(valor) ? valor[0] : valor;
}

export function lerAno(valor: ValorBusca): number {
  const ano = Number(primeiroValor(valor));
  return Number.isInteger(ano) && ano >= 2000 && ano <= 9999 ? ano : new Date().getFullYear();
}

export function lerBimestre(valor: ValorBusca): number | null {
  const bimestre = Number(primeiroValor(valor));
  return [1, 2, 3, 4].includes(bimestre) ? bimestre : null;
}
