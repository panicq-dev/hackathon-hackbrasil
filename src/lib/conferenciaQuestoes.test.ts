import { describe, expect, it, vi } from "vitest";
import {
  AVALIACAO_REAL,
  CONTEUDO_AVALIACAO_REAL,
  QUESTOES_BOAS,
  SEGUNDA_AVALIACAO,
  questaoDoTerreno,
  type QuestaoCompacta,
} from "./__fixtures__/avaliacaoPerfTokens";
import {
  calcularConta,
  conferirQuestao,
  conferirQuestaoSemConta,
  criteriosDoConteudo,
  formatarGabarito,
  lerNumero,
  numerosDoTexto,
  respostaConferidaDaPergunta,
  resultadoDaPerguntaDeConta,
} from "./conferenciaQuestoes";
import { sanitizarNoDiagnostico } from "./diagnosticoAdaptativo";
import { expandirLoteCompacto } from "./formatoCompacto";
import type { EstruturaQuestao } from "@/src/types";

vi.spyOn(console, "info").mockImplementation(() => {});

const criterios2Grau = criteriosDoConteudo(CONTEUDO_AVALIACAO_REAL);
const expandir = (q: QuestaoCompacta | Record<string, unknown>) =>
  (expandirLoteCompacto({ q: [q] }) as { questoes: unknown[] }).questoes[0];
const conferir = (q: QuestaoCompacta, criterios = criterios2Grau) => {
  const campos = q.campos.map((c) => (c === etapaExtra ? { ...c, resp: String((calcularConta(q.campos[0].conta) ?? 0) + 1).replace(".", ",") } : c));
  return conferirQuestao(expandir({ ...q, campos }), criterios);
};

const campo = (rot: string, resp: string, conta: string, erro = "Fórmula de Bhaskara") => ({ rot, resp, conta, erro });
// as questões dos testes ganham uma 3ª etapa que só soma 1 ao resultado da 1ª (o mínimo agora é 3 etapas)
const etapaExtra = campo("Etapa de apoio", "", "#1+1", "Operações Básicas");
const questao = (enun: string, campos: QuestaoCompacta["campos"], completar = true): QuestaoCompacta => ({
  enun,
  campos: completar && campos.length < 3 ? [...campos, etapaExtra] : campos,
});

describe("avaliação real gerada pela branch perf/tokens", () => {
  const comDefeitoQueOCodigoPega = AVALIACAO_REAL.filter((c) => c.defeito && !c.defeito.startsWith("dados contraditórios"));

  it.each(comDefeitoQueOCodigoPega.map((c) => [c.defeito, c.questao] as const))("recusa: %s", (_defeito, q) => {
    const resultado = conferir(q);
    expect(resultado.ok).toBe(false);
  });

  it("cada recusa diz o motivo certo", () => {
    const motivos = AVALIACAO_REAL.map(({ questao: q }) => {
      const r = conferir(q);
      return r.ok ? "ok" : r.tipo;
    });
    expect(motivos).toEqual([
      "ambigua", // p² − 10p + 21 = 0: 3 e 7 servem (e 1750 g ainda era o 1,75 kg do enunciado)
      "ambigua", // V² − 14V + 48 = 0: 6 e 8 servem (e o total é menor que só o papel)
      "ambigua", // P² − 9P + 20 = 0: 4 e 5 servem (e o "faltante" usava o preço errado)
      "conteudo", // regra de três e porcentagem
      "conteudo", // equação de 1º grau
      "conteudo", // sistema de 1º grau
      "conteudo", // vértice: nenhuma equação do 2º grau é resolvida
      "arredondamento", // a etapa 2 recalcula com 8,28 arredondado
      "ok",
    ]);
  });

  it("a questão sem defeito sai com o gabarito calculado e sem a conta", () => {
    const r = conferir(AVALIACAO_REAL[8].questao);
    if (!r.ok) throw new Error(r.motivo);
    expect(r.questao.camposValidacao.map((c) => c.respostaCorreta)).toEqual(["196", "4", "-3"]);
    expect(r.questao.camposValidacao.every((c) => !("conta" in c))).toBe(true);
  });

  it("as questões boas de reposição passam", () => {
    for (const q of QUESTOES_BOAS) {
      const r = conferir(q);
      expect(r.ok, r.ok ? "" : r.motivo).toBe(true);
    }
  });
});

