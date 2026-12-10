import { ehErroValidacaoJsonGroq, esperaRateLimitGroq } from "./groqErrors";

const MAXIMO_ESPERAS = 4;

/** Por que a tentativa anterior falhou (null na primeira tentativa). */
export type FalhaJson = "malformado" | "cortado" | "fora-do-formato";

type RespostaChat = {
  choices: Array<{ finish_reason?: string | null; message?: { content?: string | null } }>;
};

/**
 * Só devolve um JSON completo e válido. Trata os três jeitos de a IA falhar:
 * - malformado: o Groq rejeita o JSON (json_validate_failed)
 * - cortado: a resposta bateu no limite de tokens (finish_reason "length"), mesmo que pareça válida
 * - fora-do-formato: o JSON é válido, mas não tem a estrutura esperada
 * `chamar` recebe o motivo da falha anterior para ajustar a próxima tentativa.
 */
export async function obterJsonCompleto<T>(
  chamar: (falhaAnterior: FalhaJson | null) => Promise<RespostaChat>,
  validar: (dados: unknown) => T | null,
  tentativas = 3,
  esperar: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms))
): Promise<T> {
  let falha: FalhaJson | null = null;
  let esperas = 0; // limite de tokens/minuto: espera o tempo pedido e tenta de novo, sem gastar tentativa
  for (let i = 0; i < tentativas; i++) {
    let resposta: RespostaChat;
    try {
      resposta = await chamar(falha);
    } catch (erro) {
      const segundos = esperaRateLimitGroq(erro);
      if (segundos !== null && esperas++ < MAXIMO_ESPERAS) {
        await esperar(Math.min(segundos, 40) * 1000 + Math.random() * 2000);
        i--;
        continue;
      }
      if (!ehErroValidacaoJsonGroq(erro)) throw erro;
      falha = "malformado";
      continue;
    }

    const escolha = resposta.choices[0];
    if (escolha?.finish_reason === "length") {
      falha = "cortado";
      continue;
    }

    const conteudo = escolha?.message?.content ?? "";
    try {
      const valido = validar(JSON.parse(conteudo));
      if (valido !== null) return valido;
      falha = "fora-do-formato";
    } catch {
      falha = "malformado";
    }
    // sem isso não há como saber o que a IA devolveu quando a validação recusa
    console.warn(`[IA] tentativa ${i + 1} recusada (${falha}). Início da resposta: ${conteudo.slice(0, 600)}`);
  }
  throw new Error(`A IA não devolveu um JSON completo após ${tentativas} tentativas (último problema: ${falha}).`);
}

/** Instrução extra para a próxima tentativa, conforme o problema da anterior. */
export function avisoDeFalha(falha: FalhaJson): string {
  if (falha === "cortado") {
    return "A resposta anterior foi CORTADA por exceder o limite de tamanho. Gere novamente do zero, mais concisa, e feche todas as chaves e colchetes.";
  }
  if (falha === "fora-do-formato") {
    return "A resposta anterior não seguiu a estrutura pedida. Gere novamente do zero com exatamente os campos solicitados.";
  }
  return "A resposta anterior foi rejeitada porque o JSON estava malformado. Gere novamente do zero, garantindo que cada item de array seja um objeto completo separado apenas por vírgula e que todos os colchetes e chaves estejam balanceados.";
}
