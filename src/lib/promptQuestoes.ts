import type { EstruturaQuestao } from "@/src/types";
import { CATALOGO_DIFICULDADES, prerequisitosDe } from "./causasRaiz";
import { conferirQuestao, SEM_CRITERIO, type CriteriosConteudo, type TipoRecusa } from "./conferenciaQuestoes";
import { expandirLoteCompacto } from "./formatoCompacto";

// a conferência das contas mora em conferenciaQuestoes.ts; os nomes antigos continuam exportados daqui
export { calcularConta, formatarGabarito } from "./conferenciaQuestoes";

/**
 * Texto enviado à IA para gerar questões. Fica separado da server action para que
 * a action cuide só do fluxo (permissão, banco, lotes) e o prompt possa ser lido sozinho.
 */

/**
 * Até 6 questões por chamada. Cada chamada repete o prompt do sistema (~2,6 mil tokens), e no plano gratuito do
 * Groq (8 mil tokens/min) só 2 chamadas entram de uma vez: com lotes de 3, uma prova de 10 virava 5 chamadas e 3 delas
 * esperavam a cota (62 s). Com 6, são 2 chamadas que entram juntas. 6 questões cabem folgadas em 8192 tokens de saída
 * (~600 por questão no formato compacto). No plano pago, sem espera de cota, lotes de 3 respondem mais rápido.
 */
export const QUESTOES_POR_LOTE = 6;
const LISTA_CAUSAS = CATALOGO_DIFICULDADES.filter((d) => !d.somenteSistema)
  .map((d) => {
    const pre = prerequisitosDe(d.nome);
    return `• ${d.nome} — ${d.definicao}${pre.length ? ` [pré: ${pre.join(', ')}]` : ''}`;
  })
  .join('\n');

type Registro = Record<string, unknown>;
const ehRegistro = (v: unknown): v is Registro => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Às vezes a IA põe o mapeamento de erros dentro de cada campo, em vez de num array separado.
 * A informação é a mesma: monta o mapeamentoDeErros a partir dos campos para não perder a questão.
 */
function mapeamentoDosCampos(campos: unknown[]): Registro[] | null {
  const itens = campos.filter(ehRegistro).filter((c) => typeof c.erroProvavel === 'string' && c.erroProvavel.trim() !== '');
  if (itens.length === 0) return null;
  return itens.map((c) => ({
    id: c.id,
    erroProvavel: c.erroProvavel,
    ...(c.errosComuns !== undefined ? { errosComuns: c.errosComuns } : {}),
    ...(c.diagnostico !== undefined ? { diagnostico: c.diagnostico } : {}),
  }));
}

// Por que uma questão não serve; null se ela tem a estrutura mínima.
export function motivoQuestaoInvalida(q: unknown): string | null {
  if (!ehRegistro(q)) return 'não é um objeto';
  if (typeof q.enunciado !== 'string' || q.enunciado.trim() === '') return 'sem enunciado';
  if (!Array.isArray(q.camposValidacao) || q.camposValidacao.length === 0) return 'sem camposValidacao';
  if (!Array.isArray(q.mapeamentoDeErros)) return 'sem mapeamentoDeErros';
  return null;
}

export interface Recusa {
  /** Posição da questão na geração (1 = primeira pedida à IA). */
  numero: number;
  tipo: TipoRecusa;
  motivo: string;
  /** O que a IA devolveu (começo do enunciado, rótulos, respostas e contas), para o log mostrar sem adivinhação. */
  resumo?: string;
}

/** Uma linha com o que a questão traz: começo do enunciado e cada etapa como "rótulo = resposta [conta]". */
export function resumoDaQuestao(q: unknown): string {
  if (!ehRegistro(q)) return '(questão malformada)';
  const texto = typeof q.enunciado === 'string' ? q.enunciado.replace(/\s+/g, ' ').trim() : '';
  const enunciado = texto.length > 90 ? `${texto.slice(0, 90)}…` : texto;
  const etapas = (Array.isArray(q.camposValidacao) ? q.camposValidacao.filter(ehRegistro) : []).map(
    (c) => `${String(c.label ?? '?')} = ${String(c.respostaCorreta ?? '?')}${typeof c.conta === 'string' ? ` [${c.conta}]` : ''}`
  );
  return `"${enunciado}" | ${etapas.join(' | ') || 'sem etapas'}`;
}

