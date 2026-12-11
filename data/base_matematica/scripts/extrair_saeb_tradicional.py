"""Extrai a Matriz de Referência de Matemática do Saeb tradicional (temas e descritores, 5º e 9º anos)
de fontes/trad_raw.txt (Inep, "Matriz de Referência de Matemática do Saeb: Temas e seus Descritores")
e confere cada texto contra o caderno PDE/Prova Brasil 2008 (fontes/pde_raw.txt).
Uso: python -I extrair_saeb_tradicional.py <dir fontes> <saida.json>"""
import json, re, sys, os, unicodedata

F, OUT = sys.argv[1], sys.argv[2]
t = unicodedata.normalize("NFC", open(os.path.join(F, "trad_raw.txt"), encoding="utf-8").read())
t = re.sub(r"\f?Sistema de Avaliação da\s*\nEducação Básica\s*\n", "", t).replace("\f", "\n")
blocos = re.split(r"Matriz de Referência de Matemática\s*\ndo Saeb: Temas e seus Descritores\s*\n", t)[1:]
pde = unicodedata.normalize("NFC", open(os.path.join(F, "pde_raw.txt"), encoding="utf-8").read())


def chave(s):  # compara sem espaços, hifenização, pontuação final e caixa
    s = re.sub(r"-\s*\n", "", s)
    return re.sub(r"[\s.\-–]", "", s).lower().replace("seqüências", "sequências").replace("idéia", "ideia")


# trecho do PDE de cada ano
i5 = pde.index("5.2. A Matriz de Referência de Matemática: Temas e seus Descritores - 4ª")
pde5 = pde[i5:pde.index("Unidade 5 Matemática\n109", i5)]
i9 = pde.index("5.4. Matriz de Referência de Matemática: Temas e seus Descritores – 8ª")
pde9 = pde[i9:pde.index("5.5. Exemplos de itens de 8ª série", i9)]
PDE = {5: chave(pde5), 9: chave(pde9)}

out = []
for bloco, ano in zip(blocos[:2], (5, 9)):
    assert re.match(r"\s*(5º ano|9º ANO)", bloco, re.I), bloco[:40]
    partes = re.split(r"\n((?:I|II|III|IV|V)\. [^\n]+)\n", "\n" + bloco)
    for k in range(1, len(partes), 2):
        tema = partes[k].split(". ", 1)[1].strip()
        for m in re.finditer(r"(D\d{1,2})\s*–\s*(.*?)(?=\nD\d{1,2}\s*–|\Z)", partes[k + 1], re.S):
            desc = re.sub(r"\s+", " ", m.group(2)).strip()
            desc = re.sub(r"(\w)- (\w)", r"\1\2", desc) if "não- retos" not in desc else desc.replace("não- retos", "não-retos")
            ck = chave(desc).rstrip(".")
            no_pde = ck in PDE[ano]
            out.append({"matriz": "Saeb tradicional (temas e descritores)", "ano": ano,
                        "serie_equivalente": "4ª série" if ano == 5 else "8ª série",
                        "codigo": m.group(1), "id": f"SAEB{ano}_{m.group(1)}", "tema": tema, "descricao": desc,
                        "conferido_pde_2008": "texto idêntico" if no_pde else "redação difere no caderno PDE 2008"})
json.dump(out, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
for ano, n in ((5, 28), (9, 37)):
    cods = [d["codigo"] for d in out if d["ano"] == ano]
    assert cods == [f"D{i}" for i in range(1, n + 1)], (ano, cods)
print(len(out), "descritores; diferem do PDE:", [d["id"] for d in out if d["conferido_pde_2008"] != "texto idêntico"])