describe("2ª geração (só Δ e raiz positiva)", () => {
  it("nenhuma das 10 passa: todas têm 2 etapas, e as de duas raízes positivas são apontadas como ambíguas", () => {
    const motivos = SEGUNDA_AVALIACAO.map(({ questao: q }) => {
      const r = conferirQuestao(expandir(q), criterios2Grau);
      return r.ok ? "ok" : r.tipo;
    });
    expect(motivos).toEqual(["estrutura", "estrutura", "estrutura", "estrutura", "estrutura", "estrutura", "ambigua", "estrutura", "ambigua", "estrutura"]);
  });

  it("raiz ambígua: diz as duas raízes; com 'maior' ou 'menor' no rótulo, passa", () => {
    const parque = SEGUNDA_AVALIACAO[6].questao; // x² − 7x + 12 = 0
    expect(conferirQuestao(expandir(parque), criterios2Grau)).toMatchObject({
      ok: false,
      motivo: "a etapa 2 pede uma raiz, mas 4 e 3 são positivas e nada diz qual vale",
    });
    const comMaior = { ...parque, campos: [parque.campos[0], { ...parque.campos[1], rot: "Maior raiz (x)" }, campo("Funcionários além do mínimo", "1", "#2-3", "Operações Básicas")] };
    expect(conferirQuestao(expandir(comMaior), criterios2Grau).ok).toBe(true);
  });

  it("as questões geradas para os testes (terreno) são todas válidas e diferentes", () => {
    const gabaritos = Array.from({ length: 30 }, (_, k) => {
      const r = conferirQuestao(expandir(questaoDoTerreno(k).questao), criterios2Grau);
      if (!r.ok) throw new Error(`k=${k}: ${r.motivo}`);
      return r.questao.camposValidacao.map((c) => c.respostaCorreta).join("|");
    });
    expect(new Set(gabaritos).size).toBe(30);
  });
});

describe("conta → número", () => {
  it("lê as grafias que a IA usa, inclusive as que antes descartavam a questão", () => {
    expect(calcularConta("(4+√(256))/(2*2)")).toBe(5);
    expect(calcularConta("(4+√256)/(2*2)")).toBe(5); // √ sem parênteses
    expect(calcularConta("(−(−4)+√((−4)²−4·2·(−30)))/(2·2)")).toBe(5); // ² e sinais tipográficos
    expect(calcularConta("2³ + 4 × 2 ÷ 8")).toBe(9);
    expect(calcularConta("sqrt(16)+2**3")).toBe(12);
    expect(calcularConta("1,75*1000")).toBe(1750);
  });

  it("#n é o resultado calculado da etapa n", () => {
    expect(calcularConta("0.05*#1", [72000])).toBe(3600);
    expect(calcularConta("(2+√#1)/(2*2)", [196])).toBe(4);
    expect(calcularConta("#2+1", [3])).toBeNull(); // etapa que ainda não existe
    expect(calcularConta("#0", [3])).toBeNull();
  });

  it("com '=', vale o lado que é conta", () => {
    expect(calcularConta("(4+16)/4 = 5")).toBe(5);
    expect(calcularConta("x = (4+16)/4")).toBe(5);
  });

  it("recusa o que não é conta", () => {
    expect(calcularConta("x+1")).toBeNull();
    expect(calcularConta("max(4,-3)")).toBeNull();
    expect(calcularConta("")).toBeNull();
  });
});

