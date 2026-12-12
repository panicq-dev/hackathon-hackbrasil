import Groq from "groq-sdk";
import { EstruturaQuestao, MapeamentoErro, NoDiagnostico } from "@/app/src/types";
import { prerequisitosDe } from "./causasRaiz";
import { sanitizarNoDiagnostico } from "./diagnosticoAdaptativo";
import { avisoDeFalha, obterJsonCompleto } from "./groqJson";

function hipotesesDaArvore(no: NoDiagnostico | undefined): string[] {
  return no ? [no.hipotese, ...hipotesesDaArvore(no.seErrar), ...hipotesesDaArvore(no.seAcertar)] : [];
}

/** Pré-requisitos (do catálogo) das hipóteses da árvore que a própria árvore não testa. */
function faltantes(m: MapeamentoErro): string[] {
  const testadas = new Set(hipotesesDaArvore(m.diagnostico));
  return [...new Set([...testadas].flatMap(prerequisitosDe))].filter((pre) => !testadas.has(pre));
}

/** Pré-requisitos sem pergunta na prova inteira, cada um uma vez. */
export function prerequisitosSemPergunta(questoes: EstruturaQuestao[]): string[] {
  const mapas = questoes.flatMap((q) => q.mapeamentoDeErros ?? []);
  const cobertos = new Set(mapas.flatMap((m) => (m.perguntasPrerequisito ?? []).map((n) => n.hipotese)));
  return [...new Set(mapas.flatMap(faltantes))].filter((pre) => !cobertos.has(pre));
}

/** Liga cada pergunta gerada aos mapeamentos cuja árvore precisa dela. */
export function anexarPerguntasPrerequisito(questoes: EstruturaQuestao[], perguntas: NoDiagnostico[]): EstruturaQuestao[] {
  if (perguntas.length === 0) return questoes;
  return questoes.map((q) => ({
    ...q,
    mapeamentoDeErros: (q.mapeamentoDeErros ?? []).map((m) => {
      const precisa = new Set(faltantes(m));
      const novas = perguntas.filter((n) => precisa.has(n.hipotese));
      return novas.length ? { ...m, perguntasPrerequisito: [...(m.perguntasPrerequisito ?? []), ...novas] } : m;
    }),
  }));
}

/** Validação do JSON da IA (fronteira de confiança): só nós completos e de pré-requisitos pedidos. */
export function validarPerguntasPrerequisito(dados: unknown, pedidos: string[]): NoDiagnostico[] | null {
  const lista = (dados as { perguntas?: unknown })?.perguntas;
  if (!Array.isArray(lista)) return null;
  const vistas = new Set<string>();
  const nos = lista
    .map((v) => sanitizarNoDiagnostico(v))
    .filter((n): n is NoDiagnostico => Boolean(n) && pedidos.includes(n!.hipotese) && !vistas.has(n!.hipotese) && Boolean(vistas.add(n!.hipotese)))
    .map(({ hipotese, pergunta, respostaCorreta, confirmacao }) => ({ hipotese, pergunta, respostaCorreta, ...(confirmacao ? { confirmacao } : {}) }));
  return nos.length ? nos : null;
}

export function promptPerguntasPrerequisito(pedidos: string[]): string {
  return `Crie UMA pergunta curta de Matemática para cada dificuldade abaixo, para testar se o aluno domina esse pré-requisito.
Dificuldades: ${pedidos.join(" | ")}
Regras:
- "hipotese": exatamente o nome da dificuldade, como escrito acima.
- "pergunta": curta, direta, SEM contexto, testando SÓ essa dificuldade (ex.: "Operações Básicas" → "Quanto é 7 × 8?").
- "respostaCorreta": um único número ou palavra, fácil de conferir.
- "confirmacao": {"pergunta", "respostaCorreta"} testando a MESMA dificuldade com outros números.
Responda SOMENTE com JSON: {"perguntas": [{"hipotese": "string", "pergunta": "string", "respostaCorreta": "string", "confirmacao": {"pergunta": "string", "respostaCorreta": "string"}}]}`;
}

type CriarChat = Parameters<typeof obterJsonCompleto>[0];

let groq: Groq | null = null;
function chamarGroq(prompt: string) {
  groq ??= new Groq({ apiKey: process.env.GROQ_API_KEY });
  return groq.chat.completions.create({
    model: "openai/gpt-oss-120b",
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" },
    reasoning_effort: "low",
    reasoning_format: "hidden",
    temperature: 0.2,
    max_completion_tokens: 4096,
  });
}

/**
 * Pede à IA, numa chamada só, perguntas para os pré-requisitos que nenhuma árvore da prova testa.
 * Se a IA falhar, a prova segue como antes: sem essas perguntas, o motor só não chega à origem.
 */
export async function completarPrerequisitos(
  questoes: EstruturaQuestao[],
  chamar: (prompt: string) => ReturnType<CriarChat> = chamarGroq
): Promise<EstruturaQuestao[]> {
  const pedidos = prerequisitosSemPergunta(questoes);
  if (pedidos.length === 0) return questoes;
  try {
    const prompt = promptPerguntasPrerequisito(pedidos);
    const perguntas = await obterJsonCompleto(
      (falha) => chamar(falha ? `${prompt}\n\n${avisoDeFalha(falha)}` : prompt),
      (dados) => validarPerguntasPrerequisito(dados, pedidos)
    );
    return anexarPerguntasPrerequisito(questoes, perguntas);
  } catch (erro) {
    console.warn("Não foi possível gerar perguntas de pré-requisito:", erro);
    return questoes;
  }
}
