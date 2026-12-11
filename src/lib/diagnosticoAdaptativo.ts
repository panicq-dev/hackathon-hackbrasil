/**
 * Diagnóstico adaptativo: um erro é um SINTOMA, e várias causas competem para explicá-lo.
 *
 * Grafo de estados no estilo LangGraph, sem a dependência:
 *   - Estado (State)     → EstadoDiagnostico: investigações + conclusões + memória da prova
 *   - Nó (Node)          → uma pergunta diagnóstica, que testa UMA hipótese
 *   - Roteamento (Edge)  → escolherPergunta(): a pergunta que mais informa sobre as hipóteses líderes
 *   - Interrupt          → o grafo pausa em cada pergunta esperando o aluno
 *   - Checkpoint         → o estado é JSON puro, salvo no banco
 *
 * Hipóteses concorrentes: cada causa possível tem uma crença (log-odds). Errar uma pergunta da
 * hipótese a fortalece, acertar a enfraquece. As árvores geradas pela IA viram um banco de
 * perguntas; as arestas seErrar/seAcertar só desempatam. A prova inteira compartilha evidências,
 * e os pré-requisitos do catálogo permitem separar a dificuldade observada da sua origem.
 * Nenhuma chamada à IA acontece aqui.
 */
import { ErroComum, EstruturaQuestao, NoDiagnostico } from "@/src/types";
import { verificarAcerto } from "./desempenho";
import {
  agruparCausasRaiz,
  canonicalizarCausaRaiz,
  prerequisitosDe,
  tipoDaCausa,
  TipoDificuldade,
} from "./causasRaiz";
import { diagnosticoRapidoDemais, SinaisCampo, sinaisDaQuestao, tempoNormalizado } from "./sinaisResposta";
import { respostaConferidaDaPergunta } from "./conferenciaQuestoes";

export const CAUSA_PROCEDIMENTO = "Erro de Procedimento";
export const CAUSA_INTERPRETACAO = "Interpretação de Enunciado";
export const CAUSA_CHUTE = "Possível Chute";
/** Limite de perguntas por erro, para não virar uma segunda prova. */
export const MAX_PERGUNTAS_POR_ERRO = 4;
/** Reinvestigações extras por prova (retestar chute, repescagem). */
export const MAX_REINVESTIGACOES_POR_PROVA = 6;

/**
 * shortcut: valores heurísticos, não calibrados com alunos reais; ajustar com dados de uso.
 * Uma pergunta diagnóstica acerta o veredito ~6 em 7 vezes: errar multiplica a chance da
 * hipótese por 6, acertar divide por 6.
 */
const FATOR_PERGUNTA = Math.log(6);
/** Sinais mais fracos (erro típico, dado copiado, causa explicada por outra, campo da prova). */
const FATOR_SINAL = Math.log(2);
const CONFIRMA = 0.85;
const DESCARTA = 0.15;
const PROVAVEL = 0.6;
/** Abaixo disso, nenhuma pergunta vale o tempo do aluno: a investigação conclui. */
const GANHO_MINIMO = 0.1;

const logit = (p: number) => Math.log(p / (1 - p));
const chance = (l: number) => 1 / (1 + Math.exp(-l));
const PRIOR_PRINCIPAL = 0;
const PRIOR_ALTERNATIVA = logit(0.4);
const PRIOR_PREREQUISITO = logit(0.3);

export type Confianca = "alta" | "media" | "baixa";
const NIVEIS: Confianca[] = ["baixa", "media", "alta"];

/** Uma pergunta do banco: vem de um nó da árvore ou da confirmação dele. */
interface PerguntaBanco {
  hipotese: string;
  pergunta: string;
  respostaCorreta: string | number;
  /** Profundidade pela cadeia seErrar: quanto maior, mais fundamental a lacuna. */
  nivel: number;
  /** Hipóteses testadas logo abaixo (seErrar): o nó é pré-requisito do de cima. */
  basicas: string[];
  seErrar?: string;
  seAcertar?: string;
}

