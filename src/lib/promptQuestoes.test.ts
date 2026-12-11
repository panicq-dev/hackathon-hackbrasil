import { describe, expect, it, vi } from "vitest";
import { criteriosDoConteudo, SEM_CRITERIO } from "./conferenciaQuestoes";
import {
  aplicarMolde,
  calcularConta,
  formatarEquacao,
  formatarGabarito,
  montarPedidoLote,
  motivoQuestaoInvalida,
  PROMPT_SISTEMA_QUESTOES,
  sortearContextos,
  sortearMoldes,
  validarLoteQuestoes,
} from "./promptQuestoes";

vi.spyOn(console, "warn").mockImplementation(() => {});
vi.spyOn(console, "info").mockImplementation(() => {});

// x² − 7x + 12 = 0 (raízes 3 e 4), no formato completo, com a conta de cada campo
const completa = (enunciado: string) => ({
  enunciado,
  camposValidacao: [
    { id: "x1", label: "Maior número de unidades (mil)", tipo: "numero", respostaCorreta: "4", conta: "(7+√(7^2-4*1*12))/(2*1)" },
    { id: "x2", label: "Menor número de unidades (mil)", tipo: "numero", respostaCorreta: "3", conta: "(7-√(7^2-4*1*12))/(2*1)" },
    { id: "x3", label: "Diferença entre as produções (mil)", tipo: "numero", respostaCorreta: "1", conta: "#1-#2" },
  ],
  mapeamentoDeErros: [
    { id: "x1", erroProvavel: "Fórmula de Bhaskara" },
    { id: "x2", erroProvavel: "Fórmula de Bhaskara" },
    { id: "x3", erroProvavel: "Operações Básicas" },
  ],
});
const ENUNCIADO = "A produção (em milhares de unidades) que dá lucro zero satisfaz x² − 7x + 12 = 0.";

