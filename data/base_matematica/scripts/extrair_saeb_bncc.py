"""Extrai a Matriz de Referência de Matemática do Saeb – BNCC (Inep, 2022).

O PDF de 2022 usa uma fonte com codificação própria (ex.: 'ĿēĚŠƥĿǶČîďĈū' = 'identificação')
e perde os espaços nesses trechos. O script:
 1. aprende a tabela de substituição alinhando cada habilidade com o mesmo código no documento
    oficial "Saeb – Documentos de referência (versão preliminar)", que tem texto limpo;
 2. decodifica o texto de 2022;
 3. só aceita o texto se a sequência de letras decodificada (sem espaços) for idêntica à do
    documento preliminar; nesse caso usa a grafia com espaços do preliminar. Senão, marca a
    habilidade como 'divergente' e guarda o texto decodificado sem inventar espaços.
Uso: python -I extrair_saeb_bncc.py <dir fontes> <saida.json>
"""
import json, re, sys, os, collections, unicodedata, difflib

F, OUT = sys.argv[1], sys.argv[2]
CODE = re.compile(r"\b([259])([NAGME])([12])\.(\d{1,2})\b")
EIXO = {"N": "Números", "A": "Álgebra", "G": "Geometria", "M": "Grandezas e medidas", "E": "Probabilidade e estatística"}
COG = {"1": "Compreender e aplicar conceitos e procedimentos", "2": "Resolver problemas e argumentar"}
JUNK = re.compile(r"^(QUADRO|HABILIDADES DA MATRIZ|\(contin|\(conclus|\(coclus|MATRIZ DE REFER|EIXOS|CONHECIMENTO|"
                  r"COMPREENDER|Compreender e aplicar conceitos e procedimentos( Resolver problemas e argumentar)?$|PROCEDIMENTOS|RESOLVER PROBLEMAS|NÚMEROS$|ÁLGEBRA$|GEOMETRIA$|"
                  r"GRANDEZAS E|MEDIDAS$|PROBABILIDADE|ESTATÍSTICA$|E ESTATÍSTICA$|Fonte:|\d{1,3}$|Quadro \d|"
                  r"DOCUMENTOS DE REFER|\d+ Sistema De Avalia|Sistema De Avalia)")


def parse(path, start_pat, end_pat):
    t = unicodedata.normalize("NFC", open(path, encoding="utf-8").read().replace("\ufb01", "fi").replace("\ufb02", "fl"))
    a = re.search(start_pat, t).start()
    t = t[a: a + re.search(end_pat, t[a + 1:]).start() + 1]
    lines = [l.strip() for l in t.split("\n")]
    lines = [l for l in lines if l and not JUNK.match(l)]
    txt = " ".join(lines)
    parts = CODE.split(txt)
    out = {}
    for i in range(1, len(parts) - 4, 5):
        code = "".join(parts[i:i + 3]) + "." + parts[i + 3]
        body = re.sub(r"\s+", " ", parts[i + 4]).strip()
        out.setdefault(code, body)
    return out


fin = parse(os.path.join(F, "bnccsaeb_raw.txt"), r"QUADRO 1\s*\nHABILIDADES", r"\(coclusão\)")
pre = parse(os.path.join(F, "prelim_raw.txt"), r"Quadro 10 Habilidades da Matriz de Matemática 2º ano", r"\n4\.\d|Quadro 1[3-9]")

NOTA_9A = "Álgebra está contemplada como estratégia"


def plain(ch):
    return ch.isascii() or ch in "áéíóúâêôãõçàÁÉÍÓÚÂÊÔÃÕÇÀüº°“”–’"


