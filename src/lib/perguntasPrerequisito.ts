import { pool } from "@/src/db";
import { EstruturaQuestao, MapeamentoErro, NoDiagnostico } from "@/src/types";
import { habilidadesBnccDe, prerequisitosDe } from "./causasRaiz";
import { sanitizarNoDiagnostico } from "./diagnosticoAdaptativo";
import { expandirPerguntasPrerequisito } from "./formatoCompacto";
import { avisoDeFalha, obterJsonCompleto } from "./groqJson";
import { obterGroq } from "./groqCliente";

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

/** Validação do JSON da IA (fronteira de confiança): só nós completos, de pré-requisitos pedidos e sem pergunta repetida. */
export function validarPerguntasPrerequisito(dados: unknown, pedidos: string[]): NoDiagnostico[] | null {
  const lista = (dados as { perguntas?: unknown })?.perguntas;
  if (!Array.isArray(lista)) return null;
  const vistas = new Set<string>();
  const nos = lista
    .map((v) => sanitizarNoDiagnostico(v))
    .filter((n): n is NoDiagnostico => {
      if (!n || !pedidos.includes(n.hipotese)) return false;
      const chave = `${n.hipotese}|${n.pergunta.toLowerCase().replace(/\s+/g, "")}`;
      return !vistas.has(chave) && Boolean(vistas.add(chave));
    })
    .map(({ hipotese, pergunta, respostaCorreta, confirmacao }) => ({ hipotese, pergunta, respostaCorreta, ...(confirmacao ? { confirmacao } : {}) }));
  return nos.length ? nos : null;
}

/** Quantas perguntas diferentes guardar por pré-requisito: cada prova sorteia uma, para o aluno não decorar. */
export const PERGUNTAS_POR_PREREQUISITO = 5;

/** "Dificuldade (BNCC EF06MA10: Resolver e elaborar problemas...)", para a pergunta testar a habilidade certa. */
function comHabilidades(dificuldade: string): string {
  const habilidades = habilidadesBnccDe(dificuldade).map((h) => `${h.codigo} ${h.ano}º ano: ${h.descricao}`);
  return habilidades.length ? `${dificuldade} (BNCC ${habilidades.join("; ")})` : dificuldade;
}

export function promptPerguntasPrerequisito(pedidos: string[]): string {
  return `Crie ${PERGUNTAS_POR_PREREQUISITO} perguntas curtas e DIFERENTES ENTRE SI de Matemática para cada dificuldade abaixo, para testar se o aluno domina esse pré-requisito.
Dificuldades: ${pedidos.join(" | ")}
Habilidades BNCC de cada dificuldade (teste a habilidade, no nível de ano indicado):
${pedidos.map((p) => `- ${comHabilidades(p)}`).join("\n")}
Regras:
- Pergunta curta, direta, SEM contexto, testando SÓ aquela dificuldade (ex.: "Operações Básicas" → "Quanto é 7 × 8?"). Varie os números e, quando couber, a operação entre as perguntas da mesma dificuldade.
- Resposta: um único número ou palavra, fácil de conferir.
- Cada item traz também uma segunda pergunta da MESMA dificuldade, com outros números, e a resposta dela.
Responda SOMENTE com JSON minificado (uma linha), usando o nome exato de cada dificuldade como chave: {"Dificuldade": [["pergunta","resposta","pergunta 2","resposta 2"]]}`;
}

type CriarChat = Parameters<typeof obterJsonCompleto>[0];

function chamarGroq(prompt: string) {
  return obterGroq().chat.completions.create({
    model: "openai/gpt-oss-120b",
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" },
    reasoning_effort: "low",
    reasoning_format: "hidden",
    temperature: 0.2,
    max_completion_tokens: 8192,
  });
}

/** Onde ficam as perguntas já geradas, reaproveitadas entre provas. */
export type BancoPerguntasPrerequisito = {
  ler: (hipoteses: string[]) => Promise<NoDiagnostico[]>;
  salvar: (nos: NoDiagnostico[]) => Promise<void>;
};

let tabelaCriada = false;
const bancoPostgres: BancoPerguntasPrerequisito = {
  async ler(hipoteses) {
    if (!tabelaCriada) {
      await pool.query(`CREATE TABLE IF NOT EXISTS perguntas_prerequisito (
        id SERIAL PRIMARY KEY,
        hipotese TEXT NOT NULL,
        pergunta TEXT NOT NULL,
        no JSONB NOT NULL,
        criado_em TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
        UNIQUE (hipotese, pergunta)
      )`);
      tabelaCriada = true;
    }
    const { rows } = await pool.query(`SELECT no FROM perguntas_prerequisito WHERE hipotese = ANY($1)`, [hipoteses]);
    // o que vem do banco passa pela mesma validação do que vem da IA
    return validarPerguntasPrerequisito({ perguntas: rows.map((r) => r.no) }, hipoteses) ?? [];
  },
  async salvar(nos) {
    for (const no of nos) {
      await pool.query(
        `INSERT INTO perguntas_prerequisito (hipotese, pergunta, no) VALUES ($1, $2, $3::jsonb) ON CONFLICT DO NOTHING`,
        [no.hipotese, no.pergunta, JSON.stringify(no)]
      );
    }
  },
};

/**
 * Completa os pré-requisitos que nenhuma árvore da prova testa, com UMA pergunta por pré-requisito (como antes).
 * A pergunta é sorteada de um banco de perguntas já geradas; a IA só é chamada para pré-requisitos com menos de
 * PERGUNTAS_POR_PREREQUISITO guardadas. Se a IA ou o banco falharem, a prova segue com o que houver.
 */
export async function completarPrerequisitos(
  questoes: EstruturaQuestao[],
  chamar: (prompt: string) => ReturnType<CriarChat> = chamarGroq,
  banco: BancoPerguntasPrerequisito = bancoPostgres,
  sortear: (n: number) => number = (n) => Math.floor(Math.random() * n)
): Promise<EstruturaQuestao[]> {
  const pedidos = prerequisitosSemPergunta(questoes);
  if (pedidos.length === 0) return questoes;

  const guardadas = await banco.ler(pedidos).catch((erro) => {
    console.warn("Não foi possível ler o banco de perguntas de pré-requisito:", erro);
    return [] as NoDiagnostico[];
  });
  const contar = (h: string) => guardadas.filter((n) => n.hipotese === h).length;
  const faltam = pedidos.filter((h) => contar(h) < PERGUNTAS_POR_PREREQUISITO);

  if (faltam.length > 0) {
    try {
      const prompt = promptPerguntasPrerequisito(faltam);
      const novas = await obterJsonCompleto(
        (falha) => chamar(falha ? `${prompt}

${avisoDeFalha(falha)}` : prompt),
        (dados) => validarPerguntasPrerequisito(expandirPerguntasPrerequisito(dados), faltam)
      );
      guardadas.push(...novas);
      await banco.salvar(novas).catch((erro) => console.warn("Não foi possível guardar perguntas de pré-requisito:", erro));
    } catch (erro) {
      console.warn("Não foi possível gerar perguntas de pré-requisito:", erro);
    }
  }

  const escolhidas = pedidos.flatMap((h) => {
    const opcoes = guardadas.filter((n) => n.hipotese === h);
    return opcoes.length ? [opcoes[sortear(opcoes.length)]] : [];
  });
  return escolhidas.length ? anexarPerguntasPrerequisito(questoes, escolhidas) : questoes;
}