export interface Investigacao {
  campoId: string;
  hipoteseInicial: string;
  arvore: NoDiagnostico;
  /** Crença de cada hipótese concorrente, em log-odds. */
  crencas: Record<string, number>;
  /** Erros em perguntas que testaram cada hipótese (evidência a favor). */
  erros: Record<string, number>;
  /** Quão fundamental é cada hipótese (maior = mais básica). */
  niveis: Record<string, number>;
  /** Perguntas que esta investigação já fez e que contaram. */
  feitas: string[];
  ultima?: { pergunta: string; acertou: boolean };
  /** Causa sugerida pela resposta errada bater com um erro típico previsto. */
  pista?: string;
  sinais?: SinaisCampo;
  /** Reinvestigação extra (conta no limite e não é reinvestigada de novo). */
  extra?: boolean;
  /** Repescagem: só testa esta hipótese, com uma pergunta. */
  foco?: string;
}

export interface Conclusao {
  campoId: string;
  hipoteseInicial: string;
  causaRaiz: string;
  tipo: TipoDificuldade;
  confianca: Confianca;
  confirmadas: string[];
  descartadas: string[];
  /** Quando a causa é uma lacuna mais fundamental: a dificuldade que apareceu no erro. */
  observada?: string;
  /** Origem provável, mais fraca que a causa: fica como suspeita. */
  origem?: { causa: string; confianca: Confianca };
  arvore?: NoDiagnostico;
  sinais?: SinaisCampo;
  extra?: boolean;
}

/** Evidências que valem para a prova inteira, não só para um erro. */
interface MemoriaProva {
  /** Soma das respostas a perguntas diagnósticas, por hipótese (log-odds). */
  crencas: Record<string, number>;
  erros: Record<string, number>;
  /** Perguntas já respondidas: nenhuma se repete. */
  usadas: string[];
  /** Acertos e erros nos campos da prova, pela causa provável de cada campo. */
  campos: Record<string, { acertos: number; erros: number }>;
}

export interface EstadoDiagnostico {
  passo: number;
  pendentes: Investigacao[];
  concluidas: Conclusao[];
  /** Tempos do aluno, para calibrar o que é "rápido demais" para ele. */
  ritmo?: { questoes: number[]; diagnosticos: number[] };
  /** Retestes de chute, liberados depois da próxima questão (ou na repescagem). */
  adiadas?: Investigacao[];
  extrasUsados?: number;
  repescagemFeita?: boolean;
  /** Todas as perguntas diagnósticas da prova vista até agora. */
  banco?: PerguntaBanco[];
  memoria?: MemoriaProva;
}

function memoriaVazia(): MemoriaProva {
  return { crencas: {}, erros: {}, usadas: [], campos: {} };
}

function temOrcamento(estado: EstadoDiagnostico): boolean {
  return (estado.extrasUsados ?? 0) < MAX_REINVESTIGACOES_POR_PROVA;
}

export function estadoVazio(): EstadoDiagnostico {
  return { passo: 0, pendentes: [], concluidas: [], ritmo: { questoes: [], diagnosticos: [] }, banco: [], memoria: memoriaVazia() };
}

function mudarNivel(c: Confianca, passos: number): Confianca {
  return NIVEIS[Math.min(2, Math.max(0, NIVEIS.indexOf(c) + passos))];
}

const ehConteudo = (h: string) => tipoDaCausa(h) === "conceitual";

/** Achata a árvore num banco de perguntas, guardando as arestas só para desempate. */
function perguntasDaArvore(no: NoDiagnostico | undefined, nivel = 0): PerguntaBanco[] {
  if (!no) return [];
  const base = {
    hipotese: no.hipotese,
    nivel,
    basicas: no.seErrar ? [no.seErrar.hipotese] : [],
    seErrar: no.seErrar?.pergunta,
    seAcertar: no.seAcertar?.pergunta,
  };
  return [
    { ...base, pergunta: no.pergunta, respostaCorreta: no.respostaCorreta },
    ...(no.confirmacao ? [{ ...base, ...no.confirmacao }] : []),
    ...perguntasDaArvore(no.seErrar, nivel + 1),
    ...perguntasDaArvore(no.seAcertar, nivel),
  ];
}

function juntarBanco(banco: PerguntaBanco[], novas: PerguntaBanco[]): PerguntaBanco[] {
  const vistas = new Set(banco.map((p) => p.pergunta));
  return [...banco, ...novas.filter((p) => !vistas.has(p.pergunta) && vistas.add(p.pergunta))];
}