describe("validarLoteQuestoes", () => {
  it("uma questão incompleta não derruba as outras do lote", () => {
    const semMapa = { enunciado: "Q2", camposValidacao: [{ id: "a", label: "A", tipo: "numero", respostaCorreta: "1" }] };
    const semCampos = { enunciado: "Q3", camposValidacao: [], mapeamentoDeErros: [] };

    const lote = validarLoteQuestoes({ questoes: [completa(ENUNCIADO), semMapa, semCampos] });

    expect(lote?.aprovadas.map((q) => q.enunciado)).toEqual([ENUNCIADO]);
    expect(lote?.recusadas.map((r) => [r.numero, r.tipo])).toEqual([[2, "estrutura"], [3, "estrutura"]]);
  });

  it("pede de novo à IA só quando nenhuma questão tem estrutura", () => {
    expect(validarLoteQuestoes({ questoes: [{ enunciado: "" }] })).toBeNull();
    expect(validarLoteQuestoes({ questoes: [] })).toBeNull();
    expect(validarLoteQuestoes({ avaliacao: [] })).toBeNull();
    expect(validarLoteQuestoes(null)).toBeNull();
  });

  it("questão bem formada mas reprovada NÃO faz pedir o lote de novo: a reposição é da geração", () => {
    const errada = completa(ENUNCIADO);
    errada.camposValidacao[2].conta = "13-#2"; // 13 não está no enunciado
    expect(validarLoteQuestoes({ questoes: [errada] })).toMatchObject({
      aprovadas: [],
      recusadas: [{ numero: 1, tipo: "numero-fora", motivo: "a conta da etapa 3 usa 13, que não está no enunciado nem é resultado de etapa anterior" }],
      notas: [],
    });
  });

  it("aproveita o mapeamento que a IA pôs dentro de cada campo", () => {
    const aninhado = {
      enunciado: "Para x² + 7x − 30 = 0, calcule o discriminante e a raiz positiva.",
      camposValidacao: [
        {
          id: "delta", label: "Discriminante (Δ) da equação", tipo: "numero", respostaCorreta: "169", conta: "7^2-4*1*(-30)",
          erroProvavel: "Cálculo de Discriminante",
          errosComuns: [{ valor: "-71", causa: "Regra de Sinais" }],
          diagnostico: { hipotese: "Cálculo de Discriminante", pergunta: "Δ de x² + 2x − 3 = 0?", respostaCorreta: "16" },
        },
        { id: "raiz", label: "Raiz positiva", tipo: "numero", respostaCorreta: "3", conta: "(-7+√#1)/(2*1)", erroProvavel: "Fórmula de Bhaskara" },
        { id: "dobro", label: "Dobro da raiz positiva", tipo: "numero", respostaCorreta: "6", conta: "2*#2", erroProvavel: "Operações Básicas" },
      ],
    };

    const [q] = validarLoteQuestoes({ questoes: [aninhado] })?.aprovadas ?? [];

    expect(q.mapeamentoDeErros[0]).toEqual({
      id: "delta",
      erroProvavel: "Cálculo de Discriminante",
      errosComuns: [{ valor: "-71", causa: "Regra de Sinais" }],
      diagnostico: { hipotese: "Cálculo de Discriminante", pergunta: "Δ de x² + 2x − 3 = 0?", respostaCorreta: "16" },
    });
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
          { rot: "Comprimento do terreno (m)", resp: "5", conta: "#1+3", erro: "Operações Básicas" },
          { rot: "Perímetro do terreno (m)", resp: "14", conta: "2*(#1+#2)", erro: "Perímetro" },
        ],
      }],
    };

    const [q] = validarLoteQuestoes(compacto, 3)?.aprovadas ?? [];

    expect(q.id).toBe("q4");
    expect(q.camposValidacao[0]).toEqual({ id: "q4c1", label: "Largura do terreno (m)", tipo: "numero", respostaCorreta: "2" });
    expect(q.mapeamentoDeErros[0]).toMatchObject({
      erroProvavel: "Fórmula de Bhaskara",
      diagnostico: { hipotese: "Fórmula de Bhaskara", confirmacao: { respostaCorreta: "1" }, seErrar: { hipotese: "Potenciação" } },
    });
  });

  it("confere o conteúdo pedido quando recebe os critérios", () => {
    const porcentagem = {
      q: [{
        enun: "Uma loja anuncia um produto de R$ 300,00 com 15% de desconto.",
        campos: [
          { rot: "Valor do desconto (R$)", resp: "45", conta: "300*0.15", erro: "Porcentagem" },
          { rot: "Preço final (R$)", resp: "255", conta: "300-#1", erro: "Porcentagem" },
          { rot: "Preço de 2 unidades com desconto (R$)", resp: "510", conta: "2*#2", erro: "Operações Básicas" },
        ],
      }],
    };
    expect(validarLoteQuestoes(porcentagem, 0, criteriosDoConteudo("Porcentagem"))?.aprovadas).toHaveLength(1);
    expect(validarLoteQuestoes(porcentagem, 0, criteriosDoConteudo("Equação do 2º grau"))?.recusadas[0].tipo).toBe("conteudo");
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

  it("há contexto distinto para a prova máxima com a folga de reposição (20 + 20%)", () => {
    expect(sortearContextos().length).toBeGreaterThanOrEqual(24);
  });

  it("na reposição, o pedido diz à IA por que as outras questões foram descartadas", () => {
    const pedido = montarPedidoLote("Equação de 2º grau", "", 2, 13, sortearContextos(), ["questão fora do conteúdo pedido"]);
    expect(pedido).toContain("foram descartadas por:\n- questão fora do conteúdo pedido");
    expect(contextosDe(pedido)).toHaveLength(2); // o aviso não vira contexto
  });
});

