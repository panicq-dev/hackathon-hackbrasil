import { describe, expect, it } from "vitest";
import { PROMPT_SISTEMA_QUESTOES, montarPedidoLote, sortearContextos, sortearMoldes } from "./promptQuestoes";
import { comEsperaDaCota, estimarTokensEntrada, tetoDeSaida } from "./usoTokens";

describe("teto de saída dentro do limite de tokens por minuto", () => {
  const lote = [
    { content: PROMPT_SISTEMA_QUESTOES },
    { content: montarPedidoLote("Equação do Segundo Grau", "", 4, 0, sortearContextos(), [], sortearMoldes()) },
  ];

  it("a estimativa da entrada fica por cima do que o Groq conta (~3.000 tokens num lote)", () => {
    expect(estimarTokensEntrada(lote)).toBeGreaterThan(3000);
    expect(estimarTokensEntrada(lote)).toBeLessThan(3600);
  });

  it("entrada + teto nunca passa de 8 mil, para o Groq não devolver 413 (pedia 8192 fixos e somava 9.732)", () => {
    expect(estimarTokensEntrada(lote) + tetoDeSaida(lote)).toBeLessThanOrEqual(8000);
    // o revisor de 6 questões respondeu com até 2.298 tokens: cabe com folga
    expect(tetoDeSaida([{ content: "x".repeat(4500) }])).toBeGreaterThan(2298 * 2);
  });

  it("em plano pago (GROQ_LIMITE_TPM alto) o teto volta a 8192", () => {
    expect(tetoDeSaida(lote, 250_000)).toBe(8192);
  });
});

describe("413 pela cota de tokens do minuto", () => {
  const erro413 = Object.assign(new Error('413 {"error":{"message":"Request too large for model `openai/gpt-oss-120b` ... on tokens per minute (TPM): Limit 8000, Requested 9732","type":"tokens","code":"rate_limit_exceeded"}}'), { status: 413 });

  it("espera a janela do minuto e tenta de novo (antes a rodada inteira se perdia)", async () => {
    const esperas: number[] = [];
    let chamadas = 0;
    const resposta = await comEsperaDaCota(async () => {
      chamadas++;
      if (chamadas === 1) throw erro413;
      return "ok";
    }, async (ms) => { esperas.push(ms); });
    expect(resposta).toBe("ok");
    expect(chamadas).toBe(2);
    expect(esperas).toEqual([30_000]);
  });

  it("desiste depois de 2 esperas, para não passar do prazo da geração", async () => {
    let chamadas = 0;
    await expect(comEsperaDaCota(async () => { chamadas++; throw erro413; }, async () => {})).rejects.toBe(erro413);
    expect(chamadas).toBe(3);
  });

  it("outros erros não esperam: sobem na hora", async () => {
    const outro = Object.assign(new Error("400 json_validate_failed"), { status: 400 });
    let esperou = false;
    await expect(comEsperaDaCota(async () => { throw outro; }, async () => { esperou = true; })).rejects.toBe(outro);
    expect(esperou).toBe(false);
  });
});