describe("números do enunciado", () => {
  it("entende o jeito brasileiro de escrever números", () => {
    const n = numerosDoTexto("cidade de 120 mil habitantes, 1.200 eleitores, 720 votos, viés de 5%, R$ 18 000,00, R$2.000,00, 1,75 kg, 0,05w²");
    for (const esperado of [120000, 1200, 720, 5, 0.05, 18000, 2000, 1.75, 0.05]) expect(n).toContain(esperado);
  });

  it("porcentagem também vale como fator (1 − 5% e 1 + 5%)", () => {
    const n = numerosDoTexto("desconto de 5%");
    expect(n).toEqual(expect.arrayContaining([5, 0.05, 0.95, 1.05]));
  });

  it("expoente sobrescrito não vira número", () => {
    expect(numerosDoTexto("p²‑10p+21=0")).toEqual(expect.arrayContaining([10, 21, 0]));
    expect(numerosDoTexto("x² = 9")).not.toContain(2);
  });
});

describe("conferência de uma questão", () => {
  const enunciado = "Um terreno retangular tem área de 60 m² e o comprimento mede 7 m a mais que a largura, o que leva à equação x² + 7x − 60 = 0.";

  it("resposta escrita pela IA diferente da conta: vale a conta, com uma nota para o revisor confirmar", () => {
    // o erro mais comum da IA na geração real: escrever b² (49) no lugar de Δ (289)
    const r = conferir(questao(enunciado, [
      campo("Discriminante (Δ) da equação", "49", "7^2-4*1*(-60)", "Cálculo de Discriminante"),
      campo("Largura do terreno (m)", "5", "(-7+√#1)/(2*1)"),
    ]));
    if (!r.ok) throw new Error(r.motivo);
    expect(r.questao.camposValidacao[0].respostaCorreta).toBe("289");
    expect(r.notas).toEqual(["a IA escreveu 49 na etapa 1, mas a conta dá 289: vale a conta, se o revisor chegar a ela"]);
  });

  it("aceita a resposta da IA com menos casas, se for a conta arredondada", () => {
    const r = conferir(questao("Uma caixa d'água de 1000 litros é dividida igualmente em 3 tanques. A largura x de cada tanque, em metros, satisfaz x² + 2x − 3 = 0.", [
      campo("Largura de cada tanque (m)", "1", "(-2+√(2^2-4*1*(-3)))/(2*1)"),
      campo("Litros em cada tanque (L)", "333,3", "1000/3", "Operações Básicas"),
    ]));
    if (!r.ok) throw new Error(r.motivo);
    expect(r.questao.camposValidacao[1]).toMatchObject({ respostaCorreta: "333,33", label: "Litros em cada tanque (L) (com 2 casas decimais)" });
    expect(r.notas).toEqual([]); // "333,3" é a mesma conta com menos casas: não é divergência
  });

  it("número da conta que não vem do enunciado nem de etapa anterior é recusado", () => {
    const r = conferir(questao(enunciado, [
      campo("Largura do terreno (m)", "5", "(-7+√(7^2-4*1*(-60)))/(2*1)"),
      campo("Perímetro do terreno (m)", "34", "2*(5+12)", "Perímetro"), // 12 foi redigitado de cabeça
    ]));
    expect(r).toMatchObject({ ok: false, tipo: "numero-fora" });
  });

  it("redigitar um resultado EXATO de etapa anterior é aceito (é o mesmo número)", () => {
    const r = conferir(questao(enunciado, [
      campo("Discriminante (Δ) da equação", "289", "7^2-4*1*(-60)", "Cálculo de Discriminante"),
      campo("Largura do terreno (m)", "5", "(-7+√289)/(2*1)"),
    ]));
    expect(r.ok).toBe(true);
  });

  it("valor pedido que já está no enunciado é recusado; coincidência de número pequeno não", () => {
    const revelada = conferir(questao("A conta de luz de uma casa foi de R$ 30,00. O valor C, em reais, segue C = x² + 2x + 6, em que x é o consumo em dezenas de kWh.", [
      campo("Consumo (dezenas de kWh)", "4", "(-2+√(2^2-4*1*(6-30)))/(2*1)"),
      campo("Valor da conta (R$)", "30", "30", "Operações Básicas"),
    ]));
    expect(revelada).toMatchObject({ ok: false, tipo: "revelada" });

    const coincidencia = conferir(questao("Resolva 2x² − 10x + 12 = 0 e use a menor raiz como o número de caixas de 3 kg.", [
      campo("Menor raiz: número de caixas", "2", "(10-√(10^2-4*2*12))/(2*2)"),
      campo("Peso total (kg)", "6", "#1*3", "Operações Básicas"),
    ]));
    expect(coincidencia.ok).toBe(true);
  });

  it("o motivo diz em que trecho do enunciado a resposta aparece", () => {
    const r = conferir(questao("Uma padaria usa 1,5 kg de farinha por fornada, e o número x de fornadas do dia satisfaz x² + 2x − 15 = 0.", [
      campo("Número de fornadas", "3", "(-2+√(2^2-4*1*(-15)))/(2*1)"),
      campo("Farinha por fornada (g)", "1500", "1.5*1000", "Conversão de Unidades"),
      campo("Farinha no dia (g)", "4500", "#1*#2", "Operações Básicas"),
    ]));
    expect(r).toMatchObject({ ok: false, motivo: 'a resposta da etapa 2 (1500) já está no enunciado ("1,5 kg", em outra unidade)' });
  });

  it("não confunde coincidência com resposta revelada", () => {
    // raiz negativa com o mesmo tamanho de um número do texto: 5x² − 9x − 2 = 0 tem raízes 2 e −0,2
    const negativa = conferir(questao("Uma taxa de 0,2 ponto ao dia leva à equação 5x² − 9x − 2 = 0; resolva-a.", [
      campo("Discriminante (Δ) da equação", "121", "9^2-4*5*(-2)", "Cálculo de Discriminante"),
      campo("Menor raiz", "-0,2", "(9-√#1)/(2*5)"),
    ]));
    expect(negativa.ok).toBe(true);

    // 1 − 20% = 0,8 só serve para conferir contas: uma resposta 0,8 não foi "dada" pelo 20%
    const fator = conferir(questao("Uma loja dá 20% de desconto à vista. Para planejar o estoque, o gerente precisa resolver 5x² − 4x = 0.", [
      campo("Discriminante (Δ) da equação", "16", "4^2-4*5*0", "Cálculo de Discriminante"),
      campo("Raiz positiva", "0,8", "(4+√#1)/(2*5)"),
    ]));
    expect(fator.ok).toBe(true);

    // coeficiente decimal não é medida: 0,05w² não "vira" 50 em outra unidade
    const coeficiente = numerosDoTexto("C = 0,05w² + 2w + 10");
    expect(coeficiente).toContain(0.05);
    const semUnidade = conferir(questao("O custo é C = 0,05w² + 2w + 10 e uma família gastou R$ 235,00, ou seja, 0,05w² + 2w − 225 = 0.", [
      campo("Discriminante (Δ) da equação", "49", "2^2-4*0.05*(-225)", "Cálculo de Discriminante"),
      campo("Consumo de água (m³)", "50", "(-2+√#1)/(2*0.05)"),
    ]));
    expect(semUnidade.ok).toBe(true);
  });

  it("etapa que depende de resultado arredondado é recusada (o aluno chegaria a outro número)", () => {
    const r = conferir(questao("A área de um quadrado de lado x somada a 2x vale 20 m², ou seja, x² + 2x − 20 = 0.", [
      campo("Lado do quadrado (m)", "3,58", "(-2+√(2^2-4*1*(-20)))/(2*1)"),
      campo("Perímetro do quadrado (m)", "14,33", "4*#1", "Perímetro"),
    ]));
    expect(r).toMatchObject({ ok: false, tipo: "arredondamento" });
  });

  it("sem conteúdo reconhecido no catálogo, a checagem de conteúdo fica para o revisor", () => {
    const semCriterio = criteriosDoConteudo("Trigonometria no triângulo retângulo");
    expect(semCriterio.conteudos).toEqual([]);
    const r = conferir(questao("Uma rampa sobe 3 m a cada 4 m na horizontal; o comprimento dela é a hipotenusa.", [
      campo("Comprimento da rampa a cada trecho (m)", "5", "√(3^2+4^2)", "Teorema de Pitágoras"),
      campo("Comprimento de 10 trechos (m)", "50", "10*#1", "Operações Básicas"),
    ]), semCriterio);
    expect(r.ok).toBe(true);
  });

  it("reconhece o conteúdo pedido pelo nome, sinônimo ou plural", () => {
    const nomes = (t: string) => criteriosDoConteudo(t).conteudos.map((c) => c.nome);
    expect(nomes("Equação do Segundo Grau")).toEqual(["Equação de 2º Grau"]);
    expect(nomes("equações do 2º grau e Bhaskara")).toEqual(["Equação de 2º Grau", "Fórmula de Bhaskara"]);
    expect(nomes("Porcentagem")).toEqual(["Porcentagem"]);
  });

  it("erro comum igual à resposta certa sai da lista (senão o acerto viraria diagnóstico de erro)", () => {
    const r = conferir(questao(enunciado, [
      { ...campo("Discriminante (Δ) da equação", "289", "7^2-4*1*(-60)", "Cálculo de Discriminante"), comuns: [["289", "Potenciação"], ["-191", "Regra de Sinais"]] },
      campo("Largura do terreno (m)", "5", "(-7+√#1)/(2*1)"),
    ]));
    if (!r.ok) throw new Error(r.motivo);
    expect(r.questao.mapeamentoDeErros[0].errosComuns).toEqual([{ valor: "-191", causa: "Regra de Sinais" }]);
  });

  it("questão com menos de 3 etapas, ou sem conta, é recusada", () => {
    expect(conferir(questao(enunciado, [campo("Largura do terreno (m)", "5", "(-7+√(7^2-4*1*(-60)))/(2*1)")], false))).toMatchObject({ ok: false, tipo: "estrutura" });
    expect(conferir(questao(enunciado, [
      campo("Discriminante (Δ) da equação", "289", "7^2-4*1*(-60)", "Cálculo de Discriminante"),
      campo("Largura do terreno (m)", "5", "(-7+√#1)/(2*1)"),
    ], false))).toMatchObject({ ok: false, tipo: "estrutura", motivo: "só 2 etapa(s); o mínimo é 3" });
    expect(conferirQuestao(expandir({ enun: enunciado, campos: [{ rot: "A", resp: "5", erro: "Fórmula de Bhaskara" }, { rot: "B", resp: "1", erro: "Fórmula de Bhaskara" }] }), criterios2Grau))
      .toMatchObject({ ok: false, tipo: "conta" });
  });
});

