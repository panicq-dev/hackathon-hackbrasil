import type { EstruturaQuestao } from "@/src/types";
import { CATALOGO_DIFICULDADES, habilidadesBnccDe, prerequisitosDe } from "./causasRaiz";
import { avaliarExpressao } from "./expressaoMatematica";
import { expandirLoteCompacto } from "./formatoCompacto";

/**
 * Texto enviado à IA para gerar questões. Fica separado da server action para que
 * a action cuide só do fluxo (permissão, banco, lotes) e o prompt possa ser lido sozinho.
 */

export const QUESTOES_POR_LOTE = 3;
const LISTA_CAUSAS = CATALOGO_DIFICULDADES.filter((d) => !d.somenteSistema)
  .map((d) => {
    const pre = prerequisitosDe(d.nome);
    const bncc = habilidadesBnccDe(d.nome).map((h) => h.codigo);
    return `• ${d.nome} — ${d.definicao}${bncc.length ? ` [BNCC: ${bncc.join(' ')}]` : ''}${pre.length ? ` [pré: ${pre.join(', ')}]` : ''}`;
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

//  Conta escrita pela IA → número. Aceita as grafias comuns (sqrt, **, ·, sinal de menos tipográfico).
export function calcularConta(conta: string): number | null {
  const normalizada = conta
    .replace(/sqrt\s*\(/gi, '√(')
    .replace(/\*\*/g, '^')
    .replace(/[·⋅]/g, '*')
    .replace(/[−–—]/g, '-');
  return avaliarExpressao(normalizada);
}

// Número → gabarito no formato brasileiro ("3,5"). Resultado não exato é arredondado para 2 casas.
export function formatarGabarito(valor: number): { resposta: string; arredondado: boolean } {
  const centesimos = Math.round(valor * 100);
  const arredondado = Math.abs(valor * 100 - centesimos) > 1e-6;
  const numero = centesimos / 100 || 0; // evita "-0"
  return { resposta: String(numero).replace('.', ','), arredondado };
}

/**
 * A IA monta a conta de cada etapa e o código faz o cálculo: o gabarito passa a ser o resultado da conta,
 * não o número que a IA escreveu (modelos de linguagem erram aritmética, sobretudo com decimais).
 * Campo sem conta calculável é descartado, assim como o erro comum igual à resposta certa.
 */
export function conferirContas(questao: Registro, numero: number): Registro {
  const campos = Array.isArray(questao.camposValidacao) ? questao.camposValidacao.filter(ehRegistro) : [];
  const gabaritos = new Map<unknown, number>();
  const camposValidos: Registro[] = [];

  for (const campo of campos) {
    const valor = typeof campo.conta === 'string' ? calcularConta(campo.conta) : null;
    if (valor === null) {
      console.warn(`[IA] questão ${numero}: campo "${campo.label}" descartado (sem conta calculável).`);
      continue;
    }
    const { resposta, arredondado } = formatarGabarito(valor);
    const daIa = calcularConta(String(campo.respostaCorreta ?? ''));
    if (daIa === null || Math.abs(daIa - valor) > 0.005) {
      console.info(`[IA] questão ${numero}: gabarito de "${campo.label}" corrigido de "${campo.respostaCorreta}" para "${resposta}".`);
    }
    const valido: Registro = {
      ...campo,
      tipo: 'numero',
      respostaCorreta: resposta,
      label: arredondado ? `${campo.label} (com 2 casas decimais)` : campo.label,
    };
    delete valido.conta; // a conta revela a resposta: não vai para o banco nem para o aluno
    gabaritos.set(campo.id, Number(resposta.replace(',', '.')));
    camposValidos.push(valido);
  }

  const mapeamentoDeErros = (Array.isArray(questao.mapeamentoDeErros) ? questao.mapeamentoDeErros.filter(ehRegistro) : [])
    .filter((m) => gabaritos.has(m.id))
    .map((m) => {
      if (!Array.isArray(m.errosComuns)) return m;
      const certo = gabaritos.get(m.id)!;
      const errosComuns = m.errosComuns.filter((e) => {
        const v = ehRegistro(e) ? calcularConta(String(e.valor ?? '')) : null;
        return v === null || Math.abs(v - certo) > 0.0001;
      });
      return { ...m, errosComuns };
    });

  return { ...questao, camposValidacao: camposValidos, mapeamentoDeErros };
}

// Questão gerada pela IA precisa de pelo menos 2 etapas com gabarito calculado.
const MINIMO_CAMPOS_CONFERIDOS = 2;

/**
 * Fica com as questões do lote que têm a estrutura mínima completa e descarta só as incompletas.
 * Antes, uma questão incompleta derrubava o lote inteiro e a IA era chamada de novo.
 * Devolve null (a IA é pedida de novo) só quando nenhuma questão serve.
 */
export function validarLoteQuestoes(dados: unknown, inicio = 0): EstruturaQuestao[] | null {
  // a IA responde no formato compacto ({"q":[...]}); o formato completo antigo também passa
  const compacto = ehRegistro(dados) && Array.isArray(dados.q);
  const questoes = (expandirLoteCompacto(dados, inicio) ?? (dados as { questoes?: unknown }))?.questoes;
  if (!Array.isArray(questoes) || questoes.length === 0) {
    console.warn('[IA] lote sem questões reconhecíveis. Chaves recebidas:', ehRegistro(dados) ? Object.keys(dados) : typeof dados);
    return null;
  }

  const validas: EstruturaQuestao[] = [];
  questoes.forEach((original, i) => {
    let q = original;
    if (ehRegistro(q) && !Array.isArray(q.mapeamentoDeErros) && Array.isArray(q.camposValidacao)) {
      const mapa = mapeamentoDosCampos(q.camposValidacao);
      if (mapa) q = { ...q, mapeamentoDeErros: mapa };
    }
    // só a resposta compacta traz as contas; questões antigas (banco, formato completo) seguem como estão
    if (compacto && ehRegistro(q)) q = conferirContas(q, inicio + i + 1);
    const conferidos = ehRegistro(q) && Array.isArray(q.camposValidacao) ? q.camposValidacao.length : 0;
    const motivo = motivoQuestaoInvalida(q) ??
      (compacto && conferidos < MINIMO_CAMPOS_CONFERIDOS ? `só ${conferidos} campo(s) com conta calculável` : null);
    if (motivo) console.warn(`[IA] questão ${inicio + i + 1} descartada: ${motivo}.`);
    else validas.push(q as EstruturaQuestao);
  });
  return validas.length ? validas : null;
}

// Uma situação-problema diferente por questão da prova (cobre a prova máxima, de 20 questões).
const CONTEXTOS = [
  'compras e descontos no comércio', 'construção e reforma de uma casa', 'viagem de carro ou ônibus', 'esporte e competições',
  'agricultura e colheita', 'saúde e medicamentos', 'tecnologia e celulares', 'finanças pessoais e poupança',
  'culinária e receitas', 'meio ambiente e reciclagem', 'escola e organização de eventos', 'jardinagem e paisagismo',
  'indústria e produção em fábrica', 'música e espetáculos', 'água e energia em casa', 'mapas e distâncias entre cidades',
  'pesquisa de opinião e votação', 'transporte de cargas e logística', 'artesanato e costura', 'jogos de tabuleiro e sorteios',
];

// Parte fixa vai no system e primeiro: o Groq reaproveita o prefixo em cache entre lotes e provas.
// A IA responde no formato compacto (ver formatoCompacto.ts): mesma informação, bem menos tokens de saída.
export const PROMPT_SISTEMA_QUESTOES = `Você é um especialista em elaboração de questões de Matemática para vestibulares e concursos de ingresso ao Ensino Médio (ETEC, FUVEST, ENEM, VUNESP, FCC, Escola Técnica, entre outros). Responda APENAS com JSON válido e minificado: uma linha, sem indentação, sem markdown, sem texto fora do JSON.

Crie EXCLUSIVAMENTE questões de MATEMÁTICA contextualizadas, com raciocínio lógico e resolução por etapas, no estilo dos principais vestibulares brasileiros. Conteúdos, quantidade e contexto de cada questão vêm no pedido do usuário. JAMAIS gere outras matérias.

REGRAS PARA CADA QUESTÃO:
1. "enun": enunciado LONGO e bem contextualizado (mínimo 3 linhas), com situação-problema real no contexto indicado, linguagem formal, dados numéricos precisos e figuras descritas por texto quando necessário.
2. A questão exige MÚLTIPLAS ETAPAS de resolução (pelo menos 2 passos matemáticos distintos).
3. "campos": 3 ou 4 etapas, TODAS com resposta numérica. "rot" diz, com as palavras da situação e a unidade, o que o aluno calcula naquela etapa (ex.: "Área do piso (m²)", "Largura do terreno (m)", "Valor de cada parcela (R$)", "Tempo até o encontro (h)"). PROIBIDO rótulo genérico ou de procedimento: "Δ", "Discriminante", "Raízes", "Maior raiz", "Menor raiz", "Equação montada", "Resultado final". "resp" é só o número, sem unidade nem texto ("12", "3,5").
   "conta": a expressão que calcula "resp" a partir dos números do enunciado, com ponto decimal e só + - * / ^ ( ) e √( ), sem letras nem unidades. Ex.: largura que é a raiz positiva de x² + 3x − 28 = 0 → "(-3+√(3^2-4*1*(-28)))/(2*1)". O sistema calcula a conta e usa o resultado como gabarito: ela tem que ser a conta certa daquela etapa.
4. "erro" de cada campo = a lacuna de aprendizagem associada. Use SEMPRE o nome exato de um item da lista canônica (o de definição mais específica para o erro), sem sinônimos nem variações de singular/plural. Mesma habilidade em vários campos ou questões = EXATAMENTE o mesmo nome, para detectar erros recorrentes.
Lista canônica (nome — definição [pré: pré-requisitos]):
${LISTA_CAUSAS}
5. Gere EXATAMENTE a quantidade pedida de questões.
6. "diag": o erro é uma HIPÓTESE, não um veredito. É uma árvore de nós que investiga se "erro" é mesmo a causa. Nó = {"perg","resp","conf","se","sa"}; os nós "se" e "sa" levam também "hip". A raiz NÃO leva "hip" (é o "erro" do campo).
   - "perg": curta, direta, SEM contexto, testando SÓ a hipótese (hipótese "Potenciação" → "Quanto é 2³?").
   - "resp": um único número ou palavra, fácil de conferir (ex.: "8").
   - "conf" (OBRIGATÓRIO em todo nó): [pergunta, resposta] testando a MESMA hipótese com outros números (["Quanto é 3²?","9"]). Um erro só não confirma uma lacuna.
   - "se" (se o aluno errar): nó que aprofunda para uma lacuna MAIS BÁSICA. Se a hipótese tem pré-requisitos na lista, "se" é OBRIGATÓRIO e testa um deles (Potenciação → "Operações Básicas": "Quanto é 2 × 2 × 2?"). É assim que o sistema descobre se a dificuldade vem de uma lacuna anterior.
   - "sa" (se o aluno acertar, opcional): nó que testa uma causa ALTERNATIVA para o erro (ex.: "Interpretação de Enunciado").
   - "hip" de "se" e "sa" = nome da lista canônica. No máximo 2 níveis abaixo da raiz.
7. "comuns": de 1 a 3 respostas ERRADAS prováveis para o campo, como [valor, causa]: valor exatamente como o aluno digitaria, causa = nome da lista canônica. Ex.: campo "2³" → [["6","Potenciação"],["5","Operações Básicas"]].
8. NÚMEROS E COERÊNCIA:
   - Monte a questão DE TRÁS PARA FRENTE: escolha primeiro o resultado de cada etapa (inteiro ou com no máximo 2 casas decimais), depois os dados, e só então escreva o enunciado.
   - Equação do 2º grau: parta de duas raízes INTEIRAS r₁ e r₂ e de um "a" inteiro de 1 a 5; a equação é a(x − r₁)(x − r₂) = 0 expandida (b e c inteiros). NUNCA use coeficientes decimais. Função definida por pontos: escolha primeiro a, b e c inteiros e calcule os pontos a partir deles.
   - O enunciado dá todos os dados que a resolução usa, e só eles. Não invente relações que o texto não sustenta e NUNCA revele no enunciado um valor que o aluno deve encontrar. Se o contexto indicado não comportar o conteúdo com naturalidade, use nele uma situação simples (área de um terreno retangular, preço × quantidade, distância = velocidade × tempo).
   - Cada resultado tem que fazer sentido na situação: nada de custo zero, distância negativa ou número fracionário de pessoas. Se uma raiz não servir (negativa, por exemplo), o campo pede a que serve.

Varie o estilo entre as questões, sempre dentro dos conteúdos pedidos: aplicação com dados reais (porcentagem, juros, desconto); geometria plana e espacial (área, volume); álgebra com equação de 1º ou 2º grau em contexto; funções (afim, quadrática) com gráfico descrito; probabilidade e estatística com tabela descrita; razão, proporção e regra de três no cotidiano. Questão estilo vestibular = enunciado rico + dados concretos + resolução em etapas + raciocínio aplicado.

Responda SOMENTE neste formato: {"q":[{"enun":"string","campos":[{"rot":"string","resp":"string","conta":"string","erro":"string","comuns":[["valor","causa"]],"diag":{"perg":"string","resp":"string","conf":["pergunta","resposta"],"se":{"hip":"string","perg":"string","resp":"string","conf":["pergunta","resposta"]},"sa":{"hip":"string","perg":"string","resp":"string","conf":["pergunta","resposta"]}}}]}]}`;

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

/** Parte variável do pedido: conteúdos, quantidade e um contexto distinto para cada questão do lote. */
export function montarPedidoLote(
  principais: string,
  detalhados: string,
  qtd: number,
  inicio: number,
  contextosDaProva: readonly string[] = CONTEXTOS
): string {
  const contextos = Array.from({ length: qtd }, (_, i) => `Questão ${i + 1}: ${contextosDaProva[(inicio + i) % contextosDaProva.length]}`);
  return `CONTEÚDOS A SEREM ABORDADOS: ${principais}
DETALHAMENTO / FOCOS ESPECÍFICOS: ${detalhados || 'Cobrir os conteúdos acima com profundidade e diversidade de abordagem.'}
QUANTIDADE DE QUESTÕES: ${qtd}
CONTEXTO DA SITUAÇÃO-PROBLEMA DE CADA QUESTÃO (um diferente para cada uma; o conteúdo matemático continua sendo o pedido acima):
${contextos.join('\n')}`;
}
