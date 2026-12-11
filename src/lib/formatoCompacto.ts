/**
 * Formato compacto da resposta da IA.
 *
 * O tempo de uma chamada à IA é quase todo gasto gerando tokens de saída, e chaves longas repetidas (respostaCorreta, confirmacao, mapeamentoDeErros...) 
 * são custo puro: cada questão repete essas chaves dezenas de vezes na árvore de diagnóstico. 
 * Por isso a IA responde com chaves curtas, a mesma informação sem nenhum campo a menos, e o servidor expande para a estrutura completa ANTES de validar.
 * Depois da expansão o resto do pipeline (validação, normalização, banco, motor) não muda.
 *
 * Questões (chaves curtas → estrutura completa):
 *   q → questoes · enun → enunciado · campos → camposValidacao
 *   rot → label · resp → respostaCorreta · conta (a conta que leva à resposta) · erro → erroProvavel
 *   (todo campo é numérico: sem "tipo", vira "numero")
 *   comuns → errosComuns, em pares [valor, causa]
 *   diag → diagnostico · hip → hipotese · perg → pergunta · conf → confirmacao, em par [pergunta, resposta]
 *   se → seErrar · sa → seAcertar
 *
 * Duas informações deixam de ser pedidas porque o servidor já as sabe:
 * - ids: o servidor numera questões e campos (e o mapeamento de erros nasce dentro do próprio campo, então "todo campo tem um mapeamento com o mesmo id" passa a valer por construção);
 * - hipótese da raiz da árvore: é sempre o "erro" do campo.
 *
 * Se a IA responder no formato completo antigo, ele passa direto: nada quebra.
 */

type Registro = Record<string, unknown>;

const ehRegistro = (valor: unknown): valor is Registro =>
  typeof valor === "object" && valor !== null && !Array.isArray(valor);

const textoPreenchido = (valor: unknown): valor is string => typeof valor === "string" && valor.trim() !== "";

/** Par [pergunta, resposta] (ou objeto já completo) → { pergunta, respostaCorreta }. */
function expandirParPergunta(valor: unknown): Registro | undefined {
  if (Array.isArray(valor) && valor.length >= 2) return { pergunta: valor[0], respostaCorreta: valor[1] };
  return ehRegistro(valor) ? valor : undefined;
}

function expandirNo(valor: unknown, hipotesePadrao?: string): Registro | undefined {
  if (!ehRegistro(valor)) return undefined;
  const no: Registro = {
    hipotese: textoPreenchido(valor.hip) ? valor.hip : hipotesePadrao,
    pergunta: valor.perg,
    respostaCorreta: valor.resp,
  };
  const confirmacao = expandirParPergunta(valor.conf);
  const seErrar = expandirNo(valor.se);
  const seAcertar = expandirNo(valor.sa);
  if (confirmacao) no.confirmacao = confirmacao;
  if (seErrar) no.seErrar = seErrar;
  if (seAcertar) no.seAcertar = seAcertar;
  return no;
}

function expandirErrosComuns(valor: unknown): Registro[] | undefined {
  if (!Array.isArray(valor)) return undefined;
  return valor.flatMap((item) => {
    if (Array.isArray(item) && item.length >= 2) return [{ valor: item[0], causa: item[1] }];
    return ehRegistro(item) ? [item] : [];
  });
}

/**
 * Lote de questões da IA → o formato completo que `validarLoteQuestoes` espera.
 * `inicio` é a posição da primeira questão do lote na prova: ids únicos entre lotes paralelos.
 * Uma questão malformada vira null no lugar dela (é descartada sozinha, sem derrubar as outras do lote).
 * Devolve null só quando nenhuma questão é reconhecível (a IA é pedida de novo).
 */
export function expandirLoteCompacto(dados: unknown, inicio = 0): { questoes: unknown[] } | null {
  if (!ehRegistro(dados)) return null;
  if (Array.isArray(dados.questoes)) return dados as { questoes: unknown[] };
  if (!Array.isArray(dados.q) || dados.q.length === 0) return null;

  const questoes: unknown[] = [];
  for (const [i, q] of dados.q.entries()) {
    // sem a lista de campos inteira não dá para numerar as etapas (#1, #2...): a questão sai sozinha
    if (!ehRegistro(q) || !Array.isArray(q.campos) || !q.campos.every(ehRegistro)) {
      questoes.push(null);
      continue;
    }
    const idQuestao = `q${inicio + i + 1}`;
    const camposValidacao: Registro[] = [];
    const mapeamentoDeErros: Registro[] = [];

    for (const [j, c] of (q.campos as Registro[]).entries()) {
      const id = `${idQuestao}c${j + 1}`;
      camposValidacao.push({
        id,
        label: c.rot,
        tipo: c.tipo ?? "numero",
        respostaCorreta: c.resp,
        // o gabarito é calculado no servidor a partir desta conta (ver conferirContas em promptQuestoes.ts)
        ...(typeof c.conta === "string" ? { conta: c.conta } : {}),
      });
      // sem "erro" o campo fica sem mapeamento, como antes: a normalização atribui a causa padrão
      if (!textoPreenchido(c.erro)) continue;
      const item: Registro = { id, erroProvavel: c.erro };
      const errosComuns = expandirErrosComuns(c.comuns);
      const diagnostico = expandirNo(c.diag, c.erro);
      if (errosComuns) item.errosComuns = errosComuns;
      if (diagnostico) item.diagnostico = diagnostico;
      mapeamentoDeErros.push(item);
    }
    questoes.push({ id: idQuestao, enunciado: q.enun, camposValidacao, mapeamentoDeErros });
  }
  return questoes.some((q) => q !== null) ? { questoes } : null;
}

/**
 * Perguntas de pré-requisito da IA, agrupadas pelo nome da dificuldade:
 *   {"Potenciação": [["Quanto é 4²?", "16", "Quanto é 5²?", "25"], ...]} → o formato completo { perguntas: [{ hipotese, pergunta, respostaCorreta, confirmacao }] }.
 * Quem repete o nome da dificuldade em cada pergunta é a chave, uma vez só.
 */
export function expandirPerguntasPrerequisito(dados: unknown): unknown {
  if (!ehRegistro(dados) || Array.isArray(dados.perguntas)) return dados;
  const perguntas: Registro[] = [];
  for (const [hipotese, lista] of Object.entries(dados)) {
    if (!Array.isArray(lista)) continue;
    for (const item of lista) {
      if (!Array.isArray(item) || item.length < 2) continue;
      const no: Registro = { hipotese, pergunta: item[0], respostaCorreta: item[1] };
      if (item.length >= 4) no.confirmacao = { pergunta: item[2], respostaCorreta: item[3] };
      perguntas.push(no);
    }
  }
  return { perguntas };
}
