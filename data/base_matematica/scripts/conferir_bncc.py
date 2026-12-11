"""Confere a tabela do site oficial (fontes/bncc_site_tabelas.jsonl) contra o PDF (work/bncc_raw.json).
Uso: python -I conferir_bncc.py <dir base_matematica>"""
import json, re, sys, unicodedata, hashlib, os

B = sys.argv[1]


def norm(s):
    s = unicodedata.normalize("NFC", s)
    s = re.sub("[“”«»]", '"', s).replace("‘", "'").replace("’", "'")
    s = re.sub("[–—]", "-", s)
    return re.sub(r"\s+", " ", s).strip()


def ds(s):
    return re.sub(r"\s+", "", norm(s))


pdf = {h["codigo"]: h for h in json.load(open(os.path.join(B, "work/bncc_raw.json"), encoding="utf-8"))}
site = [json.loads(l) for l in open(os.path.join(B, "fontes/bncc_site_tabelas.jsonl"), encoding="utf-8")]
erros = []
codes = [c for r in site for c in r[3].split()]
assert len(codes) == len(set(codes)) == 247 and set(codes) == set(pdf), "conjunto de códigos difere"
pdf_obj_ano = {}
for h in pdf.values():
    pdf_obj_ano.setdefault(h["ano"], set()).add(ds(h["objeto_conhecimento"]))
for ano, uni, objs, cs in site:
    blob = "".join(pdf_obj_ano[ano])
    for o in objs:
        if ds(o) not in blob:
            erros.append(f"objeto não achado no PDF ({ano}º): {o}")
    for c in cs.split():
        if pdf[c]["ano"] != ano or not c.startswith(f"EF0{ano}"):
            erros.append(f"{c}: ano diverge")
        if pdf[c]["unidade_tematica"] != uni:
            erros.append(f"{c}: unidade PDF={pdf[c]['unidade_tematica']} site={uni}")
        if not ds(pdf[c]["objeto_conhecimento"]).startswith(ds(objs[0])) and ds(objs[0]) not in ds(pdf[c]["objeto_conhecimento"]):
            erros.append(f"{c}: célula do PDF não contém o 1º objeto do site")
# hash por ano das descrições (para comparar com o site)
for ano in range(1, 10):
    s = "|".join(norm(pdf[c]["descricao"]) for c in sorted(pdf) if pdf[c]["ano"] == ano)
    print(ano, hashlib.sha1(s.encode()).hexdigest()[:12])
print("\n".join(erros) or "OK: objetos e unidades do site batem com o PDF")
