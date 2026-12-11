import { describe, it, expect, vi, beforeEach } from "vitest";
import type { EstruturaQuestao } from "@/src/types";

const { mockQuery, mockObterSessao, mockGroqCreate, mockBuscarBanco, mockPublicar } = vi.hoisted(() => ({
  mockQuery: vi.fn(),
  mockObterSessao: vi.fn(),
  mockGroqCreate: vi.fn(),
  mockBuscarBanco: vi.fn(),
  mockPublicar: vi.fn(),
}));

vi.mock("@/src/db", () => ({
  pool: { query: mockQuery },
}));

vi.mock("@/src/lib/session", () => ({
  obterSessao: mockObterSessao,
}));

vi.mock("@/src/db/bancoQuestoes", () => ({
  buscarQuestoesParaReaproveitar: mockBuscarBanco,
}));

vi.mock("./questoes", () => ({
  publicarQuestaoComunidade: mockPublicar,
}));

vi.mock("groq-sdk", () => ({
  default: vi.fn(() => ({
    chat: {
      completions: {
        create: mockGroqCreate,
      },
    },
  })),
}));

import { gerarAvaliacao } from "./gerarAvaliacao";
import { PROMPT_SISTEMA_QUESTOES } from "@/src/lib/promptQuestoes";
import { MODELO_REVISOR } from "@/src/lib/revisorQuestoes";
import {
  AVALIACAO_REAL,
  SEGUNDA_AVALIACAO,
  SOLUCOES_DO_REVISOR,
  questaoDoTerreno,
  type QuestaoCompacta,
} from "@/src/lib/__fixtures__/avaliacaoPerfTokens";

vi.spyOn(console, "warn").mockImplementation(() => {});
vi.spyOn(console, "info").mockImplementation(() => {});
vi.spyOn(console, "error").mockImplementation(() => {});

type Chamada = { model: string; temperature?: number; messages: { role: string; content: string }[] };

const resposta = (conteudo: unknown) => ({
  choices: [{ finish_reason: "stop", message: { content: JSON.stringify(conteudo) } }],
  usage: { prompt_tokens: 100, completion_tokens: 50, total_time: 0.1, prompt_tokens_details: { cached_tokens: 0 } },
});

/** O que o pedido diz de cada questão: a equação escolhida pelo código, quando o conteúdo é equação do 2º grau. */
type PedidoDaQuestao = { equacao?: string; positiva?: number; negativa?: number };

function pedidosDoLote(mensagem: string): PedidoDaQuestao[] {
  return [...mensagem.matchAll(/^Questão \d+: .*?(?: — equação (.+?) \(raízes (\d+) e (-\d+)\))?$/gm)].map((m) =>
    m[1] ? { equacao: m[1], positiva: Number(m[2]), negativa: Number(m[3]) } : {}
  );
}

/** Soluções das questões que o gerador falso inventa, para o revisor falso conferir. */
const solucoesGeradas: { trecho: string; r: string[] }[] = [];

/**
 * Questões boas, todas diferentes. Com equação no pedido, a IA falsa usa EXATAMENTE essa equação (como o prompt
 * manda); sem equação, devolve um terreno qualquer.
 */
const boasSemFim = () => {
  let k = 0;
  return (pedido: PedidoDaQuestao): QuestaoCompacta => {
    if (!pedido.equacao) return questaoDoTerreno(k++).questao;
    const { equacao, positiva = 0, negativa = 0 } = pedido;
    const a = Number(/^(\d*)x²/.exec(equacao)?.[1] || 1);
    const enun = `Em uma feira de ciências, um grupo descreveu a medida x (em metros) de um canteiro pela equação ${equacao}. A raiz negativa não serve como medida. Para identificar o canteiro, a etiqueta recebe o número x + 1000.`;
    solucoesGeradas.push({ trecho: enun, r: [String(a * a * (positiva - negativa) ** 2), String(positiva), String(positiva + 1000)] });
    return {
      enun,
      campos: [
        // a IA escreve qualquer coisa nas etapas 1 e 2: o código põe o Δ e a raiz da equação
        { rot: "Δ", resp: "0", conta: "0", erro: "Cálculo de Discriminante" },
        { rot: "Medida do canteiro (m)", resp: "0", conta: "0", erro: "Fórmula de Bhaskara" },
        { rot: "Número da etiqueta", resp: String(positiva + 1000), conta: "#2+1000", erro: "Operações Básicas" },
      ],
    };
  };
};
const SOLUCOES_DOS_TERRENOS = Array.from({ length: 60 }, (_, k) => questaoDoTerreno(k).solucao);
const aprovado = { dados: true, unica: true, escondida: true, conteudo: true, sentido: true };

