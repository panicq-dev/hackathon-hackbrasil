import { describe, expect, it, vi } from "vitest";
import {
  calcularConta,
  formatarGabarito,
  montarPedidoLote,
  motivoQuestaoInvalida,
  sortearContextos,
  validarLoteQuestoes,
} from "./promptQuestoes";

vi.spyOn(console, "warn").mockImplementation(() => {});
vi.spyOn(console, "info").mockImplementation(() => {});

const completa = (enunciado: string) => ({
  enunciado,
  camposValidacao: [{ id: "x1", label: "Valor de x₁", tipo: "numero", respostaCorreta: "4" }],
  mapeamentoDeErros: [{ id: "x1", erroProvavel: "Fórmula de Bhaskara" }],
});

describe("validarLoteQuestoes", () => {
  it("uma questão incompleta não derruba as outras do lote", () => {
    const semMapa = { enunciado: "Q2", camposValidacao: [{ id: "a", label: "A", tipo: "numero", respostaCorreta: "1" }] };
    const semCampos = { enunciado: "Q3", camposValidacao: [], mapeamentoDeErros: [] };

    const lote = validarLoteQuestoes({ questoes: [completa("Q1"), semMapa, semCampos] });

    expect(lote?.map((q) => q.enunciado)).toEqual(["Q1"]);
  });

  it("pede de novo à IA só quando nenhuma questão serve", () => {
    expect(validarLoteQuestoes({ questoes: [{ enunciado: "" }] })).toBeNull();
    expect(validarLoteQuestoes({ questoes: [] })).toBeNull();
    expect(validarLoteQuestoes({ avaliacao: [] })).toBeNull();
    expect(validarLoteQuestoes(null)).toBeNull();
  });

  it("aproveita o mapeamento que a IA pôs dentro de cada campo", () => {
    const aninhado = {
      enunciado: "Q1",
      camposValidacao: [
        {
          id: "delta", label: "Δ", tipo: "numero", respostaCorreta: "121",
          erroProvavel: "Cálculo de Discriminante",
          errosComuns: [{ valor: "37", causa: "Potenciação" }],
          diagnostico: { hipotese: "Cálculo de Discriminante", pergunta: "Δ de x² + 2x − 3 = 0?", respostaCorreta: "16" },
        },
      ],
    };

    const [q] = validarLoteQuestoes({ questoes: [aninhado] }) ?? [];

    expect(q.mapeamentoDeErros).toEqual([
      {
        id: "delta",
        erroProvavel: "Cálculo de Discriminante",
        errosComuns: [{ valor: "37", causa: "Potenciação" }],
        diagnostico: { hipotese: "Cálculo de Discriminante", pergunta: "Δ de x² + 2x − 3 = 0?", respostaCorreta: "16" },
      },
    ]);
  });

  it("aceita a resposta no formato compacto, como a IA está devolvendo", () => {
    const compacto = {
      q: [{
        enun: "Um terreno retangular tem 10 m² de área e o comprimento mede 3 m a mais que a largura.",
        campos: [
          {
            rot: "Largura do terreno (m)", resp: "2", conta: "(-3+√(3^2-4*1*(-10)))/(2*1)", erro: "Fórmula de Bhaskara",
            comuns: [["5", "Interpretação de Enunciado"]],
            diag: { perg: "Quanto é 3² − 4·1·(−10)?", resp: "49", conf: ["Quanto é 5² − 4·1·6?", "1"], se: { hip: "Potenciação", perg: "Quanto é 7²?", resp: "49", conf: ["Quanto é 5²?", "25"] } },
          },
          { rot: "Comprimento do terreno (m)", resp: "5", conta: "2+3", erro: "Operações Básicas" },
        ],
      }],
    };

    const [q] = validarLoteQuestoes(compacto, 3) ?? [];

    expect(q.id).toBe("q4");
    expect(q.camposValidacao[0]).toEqual({ id: "q4c1", label: "Largura do terreno (m)", tipo: "numero", respostaCorreta: "2" });
    expect(q.mapeamentoDeErros[0]).toMatchObject({
      erroProvavel: "Fórmula de Bhaskara",
      diagnostico: { hipotese: "Fórmula de Bhaskara", confirmacao: { respostaCorreta: "1" }, seErrar: { hipotese: "Potenciação" } },
    });
  });

  it("explica por que uma questão foi recusada", () => {
    expect(motivoQuestaoInvalida(completa("Q"))).toBeNull();
    expect(motivoQuestaoInvalida("texto")).toBe("não é um objeto");
    expect(motivoQuestaoInvalida({ enunciado: " " })).toBe("sem enunciado");
    expect(motivoQuestaoInvalida({ enunciado: "Q", camposValidacao: [] })).toBe("sem camposValidacao");
    expect(motivoQuestaoInvalida({ enunciado: "Q", camposValidacao: [{}] })).toBe("sem mapeamentoDeErros");
  });
});

