"""Gera entregaveis/relacionamentos_conteudos.json e .md: quais conteúdos se relacionam com quais, com os códigos BNCC.

Cada relação diz: o CONTEÚDO X (id iTeach, habilidades BNCC) é pré-requisito necessário ou facilitador do CONTEÚDO Y,
com a justificativa pedagógica. A fonte é o modelo pedagógico (modelo/*.py, campo `pre`), o mesmo que montar_base.py usa
para derivar as relações entre habilidades (relacionamentos_curriculares.json).

Uso: python -I -X utf8 scripts/gerar_relacionamentos_conteudos.py <pasta base_matematica>
"""
import json, runpy, sys
from pathlib import Path

B = Path(sys.argv[1])
ENT = B / "entregaveis"
TIPO = {"n": "pre_requisito_necessario", "f": "facilitador"}
ROTULO = {"n": "necessário", "f": "facilitador"}

conceitos = []
for f in ["numeros", "algebra", "geometria", "grandezas", "estatistica"]:
    conceitos += runpy.run_path(str(B / f"modelo/{f}.py"))["CONCEITOS"]
CI = {c["id"]: c for c in conceitos}
bncc = {h["codigo"]: h for h in json.load(open(ENT / "bncc_habilidades.json", encoding="utf-8"))["habilidades"]}


def ponta(cid):
    c = CI[cid]
    return dict(id=cid, nome=c["nome"], eixo=c["eixo"], anos=c["anos"], habilidades_bncc=c["habilidades"])


rels = []
for c in conceitos:
    for o, t, just in c["pre"]:
        assert o in CI, f"{c['id']}: pré-requisito inexistente {o}"
        assert t in TIPO, f"{c['id']}: tipo desconhecido {t}"
        rels.append(dict(origem=ponta(o), destino=ponta(c["id"]), tipo=TIPO[t], justificativa_pedagogica=just))
for c in conceitos:
    for h in c["habilidades"]:
        assert h in bncc, f"{c['id']}: habilidade inexistente {h}"
POS = {c["id"]: i for i, c in enumerate(conceitos)}  # ordem do modelo: eixo a eixo, do 1º ao 9º ano
rels.sort(key=lambda r: (POS[r["destino"]["id"]], r["tipo"] != "pre_requisito_necessario", POS[r["origem"]["id"]]))
for i, r in enumerate(rels, 1):
    r["id"] = f"RC{i:04d}"

(ENT / "relacionamentos_conteudos.json").write_text(json.dumps(dict(
    natureza="relações entre conteúdos (decomposição iTeach das habilidades oficiais da BNCC); proposta pedagógica iTeach, "
             "não é determinação da BNCC nem do INEP",
    fonte="gerado por data/base_matematica/scripts/gerar_relacionamentos_conteudos.py a partir de modelo/*.py",
    tipos=dict(pre_requisito_necessario="sem o conteúdo de origem o de destino não pode ser construído",
               facilitador="ajuda a aprender o destino, mas não é indispensável"),
    total=len(rels), total_conteudos=len(conceitos),
    relacionamentos=[{"id": r["id"], **{k: v for k, v in r.items() if k != "id"}} for r in rels]),
    ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def cods(p):
    return ", ".join(p["habilidades_bncc"])


linhas = [
    "# Relacionamentos entre conteúdos de Matemática (BNCC, 1º ao 9º ano)",
    "",
    "Gerado por `scripts/gerar_relacionamentos_conteudos.py`. Não edite à mão: altere `modelo/*.py` e gere de novo.",
    "",
    "Leia cada linha como: **o conteúdo de origem (com seus códigos BNCC) é pré-requisito do conteúdo de destino**.",
    "*Necessário*: sem ele o destino não se constrói. *Facilitador*: ajuda, mas não é indispensável.",
    "",
    f"Total: {len(rels)} relacionamentos entre {len(conceitos)} conteúdos "
    f"({sum(r['tipo'] == 'pre_requisito_necessario' for r in rels)} necessários, "
    f"{sum(r['tipo'] == 'facilitador' for r in rels)} facilitadores).",
    "",
]
for eixo in ["Números", "Álgebra", "Geometria", "Grandezas e medidas", "Probabilidade e estatística"]:
    linhas += [f"## {eixo}", "", "| Id | Conteúdo de origem | BNCC (origem) | Tipo | Conteúdo de destino | BNCC (destino) | Justificativa |",
               "|---|---|---|---|---|---|---|"]
    for r in rels:
        if r["destino"]["eixo"] != eixo:
            continue
        o, d = r["origem"], r["destino"]
        tipo = "necessário" if r["tipo"] == "pre_requisito_necessario" else "facilitador"
        linhas.append(f"| {r['id']} | {o['id']} {o['nome']} | {cods(o)} | {tipo} | {d['id']} {d['nome']} | {cods(d)} | "
                      f"{r['justificativa_pedagogica'].replace('|', '/')} |")
    linhas.append("")
(ENT / "relacionamentos_conteudos.md").write_text("\n".join(linhas), encoding="utf-8")
print(f"{len(rels)} relacionamentos entre {len(conceitos)} conteúdos")
