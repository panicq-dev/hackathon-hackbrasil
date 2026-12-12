/**
 * Diagnóstico adaptativo: um erro é uma HIPÓTESE, não uma conclusão.
 *
 * Modelado como um grafo de estados no estilo LangGraph, só que sem a dependência:
 *   - Estado (State)            → EstadoDiagnostico: fila de hipóteses + conclusões + ritmo do aluno
 *   - Nó (Node)                 → cada NoDiagnostico (uma pergunta que testa uma hipótese)
 *   - Aresta condicional (Edge) → rotear(): aprofundar | descartar | concluir
 *   - Interrupt                 → o grafo pausa em cada pergunta esperando o aluno
 *   - Checkpoint                → o estado é JSON puro, salvo no banco
 *
 * Critério: um erro só não confirma uma lacuna. Cada conclusão sai com um nível de confiança.
 * Busca ativa: conclusões fracas não ficam paradas. Média é reaberta quando o conteúdo erra
 * de novo e repescada no fim; chute é retestado mais adiante. Tudo dentro de um limite por prova.
 */
import { ErroComum, EstruturaQuestao, NoDiagnostico } from "@/app/src/types";
import { verificarAcerto } from "./desempenho";
import { agruparCausasRaiz, canonicalizarCausaRaiz, tipoDaCausa, TipoDificuldade } from "./causasRaiz";
import { diagnosticoRapidoDemais, SinaisCampo, sinaisDaQuestao, tempoNormalizado } from "./sinaisResposta";

export const CAUSA_PROCEDIMENTO = "Erro de Procedimento";
export const CAUSA_INTERPRETACAO = "Interpretação de Enunciado";
export const CAUSA_CHUTE = "Possível Chute";
/** Limite de perguntas por erro (contando as de confirmação), para não virar uma segunda prova. */
export const MAX_PERGUNTAS_POR_ERRO = 4;
/** Reinvestigações extras por prova (reabrir média, retestar chute, repescagem). */
export const MAX_REINVESTIGACOES_POR_PROVA = 6;

export type Rota = "aprofundar" | "descartar" | "concluir";
export type Confianca = "alta" | "media" | "baixa";
const NIVEIS: Confianca[] = ["baixa", "media", "alta"];

export interface Investigacao {
  campoId: string;
  hipoteseInicial: string;
  noAtual: NoDiagnostico;
  confirmadas: string[];
  descartadas: string[];
  /** Hipóteses confirmadas por duas respostas erradas (pergunta + confirmação). */
  confirmadasDuplas?: string[];
  /** Está esperando a resposta da pergunta de confirmação do nó atual. */
  aguardandoConfirmacao?: boolean;
  perguntasFeitas?: number;
  /** Causa sugerida pela resposta errada bater com um erro típico previsto. */
  pista?: string;
  sinais?: SinaisCampo;
  /** Reinvestigação extra (conta no limite e não é reinvestigada de novo). */
  extra?: boolean;
  /** Repescagem: conclui logo depois desta resposta. */
  ultimaPergunta?: boolean;
}

export interface Conclusao {
  campoId: string;
  hipoteseInicial: string;
  causaRaiz: string;
  tipo: TipoDificuldade;
  confianca: Confianca;
  confirmadas: string[];
  descartadas: string[];
  confirmadasDuplas?: string[];
  /** Último nó visitado: de onde parte uma reinvestigação. */
  noFinal?: NoDiagnostico;
  sinais?: SinaisCampo;
  extra?: boolean;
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
}

function temOrcamento(estado: EstadoDiagnostico): boolean {
  return (estado.extrasUsados ?? 0) < MAX_REINVESTIGACOES_POR_PROVA;
}

export function estadoVazio(): EstadoDiagnostico {
  return { passo: 0, pendentes: [], concluidas: [], ritmo: { questoes: [], diagnosticos: [] } };
}

function mudarNivel(c: Confianca, passos: number): Confianca {
  return NIVEIS[Math.min(2, Math.max(0, NIVEIS.indexOf(c) + passos))];
}

/**
 * Sem hipótese confirmada, o aluno domina o conteúdo; os sinais dizem o que houve:
 * chute (rápido/padrão), erro típico previsto, interpretação (usou dado cru ou errou desde
 * a 1ª etapa) ou procedimento.
 */