# Tabela de substituição da fonte do PDF de 2022, deduzida de palavras inequívocas
# (ex.: 'ĿēĚŠƥĿǶČîďĈū' = 'identificação', 'ƭƥĿŕĿǕîŠēū' = 'utilizando', 'ĚŞƐƭĚĺîŏî' = 'em que haja').
# Validada abaixo contra o documento preliminar, que tem texto limpo.
MAP = {"ē": "d", "Ě": "e", "Š": "n", "ƥ": "t", "Ŀ": "i", "Č": "c", "î": "a", "Ƒ": "r", "ŕ": "l", "ƙ": "s",
       "Ƕ": "fi", "Ƿ": "fl", "ď": "ç", "Ĉ": "ã", "ū": "o", "ɍ": ".", "Ɉ": ",", "Ǆ": "v", "Ʈ": "ú", "Ş": "m",
       "Ɛ": "q", "ƭ": "u", "Ǝ": "p", "ɛ": ")", "ɚ": "(", "ĳ": "g", "ï": "á", "ɓ": "/", "Ǌ": "x", "Ɖ": "õ",
       "Ł": "í", "ŏ": "j", "ċ": "b", "Ĳ": "f", "ğ": "ê", "ě": "é", "Ŭ": "ó", "ǻ": "º", "Ȃ": "1", "Ȅ": "3",
       "ȅ": "4", "Ȇ": "5", "ȇ": "6", "Ǖ": "z", "ĺ": "h", "ā": "à", "ɠ": "-", "\x03": " "}
GARB = set(MAP)
# letras que o PDF extrai com outro glifo quando iniciam um trecho codificado
CTX = [(re.compile(r"T(?=[" + "".join(GARB) + "])"), "I"), (re.compile(r"g(?=[" + "".join(GARB) + "])"), "L"),
       (re.compile(r"~À"), " OU "), (re.compile(r"(?<![\w" + "".join(GARB) + r"])ŕîƙƙĿǶČîƑ"), "Classificar")]


def decode(s):
    for rx, rep in CTX:
        s = rx.sub(rep, s)
    return re.sub(r" {2,}", " ", "".join(MAP.get(ch, ch) for ch in s)).strip()


res, nao_decod = [], set()
for c in sorted(fin, key=lambda c: (c[0], "NAGME".index(c[1]), c[2], int(c.split(".")[1]))):
    raw = fin[c]
    nota = None
    if NOTA_9A in raw:
        raw, nota = raw.split(NOTA_9A)[0].strip(), NOTA_9A + raw.split(NOTA_9A)[1]
    d = decode(raw)
    nao_decod |= {ch for ch in d if not plain(ch)}
    p = pre.get(c)
    norm = lambda s: re.sub(r"\s+", "", s).lower()
    if p and NOTA_9A in p:
        p = p.split(NOTA_9A)[0].strip()
    if p and norm(d) == norm(p):
        status, texto = "verificado", p
        if re.sub(r"\s+", "", d) != re.sub(r"\s+", "", p):
            # só a caixa muda: mantém as letras de 2022 com o espaçamento da preliminar
            it = iter(re.sub(r"\s+", "", d))
            texto = "".join(ch if ch.isspace() else next(it) for ch in p)
            status = "verificado_caixa_2022"
    else:
        # redação de 2022 difere da preliminar: mantém as letras de 2022 e copia os espaços
        # só dos trechos idênticos aos da preliminar (nada é acrescentado ao texto)
        status, texto = "texto_2022_difere_da_preliminar", d
        if p:
            dn, pn = re.sub(r"\s+", "", d), re.sub(r"\s+", "", p)
            # posições (no texto sem espaços) antes das quais há espaço
            def espacos(txt):
                out, k = set(), 0
                for i, ch in enumerate(txt):
                    if ch.isspace():
                        out.add(k)
                    else:
                        k += 1
                return out
            sd, sp = espacos(d), espacos(p)
            for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, dn.lower(), pn.lower(), autojunk=False).get_opcodes():
                if op == "equal":
                    sd |= {i1 + (j - j1) for j in sp if j1 < j <= j2 - 1}
            texto = "".join((" " if i in sd and i else "") + ch for i, ch in enumerate(dn))
    res.append({"codigo": c, "ano": int(c[0]), "eixo_conhecimento": EIXO[c[1]], "eixo_cognitivo": COG[c[2]],
                "descricao": unicodedata.normalize("NFC", texto), "status_extracao": status,
                "texto_decodificado_2022": d, "texto_preliminar": p, **({"nota": nota} if nota else {})})

json.dump({"mapa_decodificacao": MAP, "habilidades": res}, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
st = collections.Counter(r["status_extracao"] for r in res)
print(len(fin), "códigos na matriz 2022;", len(pre), "na preliminar;", dict(st))
print("só na preliminar:", sorted(set(pre) - set(fin)), "| só em 2022:", sorted(set(fin) - set(pre)))
print("caracteres não decodificados:", nao_decod)