/** Hipóteses mais básicas que `h`: as da árvore (seErrar) e os pré-requisitos do catálogo. */
function maisBasicas(h: string, perguntas: PerguntaBanco[]): string[] {
  const daArvore = perguntas.filter((p) => p.hipotese === h).flatMap((p) => p.basicas);
  return [...new Set([...daArvore, ...prerequisitosDe(h)])];
}

const p = (inv: Investigacao, h: string) => chance(inv.crencas[h] ?? PRIOR_ALTERNATIVA);

/** Quanto a resposta a uma pergunta da hipótese reduz a incerteza sobre ela (bits). */
function ganhoDeInformacao(prob: number): number {
  const acerto = chance(FATOR_PERGUNTA); // P(errar | tem a lacuna)
  const entropia = (x: number) => (x <= 0 || x >= 1 ? 0 : -x * Math.log2(x) - (1 - x) * Math.log2(1 - x));
  const pErrar = prob * acerto + (1 - prob) * (1 - acerto);
  const seErrar = (prob * acerto) / pErrar;
  const seAcertar = (prob * (1 - acerto)) / (1 - pErrar);
  return entropia(prob) - pErrar * entropia(seErrar) - (1 - pErrar) * entropia(seAcertar);
}

/** Decidida: descartada, ou confirmada com duas evidências. Não precisa de mais perguntas. */
function decidida(inv: Investigacao, h: string): boolean {
  const prob = p(inv, h);
  return prob <= DESCARTA || (prob >= CONFIRMA && (inv.erros[h] ?? 0) + (inv.pista === h ? 1 : 0) >= 2);
}

function candidatas(inv: Investigacao, estado: EstadoDiagnostico): PerguntaBanco[] {
  const usadas = new Set([...(estado.memoria?.usadas ?? []), ...inv.feitas]);
  return juntarBanco(perguntasDaArvore(inv.arvore), estado.banco ?? []).filter(
    (q) => q.hipotese in inv.crencas && !usadas.has(q.pergunta) && (!inv.foco || q.hipotese === inv.foco)
  );
}

/**
 * Seleção orientada por evidência: a pergunta cuja resposta mais informa, pesada pela crença
 * (testar a líder é o que separa as duas primeiras). Empate: segue a aresta da árvore.
 */
function escolherPergunta(inv: Investigacao, estado: EstadoDiagnostico): PerguntaBanco | null {
  if (inv.feitas.length >= (inv.foco ? 1 : MAX_PERGUNTAS_POR_ERRO)) return null;
  const aresta = inv.ultima;
  let melhor: PerguntaBanco | null = null;
  let melhorNota = GANHO_MINIMO;
  for (const q of candidatas(inv, estado)) {
    if (decidida(inv, q.hipotese)) continue;
    const prob = p(inv, q.hipotese);
    const segue = aresta && aresta.pergunta !== q.pergunta && seguirAresta(inv, aresta, q) ? 1e-3 : 0;
    const nota = prob * ganhoDeInformacao(prob) + segue;
    if (nota > melhorNota + 1e-9) {
      melhor = q;
      melhorNota = nota;
    }
  }
  return melhor;
}

function seguirAresta(inv: Investigacao, ultima: { pergunta: string; acertou: boolean }, q: PerguntaBanco): boolean {
  const anterior = perguntasDaArvore(inv.arvore).find((x) => x.pergunta === ultima.pergunta);
  return (ultima.acertou ? anterior?.seAcertar : anterior?.seErrar) === q.pergunta;
}