function concluir(
  inv: Investigacao,
  confirmadas: string[],
  descartadas: string[],
  respostaChutada: boolean,
  confirmadasDuplas: string[] = []
): Conclusao {
  const s = inv.sinais;
  const chute = Boolean(s?.suspeitaChute || respostaChutada);
  const pistaValida = inv.pista && !descartadas.includes(inv.pista) ? inv.pista : undefined;
  const interpretacao = s && !descartadas.includes(CAUSA_INTERPRETACAO) && (s.copiouDado || !s.acertouEtapaAnterior);

  const confirmada = confirmadas.at(-1);
  const causaRaiz =
    confirmada ??
    (chute ? CAUSA_CHUTE : pistaValida ?? (interpretacao ? CAUSA_INTERPRETACAO : CAUSA_PROCEDIMENTO));

  let confianca: Confianca;
  if (confirmada) {
    confianca = confirmadasDuplas.includes(confirmada) ? "alta" : "media";
    if (pistaValida === confirmada) confianca = mudarNivel(confianca, 1);
  } else if (chute) {
    confianca = "baixa";
  } else {
    // descartar o conteúdo por pergunta, um erro típico ou um dado copiado são evidências concretas
    confianca = descartadas.length > 0 || pistaValida || s?.copiouDado ? "media" : "baixa";
  }

  return {
    campoId: inv.campoId,
    hipoteseInicial: inv.hipoteseInicial,
    causaRaiz,
    tipo: tipoDaCausa(causaRaiz),
    confianca,
    confirmadas,
    descartadas,
    confirmadasDuplas,
    noFinal: inv.noAtual,
    sinais: inv.sinais,
    extra: inv.extra,
  };
}

/**
 * Evidências independentes de campos diferentes: duas confirmações do mesmo conteúdo viram
 * confiança alta; um descarte do conteúdo enfraquece quem o tinha confirmado.
 */
function combinarEvidencias(concluidas: Conclusao[], nova: Conclusao): Conclusao[] {
  const confirmouConteudo = nova.tipo === "conceitual" && nova.confirmadas.includes(nova.causaRaiz);
  let reforcada = nova;
  const atualizadas = concluidas.map((c) => {
    if (c.campoId === nova.campoId || c.tipo !== "conceitual" || !c.confirmadas.includes(c.causaRaiz)) return c;
    if (confirmouConteudo && c.causaRaiz === nova.causaRaiz) {
      reforcada = { ...reforcada, confianca: "alta" };
      return { ...c, confianca: "alta" as Confianca };
    }
    if (nova.descartadas.includes(c.causaRaiz)) return { ...c, confianca: mudarNivel(c.confianca, -1) };
    return c;
  });
  return [...atualizadas, reforcada];
}

/** Fecha uma investigação: guarda a conclusão (a mais nova vale por campo) e agenda reteste de chute. */
function registrarConclusao(estado: EstadoDiagnostico, conclusao: Conclusao): EstadoDiagnostico {
  const concluidas = combinarEvidencias(
    estado.concluidas.filter((c) => c.campoId !== conclusao.campoId),
    conclusao
  );
  let { adiadas = [], extrasUsados = 0 } = estado;
  if (conclusao.causaRaiz === CAUSA_CHUTE && !conclusao.extra && conclusao.noFinal && temOrcamento(estado)) {
    // chute não diz nada: a mesma hipótese volta mais adiante, agora sem a suspeita
    adiadas = [
      ...adiadas,
      {
        campoId: conclusao.campoId,
        hipoteseInicial: conclusao.hipoteseInicial,
        noAtual: conclusao.noFinal,
        confirmadas: [],
        descartadas: [],
        sinais: conclusao.sinais && { ...conclusao.sinais, suspeitaChute: false },
        extra: true,
      },
    ];
    extrasUsados++;
  }
  return resolverJaInvestigadas({ ...estado, concluidas, adiadas, extrasUsados });
}

/**
 * Hipótese já investigada: com confiança alta, reaproveita o veredito sem perguntar.
 * Com confiança média ou baixa, o novo erro é a chance de juntar mais evidência: reabre.
 */
