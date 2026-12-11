/**
 * A avaliação real de "Equação do Segundo Grau" gerada pela branch perf/tokens (9 questões em vez de 10).
 * Enunciados, rótulos e respostas como a IA devolveu; as contas são as que explicam os "gabaritos corrigidos" do log.
 * Serve de regressão: nenhuma destas questões com defeito pode voltar a chegar ao aluno.
 */

export type CampoCompacto = { rot: string; resp: string; conta: string; erro: string; comuns?: [string, string][] };
export type QuestaoCompacta = { enun: string; campos: CampoCompacto[] };

export const CONTEUDO_AVALIACAO_REAL = "Equação do Segundo Grau";

/** Defeito de cada questão da avaliação real. */
export const AVALIACAO_REAL: { defeito: string; questao: QuestaoCompacta }[] = [
  {
    defeito: "resposta no enunciado: 1750 g é o 1,75 kg do enunciado",
    questao: {
      enun: "Um chef deseja adaptar uma receita de bolo que originalmente rende 3 porções para atender a um número maior de convidados. Ele descobriu que a relação entre o número de porções (p) e a quantidade de farinha (kg) necessária pode ser modelada pela equação p²‑10p+21=0, onde p representa o número de porções que podem ser feitas com a quantidade de farinha indicada. Considerando que ele tem 1,75 kg de farinha disponível, determine quantas porções completas ele conseguirá preparar e o peso total de farinha utilizada (em gramas).",
      campos: [
        { rot: "Número de porções completas (unidades)", resp: "7", conta: "(10+√(10^2-4*1*21))/(2*1)", erro: "Equação de 2º Grau" },
        { rot: "Peso total de farinha utilizada (g)", resp: "1750", conta: "1.75*1000", erro: "Operações com Decimais" },
      ],
    },
  },
  {
    defeito: "dados contraditórios: o total V (6 ou 8 m³) é menor que só o papel (12 m³)",
    questao: {
      enun: "Uma cooperativa de reciclagem coleta papel e plástico. O volume total (em m³) de material coletado por semana, V, satisfaz a equação V²‑14V+48=0, onde V representa o volume em metros cúbicos. Se a cooperativa coleta 12 m³ de papel, quantos metros cúbicos de plástico são coletados e qual é o volume total combinado?",
      campos: [
        { rot: "Volume de plástico coletado (m³)", resp: "6", conta: "(14-√(14^2-4*1*48))/(2*1)", erro: "Equação de 2º Grau" },
        { rot: "Volume total combinado (m³)", resp: "18", conta: "12+#1", erro: "Operações Básicas" },
        { rot: "Volume total em 4 semanas (m³)", resp: "72", conta: "4*#2", erro: "Operações Básicas" },
      ],
    },
  },
  {
    defeito: "resposta errada: preço 5 virou 4 e o 'faltante' continuou calculado com 5 (-7)",
    questao: {
      enun: "Em uma loja, um cliente pretende comprar um conjunto de 5 itens cujo preço total (em reais) segue a equação P²‑9P+20=0, onde P representa o preço total da compra. Se ele já possui R$ 12,00 para pagar, descubra o preço total da compra que ele pode efetuar e quanto ainda faltará pagar.",
      campos: [
        { rot: "Preço total da compra (R$)", resp: "5", conta: "(9-√(9^2-4*1*20))/(2*1)", erro: "Equação de 2º Grau" },
        { rot: "Valor ainda faltante para pagar (R$)", resp: "-7", conta: "5-12", erro: "Operações com Decimais" },
      ],
    },
  },
  {
    defeito: "fora do conteúdo (regra de três e porcentagem) e respostas erradas (360 e 6840)",
    questao: {
      enun: "Em uma pesquisa de opinião realizada em uma cidade de 120 mil habitantes, foram entrevistados 1.200 eleitores sobre a intenção de voto em duas candidaturas, A e B. Dos entrevistados, 720 afirmaram que votariam na candidatura A, enquanto o restante preferiu B. A partir desses dados, o pesquisador deseja estimar quantos eleitores da cidade total votariam em A, assumindo que a proporção encontrada na amostra se mantém para a população inteira. Contudo, ele percebe que a amostra pode ter um viés de 5% a favor de A. Para corrigir, ele subtrai 5% da estimativa inicial. Calcule: (1) a estimativa inicial de eleitores que votariam em A; (2) o ajuste de 5%; (3) a estimativa final corrigida.",
      campos: [
        { rot: "Estimativa inicial de eleitores (pessoas)", resp: "7200", conta: "720/1200*120000", erro: "Regra de Três" },
        { rot: "Ajuste de 5% (pessoas)", resp: "360", conta: "0.05*7200", erro: "Porcentagem" },
        { rot: "Estimativa final corrigida (pessoas)", resp: "6840", conta: "7200-360", erro: "Operações Básicas" },
      ],
    },
  },
  {
    defeito: "fora do conteúdo (equação de 1º grau), 125 mL errado e 12% do enunciado virou 14",
    questao: {
      enun: "Um farmacêutico precisa preparar 250 mL de uma solução oral contendo 12 % de princípio ativo. Ele tem à disposição duas soluções concentradas: uma com 20 % e outra com 8 % de princípio ativo. Qual deve ser o volume, em mililitros, de cada solução para obter a solução desejada? (1) volume da solução 20 %; (2) volume da solução 8 %; (3) verificação da concentração final.)",
      campos: [
        { rot: "Volume da solução 20 % (mL)", resp: "125", conta: "250*(0.12-0.08)/(0.20-0.08)", erro: "Equação de 1º Grau" },
        { rot: "Volume da solução 8 % (mL)", resp: "125", conta: "250-125", erro: "Operações Básicas" },
        { rot: "Concentração final verificada (percentual)", resp: "12", conta: "(0.20*125+0.08*125)/250*100", erro: "Porcentagem" },
      ],
    },
  },
  {
    defeito: "fora do conteúdo (sistema de 1º grau) e dados incoerentes (260·45 + 240·30 = 18 900, não 18 000)",
    questao: {
      enun: "Em uma fábrica de brinquedos, cada linha de montagem produz unidades de dois tipos de carrinhos: modelo X e modelo Y. O custo de produção de um carrinho X é de R$ 45,00 e o de um Y é de R$ 30,00. Em um determinado mês, a fábrica gastou R$ 18 000,00 em matéria‑prima e mão‑de‑obra, produzindo um total de 500 carrinhos. Sabendo que o número de carrinhos X produzidos excede o de Y em 20 unidades, determine: (1) quantos carrinhos X foram produzidos; (2) quantos carrinhos Y foram produzidos; (3) o custo total de produção dos carrinhos X.)",
      campos: [
        { rot: "Quantidade de carrinhos X (unidades)", resp: "260", conta: "(500+20)/2", erro: "Equação de 1º Grau" },
        { rot: "Quantidade de carrinhos Y (unidades)", resp: "240", conta: "500-#1", erro: "Operações Básicas" },
        { rot: "Custo total dos carrinhos X (R$)", resp: "11700", conta: "#1*45", erro: "Operações com Decimais" },
      ],
    },
  },
  {
    defeito: "conteúdo vizinho: vértice de função quadrática, nenhuma equação do 2º grau é resolvida",
    questao: {
      enun: "Em uma competição de salto em distância, cada atleta parte do ponto de partida com velocidade inicial de 20 m/s e inicia a prova a 2 m acima do nível do solo. A altura h (em metros) em função do tempo t (em segundos) é dada por h(t)=‑5t²+20t+2. Determine (i) o instante em que o atleta atinge a altura máxima e (ii) o valor dessa altura máxima.",
      campos: [
        { rot: "Tempo até altura máxima (s)", resp: "2", conta: "-20/(2*(-5))", erro: "Equação de 2º Grau" },
        { rot: "Altura máxima (m)", resp: "22", conta: "-5*#1^2+20*#1+2", erro: "Equação de 2º Grau" },
      ],
    },
  },
  {
    defeito: "resposta no enunciado: o custo 'confirmado' é o R$ 30,00 dado (e 29,99 vem do arredondamento)",
    questao: {
      enun: "Uma residência tem o consumo de água w (em m³) relacionado ao custo mensal C (em R$) pela equação C = 0,05w² + 2w + 10. Se a conta de energia e água totalizou R$ 30,00, determine o consumo de água correspondente e, a partir desse consumo, confirme o custo total calculado pela fórmula.",
      campos: [
        { rot: "Consumo de água (m³)", resp: "8,28", conta: "(-2+√(2^2-4*0.05*(10-30)))/(2*0.05)", erro: "Equação de 2º Grau" },
        { rot: "Custo total (R$)", resp: "30", conta: "0.05*8.28^2+2*8.28+10", erro: "Equação de 2º Grau" },
      ],
    },
  },
  {
    defeito: "",
    questao: {
      enun: "Uma startup de tecnologia lançou um novo modelo de celular e deseja determinar o ponto de equilíbrio financeiro. Cada aparelho tem um custo variável de R$2.000,00 e o custo fixo mensal da fábrica é de R$24.000,00. A empresa projeta que a receita total obtida com a venda de x unidades será dada pela função R(x)=2x²‑2x (em milhares de reais). Para descobrir quantas unidades precisam ser vendidas para que a receita cubra exatamente os custos totais, é necessário resolver a equação 2x²‑2x‑24=0. Calcule, passo a passo, o discriminante e as duas raízes da equação, indicando quantas unidades correspondem ao ponto de equilíbrio positivo.",
      campos: [
        { rot: "Discriminante (Δ)", resp: "196", conta: "(-2)^2-4*2*(-24)", erro: "Cálculo de Discriminante" },
        { rot: "Raiz maior (x)", resp: "4", conta: "(2+√#1)/(2*2)", erro: "Fórmula de Bhaskara" },
        { rot: "Raiz menor (x)", resp: "-3", conta: "(2-√#1)/(2*2)", erro: "Fórmula de Bhaskara" },
      ],
    },
  },
];