describe("contextos das questões", () => {
  const contextosDe = (pedido: string) => [...pedido.matchAll(/Questão \d+: (.+)/g)].map((r) => r[1]);

  it("cada avaliação sorteia sua própria ordem, sem repetir contexto dentro da prova", () => {
    let semente = 1;
    const aleatorio = () => ((semente = (semente * 16807) % 2147483647) - 1) / 2147483646;
    const ordens = Array.from({ length: 5 }, () => sortearContextos(aleatorio));

    for (const ordem of ordens) {
      expect(new Set(ordem).size).toBe(ordem.length); // é a mesma lista, só reordenada
      expect([...ordem].sort()).toEqual([...sortearContextos(() => 0)].sort());
    }
    // a questão 1 não cai sempre no mesmo contexto
    expect(new Set(ordens.map((o) => o[0])).size).toBeGreaterThan(1);
  });

  it("os lotes da mesma prova seguem a ordem sorteada, sem repetir situação", () => {
    const ordem = sortearContextos();
    const pedidos = [0, 3, 6, 9].map((inicio) => montarPedidoLote("Equação de 2º grau", "", inicio === 9 ? 1 : 3, inicio, ordem));
    const usados = pedidos.flatMap(contextosDe);

    expect(usados).toEqual(ordem.slice(0, 10));
    expect(new Set(usados).size).toBe(10);
  });
});

describe("gabarito calculado pela conta", () => {
  const questao = (campos: unknown[]) => ({ q: [{ enun: "Situação da questão.", campos }] });
  const campo = (rot: string, resp: string, conta?: string, comuns?: unknown[]) =>
    ({ rot, resp, erro: "Fórmula de Bhaskara", ...(conta === undefined ? {} : { conta }), ...(comuns ? { comuns } : {}) });

  it("o gabarito vem da conta, não do número que a IA escreveu", () => {
    // x² − 7x + 12 = 0 tem raízes 3 e 4; a IA escreveu 6 (erro real de uma avaliação gerada)
    const [q] = validarLoteQuestoes(questao([
      campo("Maior número de unidades (mil)", "6", "(7+√(7^2-4*1*12))/(2*1)", [["4", "Potenciação"], ["7", "Regra de Sinais"]]),
      campo("Menor número de unidades (mil)", "3", "(7-√(7^2-4*1*12))/(2*1)"),
    ])) ?? [];

    expect(q.camposValidacao.map((c) => c.respostaCorreta)).toEqual(["4", "3"]);
    // "4" era um erro comum, mas é a resposta certa: sai da lista, senão o acerto viraria diagnóstico de erro
    expect(q.mapeamentoDeErros[0].errosComuns).toEqual([{ valor: "7", causa: "Regra de Sinais" }]);
  });

  it("campo sem conta calculável sai, e a questão com menos de 2 campos é descartada", () => {
    const umCampoBom = questao([
      campo("Área do piso (m²)", "51", "8.5*6"),
      campo("Número de pacotes", "6"), // sem conta
      campo("Custo total (R$)", "?", "custo*2"), // conta com letras
    ]);
    expect(validarLoteQuestoes(umCampoBom)).toBeNull();

    const [q] = validarLoteQuestoes(questao([
      campo("Área do piso (m²)", "51", "8.5*6"),
      campo("Número de azulejos", "204", "51/0.25"),
      campo("Número de pacotes", "6"),
    ])) ?? [];
    expect(q.camposValidacao.map((c) => c.label)).toEqual(["Área do piso (m²)", "Número de azulejos"]);
    expect(q.mapeamentoDeErros.map((m) => m.id)).toEqual(q.camposValidacao.map((c) => c.id));
  });

  it("resultado não exato é arredondado para 2 casas e o rótulo avisa o aluno", () => {
    const [q] = validarLoteQuestoes(questao([
      campo("Valor de cada parcela (R$)", "333,33", "1000/3"),
      campo("Total pago (R$)", "1000", "1000"),
    ])) ?? [];

    expect(q.camposValidacao[0]).toMatchObject({ label: "Valor de cada parcela (R$) (com 2 casas decimais)", respostaCorreta: "333,33" });
    expect(q.camposValidacao[1]).toMatchObject({ label: "Total pago (R$)", respostaCorreta: "1000" });
  });

  it("lê as grafias de conta que a IA costuma usar", () => {
    expect(calcularConta("sqrt(16)+2**3")).toBe(12);
    expect(calcularConta("3·2 − 1")).toBe(5);
    expect(calcularConta("(-5+√(5^2-4*2*(-12)))/(2*2)")).toBe(1.5);
    expect(calcularConta("x+1")).toBeNull();
    expect(calcularConta("")).toBeNull();
  });

  it("formata o gabarito como o aluno digita", () => {
    expect(formatarGabarito(3.5)).toEqual({ resposta: "3,5", arredondado: false });
    expect(formatarGabarito(-0)).toEqual({ resposta: "0", arredondado: false });
    expect(formatarGabarito(0.1 + 0.2)).toEqual({ resposta: "0,3", arredondado: false });
    expect(formatarGabarito(12316.2147)).toEqual({ resposta: "12316,21", arredondado: true });
  });
});