/**
 * Groq falso. O gerador entrega, para cada questão pedida, `proximaQuestao(o que o pedido diz dela)`; o revisor
 * resolve pela tabela de soluções (e recusa o que não conhece, como as contraditórias); o pré-requisito devolve
 * perguntas simples.
 */
function groqFalso(proximaQuestao: (pedido: PedidoDaQuestao) => QuestaoCompacta, solucoesExtras: { trecho: string; r: string[] }[] = []) {
  const solucoes = () => [...SOLUCOES_DO_REVISOR, ...SOLUCOES_DOS_TERRENOS, ...solucoesGeradas, ...solucoesExtras];
  mockGroqCreate.mockImplementation(async ({ model, messages }: Chamada) => {
    if (model === MODELO_REVISOR) {
      const blocos = messages[1].content.split(/\n\nQUESTÃO \d+\n/).slice(1);
      return resposta({
        v: blocos.map((bloco) => {
          const solucao = solucoes().find((s) => bloco.includes(s.trecho));
          return solucao ? { r: solucao.r, ...aprovado, m: "" } : { r: [], ...aprovado, dados: false, m: "dados contraditórios" };
        }),
      });
    }
    if (messages[0].content === PROMPT_SISTEMA_QUESTOES) {
      return resposta({ q: pedidosDoLote(messages[1].content).map((pedido) => proximaQuestao(pedido)) });
    }
    const dificuldades = /Dificuldades: (.+)/.exec(messages[0].content)?.[1].split(" | ") ?? [];
    return resposta(Object.fromEntries(dificuldades.map((d) => [d, [["Quanto é 2 + 2?", "4", "Quanto é 3 + 3?", "6"]]])));
  });
}

const chamadasDoGerador = () => mockGroqCreate.mock.calls.map(([c]) => c as Chamada).filter((c) => c.messages[0].content === PROMPT_SISTEMA_QUESTOES);
const avaliacoesInseridas = () =>
  mockQuery.mock.calls.filter(([sql]) => String(sql).includes("INSERT INTO avaliacoes")).map(([, params]) => JSON.parse(params[0]).questoes as EstruturaQuestao[]);
const comeco = (texto: string) => texto.slice(0, 60);
/** Toda questão salva traz no enunciado uma das equações que o código pediu, e o Δ dela é o do código. */
const salvaUsaAsEquacoesPedidas = () => {
  const pedidas = chamadasDoGerador().flatMap((c) => pedidosDoLote(c.messages[1].content));
  return avaliacoesInseridas()[0].every((q) => pedidas.some((p) => p.equacao && q.enunciado.includes(p.equacao)));
};