export interface LoteConferido {
  aprovadas: EstruturaQuestao[];
  recusadas: Recusa[];
  /** Ajustes que o revisor ainda precisa confirmar (ex.: a IA escreveu um número e a conta deu outro). */
  notas?: { numero: number; nota: string }[];
}

/**
 * Confere cada questão do lote sozinha (conferenciaQuestoes.ts) e separa aprovadas e recusadas.
 * Uma questão com defeito não derruba as outras, e o lote não é pedido de novo por causa dela:
 * quem pede só o que faltou, dizendo à IA o que deu errado, é a geração (gerarAvaliacao).
 * Devolve null (a IA é pedida de novo) só quando nenhuma questão tem estrutura reconhecível.
 */
export function validarLoteQuestoes(
  dados: unknown,
  inicio = 0,
  criterios: CriteriosConteudo = SEM_CRITERIO,
  moldes?: readonly MoldeEquacao[]
): LoteConferido | null {
  // a IA responde no formato compacto ({"q":[...]}); o formato completo também passa, com "conta" nos campos
  const questoes = (expandirLoteCompacto(dados, inicio) ?? (dados as { questoes?: unknown }))?.questoes;
  if (!Array.isArray(questoes) || questoes.length === 0) {
    console.warn('[IA] lote sem questões reconhecíveis. Chaves recebidas:', ehRegistro(dados) ? Object.keys(dados) : typeof dados);
    return null;
  }

  const estruturadas = questoes.map((original, i) => {
    let q = original;
    if (ehRegistro(q) && !Array.isArray(q.mapeamentoDeErros) && Array.isArray(q.camposValidacao)) {
      const mapa = mapeamentoDosCampos(q.camposValidacao);
      if (mapa) q = { ...q, mapeamentoDeErros: mapa };
    }
    // equação sorteada pelo código: as etapas 1 (Δ) e 2 (raiz) são calculadas por ele, não pela IA
    return moldes?.length ? aplicarMolde(q, moldes[(inicio + i) % moldes.length]) : q;
  });
  if (estruturadas.every((q) => motivoQuestaoInvalida(q) !== null)) {
    console.warn('[IA] lote sem nenhuma questão com estrutura completa:', estruturadas.map(motivoQuestaoInvalida).join('; '));
    return null;
  }

  const lote: LoteConferido = { aprovadas: [], recusadas: [], notas: [] };
  estruturadas.forEach((q, i) => {
    const numero = inicio + i + 1;
    const invalida = motivoQuestaoInvalida(q);
    if (invalida) {
      lote.recusadas.push({ numero, tipo: 'estrutura', motivo: invalida, resumo: resumoDaQuestao(q) });
      return;
    }
    const conferida = conferirQuestao(q, criterios);
    if (!conferida.ok) {
      lote.recusadas.push({ numero, tipo: conferida.tipo, motivo: conferida.motivo, resumo: resumoDaQuestao(q) });
      return;
    }
    lote.aprovadas.push(conferida.questao);
    conferida.notas.forEach((nota) => lote.notas!.push({ numero, nota }));
  });
  return lote;
}