/** Questões de equação do 2º grau sem defeito, para as rodadas de reposição dos testes. */
export const QUESTOES_BOAS: QuestaoCompacta[] = [
  {
    enun: "Um terreno retangular tem área de 60 m². O comprimento do terreno mede 7 m a mais que a largura. Chamando a largura de x, a área leva à equação x² + 7x − 60 = 0. O dono quer cercar todo o contorno do terreno com tela.",
    campos: [
      { rot: "Discriminante (Δ) da equação", resp: "289", conta: "7^2-4*1*(-60)", erro: "Cálculo de Discriminante", comuns: [["-191", "Regra de Sinais"]] },
      { rot: "Largura do terreno (m)", resp: "5", conta: "(-7+√#1)/(2*1)", erro: "Fórmula de Bhaskara", comuns: [["-12", "Interpretação de Enunciado"]] },
      { rot: "Comprimento da tela para cercar o terreno (m)", resp: "34", conta: "2*(#2+(#2+7))", erro: "Perímetro" },
    ],
  },
  {
    enun: "Em um treino de vôlei, a altura h (em metros) de uma bola, t segundos após o saque, é dada por h(t) = −5t² + 30t. O técnico quer saber em quanto tempo a bola volta ao chão, qual é a altura dela 2 segundos após o saque e por quanto tempo ela ainda fica no ar depois disso.",
    campos: [
      { rot: "Tempo até a bola voltar ao chão (s)", resp: "6", conta: "(-30-√(30^2-4*(-5)*0))/(2*(-5))", erro: "Fórmula de Bhaskara" },
      { rot: "Altura da bola 2 segundos após o saque (m)", resp: "40", conta: "-5*2^2+30*2", erro: "Função Quadrática" },
      { rot: "Tempo no ar depois dos 2 segundos (s)", resp: "4", conta: "#1-2", erro: "Operações Básicas" },
    ],
  },
  {
    enun: "Uma loja vende camisetas. Se o preço de cada camiseta for x reais, o número de camisetas vendidas por dia é (40 − x). O dono quer que a receita diária seja de R$ 300,00, o que leva à equação x² − 40x + 300 = 0. Ele escolhe o menor preço que atinge essa receita.",
    campos: [
      { rot: "Discriminante (Δ) da equação", resp: "400", conta: "40^2-4*1*300", erro: "Cálculo de Discriminante" },
      { rot: "Menor preço que atinge a receita (R$)", resp: "10", conta: "(40-√#1)/(2*1)", erro: "Fórmula de Bhaskara" },
      { rot: "Camisetas vendidas por dia com esse preço", resp: "30", conta: "40-#2", erro: "Operações Básicas" },
    ],
  },
  {
    enun: "Um quadro retangular de 6 cm por 4 cm recebe uma moldura de largura x, igual em todos os lados, e o conjunto passa a ter 48 cm² de área. Isso leva à equação 4x² + 20x − 24 = 0.",
    campos: [
      { rot: "Discriminante (Δ) da equação", resp: "784", conta: "20^2-4*4*(-24)", erro: "Cálculo de Discriminante" },
      { rot: "Largura da moldura (cm)", resp: "1", conta: "(-20+√#1)/(2*4)", erro: "Fórmula de Bhaskara" },
      { rot: "Perímetro externo do conjunto (cm)", resp: "28", conta: "2*((6+2*#2)+(4+2*#2))", erro: "Perímetro" },
    ],
  },
];