/** Crenças iniciais: hipóteses da árvore, interpretação e pré-requisitos, mais o que a prova já mostrou. */
function novaInvestigacao(
  estado: EstadoDiagnostico,
  campoId: string,
  arvore: NoDiagnostico,
  hipoteseInicial: string,
  pista: string | undefined,
  sinais: SinaisCampo | undefined,
  extra?: Partial<Investigacao>
): Investigacao {
  const memoria = estado.memoria ?? memoriaVazia();
  const banco = juntarBanco(perguntasDaArvore(arvore), estado.banco ?? []);
  const crencas: Record<string, number> = {};
  const niveis: Record<string, number> = {};
  const erros: Record<string, number> = {};
  const incluir = (h: string, prior: number, nivel: number) => {
    if (!(h in crencas)) crencas[h] = prior + (memoria.crencas[h] ?? 0);
    niveis[h] = Math.max(niveis[h] ?? 0, nivel);
    erros[h] = memoria.erros[h] ?? 0;
  };

  for (const q of perguntasDaArvore(arvore)) {
    incluir(q.hipotese, q.hipotese === arvore.hipotese ? PRIOR_PRINCIPAL : PRIOR_ALTERNATIVA, q.nivel);
  }
  incluir(CAUSA_INTERPRETACAO, PRIOR_ALTERNATIVA, 0);

  // pré-requisitos do catálogo: só entram se houver como testá-los (pergunta no banco ou campo da prova)
  for (const h of Object.keys(crencas)) {
    for (const pre of prerequisitosDe(h)) {
      const campo = memoria.campos[pre];
      if (pre in crencas) continue;
      if (!banco.some((q) => q.hipotese === pre) && !campo) continue;
      incluir(pre, PRIOR_PREREQUISITO + ((campo?.erros ?? 0) - (campo?.acertos ?? 0)) * FATOR_SINAL, (niveis[h] ?? 0) + 1);
      erros[pre] += campo?.erros ?? 0;
    }
  }

  if (pista) {
    incluir(pista, PRIOR_ALTERNATIVA, 0);
    crencas[pista] += FATOR_SINAL;
  }
  if (sinais?.copiouDado) crencas[CAUSA_INTERPRETACAO] += FATOR_SINAL;

  const inv: Investigacao = { campoId, hipoteseInicial, arvore, crencas, erros, niveis, feitas: [], pista, sinais, ...extra };
  // conteúdo já confirmado na prova explica o erro: interpretação perde força
  if (Object.keys(crencas).some((h) => ehConteudo(h) && decidida(inv, h) && p(inv, h) >= CONFIRMA)) {
    crencas[CAUSA_INTERPRETACAO] -= FATOR_SINAL;
  }
  return inv;
}

function nivelDe(inv: Investigacao, h: string): Confianca {
  const prob = p(inv, h);
  const evidencias = (inv.erros[h] ?? 0) + (inv.pista === h ? 1 : 0);
  if (prob >= CONFIRMA && evidencias >= 2) return "alta";
  return prob >= PROVAVEL ? "media" : "baixa";
}

/**
 * Conclusão pela hipótese mais forte, não pela última perguntada. Entre as prováveis, separa a
 * dificuldade observada (mais forte, mais perto do sintoma) da origem (mais fundamental).
 * Sem nenhuma provável, os sinais dizem o que houve: chute, interpretação ou procedimento.
 */
function concluir(inv: Investigacao, respostaChutada: boolean): Conclusao {
  const s = inv.sinais;
  const chute = Boolean(s?.suspeitaChute || respostaChutada);
  const hipoteses = Object.keys(inv.crencas);
  const descartadas = hipoteses.filter((h) => p(inv, h) <= DESCARTA);
  const provaveis = hipoteses
    .filter((h) => p(inv, h) >= PROVAVEL && ((inv.erros[h] ?? 0) > 0 || (inv.pista === h && !chute)))
    .sort((a, b) => (inv.niveis[a] ?? 0) - (inv.niveis[b] ?? 0));

  const base = { campoId: inv.campoId, hipoteseInicial: inv.hipoteseInicial, descartadas, arvore: inv.arvore, sinais: inv.sinais, extra: inv.extra };

  if (provaveis.length === 0) {
    const interpretacao = s && !descartadas.includes(CAUSA_INTERPRETACAO) && (s.copiouDado || !s.acertouEtapaAnterior);
    const causaRaiz = chute ? CAUSA_CHUTE : interpretacao ? CAUSA_INTERPRETACAO : CAUSA_PROCEDIMENTO;
    // descartar o conteúdo por pergunta ou um dado copiado são evidências concretas
    const confianca: Confianca = chute ? "baixa" : descartadas.length > 0 || s?.copiouDado ? "media" : "baixa";
    return { ...base, causaRaiz, tipo: tipoDaCausa(causaRaiz), confianca, confirmadas: [] };
  }

  const peso = (h: string) => NIVEIS.indexOf(nivelDe(inv, h));
  const observada = provaveis.reduce((a, b) => (peso(b) > peso(a) ? b : a));
  const origem = provaveis.at(-1) as string;
  const origemVence = origem !== observada && peso(origem) >= peso(observada);
  const causaRaiz = origemVence ? origem : observada;

  return {
    ...base,
    causaRaiz,
    tipo: tipoDaCausa(causaRaiz),
    confianca: nivelDe(inv, causaRaiz),
    confirmadas: provaveis,
    ...(origemVence ? { observada } : {}),
    ...(origem !== causaRaiz && (inv.niveis[origem] ?? 0) > (inv.niveis[causaRaiz] ?? 0)
      ? { origem: { causa: origem, confianca: nivelDe(inv, origem) } }
      : {}),
  };
}