describe("perguntas da árvore de diagnóstico", () => {
  it("pergunta que é conta pura tem a resposta conferida pela conta", () => {
    expect(resultadoDaPerguntaDeConta("Quanto é 2³?")).toBe(8);
    expect(resultadoDaPerguntaDeConta("Quanto é 3² − 4·1·(−10)?")).toBe(49);
    expect(resultadoDaPerguntaDeConta("Calcule 2 × 2 × 2.")).toBe(8);
    expect(resultadoDaPerguntaDeConta("Quanto é 10% de 50?")).toBeNull(); // tem texto: fica como a IA escreveu
    expect(resultadoDaPerguntaDeConta("Escreva 5% na forma decimal.")).toBeNull();

    expect(respostaConferidaDaPergunta("Quanto é 2³?", "6")).toBe("8");
    expect(respostaConferidaDaPergunta("Quanto é 7 ÷ 2?", "3,5")).toBe("3,5");
    expect(respostaConferidaDaPergunta("Uma largura pode ser negativa?", "não")).toBe("não");
  });

  it("vale para a árvore inteira, inclusive a confirmação", () => {
    const no = sanitizarNoDiagnostico({
      hipotese: "Potenciação",
      pergunta: "Quanto é 2³?",
      respostaCorreta: "6",
      confirmacao: { pergunta: "Quanto é 3²?", respostaCorreta: "6" },
      seErrar: { hipotese: "Operações Básicas", pergunta: "Quanto é 2 × 2 × 2?", respostaCorreta: "8" },
    });
    expect(no).toMatchObject({
      respostaCorreta: "8",
      confirmacao: { respostaCorreta: "9" },
      seErrar: { respostaCorreta: "8" },
    });
  });
});