function resolverJaInvestigadas(estado: EstadoDiagnostico): EstadoDiagnostico {
  let atual = estado;
  for (;;) {
    const frente = atual.pendentes[0];
    if (!frente || frente.perguntasFeitas || frente.extra) return atual;
    const anterior = atual.concluidas.findLast((c) => c.hipoteseInicial === frente.hipoteseInicial);
    if (!anterior) return atual;

    if (anterior.confianca !== "alta" && temOrcamento(atual)) {
      return {
        ...atual,
        pendentes: [{ ...frente, extra: true }, ...atual.pendentes.slice(1)],
        extrasUsados: (atual.extrasUsados ?? 0) + 1,
      };
    }
    const copia = {
      ...concluir(frente, anterior.confirmadas, anterior.descartadas, false, anterior.confirmadasDuplas),
      noFinal: anterior.noFinal,
    };
    atual = {
      ...atual,
      pendentes: atual.pendentes.slice(1),
      concluidas: [...atual.concluidas.filter((c) => c.campoId !== copia.campoId), copia],
    };
  }
}

/**
 * Repescagem, depois da última questão: libera os retestes de chute pendentes e, para cada
 * conclusão média com pergunta de confirmação não usada, faz essa pergunta. Prioriza os
 * conteúdos que somam mais erros. Roda uma vez só.
 */
export function iniciarRepescagem(estado: EstadoDiagnostico): EstadoDiagnostico {
  if (estado.repescagemFeita) return estado;
  const frequencia = (causa: string) => estado.concluidas.filter((c) => c.causaRaiz === causa).length;
  const vagas = MAX_REINVESTIGACOES_POR_PROVA - (estado.extrasUsados ?? 0);

  const repescagens: Investigacao[] = estado.concluidas
    .filter(
      (c) =>
        c.confianca === "media" &&
        !c.extra &&
        c.confirmadas.includes(c.causaRaiz) &&
        c.noFinal?.hipotese === c.causaRaiz &&
        c.noFinal.confirmacao &&
        !(c.confirmadasDuplas ?? []).includes(c.causaRaiz)
    )
    .sort((a, b) => frequencia(b.causaRaiz) - frequencia(a.causaRaiz))
    .slice(0, Math.max(0, vagas))
    .map((c) => ({
      campoId: c.campoId,
      hipoteseInicial: c.hipoteseInicial,
      noAtual: c.noFinal as NoDiagnostico,
      // a confirmação decide: errar de novo confirma com duas evidências, acertar derruba
      confirmadas: c.confirmadas.filter((h) => h !== c.causaRaiz),
      descartadas: c.descartadas,
      confirmadasDuplas: c.confirmadasDuplas,
      aguardandoConfirmacao: true,
      ultimaPergunta: true,
      perguntasFeitas: 1,
      sinais: c.sinais,
      extra: true,
    }));

  return {
    ...estado,
    pendentes: [...estado.pendentes, ...(estado.adiadas ?? []), ...repescagens],
    adiadas: [],
    extrasUsados: (estado.extrasUsados ?? 0) + repescagens.length,
    repescagemFeita: true,
  };
}

function acharNo(no: NoDiagnostico | undefined, hipotese: string): NoDiagnostico | undefined {
  if (!no) return undefined;
  if (no.hipotese === hipotese) return no;
  return acharNo(no.seErrar, hipotese) ?? acharNo(no.seAcertar, hipotese);
}

function erroTipico(errosComuns: ErroComum[] | undefined, resposta: string | number | undefined): string | undefined {
  const achado = errosComuns?.find((e) => verificarAcerto(e.valor, resposta));
  return achado ? canonicalizarCausaRaiz(achado.causa) : undefined;
}