/**
 * Campos diferentes confirmando o mesmo conteúdo são evidências independentes: quem já tinha
 * concluído sobe para alta; um descarte do conteúdo enfraquece quem o tinha confirmado.
 */
function combinarEvidencias(concluidas: Conclusao[], nova: Conclusao): Conclusao[] {
  const confirmouConteudo = nova.tipo === "conceitual" && nova.confirmadas.includes(nova.causaRaiz);
  const atualizadas = concluidas.map((c) => {
    if (c.campoId === nova.campoId || c.tipo !== "conceitual" || !c.confirmadas.includes(c.causaRaiz)) return c;
    if (confirmouConteudo && c.causaRaiz === nova.causaRaiz && nova.confianca === "alta") {
      return { ...c, confianca: "alta" as Confianca };
    }
    if (nova.descartadas.includes(c.causaRaiz)) return { ...c, confianca: mudarNivel(c.confianca, -1) };
    return c;
  });
  return [...atualizadas, nova];
}

/** Fecha uma investigação: guarda a conclusão (a mais nova vale por campo) e agenda reteste de chute. */
function registrarConclusao(estado: EstadoDiagnostico, inv: Investigacao, conclusao: Conclusao): EstadoDiagnostico {
  const concluidas = combinarEvidencias(
    estado.concluidas.filter((c) => c.campoId !== conclusao.campoId),
    conclusao
  );
  let { adiadas = [], extrasUsados = 0 } = estado;
  if (conclusao.causaRaiz === CAUSA_CHUTE && !inv.extra && temOrcamento(estado)) {
    // chute não diz nada: a mesma investigação volta mais adiante, agora sem a suspeita
    const sinais = inv.sinais && { ...inv.sinais, suspeitaChute: false };
    adiadas = [...adiadas, { ...inv, sinais, feitas: [], ultima: undefined, extra: true }];
    extrasUsados++;
  }
  return { ...estado, concluidas, adiadas, extrasUsados };
}

/** Conclui as investigações da frente que não têm mais pergunta útil a fazer. */
function avancar(estado: EstadoDiagnostico, respostaChutada = false): EstadoDiagnostico {
  let atual = estado;
  for (let chutada = respostaChutada; ; chutada = false) {
    const [frente, ...resto] = atual.pendentes;
    if (!frente || (!chutada && escolherPergunta(frente, atual))) return atual;
    atual = registrarConclusao({ ...atual, pendentes: resto }, frente, concluir(frente, chutada));
  }
}

/**
 * Repescagem, depois da última questão: libera os retestes de chute e, para cada conclusão
 * média, faz uma pergunta ainda não usada da mesma hipótese. Prioriza os conteúdos que somam
 * mais erros. Roda uma vez só.
 */
export function iniciarRepescagem(estado: EstadoDiagnostico): EstadoDiagnostico {
  if (estado.repescagemFeita) return estado;
  const frequencia = (causa: string) => estado.concluidas.filter((c) => c.causaRaiz === causa).length;
  const vagas = MAX_REINVESTIGACOES_POR_PROVA - (estado.extrasUsados ?? 0);

  const repescagens = estado.concluidas
    .filter((c) => c.confianca === "media" && !c.extra && c.arvore && c.confirmadas.includes(c.causaRaiz))
    .sort((a, b) => frequencia(b.causaRaiz) - frequencia(a.causaRaiz))
    .map((c) =>
      novaInvestigacao(estado, c.campoId, c.arvore as NoDiagnostico, c.hipoteseInicial, undefined, c.sinais, {
        foco: c.causaRaiz,
        extra: true,
      })
    )
    .filter((inv) => escolherPergunta(inv, estado))
    .slice(0, Math.max(0, vagas));

  return avancar({
    ...estado,
    pendentes: [...estado.pendentes, ...(estado.adiadas ?? []), ...repescagens],
    adiadas: [],
    extrasUsados: (estado.extrasUsados ?? 0) + repescagens.length,
    repescagemFeita: true,
  });
}

