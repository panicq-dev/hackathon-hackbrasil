import { describe, it, expect } from "vitest";
import { EstruturaQuestao } from "@/app/src/types";
import {
  CAUSA_CHUTE,
  CAUSA_INTERPRETACAO,
  CAUSA_PROCEDIMENTO,
  adicionarQuestao,
  classificarLacunas,
  conclusoesPorCampo,
  EstadoDiagnostico,
  iniciarRepescagem,
  MAX_REINVESTIGACOES_POR_PROVA,
  consolidarComProva,
  estadoVazio,
  iniciarDiagnostico,
  perguntaAtual,
  responderDiagnostico,
  sanitizarNoDiagnostico,
} from "./diagnosticoAdaptativo";

// Árvore do exemplo: errou uma etapa com potência → investiga Potenciação.
//   Potenciação errada  → aprofunda em Operações Básicas
//   Potenciação certa   → testa Interpretação de Enunciado
const questoes: EstruturaQuestao[] = [
  {
    enunciado: "Área de um quadrado de lado 2³ cm",
    camposValidacao: [
      { id: "lado", label: "Lado", tipo: "numero", respostaCorreta: "8" },
      { id: "area", label: "Área", tipo: "numero", respostaCorreta: "64" },
    ],
    mapeamentoDeErros: [
      {
        id: "lado",
        erroProvavel: "Potenciação",
        diagnostico: {
          hipotese: "Potenciação",
          pergunta: "Quanto é 2³?",
          respostaCorreta: "8",
          seErrar: { hipotese: "Operações Básicas", pergunta: "Quanto é 2 × 2 × 2?", respostaCorreta: "8" },
          seAcertar: { hipotese: "Interpretação de Enunciado", pergunta: "O lado é 2 ou 2³?", respostaCorreta: "2³" },
        },
      },
      { id: "area", erroProvavel: "Área de Figuras Planas" }, // sem diagnóstico: comportamento antigo
    ],
  },
];

const errouTudo = { lado: "6", area: "36" };