// Uma situação-problema diferente por questão pedida à IA: cobre a prova máxima (20) com a folga das rodadas (25).
const CONTEXTOS = [
  'compras e descontos no comércio', 'construção e reforma de uma casa', 'viagem de carro ou ônibus', 'esporte e competições',
  'agricultura e colheita', 'saúde e medicamentos', 'tecnologia e celulares', 'finanças pessoais e poupança',
  'culinária e receitas', 'meio ambiente e reciclagem', 'escola e organização de eventos', 'jardinagem e paisagismo',
  'indústria e produção em fábrica', 'música e espetáculos', 'água e energia em casa', 'mapas e distâncias entre cidades',
  'pesquisa de opinião e votação', 'transporte de cargas e logística', 'artesanato e costura', 'jogos de tabuleiro e sorteios',
  'parque de diversões e brinquedos', 'piscinas e aquários', 'turismo e hospedagem', 'feira livre e hortifrúti',
  'cinema e streaming', 'zoológico e cuidado com animais', 'fotografia e molduras', 'lançamento de drones e foguetes de garrafa PET',
  'padaria e confeitaria', 'bicicletas e ciclovias',
];

// Parte fixa vai no system e primeiro: o Groq reaproveita o prefixo em cache entre lotes e provas
// (tokens em cache não contam no limite de tokens por minuto).
// A IA responde no formato compacto (ver formatoCompacto.ts): mesma informação, bem menos tokens de saída.
export const PROMPT_SISTEMA_QUESTOES = `Você é um especialista em elaboração de questões de Matemática para vestibulares e concursos de ingresso ao Ensino Médio (ETEC, FUVEST, ENEM, VUNESP, FCC, Escola Técnica, entre outros). Responda APENAS com JSON válido e minificado: uma linha, sem indentação, sem markdown, sem texto fora do JSON.

Seu objetivo é criar EXCLUSIVAMENTE questões de MATEMÁTICA com alto nível de contextualização, raciocínio lógico e resolução por etapas, seguindo rigorosamente o estilo dos principais vestibulares brasileiros. Os conteúdos, a quantidade e o contexto de cada questão vêm no pedido do usuário. Toda questão cobra os CONTEÚDOS PEDIDOS: varie a situação e o que se pergunta, NUNCA o conteúdo (nada de regra de três, porcentagem ou sistema quando o pedido é outro).
Cada questão passa por uma conferência automática e por um revisor independente que a resolve sem gabarito: a que quebrar uma regra abaixo é DESCARTADA.

REGRAS OBRIGATÓRIAS PARA CADA QUESTÃO:
1. "enun": enunciado LONGO e bem contextualizado (mínimo 3 linhas), com situação-problema real ambientada no contexto indicado, linguagem formal, dados numéricos precisos (com algarismos) e figuras descritas por texto quando necessário.
2. A MATEMÁTICA NASCE DA SITUAÇÃO: o aluno monta a equação a partir dos dados (área de um terreno ou de uma moldura, produto de dois números, preço × quantidade vendida, altura de um objeto lançado). Fórmula pronta só quando tem sentido real (ex.: altura h(t) = −5t² + 20t + 25 de uma bola). NUNCA invente relações sem sentido, como "a distância entre duas cidades é x² − 4x − 12" ou "o objetivo é custo zero".
3. "campos": 3 ou 4 etapas, em ordem, cada uma uma etapa intermediária ou o resultado final, TODAS com resposta numérica, e a última USA o resultado da equação na situação (perímetro, custo total, tempo restante...). "rot" diz o que o aluno calcula, com a unidade (ex.: "Discriminante (Δ) da equação", "Largura do terreno (m)", "Tela para cercar o terreno (m)"). "resp" é só o número, sem unidade nem texto ("12", "3,5").
4. "conta": a expressão que calcula a etapa, com ponto decimal e só + - * / ^ ( ) √( ). Use SOMENTE números escritos no enunciado e, para o resultado de uma etapa anterior, #1, #2... (NUNCA redigite um resultado). Raiz de equação do 2º grau sempre pela fórmula de Bhaskara. Ex.: terreno de 28 m² com comprimento 3 m maior que a largura (x² + 3x − 28 = 0): "Discriminante (Δ) da equação" → "3^2-4*1*(-28)"; "Largura do terreno (m)" → "(-3+√#1)/(2*1)"; "Tela para cercar o terreno (m)" → "2*(#2+(#2+3))". O sistema calcula cada conta: ela tem de ser a conta certa da etapa.
5. RESPOSTA ÚNICA E ESCONDIDA: cada etapa tem UMA resposta; se a equação tiver duas raízes que servem na situação, o texto diz qual vale e o "rot" também ("Menor preço (R$)"). Nenhum valor pedido aparece no enunciado, nem em outra unidade (1,75 kg → 1750 g) nem como porcentagem; nada de etapa que só repete, converte ou "confirma" um dado.
6. COERÊNCIA: monte a questão DE TRÁS PARA FRENTE: escolha primeiro os resultados (inteiros ou com no máximo 2 casas decimais, e exatos se outra etapa usar), depois os dados, e só então escreva o enunciado. Todos os dados valem ao mesmo tempo, sem contradição, e cada dado é usado. Questões diferentes têm equações diferentes.
   EQUAÇÃO DADA: quando o pedido trouxer a equação de uma questão, use EXATAMENTE essa equação. O enunciado mostra de onde ela vem na situação e a escreve como foi dada. Etapa 1 = "Discriminante (Δ) da equação". Etapa 2 = a raiz positiva, com "rot" dizendo o que ela é na situação (a raiz negativa é descartada pela própria situação). Etapa 3 (e 4, se houver) USA a raiz na situação, com #2 na conta. Escreva SEMPRE as 3 etapas no JSON, inclusive a 1 e a 2 (o sistema refaz as contas delas): capriche na situação e na etapa 3.
7. "erro" de cada campo = a lacuna de aprendizagem associada. Use SEMPRE o nome exato de um item da lista canônica (o de definição mais específica para o erro), sem sinônimos nem variações de singular/plural. Mesma habilidade em vários campos ou questões = EXATAMENTE o mesmo nome, para detectar erros recorrentes.
Lista canônica (nome — definição [pré: pré-requisitos]):
${LISTA_CAUSAS}
8. "diag": o erro é uma HIPÓTESE, não um veredito. É uma árvore de nós que investiga se "erro" é mesmo a causa. Nó = {"perg","resp","conf","se","sa"}; os nós "se" e "sa" levam também "hip". A raiz NÃO leva "hip" (é o "erro" do campo).
   - "perg": curta, direta, SEM contexto, testando SÓ a hipótese (hipótese "Potenciação" → "Quanto é 2³?").
   - "resp": um único número ou palavra, fácil de conferir (ex.: "8").
   - "conf" (OBRIGATÓRIO em todo nó): [pergunta, resposta] testando a MESMA hipótese com outros números (["Quanto é 3²?","9"]). Um erro só não confirma uma lacuna.
   - "se" (se o aluno errar): nó que aprofunda para uma lacuna MAIS BÁSICA. Se a hipótese tem pré-requisitos na lista, "se" é OBRIGATÓRIO e testa um deles (Potenciação → "Operações Básicas": "Quanto é 2 × 2 × 2?"). É assim que o sistema descobre se a dificuldade vem de uma lacuna anterior.
   - "sa" (se o aluno acertar, opcional): nó que testa uma causa ALTERNATIVA para o erro (ex.: "Interpretação de Enunciado").
   - "hip" de "se" e "sa" = nome da lista canônica. No máximo 2 níveis abaixo da raiz.
9. "comuns": de 1 a 3 respostas ERRADAS prováveis para o campo, como [valor, causa]: valor exatamente como o aluno digitaria, causa = nome da lista canônica. Ex.: campo "2³" → [["6","Potenciação"],["5","Operações Básicas"]].
10. Gere EXATAMENTE a quantidade pedida de questões.

Lembre-se: questão estilo vestibular = enunciado rico + dados concretos + resolução em etapas + raciocínio aplicado.

Responda SOMENTE neste formato: {"q":[{"enun":"string","campos":[ETAPA_1,ETAPA_2,ETAPA_3]}]}, com 3 ou 4 etapas em TODA questão, onde cada ETAPA é {"rot":"string","resp":"string","conta":"string","erro":"string","comuns":[["valor","causa"]],"diag":{"perg":"string","resp":"string","conf":["pergunta","resposta"],"se":{"hip":"string","perg":"string","resp":"string","conf":["pergunta","resposta"]},"sa":{"hip":"string","perg":"string","resp":"string","conf":["pergunta","resposta"]}}}`;