describe("questão do banco (sem conta guardada)", () => {
  const doBanco = (enunciado: string, campos: [string, string, string][]): EstruturaQuestao => ({
    enunciado,
    camposValidacao: campos.map(([label, respostaCorreta], i) => ({ id: `c${i}`, label, tipo: "numero", respostaCorreta })),
    mapeamentoDeErros: campos.map(([, , erroProvavel], i) => ({ id: `c${i}`, erroProvavel })),
  });

  it("passa pelas mesmas regras que dá para conferir sem a conta", () => {
    const real = AVALIACAO_REAL[3].questao; // pesquisa de opinião: fora do conteúdo
    expect(conferirQuestaoSemConta(doBanco(real.enun, real.campos.map((c) => [c.rot, c.resp, c.erro])), criterios2Grau))
      .toMatchObject({ ok: false, tipo: "conteudo" });

    const revelada = AVALIACAO_REAL[7].questao; // custo de R$ 30,00 já está no enunciado
    expect(conferirQuestaoSemConta(doBanco(revelada.enun, [["Consumo de água (m³)", "8,28", "Equação de 2º Grau"], ["Custo total (R$)", "30", "Equação de 2º Grau"]]), criterios2Grau))
      .toMatchObject({ ok: false, tipo: "revelada" });

    const boa = AVALIACAO_REAL[8].questao;
    expect(conferirQuestaoSemConta(doBanco(boa.enun, boa.campos.map((c) => [c.rot, c.resp, c.erro])), criterios2Grau).ok).toBe(true);
  });

  it("gabarito que não é número não dá para conferir: fica de fora", () => {
    expect(conferirQuestaoSemConta(doBanco("Resolva x² − 5x + 6 = 0.", [["Raízes", "2 e 3", "Fórmula de Bhaskara"], ["Δ", "1", "Cálculo de Discriminante"]]), criterios2Grau))
      .toMatchObject({ ok: false, tipo: "estrutura" });
  });
});