describe("diagnóstico adaptativo", () => {
  it("só investiga campos errados que têm questão diagnóstica", () => {
    const estado = iniciarDiagnostico(questoes, errouTudo);
    expect(estado.pendentes.map((p) => p.campoId)).toEqual(["lado"]);
    expect(perguntaAtual(estado)).toBe("Quanto é 2³?");
    expect(iniciarDiagnostico(questoes, { lado: "8", area: "64" }).pendentes).toHaveLength(0);
  });

  it("confirma e aprofunda até a lacuna mais básica (conceitual)", () => {
    let estado = iniciarDiagnostico(questoes, errouTudo);
    estado = responderDiagnostico(estado, "6"); // errou potência
    expect(perguntaAtual(estado)).toBe("Quanto é 2 × 2 × 2?");
    estado = responderDiagnostico(estado, "6"); // errou multiplicação também
    expect(perguntaAtual(estado)).toBeNull();
    expect(estado.concluidas[0]).toMatchObject({
      causaRaiz: "Operações Básicas",
      tipo: "conceitual",
      confirmadas: ["Potenciação", "Operações Básicas"],
    });
  });

  it("confirma a hipótese quando a lacuna mais básica é descartada", () => {
    let estado = iniciarDiagnostico(questoes, errouTudo);
    estado = responderDiagnostico(estado, "6");
    estado = responderDiagnostico(estado, "8"); // sabe multiplicar
    expect(estado.concluidas[0].causaRaiz).toBe("Potenciação");
  });

  it("descarta a hipótese e testa a causa alternativa", () => {
    let estado = iniciarDiagnostico(questoes, errouTudo);
    estado = responderDiagnostico(estado, "8"); // sabe potência
    expect(perguntaAtual(estado)).toBe("O lado é 2 ou 2³?");
    const confirmouInterpretacao = responderDiagnostico(estado, "2");
    expect(confirmouInterpretacao.concluidas[0]).toMatchObject({ causaRaiz: CAUSA_INTERPRETACAO, tipo: "interpretacao" });
    // descartou as duas: sabe o conteúdo e entendeu o enunciado → errou a execução
    const descartouTudo = responderDiagnostico(estado, "2³");
    expect(descartouTudo.concluidas[0]).toMatchObject({ causaRaiz: CAUSA_PROCEDIMENTO, tipo: "procedimental" });
    expect(conclusoesPorCampo(descartouTudo).get("lado")?.causaRaiz).toBe(CAUSA_PROCEDIMENTO);
  });

  it("resposta rápida demais na questão vira possível chute, não lacuna", () => {
    let estado = adicionarQuestao(estadoVazio(), questoes[0], errouTudo, 800);
    estado = responderDiagnostico(estado, "8", 4000); // sabe potência
    estado = responderDiagnostico(estado, "2³", 4000);
    expect(estado.concluidas[0]).toMatchObject({ causaRaiz: CAUSA_CHUTE, tipo: "chute" });
  });

  it("erro rápido demais na pergunta diagnóstica não confirma a hipótese", () => {
    let estado = adicionarQuestao(estadoVazio(), questoes[0], errouTudo, 60_000);
    estado = responderDiagnostico(estado, "1", 300);
    expect(estado.concluidas[0]).toMatchObject({ causaRaiz: CAUSA_CHUTE, confirmadas: [] });
  });

  it("confiança média: um novo erro no mesmo conteúdo reabre e as duas evidências viram alta", () => {
    let estado = iniciarDiagnostico(questoes, errouTudo);
    estado = responderDiagnostico(estado, "6");
    estado = responderDiagnostico(estado, "6"); // Operações Básicas confirmada (média: sem confirmação)
    expect(estado.concluidas[0].confianca).toBe("media");
    const outra = { ...questoes[0], camposValidacao: [{ ...questoes[0].camposValidacao[0], id: "lado2" }],
      mapeamentoDeErros: [{ ...questoes[0].mapeamentoDeErros[0], id: "lado2" }] };
    estado = adicionarQuestao(estado, outra, { lado2: "6" });
    expect(perguntaAtual(estado)).toBe("Quanto é 2³?"); // reabriu
    estado = responderDiagnostico(estado, "6");
    estado = responderDiagnostico(estado, "6");
    expect(estado.concluidas.map((c) => c.confianca)).toEqual(["alta", "alta"]);
    // já é alta: um terceiro erro reaproveita sem perguntar
    const terceira = { ...outra, camposValidacao: [{ ...outra.camposValidacao[0], id: "lado3" }],
      mapeamentoDeErros: [{ ...outra.mapeamentoDeErros[0], id: "lado3" }] };
    estado = adicionarQuestao(estado, terceira, { lado3: "6" });
    expect(perguntaAtual(estado)).toBeNull();
    expect(conclusoesPorCampo(estado).get("lado3")?.causaRaiz).toBe("Operações Básicas");
  });

  it("o estado sobrevive a JSON (checkpoint no banco)", () => {
    const estado = JSON.parse(JSON.stringify(iniciarDiagnostico(questoes, errouTudo)));
    expect(responderDiagnostico(estado, "6").passo).toBe(1);
  });

  it("sanitiza a árvore vinda da IA", () => {
    expect(sanitizarNoDiagnostico({ pergunta: "", respostaCorreta: "1" }, "Potenciação")).toBeUndefined();
    expect(sanitizarNoDiagnostico({ pergunta: "2²?", respostaCorreta: {} }, "Potenciação")).toBeUndefined();
    const no = sanitizarNoDiagnostico(
      { pergunta: "2²?", respostaCorreta: 4, seErrar: { pergunta: "sem hipótese", respostaCorreta: "1" } },
      "Potência"
    );
    expect(no).toEqual({ hipotese: "Potenciação", pergunta: "2²?", respostaCorreta: 4 });
  });

  describe("critério (B)", () => {
    // mesma árvore, agora com pergunta de confirmação e erros típicos
    const comConfirmacao: EstruturaQuestao = {
      ...questoes[0],
      mapeamentoDeErros: [
        {
          id: "lado",
          erroProvavel: "Potenciação",
          errosComuns: [{ valor: "6", causa: "Potenciação" }, { valor: "5", causa: "Operações Básicas" }],
          diagnostico: {
            hipotese: "Potenciação",
            pergunta: "Quanto é 2³?",
            respostaCorreta: "8",
            confirmacao: { pergunta: "Quanto é 3²?", respostaCorreta: "9" },
            seErrar: { hipotese: "Operações Básicas", pergunta: "Quanto é 2 × 2 × 2?", respostaCorreta: "8" },
          },
        },
        questoes[0].mapeamentoDeErros[1],
      ],
    };
    const iniciar = (lado: string) => adicionarQuestao(estadoVazio(), comConfirmacao, { lado, area: "1" }, 60_000);

    it("B1: um erro pede confirmação; dois erros confirmam com confiança alta", () => {
      let estado = iniciar("7");
      estado = responderDiagnostico(estado, "6", 5000);
      expect(perguntaAtual(estado)).toBe("Quanto é 3²?");
      estado = responderDiagnostico(estado, "6", 5000); // errou de novo
      expect(perguntaAtual(estado)).toBe("Quanto é 2 × 2 × 2?");
      estado = responderDiagnostico(estado, "8", 5000);
      expect(estado.concluidas[0]).toMatchObject({ causaRaiz: "Potenciação", confianca: "alta" });
    });

    it("B1: acertar a confirmação desmente o primeiro erro", () => {
      let estado = iniciar("7");
      estado = responderDiagnostico(estado, "6", 5000);
      estado = responderDiagnostico(estado, "9", 5000);
      expect(estado.concluidas[0].descartadas).toEqual(["Potenciação"]);
      expect(estado.concluidas[0].causaRaiz).not.toBe("Potenciação");
    });

    it("B2: sem pergunta de confirmação a confiança é média; chute é baixa", () => {
      let estado = iniciarDiagnostico(questoes, errouTudo);
      estado = responderDiagnostico(estado, "6");
      estado = responderDiagnostico(estado, "8");
      expect(estado.concluidas[0]).toMatchObject({ causaRaiz: "Potenciação", confianca: "media" });
      const chute = responderDiagnostico(adicionarQuestao(estadoVazio(), questoes[0], errouTudo, 60_000), "1", 300);
      expect(chute.concluidas[0].confianca).toBe("baixa");
    });

    it("B3: erro típico aponta a hipótese e começa pela pergunta certa", () => {
      const estado = iniciar("5"); // "5" = erro típico de Operações Básicas
      expect(estado.pendentes[0].hipoteseInicial).toBe("Operações Básicas");
      expect(perguntaAtual(estado)).toBe("Quanto é 2 × 2 × 2?");
    });

    it("B4: acertar o mesmo conteúdo em outra questão reduz a confiança", () => {
      let estado = iniciar("7");
      estado = responderDiagnostico(estado, "6", 5000);
      estado = responderDiagnostico(estado, "6", 5000);
      estado = responderDiagnostico(estado, "8", 5000);
      const outra: EstruturaQuestao = {
        enunciado: "Quanto é 5²?",
        camposValidacao: [{ id: "pot", label: "Potência", tipo: "numero", respostaCorreta: "25" }],
        mapeamentoDeErros: [{ id: "pot", erroProvavel: "Potenciação" }],
      };
      const final = consolidarComProva(estado, [comConfirmacao, outra], { lado: "7", area: "1", pot: "25" });
      expect(final.concluidas[0].confianca).toBe("media");
    });

    it("B5: o limite de chute se ajusta ao ritmo do aluno", () => {
      let estado = estadoVazio();
      for (const tempo of [900, 1000, 1100]) {
        estado = responderDiagnostico({ ...estado, pendentes: iniciar("7").pendentes }, "8", tempo);
      }
      // aluno rápido: 1000ms não é mais suspeito para ele
      const rapido = responderDiagnostico({ ...estado, pendentes: iniciar("7").pendentes }, "1", 1000);
      expect(rapido.pendentes[0]?.aguardandoConfirmacao).toBe(true);
    });
  });

  describe("busca ativa por evidência forte", () => {
    const comConfirmacao: EstruturaQuestao = {
      ...questoes[0],
      mapeamentoDeErros: [
        {
          id: "lado",
          erroProvavel: "Potenciação",
          diagnostico: {
            hipotese: "Potenciação",
            pergunta: "Quanto é 2³?",
            respostaCorreta: "8",
            confirmacao: { pergunta: "Quanto é 3²?", respostaCorreta: "9" },
          },
        },
        questoes[0].mapeamentoDeErros[1],
      ],
    };
    const segunda: EstruturaQuestao = {
      enunciado: "Quanto é 10% de 50?",
      camposValidacao: [{ id: "pct", label: "Resultado", tipo: "numero", respostaCorreta: "5" }],
      mapeamentoDeErros: [{ id: "pct", erroProvavel: "Porcentagem" }],
    };

    it("chute é retestado depois da próxima questão, sem a suspeita", () => {
      let estado = adicionarQuestao(estadoVazio(), comConfirmacao, errouTudo, 60_000);
      estado = responderDiagnostico(estado, "1", 300); // rápido demais: chute
      expect(estado.concluidas[0].causaRaiz).toBe(CAUSA_CHUTE);
      expect(perguntaAtual(estado)).toBeNull(); // não volta logo em seguida
      estado = adicionarQuestao(estado, segunda, { pct: "5" }, 30_000);
      expect(perguntaAtual(estado)).toBe("Quanto é 2³?"); // volta mais adiante
      estado = responderDiagnostico(estado, "6", 5000);
      estado = responderDiagnostico(estado, "6", 5000);
      expect(conclusoesPorCampo(estado).get("lado")).toMatchObject({ causaRaiz: "Potenciação", confianca: "alta" });
      expect(estado.concluidas).toHaveLength(1); // a nova conclusão substitui o chute
    });

    it("repescagem no fim faz a confirmação que ficou sem uso", () => {
      // média: confirmou com uma evidência porque o nó só ganhou confirmação depois
      let estado = iniciarDiagnostico([questoes[0]], errouTudo);
      estado = responderDiagnostico(estado, "6");
      estado = responderDiagnostico(estado, "8");
      estado = {
        ...estado,
        concluidas: estado.concluidas.map((c) => ({ ...c, noFinal: comConfirmacao.mapeamentoDeErros[0].diagnostico })),
      };
      estado = iniciarRepescagem(estado);
      expect(perguntaAtual(estado)).toBe("Quanto é 3²?");
      expect(responderDiagnostico(estado, "6").concluidas[0].confianca).toBe("alta");
      expect(responderDiagnostico(estado, "9").concluidas[0].causaRaiz).not.toBe("Potenciação");
      expect(iniciarRepescagem(responderDiagnostico(estado, "6")).pendentes).toHaveLength(0); // roda uma vez
    });

    it("respeita o limite de reinvestigações por prova", () => {
      let estado: EstadoDiagnostico = { ...estadoVazio(), extrasUsados: MAX_REINVESTIGACOES_POR_PROVA };
      estado = adicionarQuestao(estado, comConfirmacao, errouTudo, 60_000);
      estado = responderDiagnostico(estado, "1", 300);
      expect(estado.adiadas).toHaveLength(0);
    });
  });

  it("relatório: só alta confirma, média vira suspeita, baixa some", () => {
    const r = classificarLacunas(
      [
        { causa: "Potenciação", confianca: "alta" },
        { causa: "Porcentagem", confianca: "media" },
        { causa: "Regra de Três", confianca: "baixa" },
        { causa: "Perímetro", confianca: null },
        { causa: "Perímetro", confianca: null }, // prova antiga: regra de 2 erros
        { causa: "Volume de Sólidos", confianca: null },
      ],
      2
    );
    expect(r.confirmadas.sort()).toEqual(["Perímetro", "Potenciação"]);
    expect(r.suspeitas).toEqual(["Porcentagem"]);
  });
});