/** O que um revisor independente acharia resolvendo cada questão boa só pelo enunciado. */
export const SOLUCOES_DO_REVISOR: { trecho: string; r: string[] }[] = [
  { trecho: "ponto de equilíbrio financeiro", r: ["196", "4", "-3"] },
  { trecho: "Um terreno retangular tem área de 60", r: ["289", "5", "34"] },
  { trecho: "Em um treino de vôlei", r: ["6", "40", "4"] },
  { trecho: "Uma loja vende camisetas", r: ["400", "10", "30"] },
  { trecho: "Um quadro retangular de 6 cm", r: ["784", "1", "28"] },
];

/**
 * A 2ª geração, já com a conferência: 10 questões só de "Δ e raiz positiva", com a mesma equação 3 vezes
 * (x² − 5x − 14), duas com raízes positivas ambíguas e duas com enunciado contraditório.
 */
export const SEGUNDA_AVALIACAO: { defeito: string; questao: QuestaoCompacta }[] = [
  ["Em uma competição de tiro ao alvo, a pontuação total de um atleta é dada por P(x)=x²-5x-14, onde x representa o número de acertos consecutivos acima de 10 pontos. Para obter a classificação máxima, ele precisa que a pontuação seja zero. Quantos acertos consecutivos acima de 10 pontos ele deve conseguir?", 5, -14, "só Δ e raiz; situação sem sentido"],
  ["Um serviço de streaming cobra uma taxa mensal fixa de R$20 mais R$x²+4x-5 por cada filme assistido, onde x é o número de filmes. Se o cliente quer que o custo total mensal seja exatamente R$0, quantos filmes ele deve assistir?", -4, -5, "contraditória: com a taxa fixa de R$ 20 o total nunca é zero"],
  ["Um chef deseja ajustar a quantidade de um molho especial que serve 12 porções. A receita original usa 3 colheres de sopa de um ingrediente, mas ele quer que a nova receita sirva 30 porções mantendo a mesma proporção. Ao recalcular, ele obtém a equação x² + x - 12 = 0, onde x representa o fator de multiplicação da quantidade do ingrediente. Qual é o maior valor de x que satisfaz a equação?", -1, -12, "contraditória: a proporção dá fator 2,5, a equação dá 3"],
  ["Um agricultor planeja plantar duas culturas diferentes em um mesmo campo. A quantidade de fertilizante necessária para a primeira cultura é dada por f(x)=x²-5x-14, onde x representa o número de hectares destinados a essa cultura. Para que o fertilizante total seja zero, ele resolve a equação x²-5x-14=0. Qual é a quantidade de hectares que deve ser destinada à primeira cultura?", 5, -14, "mesma equação da 1ª"],
  ["Uma agência de turismo oferece pacotes de hospedagem cujo custo total C (em reais) depende do número de noites n pela fórmula C = n² - 6n - 16. Para que o custo total seja zero, o gerente resolve n² - 6n - 16 = 0. Quantas noites devem ser reservadas para que o custo seja nulo?", 6, -16, "só Δ e raiz; situação sem sentido"],
  ["Uma empresa de tecnologia produz um modelo de celular cujo preço de venda P (em reais) depende da quantidade x de unidades vendidas por mês segundo a relação P= x^2+2x-15. Para determinar o ponto de equilíbrio, é necessário encontrar as quantidades que tornam o preço zero. Calcule:", -2, -15, "só Δ e raiz; situação sem sentido"],
  ["No parque de diversões, o número de visitantes V que podem entrar em um brinquedo por hora é dado por V= x^2-7x+12, onde x representa o número de funcionários alocados. Determine quantas pessoas podem ser atendidas quando V=0:", 7, 12, "ambígua: 3 e 4 são raízes positivas"],
  ["Em um espetáculo musical, a arrecadação total A (em mil reais) depende do número de ingressos vendidos x segundo a fórmula A= x^2-5x-14. Para que a arrecadação seja zero, quantos ingressos precisam ser vendidos?", 5, -14, "mesma equação da 1ª"],
  ["Em um jogo de tabuleiro, o prêmio P (em pontos) que um jogador pode ganhar é dado por P= x^2-6x+5, onde x representa o número de rodadas concluídas. Quantas rodadas são necessárias para que o prêmio seja zero?", 6, 5, "ambígua: 1 e 5 são raízes positivas"],
  ["Em um mapa, a distância D (em km) entre duas cidades é modelada por D= x^2-4x-12, onde x representa o número de rotas diretas construídas. Determine quantas rotas são necessárias para que a distância seja zero:", 4, -12, "só Δ e raiz; situação sem sentido"],
].map(([enun, menosB, c, defeito]) => {
  const b = -(menosB as number);
  const delta = b * b - 4 * (c as number);
  return {
    defeito: defeito as string,
    questao: {
      enun: enun as string,
      campos: [
        { rot: "Discriminante (Δ)", resp: String(delta), conta: `(${b})^2-4*1*(${c})`, erro: "Cálculo de Discriminante" },
        { rot: "Raiz positiva (x)", resp: String((-b + Math.sqrt(delta)) / 2), conta: `(-(${b})+√#1)/(2*1)`, erro: "Fórmula de Bhaskara" },
      ],
    },
  };
});