/** Enfileira uma hipótese para cada campo errado da questão que tem pergunta diagnóstica. */
export function adicionarQuestao(
  estado: EstadoDiagnostico,
  questao: EstruturaQuestao,
  respostas: Record<string, string | number>,
  tempoMs?: number
): EstadoDiagnostico {
  const ritmo = estado.ritmo ?? { questoes: [], diagnosticos: [] };
  const novas: Investigacao[] = [];
  for (const [campoId, sinais] of sinaisDaQuestao(questao, respostas, tempoMs, ritmo.questoes)) {
    const mapa = questao.mapeamentoDeErros?.find((m) => m.id === campoId);
    if (!mapa?.diagnostico) continue; // sem pergunta: mantém o comportamento antigo (erroProvavel direto)
    const pista = erroTipico(mapa.errosComuns, respostas[campoId]);
    novas.push({
      campoId,
      hipoteseInicial: pista ?? mapa.erroProvavel,
      // erro típico conhecido: começa direto pela pergunta daquela hipótese, se a árvore tiver
      noAtual: (pista && acharNo(mapa.diagnostico, pista)) || mapa.diagnostico,
      confirmadas: [],
      descartadas: [],
      pista,
      sinais,
    });
  }
  const novoRitmo =
    tempoMs === undefined ? ritmo : { ...ritmo, questoes: [...ritmo.questoes, tempoNormalizado(questao, tempoMs)] };
  return resolverJaInvestigadas({
    ...estado,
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
  if (!atual) return null;
  return atual.aguardandoConfirmacao ? atual.noAtual.confirmacao?.pergunta ?? null : atual.noAtual.pergunta;
}

/** Aresta condicional: decide para onde a investigação vai depois da resposta. */
export function rotear(no: NoDiagnostico, acertou: boolean, perguntasFeitas: number): Rota {
  const proximo = acertou ? no.seAcertar : no.seErrar;
  if (!proximo || perguntasFeitas >= MAX_PERGUNTAS_POR_ERRO) return "concluir";
  return acertou ? "descartar" : "aprofundar";
}

/** Executa um passo do grafo com a resposta do aluno e devolve o novo estado. */
export function responderDiagnostico(
  estado: EstadoDiagnostico,
  resposta: string | number,
  tempoMs?: number
): EstadoDiagnostico {
  const [atual, ...resto] = estado.pendentes;
  if (!atual) return estado;

  const no = atual.noAtual;
  const confirmando = Boolean(atual.aguardandoConfirmacao && no.confirmacao);
  const acertou = verificarAcerto(confirmando ? no.confirmacao!.respostaCorreta : no.respostaCorreta, resposta);
  const ritmo = estado.ritmo ?? { questoes: [], diagnosticos: [] };
  const rapida = diagnosticoRapidoDemais(tempoMs, ritmo.diagnosticos);
  const base = {
    passo: estado.passo + 1,
    ritmo: tempoMs === undefined ? ritmo : { ...ritmo, diagnosticos: [...ritmo.diagnosticos, tempoMs] },
  };
  const perguntasFeitas = (atual.perguntasFeitas ?? 0) + 1;
  const duplas = atual.confirmadasDuplas ?? [];

  const encerrar = (conclusao: Conclusao) => registrarConclusao({ ...estado, ...base, pendentes: resto }, conclusao);

  // erro rápido demais não é evidência de lacuna: encerra sem confirmar a hipótese
  if (!acertou && rapida) {
    return encerrar(concluir(atual, atual.confirmadas, atual.descartadas, true, duplas));
  }

  // primeiro erro numa hipótese que tem confirmação: pede a segunda evidência antes de concluir
  if (!acertou && !confirmando && no.confirmacao && perguntasFeitas < MAX_PERGUNTAS_POR_ERRO) {
    return {
      ...estado,
      ...base,
      pendentes: [{ ...atual, aguardandoConfirmacao: true, perguntasFeitas }, ...resto],
    };
  }

  // na confirmação, acertar desmente o primeiro erro: a hipótese cai
  const confirmadas = acertou ? atual.confirmadas : [...atual.confirmadas, no.hipotese];
  const descartadas = acertou ? [...atual.descartadas, no.hipotese] : atual.descartadas;
  const confirmadasDuplas = !acertou && confirmando ? [...duplas, no.hipotese] : duplas;
  const rota = atual.ultimaPergunta ? "concluir" : rotear(no, acertou, perguntasFeitas);

  if (rota === "concluir") {
    return encerrar(concluir(atual, confirmadas, descartadas, false, confirmadasDuplas));
  }

  const proximo = (rota === "aprofundar" ? no.seErrar : no.seAcertar) as NoDiagnostico;
  return {
    ...estado,
    ...base,
    pendentes: [
      {
        ...atual,
        noAtual: proximo,
        aguardandoConfirmacao: false,
        perguntasFeitas,
        confirmadas,
        descartadas,
        confirmadasDuplas,
      },
      ...resto,
    ],
  };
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
  return { pergunta, respostaCorreta: resposta };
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

  const no: NoDiagnostico = {
    hipotese: canonicalizarCausaRaiz(hipoteseBruta),
    pergunta,
    respostaCorreta: resposta,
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