function erroTipico(errosComuns: ErroComum[] | undefined, resposta: string | number | undefined): string | undefined {
  const achado = errosComuns?.find((e) => verificarAcerto(e.valor, resposta));
  return achado ? canonicalizarCausaRaiz(achado.causa) : undefined;
}

/**
 * Registra a questão na memória da prova (perguntas no banco, acertos por causa) e abre uma
 * investigação para cada campo errado que tem árvore diagnóstica.
 */
export function adicionarQuestao(
  estado: EstadoDiagnostico,
  questao: EstruturaQuestao,
  respostas: Record<string, string | number>,
  tempoMs?: number
): EstadoDiagnostico {
  const ritmo = estado.ritmo ?? { questoes: [], diagnosticos: [] };
  const banco = (questao.mapeamentoDeErros ?? []).reduce(
    (b, m) => juntarBanco(b, [...perguntasDaArvore(m.diagnostico), ...(m.perguntasPrerequisito ?? []).flatMap((n) => perguntasDaArvore(n))]),
    estado.banco ?? []
  );
  const comBanco: EstadoDiagnostico = { ...estado, banco, memoria: estado.memoria ?? memoriaVazia() };

  const novas: Investigacao[] = [];
  for (const [campoId, sinais] of sinaisDaQuestao(questao, respostas, tempoMs, ritmo.questoes)) {
    const mapa = questao.mapeamentoDeErros?.find((m) => m.id === campoId);
    if (!mapa?.diagnostico) continue; // sem árvore: mantém o comportamento antigo (erroProvavel direto)
    const pista = erroTipico(mapa.errosComuns, respostas[campoId]);
    novas.push(novaInvestigacao(comBanco, campoId, mapa.diagnostico, pista ?? mapa.erroProvavel, pista, sinais));
  }

  // evidência passiva para os pré-requisitos: como o aluno foi em cada causa nos campos da prova
  const campos = { ...comBanco.memoria!.campos };
  for (const campo of questao.camposValidacao ?? []) {
    const causa = questao.mapeamentoDeErros?.find((m) => m.id === campo.id)?.erroProvavel;
    if (!causa) continue;
    const chave = canonicalizarCausaRaiz(causa);
    const atual = campos[chave] ?? { acertos: 0, erros: 0 };
    campos[chave] = verificarAcerto(campo.respostaCorreta, respostas[campo.id])
      ? { ...atual, acertos: atual.acertos + 1 }
      : { ...atual, erros: atual.erros + 1 };
  }

  const novoRitmo =
    tempoMs === undefined ? ritmo : { ...ritmo, questoes: [...ritmo.questoes, tempoNormalizado(questao, tempoMs)] };
  return avancar({
    ...comBanco,
    memoria: { ...comBanco.memoria!, campos },
    ritmo: novoRitmo,
    // retestes de chute entram depois dos erros desta questão: "mais adiante", não em seguida
    pendentes: [...estado.pendentes, ...novas, ...(estado.adiadas ?? [])],
    adiadas: [],
  });
}

export function iniciarDiagnostico(
  questoes: EstruturaQuestao[],
  respostas: Record<string, string | number>
): EstadoDiagnostico {
  return questoes.reduce((estado, q) => adicionarQuestao(estado, q, respostas), estadoVazio());
}

export function perguntaAtual(estado: EstadoDiagnostico): string | null {
  const atual = estado.pendentes[0];
  return atual ? escolherPergunta(atual, estado)?.pergunta ?? null : null;
}

