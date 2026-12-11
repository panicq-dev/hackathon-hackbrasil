"""Gera src/lib/causasRaizBase.json: o catálogo de causas raiz do app ligado às habilidades BNCC e aos itens Saeb,
com pré-requisitos derivados de entregaveis/relacionamentos_curriculares.json.

Uso: python -I -X utf8 scripts/gerar_causas_raiz.py <pasta base_matematica> <arquivo json de saída>
Regra: B é pré-requisito de A se há relação 'necessária' de uma habilidade de B (que não seja de A) para uma habilidade de A.
Depois fica só o pré-requisito direto (redução transitiva), para não multiplicar perguntas de investigação.
"""
import json, sys
from pathlib import Path

B, SAIDA = Path(sys.argv[1]), Path(sys.argv[2])

# Código do catálogo (src/lib/causasRaiz.ts) -> habilidades BNCC do EF. Proposta iTeach.
HABILIDADES = {
    "OPER_BASICAS": "EF03MA05 EF04MA03 EF04MA06 EF04MA07",
    "REGRA_SINAIS": "EF07MA03 EF07MA04",
    "FRAC_SOMA": "EF06MA10",
    "FRAC_MULT": "EF06MA09 EF07MA11",
    "FRAC_DIV": "EF07MA11",
    "DECIMAIS": "EF05MA07 EF05MA08 EF06MA11",
    "RAZAO_PROP": "EF05MA12 EF07MA09 EF07MA17 EF08MA12",
    "REGRA_TRES": "EF08MA13 EF09MA08",
    "PORCENTAGEM": "EF05MA06 EF06MA13 EF07MA02 EF08MA04",
    "JUROS_COMPOSTOS": "EF09MA05",
    "EQ_1GRAU": "EF07MA18",
    "EQ_2GRAU": "EF08MA09 EF09MA09",
    "SISTEMAS": "EF08MA08",
    "FUNC_AFIM": "EF09MA06",
    "GRAFICO": "EF04MA27 EF05MA24 EF06MA32 EF07MA37 EF09MA21",
    "POTENCIACAO": "EF08MA01",
    "RADICIACAO": "EF08MA02",
    "FATORACAO": "EF09MA09",
    "PITAGORAS": "EF09MA13 EF09MA14",
    "SEMELHANCA": "EF09MA12",
    "AREA": "EF07MA31 EF07MA32 EF08MA19",
    "PERIMETRO": "EF04MA20",
    "VOLUME": "EF05MA21 EF07MA30 EF08MA21 EF09MA19",
    "UNIDADES": "EF05MA19 EF07MA29 EF08MA20 EF09MA18",
    "ESTATISTICA": "EF07MA35 EF08MA25",
    "PROBABILIDADE": "EF05MA23 EF06MA30 EF08MA22 EF09MA20",
    "COMBINATORIA": "EF04MA08 EF05MA09 EF08MA03",
}
# Sem habilidade na BNCC do EF (conteúdo do Ensino Médio ou sem correspondência): mantêm os pré-requisitos escritos à mão.
FORA_DA_BNCC_EF = {
    "JUROS_SIMPLES": ["PORCENTAGEM"],
    "BHASKARA": ["DISCRIMINANTE", "RADICIACAO"],
    "DISCRIMINANTE": ["POTENCIACAO", "REGRA_SINAIS"],
    "FUNC_QUAD": ["EQ_2GRAU"],
}

ent = B / "entregaveis"
bncc = {h["codigo"]: h for h in json.load(open(ent / "bncc_habilidades.json", encoding="utf-8"))["habilidades"]}
rels = json.load(open(ent / "relacionamentos_curriculares.json", encoding="utf-8"))["relacionamentos"]
hab = {c: s.split() for c, s in HABILIDADES.items()}
for c, hs in hab.items():
    for h in hs:
        assert h in bncc, f"{c}: habilidade inexistente {h}"
assert not set(hab) & set(FORA_DA_BNCC_EF)

nec = {(r["origem"], r["destino"]) for r in rels if r["tipo"] == "pre_requisito_necessario"}
pre = {a: {b for b in hab if b != a and any((s, t) in nec for s in hab[b] if s not in hab[a] for t in hab[a])} for a in hab}


def alcanca(a, alvo, visto=()):
    return any(b == alvo or (b not in visto and alcanca(b, alvo, visto + (b,))) for b in pre[a])


for a in hab:
    assert not alcanca(a, a), f"ciclo passando por {a}"
direto = {a: sorted(b for b in pre[a] if not any(alcanca(c, b) for c in pre[a] if c != b)) for a in hab}
prerequisitos = {a: v for a, v in direto.items() if v} | FORA_DA_BNCC_EF


def saeb(hs):
    return sorted({x["codigo"] for h in hs for lst in bncc[h]["saeb_correlacionado"].values() for x in lst})


SAIDA.write_text(json.dumps(dict(
    fonte="gerado por data/base_matematica/scripts/gerar_causas_raiz.py a partir de entregaveis/",
    habilidades=hab, saeb={c: saeb(hs) for c, hs in hab.items()},
    prerequisitos=prerequisitos, foraDaBnccEF=sorted(FORA_DA_BNCC_EF)), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
for a, v in sorted(prerequisitos.items()):
    print(a, "<-", v)