describe("o prompt cobra as regras que a conferência confere", () => {
  it("o estilo da main (situação rica, 3 ou 4 etapas) com as regras que a conferência confere", () => {
    expect(PROMPT_SISTEMA_QUESTOES).toContain("alto nível de contextualização"); // a voz da main
    expect(PROMPT_SISTEMA_QUESTOES).toContain("A MATEMÁTICA NASCE DA SITUAÇÃO");
    expect(PROMPT_SISTEMA_QUESTOES).toContain("3 ou 4 etapas");
    expect(PROMPT_SISTEMA_QUESTOES).toContain("NUNCA o conteúdo");
    expect(PROMPT_SISTEMA_QUESTOES).toContain("#1, #2");
    expect(PROMPT_SISTEMA_QUESTOES).toContain("RESPOSTA ÚNICA E ESCONDIDA");
    expect(PROMPT_SISTEMA_QUESTOES).toContain("COERÊNCIA");
    // o exemplo "Δ e raiz positiva" foi copiado em todas as questões da 2ª geração
    expect(PROMPT_SISTEMA_QUESTOES).not.toContain("raiz positiva)");
    // a lista que mandava variar para porcentagem, regra de três etc. tirava questões do conteúdo
    expect(PROMPT_SISTEMA_QUESTOES).not.toContain("Varie o estilo entre as questões");
  });

  it("equação do 2º grau: o código escolhe uma equação diferente para cada questão, com uma raiz positiva só", () => {
    const moldes = sortearMoldes();
    expect(moldes.length).toBeGreaterThanOrEqual(40);
    expect(new Set(moldes.map((m) => m.equacao)).size).toBe(moldes.length);
    for (const m of moldes) {
      expect(m.positiva).toBeGreaterThan(1);
      expect(m.negativa).toBeLessThan(-1);
      expect(m.a * m.positiva ** 2 + m.b * m.positiva + m.c).toBe(0); // as duas são raízes mesmo
      expect(m.a * m.negativa ** 2 + m.b * m.negativa + m.c).toBe(0);
      expect(m.delta).toBe(m.b ** 2 - 4 * m.a * m.c);
      expect([m.a, Math.abs(m.b), Math.abs(m.c)]).not.toContain(m.positiva); // a resposta não aparece no enunciado
    }
    expect(moldes.some((m) => m.a === 2)).toBe(true);
    // nem a mesma conta disfarçada: Δ e raiz repetidos dariam o mesmo gabarito em duas questões
    expect(new Set(moldes.map((m) => `${m.delta}|${m.positiva}`)).size).toBe(moldes.length);
  });

  it("escreve a equação como no caderno", () => {
    expect(formatarEquacao(1, -5, -14)).toBe("x² − 5x − 14 = 0");
    expect(formatarEquacao(2, 1, -6)).toBe("2x² + x − 6 = 0");
    expect(formatarEquacao(1, -1, -12)).toBe("x² − x − 12 = 0");
  });

  it("o pedido leva a equação de cada questão", () => {
    const [m1, m2] = sortearMoldes();
    const pedido = montarPedidoLote("Equação do 2º grau", "", 2, 0, sortearContextos(), [], [m1, m2]);
    expect(pedido).toContain(`— equação ${m1.equacao} (raízes ${m1.positiva} e ${m1.negativa})`);
    expect(pedido).toContain(`— equação ${m2.equacao} (raízes ${m2.positiva} e ${m2.negativa})`);
  });
});