/** Executa um passo do grafo com a resposta do aluno e devolve o novo estado. */
export function responderDiagnostico(
  estado: EstadoDiagnostico,
  resposta: string | number,
  tempoMs?: number
): EstadoDiagnostico {
  const [atual, ...resto] = estado.pendentes;
  const q = atual && escolherPergunta(atual, estado);
  if (!atual || !q) return estado;

  const acertou = verificarAcerto(q.respostaCorreta, resposta);
  const ritmo = estado.ritmo ?? { questoes: [], diagnosticos: [] };
  const base: EstadoDiagnostico = {
    ...estado,
    passo: estado.passo + 1,
    ritmo: tempoMs === undefined ? ritmo : { ...ritmo, diagnosticos: [...ritmo.diagnosticos, tempoMs] },
  };

  // erro rápido demais não é evidência de lacuna: encerra como possível chute
  if (!acertou && diagnosticoRapidoDemais(tempoMs, ritmo.diagnosticos)) return avancar(base, true);

  const h = q.hipotese;
  const delta = acertou ? -FATOR_PERGUNTA : FATOR_PERGUNTA;
  const crencas = { ...atual.crencas, [h]: atual.crencas[h] + delta };
  const erros = { ...atual.erros, [h]: (atual.erros[h] ?? 0) + (acertou ? 0 : 1) };
  if (!acertou && ehConteudo(h) && CAUSA_INTERPRETACAO in crencas) {
    crencas[CAUSA_INTERPRETACAO] -= FATOR_SINAL; // o conteúdo explica o erro
  }
  if (acertou) {
    // sabe o conteúdo: o que vem antes dele provavelmente também sabe
    for (const b of maisBasicas(h, candidatas(atual, estado))) if (b in crencas) crencas[b] -= FATOR_SINAL;
  }

  const memoria = base.memoria ?? memoriaVazia();
  const novaMemoria: MemoriaProva = {
    ...memoria,
    crencas: { ...memoria.crencas, [h]: (memoria.crencas[h] ?? 0) + delta },
    erros: { ...memoria.erros, [h]: (memoria.erros[h] ?? 0) + (acertou ? 0 : 1) },
    usadas: [...memoria.usadas, q.pergunta],
  };
  const inv: Investigacao = {
    ...atual,
    crencas,
    erros,
    feitas: [...atual.feitas, q.pergunta],
    ultima: { pergunta: q.pergunta, acertou },
  };
  return avancar({ ...base, memoria: novaMemoria, pendentes: [inv, ...resto] });
}

/**
 * No fim da prova, cruza cada lacuna confirmada com o resto da prova: acertar o mesmo
 * conteúdo em outra questão enfraquece a conclusão; errar de novo a reforça.
 */
export function consolidarComProva(
  estado: EstadoDiagnostico,
  questoes: EstruturaQuestao[],
  respostas: Record<string, string | number>
): EstadoDiagnostico {
  const campos = questoes.flatMap((q) =>
    (q.camposValidacao ?? []).map((c) => ({
      id: c.id,
      causa: canonicalizarCausaRaiz(q.mapeamentoDeErros?.find((m) => m.id === c.id)?.erroProvavel ?? ""),
      acertou: verificarAcerto(c.respostaCorreta, respostas[c.id]),
    }))
  );

  const concluidas = estado.concluidas.map((c) => {
    if (c.tipo !== "conceitual" || c.confirmadas.length === 0) return c;
    const outros = campos.filter((campo) => campo.id !== c.campoId && campo.causa === c.causaRaiz);
    const acertos = outros.filter((o) => o.acertou).length;
    const erros = outros.length - acertos;
    if (acertos === erros) return c;
    return { ...c, confianca: mudarNivel(c.confianca, acertos > erros ? -1 : 1) };
  });
  return { ...estado, concluidas };
}

/** Conclusão por campo, para os relatórios sobreporem o erroProvavel. */
export function conclusoesPorCampo(estado: EstadoDiagnostico | null | undefined): Map<string, Conclusao> {
  return new Map((estado?.concluidas ?? []).map((c) => [c.campoId, c]));
}

