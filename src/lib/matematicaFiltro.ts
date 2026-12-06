import { EstruturaQuestao } from "@/src/types";
import { canonicalizarCausaRaiz, normalizarChaveCausaRaiz } from "./causasRaiz";
import { sanitizarErrosComuns, sanitizarNoDiagnostico } from "./diagnosticoAdaptativo";

export const MATERIAS_PROIBIDAS = [
  "português",
  "portugues",
  "redação",
  "redacao",
  "história",
  "historia",
  "geografia",
  "biologia",
  "química",
  "quimica",
  "física",
  "fisica",
  "filosofia",
  "sociologia",
  "inglês",
  "ingles",
  "artes",
  "educação física",
  "literatura",
  "gramática",
  "gramatica",
  "sintaxe",
  "morfologia",
  "ciências",
  "ciencias",
  "humanas",
  "linguagens",
  "natureza",
] as const;

export function detectarMateriaProibida(texto: string): string | null {
  const lower = texto.toLowerCase();
  return MATERIAS_PROIBIDAS.find((palavra) => lower.includes(palavra)) ?? null;
}

export function ehConteudoMatematica(texto: string): boolean {
  return detectarMateriaProibida(texto) === null;
}

/** Min\u00fasculas e sem acentos: "Matem\u00e1tica" \u2192 "matematica". */
export function removerAcentos(texto: string): string {
  return texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/** Sem tag conta como Matem\u00e1tica (\u00e9 a \u00fanica mat\u00e9ria do sistema). */
export function ehTagMatematica(tag?: string): boolean {
  if (!tag) return true;
  return removerAcentos(tag.trim()) === "matematica";
}

export function normalizarQuestoesGeradas(questoes: EstruturaQuestao[]): EstruturaQuestao[] {
  const rotulosUnificados = new Map<string, string>();
  const idsUsados = new Set<string>(); // respostas são salvas por id: ele precisa ser único na avaliação

  return questoes.map((questao, qIdx) => {
    const idOriginalParaNovo = new Map<string, string>();
    const campos = (Array.isArray(questao.camposValidacao) ? questao.camposValidacao : []).map(
      (campo, cIdx) => {
        const original = campo.id?.trim() || `q${qIdx + 1}Campo${cIdx + 1}`;
        const id = idsUsados.has(original) ? `${original}Q${qIdx + 1}C${cIdx + 1}` : original;
        idsUsados.add(id);
        if (!idOriginalParaNovo.has(original)) idOriginalParaNovo.set(original, id);
        return { ...campo, id };
      }
    );

    const idsCampos = new Set(campos.map((c) => c.id));
    const mapaPorCampo = new Map<string, string>();
    const diagnosticoPorCampo = new Map<string, unknown>();
    const errosComunsPorCampo = new Map<string, unknown>();

    for (const item of questao.mapeamentoDeErros ?? []) {
      const id = idOriginalParaNovo.get(item.id?.trim() ?? "");
      if (!id || !idsCampos.has(id)) continue;

      const canonica = canonicalizarCausaRaiz(item.erroProvavel ?? "");
      const chave = normalizarChaveCausaRaiz(canonica) || canonica.toLowerCase();
      if (!rotulosUnificados.has(chave)) {
        rotulosUnificados.set(chave, canonica);
      }
      mapaPorCampo.set(id, rotulosUnificados.get(chave) ?? canonica);
      diagnosticoPorCampo.set(id, item.diagnostico);
      errosComunsPorCampo.set(id, item.errosComuns);
    }

    const mapeamentoValidado = campos.map((campo) => {
      const erroProvavel = mapaPorCampo.get(campo.id) ?? "Interpretação de Enunciado";
      const diagnostico = sanitizarNoDiagnostico(diagnosticoPorCampo.get(campo.id), erroProvavel);
      const errosComuns = sanitizarErrosComuns(errosComunsPorCampo.get(campo.id));
      return {
        id: campo.id,
        erroProvavel,
        ...(diagnostico && { diagnostico }),
        ...(errosComuns && { errosComuns }),
      };
    });

    return {
      ...questao,
      camposValidacao: campos,
      mapeamentoDeErros: mapeamentoValidado,
    };
  });
}