/**
 * Ordem dos contextos para UMA avaliação. Sem isso, a questão 1 de toda prova caía sempre em
 * "compras e descontos", a 2 em "reforma" etc., e duas provas do mesmo conteúdo saíam quase iguais.
 * Embaralhada uma vez por avaliação: as questões da mesma prova continuam com contextos diferentes.
 */
export function sortearContextos(aleatorio: () => number = Math.random): string[] {
  const lista = [...CONTEXTOS];
  for (let i = lista.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1));
    [lista[i], lista[j]] = [lista[j], lista[i]];
  }
  return lista;
}

/** Equação do 2º grau escolhida pelo código para uma questão, com tudo o que as etapas 1 e 2 pedem já calculado. */
export interface MoldeEquacao {
  a: number;
  b: number;
  c: number;
  positiva: number;
  negativa: number;
  delta: number;
  /** Como vai no pedido e no enunciado: "2x² − 6x − 56 = 0". */
  equacao: string;
}

/** ax² + bx + c = 0 escrito como no caderno: "x² − 5x − 14 = 0", "2x² + x − 6 = 0". */
export function formatarEquacao(a: number, b: number, c: number): string {
  const termo = (coef: number, variavel: string) =>
    coef === 0 ? '' : ` ${coef < 0 ? '−' : '+'} ${Math.abs(coef) === 1 && variavel ? '' : Math.abs(coef)}${variavel}`;
  return `${a === 1 ? '' : a}x²${termo(b, 'x')}${termo(c, '')} = 0`;
}