function sanitizarConfirmacao(valor: unknown): NoDiagnostico["confirmacao"] {
  if (!valor || typeof valor !== "object") return undefined;
  const v = valor as Record<string, unknown>;
  const pergunta = typeof v.pergunta === "string" ? v.pergunta.trim() : "";
  const resposta = v.respostaCorreta;
  if (!pergunta || (typeof resposta !== "string" && typeof resposta !== "number") || String(resposta).trim() === "") {
    return undefined;
  }
  const respostaCorreta = respostaConferidaDaPergunta(pergunta, resposta);
  return respostaCorreta === null ? undefined : { pergunta, respostaCorreta };
}

/** Validação do JSON vindo da IA (fronteira de confiança): descarta nós incompletos. */
export function sanitizarNoDiagnostico(
  valor: unknown,
  hipotesePadrao?: string,
  profundidade = 0
): NoDiagnostico | undefined {
  if (!valor || typeof valor !== "object" || profundidade >= 3) return undefined;
  const v = valor as Record<string, unknown>;
  const pergunta = typeof v.pergunta === "string" ? v.pergunta.trim() : "";
  const resposta = v.respostaCorreta;
  const hipoteseBruta = typeof v.hipotese === "string" && v.hipotese.trim() ? v.hipotese : hipotesePadrao;
  if (!pergunta || !hipoteseBruta || (typeof resposta !== "string" && typeof resposta !== "number")) {
    return undefined;
  }
  if (String(resposta).trim() === "") return undefined;
  // "Quanto é 2³?" com resposta "6" marcaria como lacuna o aluno que acertou: vale a conta (e dízima sai)
  const respostaCorreta = respostaConferidaDaPergunta(pergunta, resposta);
  if (respostaCorreta === null) return undefined;

  const no: NoDiagnostico = {
    hipotese: canonicalizarCausaRaiz(hipoteseBruta),
    pergunta,
    respostaCorreta,
  };
  const confirmacao = sanitizarConfirmacao(v.confirmacao);
  const seErrar = sanitizarNoDiagnostico(v.seErrar, undefined, profundidade + 1);
  const seAcertar = sanitizarNoDiagnostico(v.seAcertar, undefined, profundidade + 1);
  if (confirmacao) no.confirmacao = confirmacao;
  if (seErrar) no.seErrar = seErrar;
  if (seAcertar) no.seAcertar = seAcertar;
  return no;
}

/** Erros típicos vindos da IA: só valores preenchidos, causa no nome canônico, no máximo 4. */
export function sanitizarErrosComuns(valor: unknown): ErroComum[] | undefined {
  if (!Array.isArray(valor)) return undefined;
  const erros = valor
    .filter((e) => e && (typeof e.valor === "string" || typeof e.valor === "number") && String(e.valor).trim() !== "" && typeof e.causa === "string" && e.causa.trim() !== "")
    .slice(0, 4)
    .map((e) => ({ valor: e.valor as string | number, causa: canonicalizarCausaRaiz(e.causa) }));
  return erros.length ? erros : undefined;
}

/** Só evidência forte vira lacuna: confiança alta, ou erro sem investigação (prova antiga) repetido. */
export function contaComoLacuna(confianca: Confianca | null): boolean {
  return confianca === null || confianca === "alta";
}

/**
 * Separa os erros de um aluno em dificuldades confirmadas (evidência forte) e suspeitas
 * (confiança média). Confiança baixa não entra em nenhuma: fica só no detalhe.
 * `confianca` null = campo sem investigação, que mantém a regra antiga (mínimo de erros).
 */
export function classificarLacunas(
  erros: Array<{ causa: string; confianca: Confianca | null }>,
  minimoSemInvestigacao: number
): { confirmadas: string[]; suspeitas: string[] } {
  const semInvestigacao = new Map<string, number>();
  const confirmadas = new Set<string>();
  const suspeitas = new Set<string>();
  for (const { causa, confianca } of erros) {
    if (confianca === null) semInvestigacao.set(causa, (semInvestigacao.get(causa) ?? 0) + 1);
    else if (confianca === "alta") confirmadas.add(causa);
    else if (confianca === "media") suspeitas.add(causa);
  }
  agruparCausasRaiz(semInvestigacao.entries(), minimoSemInvestigacao).forEach((g) => confirmadas.add(g.causaRaiz));
  return { confirmadas: [...confirmadas], suspeitas: [...suspeitas].filter((s) => !confirmadas.has(s)) };
}