describe("gerarAvaliacao", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGroqCreate.mockReset();
    solucoesGeradas.length = 0;
    let semente = 42;
    vi.spyOn(Math, "random").mockImplementation(() => ((semente = (semente * 16807) % 2147483647) - 1) / 2147483646);
    mockObterSessao.mockResolvedValue({
      id: 10,
      nome: "Prof. Ana",
      email: "ana@escola.com",
      perfil: "professor",
    });
    mockBuscarBanco.mockResolvedValue([]);
    mockPublicar.mockResolvedValue({ sucesso: true, questaoId: 77 });
    mockQuery.mockResolvedValue({ rows: [{ id: "av-123" }] });
  });

  it("bloqueia geração quando o conteúdo menciona outra matéria", async () => {
    const res = await gerarAvaliacao("Análise sintática de Português", "", 5);
    expect(res).toBeNull();
    expect(mockGroqCreate).not.toHaveBeenCalled();
  });

  it("bloqueia geração quando materiaTag não é Matemática", async () => {
    const res = await gerarAvaliacao("Funções", "", 5, undefined, {
      materiaTag: "História",
    });
    expect(res).toBeNull();
    expect(mockGroqCreate).not.toHaveBeenCalled();
  });

  it("bloqueia geração sem login (gastaria créditos da IA)", async () => {
    mockObterSessao.mockResolvedValue(null);
    const res = await gerarAvaliacao("Frações", "", 1, undefined, { usarBancoComunidade: false });
    expect(res).toBeNull();
    expect(mockGroqCreate).not.toHaveBeenCalled();
    expect(mockQuery).not.toHaveBeenCalled();
  });

  it("bloqueia geração para perfil aluno", async () => {
    mockObterSessao.mockResolvedValue({
      id: 20,
      nome: "Aluno",
      email: "aluno@escola.com",
      perfil: "aluno",
    });
    const res = await gerarAvaliacao("Equação de 2º Grau", "", 5);
    expect(res).toBeNull();
  });

  it("recusa quantidade fora do que a tela oferece", async () => {
    expect(await gerarAvaliacao("Equação de 2º Grau", "", 0)).toBeNull();
    expect(await gerarAvaliacao("Equação de 2º Grau", "", 50)).toBeNull();
    expect(mockGroqCreate).not.toHaveBeenCalled();
  });

  describe("a avaliação de Equação do Segundo Grau da branch perf/tokens", () => {
    it("com a IA devolvendo as mesmas 9 questões, a prova sai com EXATAMENTE 10, todas sem defeito", async () => {
      const reais = AVALIACAO_REAL.map((c) => c.questao);
      const boas = boasSemFim();
      let i = 0;
      groqFalso((pedido) => (i < reais.length ? reais[i++] : boas(pedido)));

      const res = await gerarAvaliacao("Equação do Segundo Grau", "", 10, "T1", { usarBancoComunidade: false });

      expect(res).not.toBeNull();
      expect(res!.questoes).toHaveLength(10);
      const enunciados = res!.questoes.map((q) => comeco(q.enunciado));
      for (const { defeito, questao } of AVALIACAO_REAL) {
        if (defeito) expect(enunciados).not.toContain(comeco(questao.enun));
      }
      // a startup era boa, mas usou a equação dela e não a que o código pediu: sai também
      expect(enunciados).not.toContain(comeco(AVALIACAO_REAL[8].questao.enun));
      expect(salvaUsaAsEquacoesPedidas()).toBe(true);
      const [salva] = avaliacoesInseridas();
      expect(salva).toHaveLength(10);
      expect(salva.every((q) => q.camposValidacao[0].label === "Discriminante (Δ) da equação")).toBe(true);
      expect(salva.flatMap((q) => q.camposValidacao).every((c) => !("conta" in c))).toBe(true);
      // a reposição contou à IA por que as outras saíram
      const reposicao = chamadasDoGerador().find((c) => c.messages[1].content.includes("foram descartadas por"));
      expect(reposicao?.messages[1].content).toContain("fora do conteúdo pedido");
    });

    it("a 2ª geração (só Δ e raiz, equação repetida, raízes ambíguas) também não passa, e cada questão pede a sua equação", async () => {
      const segunda = SEGUNDA_AVALIACAO.map((c) => c.questao);
      const boas = boasSemFim();
      let i = 0;
      groqFalso((pedido) => (i < segunda.length ? segunda[i++] : boas(pedido)));

      const res = await gerarAvaliacao("Equação do Segundo Grau", "", 10, "T1", { usarBancoComunidade: false });

      expect(res!.questoes).toHaveLength(10);
      const enunciados = res!.questoes.map((q) => comeco(q.enunciado));
      for (const q of segunda) expect(enunciados).not.toContain(comeco(q.enun));
      expect(res!.questoes.every((q) => q.camposValidacao.length >= 3)).toBe(true);
      // equações sorteadas pela prova, todas diferentes entre as questões pedidas
      const equacoes = chamadasDoGerador().flatMap((c) => pedidosDoLote(c.messages[1].content).map((p) => p.equacao));
      expect(equacoes.length).toBeGreaterThanOrEqual(12);
      expect(equacoes.every(Boolean)).toBe(true);
      expect(new Set(equacoes).size).toBe(equacoes.length);
    });

    it("se a IA só devolve questões com defeito, NENHUMA avaliação é criada (nada de prova menor)", async () => {
      const comDefeito = AVALIACAO_REAL.filter((c) => c.defeito).map((c) => c.questao);
      let i = 0;
      groqFalso(() => comDefeito[i++ % comDefeito.length]);

      const res = await gerarAvaliacao("Equação do Segundo Grau", "", 10, "T1", { usarBancoComunidade: false });

      expect(res).toBeNull();
      expect(avaliacoesInseridas()).toEqual([]);
    });
  });

  it("gera via Groq, normaliza as causas raiz e salva no banco", async () => {
    const fracoes: QuestaoCompacta = {
      enun: "Uma receita usa 1/2 xícara de açúcar e 1/3 xícara de mel. Para somar as quantidades, a cozinheira escreve as duas frações com o mesmo denominador.",
      campos: [
        { rot: "Menor denominador comum", resp: "6", conta: "2*3", erro: "Soma de Fração" },
        { rot: "Numerador da soma, em sextos", resp: "5", conta: "3+2", erro: "" },
        { rot: "Sextos que faltam para completar 1 xícara", resp: "1", conta: "#1-#2", erro: "Soma de Frações" },
      ],
    };
    groqFalso(() => fracoes, [{ trecho: "Uma receita usa 1/2", r: ["6", "5", "1"] }]);

    const res = await gerarAvaliacao("Frações", "Estilo vestibular", 1, "T1", {
      usarBancoComunidade: false,
      publicarNovasQuestoes: true,
    });

    expect(res).not.toBeNull();
    expect(res!.id).toBe("av-123");
    expect(mockGroqCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "openai/gpt-oss-120b",
        response_format: { type: "json_object" },
      }),
    );
    expect(res!.questoes).toHaveLength(1);
    expect(res!.questoes[0].mapeamentoDeErros.map(({ id, erroProvavel }) => ({ id, erroProvavel }))).toEqual([
      { id: "q1_c1", erroProvavel: "Soma de Frações" },
      { id: "q1_c2", erroProvavel: "Interpretação de Enunciado" },
      { id: "q1_c3", erroProvavel: "Soma de Frações" },
    ]);
    expect(mockPublicar).toHaveBeenCalledWith(expect.any(Object), "Matemática");
  });

  it("tenta uma vez novamente quando o Groq rejeita o JSON", async () => {
    groqFalso(boasSemFim());
    const normal = mockGroqCreate.getMockImplementation()!;
    mockGroqCreate.mockImplementationOnce(async () => {
      throw { status: 400, error: { error: { code: "json_validate_failed" } } };
    });
    mockGroqCreate.mockImplementation(normal);

    const res = await gerarAvaliacao("Equação do Segundo Grau", "Estilo vestibular", 1, "T1", {
      usarBancoComunidade: false,
    });

    expect(res).not.toBeNull();
    const [, segunda] = mockGroqCreate.mock.calls.map(([c]) => c as Chamada);
    expect(segunda).toMatchObject({
      temperature: 0.1,
      messages: expect.arrayContaining([
        expect.objectContaining({
          role: "system",
          content: expect.stringContaining("JSON estava malformado"),
        }),
      ]),
    });
  });

  it("gera em lotes de até 6: uma prova de 10 em 2 chamadas, que o Groq deixa entrar juntas", async () => {
    groqFalso(boasSemFim());

    const res = await gerarAvaliacao("Equação do Segundo Grau", "", 4, "T1", { usarBancoComunidade: false });

    expect(chamadasDoGerador().map((c) => Number(/QUANTIDADE DE QUESTÕES: (\d+)/.exec(c.messages[1].content)![1]))).toEqual([5]); // 4 + folga
    const ids = res!.questoes.flatMap((q) => q.camposValidacao.map((c) => c.id));
    expect(new Set(ids).size).toBe(ids.length); // ids únicos mesmo vindo de lotes diferentes
  });

  it("lotes paralelos: prefixo fixo igual e um contexto diferente para cada questão", async () => {
    groqFalso(boasSemFim());

    const res = await gerarAvaliacao("Equação do Segundo Grau", "", 20, "T1", { usarBancoComunidade: false });

    expect(res!.questoes).toHaveLength(20);
    const chamadas = chamadasDoGerador().map((c) => c.messages);
    expect(chamadas).toHaveLength(4); // 20 + 20% de folga = 24 questões, em lotes de até 6
    expect(new Set(chamadas.map((m) => m[0].content)).size).toBe(1); // system idêntico → cache de prefixo
    const contextos = chamadas.flatMap((m) => [...m[1].content.matchAll(/Questão \d+: (.+)/g)].map((r) => r[1]));
    expect(contextos).toHaveLength(24);
    expect(new Set(contextos).size).toBe(24); // nenhuma questão repete situação-problema
  });

  it("a IA responde no formato compacto e a prova sai com a árvore completa", async () => {
    const compacta: QuestaoCompacta & { campos: Record<string, unknown>[] } = {
      enun: "Uma loja anuncia um produto por R$ 300,00 com 15% de desconto. Calcule o valor do desconto e o preço final.",
      campos: [
        {
          rot: "Valor do desconto (R$)", resp: "45", conta: "300*0.15", erro: "Porcentagem",
          comuns: [["15", "Interpretação de Enunciado"]],
          diag: {
            perg: "Quanto é 10% de 50?", resp: "5", conf: ["Quanto é 20% de 30?", "6"],
            se: { hip: "Operações com Decimais", perg: "Escreva 5% na forma decimal.", resp: "0,05", conf: ["Escreva 12% na forma decimal.", "0,12"] },
            sa: { hip: "Interpretação de Enunciado", perg: "Em 'desconto de 8%', qual é o percentual? Responda só o número.", resp: "8", conf: ["Em 'juros de 5%', qual é o percentual? Responda só o número.", "5"] },
          },
        },
        { rot: "Preço final (R$)", resp: "255", conta: "300-#1", erro: "Porcentagem" },
        { rot: "Preço de 2 unidades com desconto (R$)", resp: "510", conta: "2*#2", erro: "Operações Básicas" },
      ],
    };
    groqFalso(() => compacta, [{ trecho: "Uma loja anuncia um produto por R$ 300,00", r: ["45", "255", "510"] }]);

    const res = await gerarAvaliacao("Porcentagem", "", 1, "T1", { usarBancoComunidade: false });

    expect(res).not.toBeNull();
    const [questao] = res!.questoes;
    expect(questao.camposValidacao.map((c) => c.id)).toEqual(["q1_c1", "q1_c2", "q1_c3"]);
    expect(questao.camposValidacao.map((c) => c.respostaCorreta)).toEqual(["45", "255", "510"]);
    expect(questao.camposValidacao.every((c) => !("conta" in c))).toBe(true);
    expect(questao.mapeamentoDeErros[0]).toMatchObject({
      erroProvavel: "Porcentagem",
      errosComuns: [{ valor: "15", causa: "Interpretação de Enunciado" }],
      diagnostico: {
        hipotese: "Porcentagem",
        pergunta: "Quanto é 10% de 50?",
        respostaCorreta: "5",
        confirmacao: { pergunta: "Quanto é 20% de 30?", respostaCorreta: "6" },
        seErrar: { hipotese: "Operações com Decimais", respostaCorreta: "0,05", confirmacao: { respostaCorreta: "0,12" } },
        seAcertar: { hipotese: "Interpretação de Enunciado", respostaCorreta: "8" },
      },
    });
    // o prompt pede o formato compacto
    expect(chamadasDoGerador()[0].messages[0].content).toContain('{"q":[{"enun"');
  });

  it("questão do banco passa pelas mesmas regras: a fora do conteúdo é ignorada e a IA repõe", async () => {
    const doBanco = (bancoId: number, q: QuestaoCompacta): EstruturaQuestao => ({
      bancoId,
      publicadaNaComunidade: true,
      enunciado: q.enun,
      camposValidacao: q.campos.map((c, j) => ({ id: `b${j}`, label: c.rot, tipo: "numero", respostaCorreta: c.resp })),
      mapeamentoDeErros: q.campos.map((c, j) => ({ id: `b${j}`, erroProvavel: c.erro })),
    });
    mockBuscarBanco.mockResolvedValue([
      doBanco(5, AVALIACAO_REAL[3].questao), // pesquisa de opinião: regra de três
      doBanco(6, AVALIACAO_REAL[8].questao), // startup: equação do 2º grau, sem defeito
    ]);
    groqFalso(boasSemFim());

    const res = await gerarAvaliacao("Equação do Segundo Grau", "", 3, "T1");

    expect(res).toMatchObject({ reaproveitadasDoBanco: 1, geradasPorIa: 2 });
    expect(res!.questoes).toHaveLength(3);
    expect(res!.questoes.map((q) => q.bancoId)).toContain(6);
    expect(res!.questoes.map((q) => q.bancoId)).not.toContain(5);
    expect(mockBuscarBanco).toHaveBeenCalledWith("Equação do Segundo Grau", 6); // busca o dobro: algumas podem cair
  });
});