describe("gabarito calculado pela conta", () => {
  const questao = (campos: unknown[], enun = "Situação da questão.") => ({ q: [{ enun, campos }] });
  const campo = (rot: string, resp: string, conta?: string, comuns?: unknown[]) =>
    ({ rot, resp, erro: "Fórmula de Bhaskara", ...(conta === undefined ? {} : { conta }), ...(comuns ? { comuns } : {}) });

  it("resposta escrita pela IA diferente da conta: vale a conta, e a nota vai para o revisor confirmar", () => {
    // x² − 7x + 12 = 0 tem raízes 3 e 4; a IA escreveu 6 (erro real de uma avaliação gerada)
    const lote = validarLoteQuestoes(questao([
      campo("Maior número de unidades (mil)", "6", "(7+√(7^2-4*1*12))/(2*1)"),
      campo("Menor número de unidades (mil)", "3", "(7-√(7^2-4*1*12))/(2*1)"),
      campo("Diferença entre as produções (mil)", "1", "#1-#2"),
    ], ENUNCIADO));
    expect(lote?.aprovadas[0].camposValidacao.map((c) => c.respostaCorreta)).toEqual(["4", "3", "1"]);
    expect(lote?.notas).toEqual([{ numero: 1, nota: "a IA escreveu 6 na etapa 1, mas a conta dá 4: vale a conta, se o revisor chegar a ela" }]);
  });

  it("conta sem número válido ou faltando derruba a questão inteira, não só o campo", () => {
    const lote = validarLoteQuestoes(questao([
      campo("Largura (m)", "4", "(7+√(7^2-4*1*12))/(2*1)"),
      campo("Número de pacotes", "6"), // sem conta
    ], ENUNCIADO));
    expect(lote?.recusadas[0]).toMatchObject({ tipo: "conta" });
  });

  it("resultado não exato é arredondado para 2 casas e o rótulo avisa o aluno", () => {
    const [q] = validarLoteQuestoes(questao([
      campo("Valor de cada parcela (R$)", "333,33", "1000/3"),
      campo("Total pago (R$)", "1000", "1000"),
      campo("Total pago em 2 compras iguais (R$)", "2000", "2*#2"),
    ]))?.aprovadas ?? [];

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

describe("equação escolhida pelo código", () => {
  // x² − 5x − 14 = 0: raízes 7 e −2, Δ = 81
  // montada na mão: no sorteio, o par (7, −2) às vezes ganha a = 2 e vira 2x² − 10x − 28 = 0
  const molde = { a: 1, b: -5, c: -14, positiva: 7, negativa: -2, delta: 81, equacao: formatarEquacao(1, -5, -14) };
  const enun = "Um jardim retangular tem largura x e comprimento 5 m menor que ela, e a área de 14 m² leva à equação x² − 5x − 14 = 0. A raiz negativa não serve como medida. O jardineiro vai cercar o jardim.";
  const questao = (enunciado: string, delta: string, contaDelta: string) => ({
    q: [{
      enun: enunciado,
      campos: [
        { rot: "Δ", resp: delta, conta: contaDelta, erro: "Cálculo de Discriminante" },
        { rot: "Largura do jardim (m)", resp: "7", conta: "x", erro: "Fórmula de Bhaskara" },
        { rot: "Tela para cercar o jardim (m)", resp: "18", conta: "2*(#2+(#2-5))", erro: "Perímetro" },
      ],
    }],
  });

  it("o Δ e a raiz vêm do código: o b² que a IA escreveu no lugar do Δ não importa", () => {
    const lote = validarLoteQuestoes(questao(enun, "25", "5^2"), 0, criteriosDoConteudo("Equação do 2º grau"), [molde]);
    const [q] = lote?.aprovadas ?? [];
    expect(q.camposValidacao.map((c) => [c.label, c.respostaCorreta])).toEqual([
      ["Discriminante (Δ) da equação", "81"],
      ["Largura do jardim (m)", "7"],
      ["Tela para cercar o jardim (m)", "18"],
    ]);
    expect(lote?.notas).toEqual([]);
  });

  it("enunciado com outra equação é recusado: os coeficientes pedidos têm de estar no texto", () => {
    const outra = "Um jardim retangular tem largura x e comprimento 3 m menor que ela, e a área de 10 m² leva à equação x² − 3x − 10 = 0. O jardineiro vai cercar o jardim.";
    const lote = validarLoteQuestoes(questao(outra, "81", "81"), 0, criteriosDoConteudo("Equação do 2º grau"), [molde]);
    expect(lote?.recusadas[0]).toMatchObject({ tipo: "numero-fora" });
    expect(lote?.recusadas[0].motivo).toBe("a conta da etapa 1 usa 5, que não está no enunciado nem é resultado de etapa anterior");
    expect(lote?.recusadas[0].resumo).toContain("Discriminante (Δ) da equação = 81 [(-5)^2-4*1*(-14)]");
  });

  it("aplicarMolde só mexe nas etapas 1 e 2", () => {
    const q = { enunciado: "E", camposValidacao: [{ id: "a" }, { id: "b" }, { id: "c", conta: "#2+1" }], mapeamentoDeErros: [] };
    expect(aplicarMolde(q, molde)).toMatchObject({
      camposValidacao: [
        { id: "a", conta: "(-5)^2-4*1*(-14)", respostaCorreta: "81" },
        { id: "b", conta: "(-(-5)+√#1)/(2*1)", respostaCorreta: "7" },
        { id: "c", conta: "#2+1" },
      ],
    });
  });
});

describe("formato pedido à IA", () => {
  it("o exemplo do formato mostra 3 etapas, não 1 (a IA copia a forma do exemplo)", () => {
    expect(PROMPT_SISTEMA_QUESTOES).toContain('"campos":[ETAPA_1,ETAPA_2,ETAPA_3]');
    expect(PROMPT_SISTEMA_QUESTOES).toContain("com 3 ou 4 etapas em TODA questão");
    expect(PROMPT_SISTEMA_QUESTOES).toContain("Escreva SEMPRE as 3 etapas no JSON");
  });
});

describe("função afim (casos do log de 10/12)", () => {
  const afim = criteriosDoConteudo("Função Afim");
  const questao = (enun: string, campos: [string, string, string][]) => ({
    q: [{ enun, campos: campos.map(([rot, conta, erro]) => ({ rot, resp: "0", conta, erro })) }],
  });

  it("taxa em dólar por kg não é \"500 kg\" em toneladas (antes: \"já está no enunciado, em outra unidade\")", () => {
    const lote = validarLoteQuestoes(questao(
      "Uma transportadora cobra um valor que varia linearmente com o peso da carga: 150 dólares por 200 kg e 300 dólares por 500 kg. Quanto custa transportar 350 kg?",
      [["Coeficiente angular a (dólares por kg)", "(300-150)/(500-200)", "Função Afim"], ["Coeficiente linear b (dólares)", "150-#1*200", "Função Afim"], ["Custo para 350 kg (dólares)", "#1*350+#2", "Função Afim"]],
    ), 0, afim);
    expect(lote?.recusadas).toEqual([]);
    expect(lote?.aprovadas[0].camposValidacao.map((c) => c.respostaCorreta)).toEqual(["0,5", "50", "225"]);
  });

  it("a diferença de dois dados já feita (9 − 5 = 4, 300 − 100 = 200) vale como número do enunciado", () => {
    const lote = validarLoteQuestoes(questao(
      "Uma loja dá desconto que cresce linearmente com o valor da compra: 5% em compras de R$ 100 e 9% em compras de R$ 300. Qual o desconto numa compra de R$ 500?",
      [["Coeficiente angular (% por real)", "4/200", "Função Afim"], ["Coeficiente linear (%)", "5-#1*100", "Função Afim"], ["Desconto para R$ 500 (%)", "#1*500+#2", "Função Afim"]],
    ), 0, afim);
    expect(lote?.recusadas).toEqual([]);
    expect(lote?.aprovadas[0].camposValidacao.map((c) => c.respostaCorreta)).toEqual(["0,02", "3", "13"]);
  });

  it("número inventado continua recusado", () => {
    const lote = validarLoteQuestoes(questao(
      "Uma loja dá desconto que cresce linearmente com o valor da compra: 5% em compras de R$ 100 e 9% em compras de R$ 300. Qual o desconto numa compra de R$ 500?",
      [["Coeficiente angular (% por real)", "4/250", "Função Afim"], ["Coeficiente linear (%)", "5-#1*100", "Função Afim"], ["Desconto para R$ 500 (%)", "#1*500+#2", "Função Afim"]],
    ), 0, afim);
    expect(lote?.recusadas[0]).toMatchObject({ tipo: "numero-fora" });
  });

  it("massa em outra unidade continua recusada (1,75 kg → 1750 g)", () => {
    const lote = validarLoteQuestoes(questao(
      "Um saco tem 1,75 kg de farinha e uma receita usa 250 g. Quantos gramas há no saco e quantas receitas dá para fazer? Sobra farinha?",
      [["Farinha no saco (g)", "1.75*1000", "Conversão de Unidades"], ["Receitas completas", "#1/250", "Divisão"], ["Sobra (g)", "#1-#2*250", "Operações Básicas"]],
    ), 0, SEM_CRITERIO);
    expect(lote?.recusadas[0]).toMatchObject({ tipo: "revelada" });
  });

  it("o pedido diz qual \"erro\" conta como o conteúdo (a IA marcava tudo como Operações Básicas)", () => {
    const pedido = montarPedidoLote("Função Afim", "", 6, 0, sortearContextos(), [], undefined, afim);
    expect(pedido).toContain('EM TODA QUESTÃO, pelo menos uma etapa tem "erro" igual a "Função Afim"');
    expect(montarPedidoLote("Função Afim", "", 6, 0)).not.toContain("EM TODA QUESTÃO");
  });
});
