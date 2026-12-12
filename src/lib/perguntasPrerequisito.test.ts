import { describe, expect, it, vi } from "vitest";
import { EstruturaQuestao } from "@/src/types";
import { iniciarDiagnostico, perguntaAtual, responderDiagnostico } from "./diagnosticoAdaptativo";
import {
  BancoPerguntasPrerequisito,
  completarPrerequisitos,
  PERGUNTAS_POR_PREREQUISITO,
  prerequisitosSemPergunta,
  promptPerguntasPrerequisito,
  validarPerguntasPrerequisito,
} from "./perguntasPrerequisito";
import { NoDiagnostico } from "@/src/types";

/** Banco em memória no lugar do Postgres. */
const bancoMemoria = (inicial: NoDiagnostico[] = []) => {
  const nos = [...inicial];
  const banco: BancoPerguntasPrerequisito = {
    ler: vi.fn(async (hs: string[]) => nos.filter((n) => hs.includes(n.hipotese))),
    salvar: vi.fn(async (novos: NoDiagnostico[]) => void nos.push(...novos)),
  };
  return banco;
};
const variacao = (i: number): NoDiagnostico => ({ ...operacoes, pergunta: `Quanto é ${i} × ${i}?`, respostaCorreta: String(i * i) });

// Árvore só com Operações com Decimais: o pré-requisito Operações Básicas não tem pergunta.
const prova = (): EstruturaQuestao[] => [
  {
    enunciado: "Lado de um quadrado de perímetro 3,2 cm, em mm",
    camposValidacao: [{ id: "lado", label: "Lado", tipo: "numero", respostaCorreta: "8" }],
    mapeamentoDeErros: [
      {
        id: "lado",
        erroProvavel: "Operações com Decimais",
        diagnostico: {
          hipotese: "Operações com Decimais",
          pergunta: "Quanto é 2³?",
          respostaCorreta: "8",
          confirmacao: { pergunta: "Quanto é 0,3 × 30?", respostaCorreta: "9" },
        },
      },
    ],
  },
];

const respostaIa = (conteudo: unknown) => ({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(conteudo) } }] });
const operacoes = { hipotese: "Operações Básicas", pergunta: "Quanto é 2 × 2 × 2?", respostaCorreta: "8", confirmacao: { pergunta: "Quanto é 3 × 3?", respostaCorreta: "9" } };

describe("perguntas de pré-requisito", () => {
  it("acha o pré-requisito que nenhuma árvore testa", () => {
    expect(prerequisitosSemPergunta(prova())).toEqual(["Operações Básicas"]);
  });

  it("descarta o que a IA inventar fora do pedido", () => {
    const extra = { hipotese: "Porcentagem", pergunta: "10% de 50?", respostaCorreta: "5" };
    expect(validarPerguntasPrerequisito({ perguntas: [operacoes, extra] }, ["Operações Básicas"])).toHaveLength(1);
    expect(validarPerguntasPrerequisito({ perguntas: [extra] }, ["Operações Básicas"])).toBeNull();
  });

  it("com a pergunta gerada, o motor passa a investigar a origem", async () => {
    const semIa = iniciarDiagnostico(prova(), { lado: "6" });
    expect(semIa.pendentes[0].crencas).not.toHaveProperty("Operações Básicas");

    const chamar = vi.fn().mockResolvedValue(respostaIa({ perguntas: [operacoes] }));
    const questoes = await completarPrerequisitos(prova(), chamar, bancoMemoria());
    expect(chamar).toHaveBeenCalledTimes(1);

    let estado = iniciarDiagnostico(questoes, { lado: "6" });
    expect(estado.pendentes[0].crencas).toHaveProperty("Operações Básicas");
    const vistas: string[] = [];
    for (let i = 0; i < 6 && perguntaAtual(estado); i++) {
      vistas.push(perguntaAtual(estado)!);
      estado = responderDiagnostico(estado, "0"); // erra tudo
    }
    expect(vistas.some((p) => p.includes("×"))).toBe(true);
  });

  it("se a IA falhar, a prova segue igual", async () => {
    const chamar = vi.fn().mockRejectedValue(new Error("fora do ar"));
    const original = prova();
    expect(await completarPrerequisitos(original, chamar, bancoMemoria())).toBe(original);
  });

  it("não chama a IA quando tudo já tem pergunta", async () => {
    const chamar = vi.fn();
    const [q] = prova();
    q.mapeamentoDeErros[0].perguntasPrerequisito = [operacoes];
    await completarPrerequisitos([q], chamar, bancoMemoria());
    expect(chamar).not.toHaveBeenCalled();
  });

  it("aceita várias perguntas diferentes da mesma dificuldade, mas não repetidas", () => {
    const nos = validarPerguntasPrerequisito({ perguntas: [operacoes, variacao(7), { ...operacoes }] }, ["Operações Básicas"]);
    expect(nos).toHaveLength(2);
  });

  it("com o banco cheio, sorteia uma pergunta guardada e não chama a IA", async () => {
    const guardadas = Array.from({ length: PERGUNTAS_POR_PREREQUISITO }, (_, i) => variacao(i + 2));
    const chamar = vi.fn();
    const [q] = await completarPrerequisitos(prova(), chamar, bancoMemoria(guardadas), () => 3);
    expect(chamar).not.toHaveBeenCalled();
    expect(q.mapeamentoDeErros[0].perguntasPrerequisito).toEqual([guardadas[3]]); // uma só, como antes
  });

  it("com o banco incompleto, gera, guarda e sorteia entre todas", async () => {
    const banco = bancoMemoria([variacao(9)]);
    const chamar = vi.fn().mockResolvedValue(respostaIa({ perguntas: [operacoes, variacao(7)] }));
    const [q] = await completarPrerequisitos(prova(), chamar, banco, (n) => n - 1);
    expect(chamar).toHaveBeenCalledTimes(1);
    expect(banco.salvar).toHaveBeenCalledWith([operacoes, variacao(7)]);
    expect(q.mapeamentoDeErros[0].perguntasPrerequisito).toEqual([variacao(7)]);
  });

  it("se o banco falhar, a IA cobre e a prova segue", async () => {
    const banco: BancoPerguntasPrerequisito = { ler: vi.fn().mockRejectedValue(new Error("sem banco")), salvar: vi.fn().mockRejectedValue(new Error("sem banco")) };
    const chamar = vi.fn().mockResolvedValue(respostaIa({ perguntas: [operacoes] }));
    const [q] = await completarPrerequisitos(prova(), chamar, banco);
    expect(q.mapeamentoDeErros[0].perguntasPrerequisito).toEqual([operacoes]);
  });
});

describe("promptPerguntasPrerequisito", () => {
  it("informa a habilidade BNCC que cada pergunta deve testar", () => {
    const prompt = promptPerguntasPrerequisito(["Soma de Frações", "Fórmula de Bhaskara"]);
    expect(prompt).toContain("Dificuldades: Soma de Frações | Fórmula de Bhaskara");
    expect(prompt).toContain("- Soma de Frações (BNCC EF06MA10 6º ano: ");
    expect(prompt).toContain("- Fórmula de Bhaskara\n");
  });
});
