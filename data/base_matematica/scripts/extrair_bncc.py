"""Extrai as habilidades de Matemática (EF01MA01–EF09MA23) da BNCC (PDF oficial MEC 2018)
com unidade temática e objeto de conhecimento, usando a posição vertical das linhas.

Uso: python -I extrair_bncc.py <bncc.pdf> <saida.json>
Requer pdftotext (xpdf 4.x) no PATH.
"""
import json, re, subprocess, sys, tempfile, os, unicodedata

PDF, OUT = sys.argv[1], sys.argv[2]
FIRST, LAST = 280, 321  # páginas do PDF com as tabelas de Matemática do EF
UNIDADES = ["Números", "Álgebra", "Geometria", "Grandezas e medidas", "Probabilidade e estatística"]


def run(mode, path):
    subprocess.run(["pdftotext", "-q", *mode, "-enc", "UTF-8", "-f", str(FIRST), "-l", str(LAST), PDF, path], check=True)
    raw = open(path, "rb").read()
    try:  # o mesmo binário às vezes ignora -enc fora do bash
        txt = raw.decode("utf-8")
    except UnicodeDecodeError:
        txt = raw.decode("latin-1")
    return txt.split("\f")


def ds(s):  # sem espaços, NFC
    return re.sub(r"\s+", "", unicodedata.normalize("NFC", s))


tmp = tempfile.mkdtemp()
lp = run(["-lineprinter", "-linespacing", "6"], os.path.join(tmp, "lp.txt"))
lay = run(["-layout"], os.path.join(tmp, "lay.txt"))

# Texto original das habilidades (de todo o layout)
full = "\n".join(lay)
texto_hab = {}
for m in re.finditer(r"\((EF0\dMA\d\d)\)(.*?)(?=\(EF0\dMA\d\d\)|\n\s*\d{3}\s*\n|HABILIDADES|BASE NACIONAL|\Z)", full, re.S):
    t = re.sub(r"\s+", " ", m.group(2)).strip()
    texto_hab[m.group(1)] = unicodedata.normalize("NFC", t)

HEAD = re.compile(r"^(BASE NACIONAL|COMUM CURRICULAR|MATEMÁTICA|UNIDADES TEMÁTICAS|OBJETOS DE CONHECIMENTO|ENSINO FUNDAMENTAL|HABILIDADES)")
LABEL_RE = re.compile(r"^\s*(?:" + "|".join(map(re.escape, UNIDADES + ["UNIDADES TEMÁTICAS"])) + r"|\d{3})(?=\s{2,}|$)")
LABELS_DS = {ds(u) for u in UNIDADES}

habilidades = []
for i in range(0, LAST - FIRST + 1, 2):
    lpo, lph, layo = lp[i].split("\n"), lp[i + 1].split("\n"), lay[i].split("\n")
    m_ano = re.search(r"(\d)º ANO", lay[i])
    if not m_ano:  # págs. 300-301: introdução dos anos finais, sem tabela
        continue
    ano = int(m_ano.group(1))
    # fluxo de texto dos objetos (layout): tira rótulos de unidade e cabeçalhos
    stream = []
    for l in layo:
        l = l.rstrip()
        l = re.sub(r"^\s*MATEMÁTICA – \dº ANO( \(Continuação\))?", "", l)
        l = re.sub(r"^\s*UNIDADES TEMÁTICAS", "", l)
        while True:
            l2 = LABEL_RE.sub("", l)
            if l2 == l:
                break
            l = l2
        l = l.strip()
        if not l or HEAD.match(l) or re.fullmatch(r"\d{3}", l) or l in ("BASE NACIONAL", "COMUM CURRICULAR"):
            continue
        l = l.replace("OBJETOS DE CONHECIMENTO", "").strip()
        if l:
            stream.append(l)
    S = ds("".join(stream))
    # mapa índice desespaçado -> texto original
    orig = " ".join(stream)
    idx = [k for k, c in enumerate(orig) if not c.isspace()]

    ptr, frags, units = 0, [], []
    for y, raw in enumerate(lpo):
        L = ds(raw)
        if not L:
            continue
        for u in sorted(UNIDADES, key=len, reverse=True):
            if ds(u) in L and not S.startswith(L[L.find(ds(u)):], ptr):
                units.append((y, u))
                break
        if L in LABELS_DS or re.match(r"(BASENACIONAL|COMUMCURRICULAR|MATEMÁTICA|UNIDADESTEMÁTICAS|OBJETOSDE)", L):
            continue
        for k in range(len(L)):
            if S.startswith(L[k:], ptr):
                frags.append((y, ptr, ptr + len(L) - k))
                ptr += len(L) - k
                break
    assert ptr == len(S), f"pág {FIRST+i}: objetos não alinhados ({ptr}/{len(S)}) prox={S[ptr:ptr+40]}"

    # células: nova célula quando o salto vertical >= 4 linhas
    cells = []
    for y, a, b in frags:
        if cells and y - cells[-1]["y_fim"] < 4:
            cells[-1]["y_fim"], cells[-1]["b"] = y, b
        else:
            cells.append({"y": y, "y_fim": y, "a": a, "b": b})
    for c in cells:
        c["texto"] = orig[idx[c["a"]]: idx[c["b"] - 1] + 1]

    for y, raw in enumerate(lph):
        m = re.match(r"\(EF0(\d)MA(\d\d)\)", ds(raw))
        if not m:
            continue
        code = f"EF0{m.group(1)}MA{m.group(2)}"
        cel = [c for c in cells if c["y"] <= y + 2][-1]
        uni = [u for yy, u in units if yy <= y + 2]
        habilidades.append({"codigo": code, "ano": ano, "unidade_tematica": uni[-1] if uni else None,
                            "objeto_conhecimento": cel["texto"], "descricao": texto_hab[code],
                            "fonte_pagina_pdf": FIRST + i + 1})

json.dump(habilidades, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(habilidades), "habilidades")