/**
 * Equações do 2º grau para as questões de UMA avaliação, todas diferentes: a(x − r₁)(x − r₂) = 0 com uma raiz
 * positiva (a resposta) e uma negativa (que a situação descarta). O código faz as contas das etapas 1 (Δ) e 2 (raiz):
 * na geração real a IA errou o Δ dela em 9 de 22 questões (escrevia b² no lugar de b² − 4ac) e repetia a equação
 * preferida (x² − 5x − 14 = 0 em 3 de 10). A negativa começa em −2: com −1, c = −r₁ e a resposta apareceria no texto.
 */
export function sortearMoldes(aleatorio: () => number = Math.random): MoldeEquacao[] {
  const pares: [number, number][] = [];
  for (let positiva = 2; positiva <= 12; positiva++) {
    for (let negativa = -2; negativa >= -12; negativa--) {
      if (positiva !== -negativa) pares.push([positiva, negativa]); // b = 0 deixaria a equação incompleta
    }
  }
  for (let i = pares.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1));
    [pares[i], pares[j]] = [pares[j], pares[i]];
  }
  return pares
    .map(([positiva, negativa], i) => {
      const a = i % 4 === 3 ? 2 : 1; // uma em cada quatro com a = 2, para não ficar tudo com x² sozinho
      const b = -a * (positiva + negativa);
      const c = a * positiva * negativa;
      return { a, b, c, positiva, negativa, delta: b * b - 4 * a * c, equacao: formatarEquacao(a, b, c) };
    })
    // raiz igual a um coeficiente (2x² − 10x − 100 = 0 tem raiz 10) pareceria resposta escrita no enunciado
    .filter((m) => ![m.a, Math.abs(m.b), Math.abs(m.c)].includes(m.positiva))
    // equações diferentes podem dar o mesmo Δ e a mesma raiz (x² + 6x − 40 e 2x² − 2x − 24: Δ = 196, raiz 4),
    // e o aluno veria o mesmo gabarito duas vezes: fica só a primeira
    .filter((m, i, todos) => todos.findIndex((o) => o.delta === m.delta && o.positiva === m.positiva) === i);
}

