import type { EstruturaQuestao } from "@/src/types";
import { lerNumero } from "./conferenciaQuestoes";
import { avisoDeFalha, obterJsonCompleto } from "./groqJson";
import { obterGroq } from "./groqCliente";
import { registrarUso, tetoDeSaida, type UsoTokens } from "./usoTokens";

/**
 * Revisor independente: um SEGUNDO modelo resolve cada questão do zero, só com o enunciado e os rótulos
 * das etapas, sem ver o gabarito. A questão só vai para o aluno se ele chegar aos mesmos números e não
 * encontrar defeito (dados contraditórios, resposta no enunciado, conteúdo errado).
 *
 * A conferência do código (conferenciaQuestoes.ts) garante que o gabarito é a conta certa do que a IA montou;
 * o revisor pega o que só quem LÊ a questão percebe: a cooperativa cujo "volume total" é menor que só o papel.
 *
 * Outro modelo de propósito: no Groq a cota de tokens por minuto é por modelo, então revisar não atrasa a geração,
 * e um modelo diferente não repete os mesmos enganos do gerador.
 */
export const MODELO_REVISOR = process.env.GROQ_MODELO_REVISOR?.trim() || "openai/gpt-oss-20b";

export const PROMPT_SISTEMA_REVISOR = `Você revisa questões de Matemática antes de irem para alunos. As questões vêm SEM gabarito. Para cada uma:
1. Resolva do zero, só com o enunciado: monte você mesmo a equação a partir da situação e calcule cada etapa pedida, na ordem.
2. Julgue cada critério separadamente (true = a questão passa nele):
- "dados": todos os dados valem ao mesmo tempo, sem contradição, e levam à conta que você fez. É false se o texto traz uma equação ou fórmula que não sai da situação, ou um dado que muda ou impede a resposta (ex.: taxa fixa que torna impossível o total zero; receita que dá um fator diferente do que a equação dá).
- "unica": cada etapa tem UMA resposta. É false se a equação tem duas raízes que servem na situação e o texto não diz qual usar.
- "escondida": nenhum valor pedido já aparece no enunciado, nem em outra unidade ou como porcentagem, e nenhuma etapa só repete ou "confirma" um dado.
- "conteudo": a resolução exige o CONTEÚDO PEDIDO (usar só um conteúdo vizinho não vale).
- "sentido": a situação é plausível e todo resultado faz sentido nela (nada de distância zero entre duas cidades, custo zero como objetivo, número fracionário de pessoas, parte maior que o total).
Responda APENAS com JSON minificado, em uma linha: {"v":[{"r":["resultado da etapa 1","resultado da etapa 2"],"dados":true,"unica":true,"escondida":true,"conteudo":true,"sentido":true,"m":""}]}
"v" tem um item por questão, na mesma ordem. "r": só números, com ponto decimal, na ordem das etapas, com 2 casas decimais quando não forem exatos. "m": motivo curto, em português, quando algum critério for false.`;

/**
 * Critérios que o revisor julga um a um. Um "ok" único deixava passar questões que ele mesmo recusava em outra
 * chamada (duas raízes positivas foi recusado nas questões 11 e 12 e aprovado na 19): critério por critério, o
 * modelo precisa olhar cada um.
 */
export const CRITERIOS_DO_REVISOR = {
  dados: "dados contraditórios ou que não levam à conta",
  unica: "mais de uma resposta possível",
  escondida: "resposta já está no enunciado",
  conteudo: "fora do conteúdo pedido",
  sentido: "situação sem sentido",
} as const;
export type CriterioDoRevisor = keyof typeof CRITERIOS_DO_REVISOR;
const CRITERIOS = Object.keys(CRITERIOS_DO_REVISOR) as CriterioDoRevisor[];

export interface Veredito {
  /** Resultado de cada etapa segundo o revisor (null = não é número). */
  respostas: (number | null)[];
  /** Critérios em que a questão foi reprovada (vazio = passou em todos). */
  reprovados: CriterioDoRevisor[];
  motivo: string;
}

export interface Revisao {
  aprovadas: EstruturaQuestao[];
  recusadas: { questao: EstruturaQuestao; motivo: string }[];
}

type Registro = Record<string, unknown>;
const ehRegistro = (v: unknown): v is Registro => typeof v === "object" && v !== null && !Array.isArray(v);

/** Pedido ao revisor: o conteúdo e, de cada questão, só o enunciado e o que cada etapa pede (nada de gabarito). */
export function montarPedidoRevisao(conteudo: string, questoes: EstruturaQuestao[]): string {
  const blocos = questoes.map((q, i) => {
    const etapas = q.camposValidacao.map((c, j) => `${j + 1}) ${c.label}`).join(" | ");
    return `QUESTÃO ${i + 1}\nEnunciado: ${q.enunciado}\nEtapas: ${etapas}`;
  });
  return `CONTEÚDO PEDIDO: ${conteudo}\n\n${blocos.join("\n\n")}`;
}

/** Resposta do revisor → um veredito por questão; null se a estrutura não bate (o revisor é chamado de novo). */
export function lerVereditos(dados: unknown, quantidade: number): Veredito[] | null {
  const lista = ehRegistro(dados) ? dados.v : null;
  if (!Array.isArray(lista) || lista.length !== quantidade) return null;
  // um critério sem resposta é estrutura errada: o revisor é chamado de novo (não vale como aprovação)
  if (!lista.every((v) => ehRegistro(v) && Array.isArray(v.r) && CRITERIOS.every((c) => typeof v[c] === "boolean"))) return null;
  return (lista as Registro[]).map((v) => ({
    respostas: (v.r as unknown[]).map((r) => lerNumero(typeof r === "number" ? r : String(r ?? ""))),
    reprovados: CRITERIOS.filter((c) => v[c] === false),
    motivo: typeof v.m === "string" ? v.m.trim() : "",
  }));
}