describe("resposta das perguntas de diagnóstico", () => {
  it("\"0.015\" é 0,015, não 15: ponto de milhar só depois de grupo que não começa com 0", () => {
    expect(lerNumero("0.015")).toBe(0.015);
    expect(lerNumero("0.005")).toBe(0.005);
    expect(lerNumero("1.500")).toBe(1500);
    expect(lerNumero("12.000,50")).toBe(12000.5);
  });

  it("a resposta certa da IA fica como está (antes virava \"0,02\" e marcava errado quem respondia 0,015)", () => {
    expect(respostaConferidaDaPergunta("Quanto é 1.5 ÷ 100?", "0.015")).toBe("0.015");
    expect(respostaConferidaDaPergunta("Quanto é 0.5 ÷ 100?", "0.005")).toBe("0.005");
  });

  it("a resposta errada é corrigida para o valor EXATO, sem arredondar", () => {
    expect(respostaConferidaDaPergunta("Quanto é 1.5 ÷ 100?", "0.02")).toBe("0,015");
    expect(respostaConferidaDaPergunta("Quanto é 2³?", "6")).toBe("8");
  });

  it("dízima não tem resposta decimal única: a pergunta é descartada", () => {
    expect(respostaConferidaDaPergunta("Quanto é 1 ÷ 3?", "0,33")).toBeNull();
  });
});

describe("resultado exato com 3 casas não é arredondado", () => {
  it("3/8 de 45 m³ = 16,875 e a etapa seguinte pode usar (antes: \"usa o resultado arredondado\")", () => {
    expect(formatarGabarito(16.875)).toEqual({ resposta: "16,875", arredondado: false });
    expect(formatarGabarito(0.785)).toEqual({ resposta: "0,785", arredondado: false });
    expect(formatarGabarito(2 / 7)).toEqual({ resposta: "0,29", arredondado: true });
    expect(formatarGabarito(3958.3333333)).toEqual({ resposta: "3958,33", arredondado: true });
  });
});