/**
 * Põe na questão as contas que o código calculou: etapa 1 = Δ e etapa 2 = raiz positiva da equação sorteada.
 * Os números delas têm de estar no enunciado (a conferência confere): é assim que se garante que o enunciado
 * traz a equação pedida. A etapa 3 em diante continua com a conta da IA.
 */
export function aplicarMolde(q: unknown, molde: MoldeEquacao): unknown {
  if (!ehRegistro(q) || !Array.isArray(q.camposValidacao) || q.camposValidacao.length < 2) return q;
  const [etapa1, etapa2, ...resto] = q.camposValidacao.filter(ehRegistro);
  const n = (v: number) => (v < 0 ? `(${v})` : String(v));
  return {
    ...q,
    camposValidacao: [
      { ...etapa1, label: 'Discriminante (Δ) da equação', conta: `${n(molde.b)}^2-4*${n(molde.a)}*${n(molde.c)}`, respostaCorreta: String(molde.delta) },
      { ...etapa2, conta: `(-${n(molde.b)}+√#1)/(2*${n(molde.a)})`, respostaCorreta: String(molde.positiva) },
      ...resto,
    ],
  };
}

/**
 * Parte variável do pedido: conteúdos, quantidade e um contexto distinto para cada questão do lote.
 * `avisos`: por que questões anteriores desta prova foram descartadas (só nas rodadas de reposição).
 * `moldes`: a equação de cada questão, quando o conteúdo é equação do 2º grau (ver sortearMoldes).
 */
export function montarPedidoLote(
  principais: string,
  detalhados: string,
  qtd: number,
  inicio: number,
  contextosDaProva: readonly string[] = CONTEXTOS,
  avisos: readonly string[] = [],
  moldes?: readonly MoldeEquacao[],
  criterios: CriteriosConteudo = SEM_CRITERIO
): string {
  const contextos = Array.from({ length: qtd }, (_, i) => {
    const n = inicio + i;
    const molde = moldes?.length ? moldes[n % moldes.length] : null;
    const equacao = molde ? ` — equação ${molde.equacao} (raízes ${molde.positiva} e ${molde.negativa})` : '';
    return `Questão ${i + 1}: ${contextosDaProva[n % contextosDaProva.length]}${equacao}`;
  });
  // a IA marcava toda etapa de função afim como "Operações Básicas" (a conta é uma subtração): a prova saía "fora do
  // conteúdo" inteira na 1ª rodada, e só o aviso da reposição corrigia
  const lacunasDoConteudo = [...new Set(criterios.conteudos.flatMap((c) => [...c.nucleo]))];
  const exigencia = lacunasDoConteudo.length
    ? `\nEM TODA QUESTÃO, pelo menos uma etapa tem "erro" igual a ${lacunasDoConteudo.map((n) => `"${n}"`).join(" ou ")}: é o que a prova cobra (etapas só de "Operações Básicas" não contam).`
    : '';
  const reposicao = avisos.length
    ? `\nATENÇÃO: outras questões desta prova foram descartadas por:\n${avisos.map((a) => `- ${a}`).join('\n')}\nNão repita esses problemas.`
    : '';
  return `CONTEÚDOS A SEREM ABORDADOS (toda questão cobra estes conteúdos): ${principais}
DETALHAMENTO / FOCOS ESPECÍFICOS: ${detalhados || 'Cobrir os conteúdos acima com profundidade e diversidade de abordagem.'}
QUANTIDADE DE QUESTÕES: ${qtd}
CONTEXTO DA SITUAÇÃO-PROBLEMA DE CADA QUESTÃO (um diferente para cada uma; o conteúdo matemático continua sendo o pedido acima):
${contextos.join('\n')}${exigencia}${reposicao}`;
}