export const PREFIXO_RECUSA_DO_REVISOR = "o revisor recusou: ";
export const MOTIVO_SEM_REVISAO = "não foi possível revisar a questão";

// diferença de arredondamento (8,28 x 8,2843) não é resposta diferente
const mesmoNumero = (gabarito: number, achado: number) => Math.abs(gabarito - achado) <= Math.max(0.02, 0.001 * Math.abs(gabarito));

/** Por que o revisor recusou a questão; null se ele chegou ao mesmo gabarito e não viu defeito. */
export function motivoDoVeredito(questao: EstruturaQuestao, veredito: Veredito): string | null {
  if (veredito.reprovados.length) {
    const criterios = veredito.reprovados.map((c) => CRITERIOS_DO_REVISOR[c]).join("; ");
    return `${PREFIXO_RECUSA_DO_REVISOR}${criterios}${veredito.motivo ? ` (${veredito.motivo})` : ""}`;
  }
  const campos = questao.camposValidacao;
  if (veredito.respostas.length !== campos.length) {
    return `o revisor resolveu ${veredito.respostas.length} etapa(s), mas a questão tem ${campos.length}`;
  }
  for (const [j, campo] of campos.entries()) {
    const gabarito = lerNumero(campo.respostaCorreta);
    const achado = veredito.respostas[j];
    if (gabarito === null || achado === null || !mesmoNumero(gabarito, achado)) {
      return `o revisor chegou a ${achado ?? "um valor não numérico"} na etapa ${j + 1}, e o gabarito é ${String(campo.respostaCorreta)}`;
    }
  }
  return null;
}

type Mensagem = { role: "system" | "user"; content: string };
type CriarChat = Parameters<typeof obterJsonCompleto>[0];
export type ChamarRevisor = (mensagens: Mensagem[], falha: Parameters<CriarChat>[0]) => ReturnType<CriarChat>;

function chamarRevisorGroq(uso?: UsoTokens): ChamarRevisor {
  return (mensagens, falha) => {
    const inicio = Date.now();
    return obterGroq()
      .chat.completions.create({
        model: MODELO_REVISOR,
        messages: falha ? [...mensagens, { role: "system" as const, content: avisoDeFalha(falha) }] : mensagens,
        response_format: { type: "json_object" as const },
        // resolver e julgar coerência pede mais raciocínio que gerar: "medium" erra menos que "low"
        reasoning_effort: "medium" as const,
        reasoning_format: "hidden" as const,
        temperature: 0,
        max_completion_tokens: tetoDeSaida(mensagens), // cabe no limite por minuto (passar dele dá 413)
      })
      .then((resposta) => {
        registrarUso(`revisão de ${mensagens[1]?.content.match(/^QUESTÃO \d+/gm)?.length ?? "?"} questão(ões)`, resposta, inicio, uso);
        return resposta;
      });
  };
}

/**
 * Questões por chamada ao revisor: um lote inteiro do gerador (6) numa chamada só. Na geração real, o revisor
 * gastou de 130 a 300 tokens de saída por questão, então 6 cabem com folga e não estouram a cota de uma vez.
 */
export const QUESTOES_POR_REVISAO = 6;

/**
 * Revisa as questões, em chamadas de até QUESTOES_POR_REVISAO. Sem revisão não há garantia: se o revisor
 * falhar, nenhuma questão daquela chamada é aprovada (a geração pede outras ou a avaliação não é criada).
 */
export async function revisarQuestoes(
  questoes: EstruturaQuestao[],
  conteudo: string,
  uso?: UsoTokens,
  chamar: ChamarRevisor = chamarRevisorGroq(uso)
): Promise<Revisao> {
  const grupos: EstruturaQuestao[][] = [];
  for (let i = 0; i < questoes.length; i += QUESTOES_POR_REVISAO) grupos.push(questoes.slice(i, i + QUESTOES_POR_REVISAO));
  const revisoes = await Promise.all(grupos.map((grupo) => revisarGrupo(grupo, conteudo, chamar)));
  return {
    aprovadas: revisoes.flatMap((r) => r.aprovadas),
    recusadas: revisoes.flatMap((r) => r.recusadas),
  };
}

async function revisarGrupo(questoes: EstruturaQuestao[], conteudo: string, chamar: ChamarRevisor): Promise<Revisao> {
  if (questoes.length === 0) return { aprovadas: [], recusadas: [] };
  const mensagens: Mensagem[] = [
    { role: "system", content: PROMPT_SISTEMA_REVISOR },
    { role: "user", content: montarPedidoRevisao(conteudo, questoes) },
  ];

  let vereditos: Veredito[];
  try {
    vereditos = await obterJsonCompleto((falha) => chamar(mensagens, falha), (dados) => lerVereditos(dados, questoes.length));
  } catch (erro) {
    console.warn("[IA] revisão indisponível, nenhuma questão deste lote foi aprovada:", erro instanceof Error ? erro.message : erro);
    return { aprovadas: [], recusadas: questoes.map((questao) => ({ questao, motivo: MOTIVO_SEM_REVISAO })) };
  }

  const revisao: Revisao = { aprovadas: [], recusadas: [] };
  questoes.forEach((questao, i) => {
    const motivo = motivoDoVeredito(questao, vereditos[i]);
    if (motivo) revisao.recusadas.push({ questao, motivo });
    else revisao.aprovadas.push(questao);
  });
  return revisao;
}
