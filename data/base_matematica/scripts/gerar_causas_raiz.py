"""Gera src/lib/causasRaizBase.json: o catálogo de causas raiz do app ligado às habilidades BNCC, aos conteúdos
iTeach e aos itens Saeb, com pré-requisitos derivados de entregaveis/relacionamentos_curriculares.json (entre
habilidades) e de entregaveis/relacionamentos_conteudos.json (entre conteúdos).

Uso: python -I -X utf8 scripts/gerar_causas_raiz.py <pasta base_matematica> <arquivo json de saída>
Regra: B é pré-requisito de A se há relação 'necessária' de uma habilidade de B (que não seja de A) para uma habilidade
de A, ou de um conteúdo de B (que não seja de A) para um conteúdo de A.
Depois fica só o pré-requisito direto (redução transitiva), para não multiplicar perguntas de investigação.
Cada pré-requisito direto guarda as relações que o sustentam (evidencias), com códigos BNCC e justificativas.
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
# Código do catálogo -> conteúdos iTeach (entregaveis/conteudos_matematica.json). Proposta iTeach.
# Só os conteúdos que são a própria dificuldade; os que vêm antes dela entram como pré-requisito.
CONTEUDOS = {
    "OPER_BASICAS": "N09 N10 N11 N14 N15 N16 N19",
    "REGRA_SINAIS": "N44 N45",
    "FRAC_SOMA": "N31",
    "FRAC_MULT": "N30 N32",
    "FRAC_DIV": "N32",
    "DECIMAIS": "N28 N29",
    "RAZAO_PROP": "A09 N33",
    "REGRA_TRES": "A14 A26",
    "PORCENTAGEM": "N34 N35 N36",
    "JUROS_COMPOSTOS": "N37",
    "EQ_1GRAU": "A15",
    "EQ_2GRAU": "A20 A22",
    "SISTEMAS": "A19",
    "FUNC_AFIM": "A24",
    "GRAFICO": "E08 E09 E11 E12 E17 E24",
    "POTENCIACAO": "N41 N47",
    "RADICIACAO": "N49",
    "FATORACAO": "A21",
    "PITAGORAS": "G33",
    "SEMELHANCA": "G31",
    "AREA": "M16 M17",
    "PERIMETRO": "M13",
    "VOLUME": "M19 M20 M22",
    "UNIDADES": "M06 M21 M26",
    "ESTATISTICA": "E18 E19",
    "PROBABILIDADE": "E03 E04 E05 E06",
    "COMBINATORIA": "N20",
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
rels_c = json.load(open(ent / "relacionamentos_conteudos.json", encoding="utf-8"))["relacionamentos"]
todos_conteudos = {c["id"]: c for e in json.load(open(ent / "conteudos_matematica.json", encoding="utf-8"))["eixos"]
                   for c in e["conteudos"]}
hab = {c: s.split() for c, s in HABILIDADES.items()}
cont = {c: s.split() for c, s in CONTEUDOS.items()}
for c, hs in hab.items():
    for h in hs:
        assert h in bncc, f"{c}: habilidade inexistente {h}"
assert set(cont) == set(hab), "todo código com habilidades precisa de conteúdos, e vice-versa"
for c, ids in cont.items():
    for i in ids:
        assert i in todos_conteudos, f"{c}: conteúdo inexistente {i}"
assert not set(hab) & set(FORA_DA_BNCC_EF)

# (origem, destino) -> justificativa, só relações necessárias
nec = {(r["origem"], r["destino"]): r["justificativa_pedagogica"] for r in rels if r["tipo"] == "pre_requisito_necessario"}
nec_c = {(r["origem"]["id"], r["destino"]["id"]): r["justificativa_pedagogica"]
         for r in rels_c if r["tipo"] == "pre_requisito_necessario"}


def evid(b, a):
    """Relações necessárias que fazem de b um pré-requisito de a: entre habilidades e entre conteúdos."""
    return dict(
        habilidades=[[s, t, nec[(s, t)]] for s in hab[b] if s not in hab[a] for t in hab[a] if (s, t) in nec],
        conteudos=[[x, y, nec_c[(x, y)]] for x in cont[b] if x not in cont[a] for y in cont[a] if (x, y) in nec_c])


pre = {a: {b for b in hab if b != a and any(evid(b, a).values())} for a in hab}
# Habilidades compartilhadas (ex.: EF09MA09 cobre fatoração e equação do 2º grau) podem apontar nos dois sentidos.
# Os conteúdos são mais finos que as habilidades: no conflito, fica só o sentido que os conteúdos sustentam.
for a in hab:
    for b in list(pre[a]):
        if a in pre[b] and not evid(b, a)["conteudos"]:
            pre[a].discard(b)


def alcanca(a, alvo, visto=()):
    return any(b == alvo or (b not in visto and alcanca(b, alvo, visto + (b,))) for b in pre[a])


for a in hab:
    assert not alcanca(a, a), f"ciclo passando por {a}"
direto = {a: sorted(b for b in pre[a] if not any(alcanca(c, b) for c in pre[a] if c != b)) for a in hab}
prerequisitos = {a: v for a, v in direto.items() if v} | FORA_DA_BNCC_EF


def saeb(hs):
    return sorted({x["codigo"] for h in hs for lst in bncc[h]["saeb_correlacionado"].values() for x in lst})


evidencias = {a: {b: evid(b, a) for b in v} for a, v in direto.items() if v}
usados_h = sorted({h for hs in hab.values() for h in hs}
                  | {h for por_a in evidencias.values() for e in por_a.values() for s, t, _ in e["habilidades"] for h in (s, t)})
usados_c = sorted({i for ids in cont.values() for i in ids}
                  | {i for por_a in evidencias.values() for e in por_a.values() for x, y, _ in e["conteudos"] for i in (x, y)})

SAIDA.write_text(json.dumps(dict(
    fonte="gerado por data/base_matematica/scripts/gerar_causas_raiz.py a partir de entregaveis/",
    habilidades=hab, conteudos=cont, saeb={c: saeb(hs) for c, hs in hab.items()},
    prerequisitos=prerequisitos, foraDaBnccEF=sorted(FORA_DA_BNCC_EF),
    evidencias=evidencias,
    bncc={h: dict(ano=bncc[h]["ano"], descricao=bncc[h]["descricao"]) for h in usados_h},
    conteudosIteach={i: dict(nome=todos_conteudos[i]["nome"], anos=todos_conteudos[i]["anos"],
                             habilidades=todos_conteudos[i]["habilidades_bncc"]) for i in usados_c}),
    ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
for a, v in sorted(prerequisitos.items()):
    print(a, "<-", v)