/**
 * Questões boas e todas diferentes para as rodadas dos testes: terreno de largura x e comprimento x + d.
 * A área leva a x² + dx − A = 0 (raízes x e −(x + d)); a 3ª etapa usa a largura na situação.
 */
export function questaoDoTerreno(k: number): { questao: QuestaoCompacta; solucao: { trecho: string; r: string[] } } {
  const largura = 3 + k;
  const d = 2 + (k % 5);
  const area = largura * (largura + d);
  const delta = d * d + 4 * area;
  const trecho = `Um lote retangular tem área de ${area} m²`;
  return {
    questao: {
      enun: `${trecho}. O comprimento do lote mede ${d} m a mais que a largura. Chamando a largura de x, a área leva à equação x² + ${d}x − ${area} = 0. O dono quer cercar todo o contorno do lote com tela.`,
      campos: [
        { rot: "Discriminante (Δ) da equação", resp: String(delta), conta: `${d}^2-4*1*(-${area})`, erro: "Cálculo de Discriminante" },
        { rot: "Largura do lote (m)", resp: String(largura), conta: `(-${d}+√#1)/(2*1)`, erro: "Fórmula de Bhaskara" },
        { rot: "Tela para cercar o lote (m)", resp: String(2 * (largura + largura + d)), conta: `2*(#2+(#2+${d}))`, erro: "Perímetro" },
      ],
    },
    solucao: { trecho, r: [String(delta), String(largura), String(2 * (largura + largura + d))] },
  };
}
