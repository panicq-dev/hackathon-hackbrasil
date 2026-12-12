"""Monta os entregáveis da base de Matemática (1º–9º ano) e valida a cobertura.

Uso: python -I -X utf8 scripts/montar_base.py <pasta base_matematica>
Entradas: work/*.json (extrações oficiais), fontes/bncc_site_tabelas.jsonl, modelo/*.py (proposta iTeach).
Saída: entregaveis/*.json e entregaveis/relatorio_validacao.md. Falha (exit 1) se alguma checagem não passar.
"""
import json, runpy, sys, collections, datetime
from pathlib import Path

B = Path(sys.argv[1])
OUT = B / "entregaveis"
OUT.mkdir(exist_ok=True)
EIXOS = ["Números", "Álgebra", "Geometria", "Grandezas e medidas", "Probabilidade e estatística"]
TIPO_LAC = {"c": "conceitual", "p": "procedimental", "k": "cálculo", "i": "interpretação"}
FONTES = {
    "bncc_pdf": "BNCC, versão final homologada (MEC, 2018) — PDF '2018-bncc.pdf', páginas de Matemática do EF",
    "bncc_site": "https://basenacionalcomum.mec.gov.br/abase/ (tabelas de Matemática, anos iniciais e finais)",
    "saeb_bncc": "https://download.inep.gov.br/educacao_basica/saeb/matriz-de-referencia-de-matematica_BNCC.pdf",
    "saeb_prelim": "https://download.inep.gov.br/publicacoes/institucionais/avaliacoes_e_exames_da_educacao_basica/saeb_documentos_referencia_versao_preliminar.pdf",
    "saeb_trad": "https://download.inep.gov.br/educacao_basica/prova_brasil_saeb/menu_do_professor/o_que_cai_nas_provas/Matriz_de_Referencia_de_Matematica.pdf",
    "pde_2008": "https://download.inep.gov.br/educacao_basica/prova_brasil_saeb/menu_do_professor/cadernos/prova%20brasil_matriz.pdf",
}
erros = []


def check(cond, msg):
    if not cond:
        erros.append(msg)
    return cond


def dump(nome, obj):
    (OUT / nome).write_text(json.dumps(obj, ensure_ascii=False, indent=1), encoding="utf-8")


# ---------- 1. BNCC
raw = json.load(open(B / "work/bncc_raw.json", encoding="utf-8"))
site = [json.loads(l) for l in open(B / "fontes/bncc_site_tabelas.jsonl", encoding="utf-8") if l.strip()]
site_por_cod = {}
for ano, unid, objs, cods in site:
    for c in cods.split():
        check(c not in site_por_cod, f"código repetido no site: {c}")
        site_por_cod[c] = (ano, unid, objs)
check(len(raw) == 247 and len({h["codigo"] for h in raw}) == 247, "BNCC: esperado 247 códigos únicos no PDF")
check(set(site_por_cod) == {h["codigo"] for h in raw}, "BNCC: conjunto de códigos do site difere do PDF")

NOTAS_BNCC = {
    "EF07MA33": "O PDF de 2018 omite o glifo 'π' na extração de texto; o símbolo foi restaurado conforme o site oficial.",
    "EF02MA06": "Na versão de 2017 (aprovada pelo CNE) o texto inclui 'ou convencionais'; aqui consta o texto da versão final de 2018.",
    "EF03MA05": "A versão final de 2018 inclui 'inclusive os convencionais,', ausente na versão de 2017.",
    "EF09MA01": "No site oficial, os objetos de conhecimento de EF09MA01 e EF09MA02 aparecem na mesma célula da tabela.",
    "EF09MA02": "No site oficial, os objetos de conhecimento de EF09MA01 e EF09MA02 aparecem na mesma célula da tabela.",
}
bncc = []
for h in sorted(raw, key=lambda h: h["codigo"]):
    ano, unid, objs = site_por_cod[h["codigo"]]
    desc = h["descricao"]
    if h["codigo"] == "EF07MA33":
        check(desc.startswith("Estabelecer o número como"), "EF07MA33: texto inesperado")
        desc = desc.replace("o número como", "o número π como", 1)
    check(ano == h["ano"], f"{h['codigo']}: ano difere entre site e PDF")
    check(unid == h["unidade_tematica"], f"{h['codigo']}: unidade temática difere entre site e PDF")
    bncc.append(dict(codigo=h["codigo"], ano=ano, componente="Matemática", etapa="Ensino Fundamental",
                     unidade_tematica=unid, objetos_conhecimento=objs, descricao=desc,
                     fonte=dict(documento=FONTES["bncc_pdf"], pagina_pdf=h["fonte_pagina_pdf"], conferencia=FONTES["bncc_site"]),
                     verificacao=("código, ano, unidade e objetos conferidos no site oficial; descrição idêntica ao site "
                                  "(comparação por hash de texto normalizado)" + ("; π restaurado" if h["codigo"] == "EF07MA33" else "")),
                     nota=NOTAS_BNCC.get(h["codigo"], "")))
BN = {h["codigo"]: h for h in bncc}
check(all(h["unidade_tematica"] in EIXOS for h in bncc), "unidade temática fora dos 5 eixos")

# ---------- 2. Conceitos (proposta iTeach)
conceitos = []
for f in ["numeros", "algebra", "geometria", "grandezas", "estatistica"]:
    conceitos += runpy.run_path(str(B / f"modelo/{f}.py"))["CONCEITOS"]
CI = {c["id"]: c for c in conceitos}
check(len(CI) == len(conceitos), "ids de conceito duplicados")
for c in conceitos:
    for h in c["habilidades"]:
        check(h in BN, f"{c['id']}: habilidade inexistente {h}")
    check(all(1 <= a <= 9 for a in c["anos"]), f"{c['id']}: ano inválido")
    check(len(c["lac"]) >= 1, f"{c['id']}: sem lacuna diagnóstica")
    check(len(c["subconceitos"]) >= 1, f"{c['id']}: sem subconceitos")
    for o, t, j in c["pre"]:
        check(o in CI and o != c["id"], f"{c['id']}: pré-requisito inválido {o}")
        check(t in "nf" and j, f"{c['id']}: tipo/justificativa inválidos em {o}")
    for l in c["lac"]:
        check(l[0] in TIPO_LAC, f"{c['id']}: tipo de lacuna inválido")
        for x in l[2].split():
            check(x in CI, f"{c['id']}: lacuna aponta para conceito inexistente {x}")
cobertas = {h for c in conceitos for h in c["habilidades"]}
nao_cobertas = sorted(set(BN) - cobertas)
check(not nao_cobertas, f"habilidades BNCC sem conceito: {nao_cobertas}")


# grafo conceitual (insumo para derivar o grafo de habilidades): acíclico e em ordem de ano
nec = {c["id"]: [o for o, t, _ in c["pre"] if t == "n"] for c in conceitos}
for c in conceitos:
    for o in nec[c["id"]]:
        check(min(CI[o]["anos"]) <= min(c["anos"]), f"{o} (necessário) começa depois de {c['id']}")
conceitos_por_hab = collections.defaultdict(list)
for c in conceitos:
    for h in c["habilidades"]:
        conceitos_por_hab[h].append(c["id"])
ANO = {h: BN[h]["ano"] for h in BN}
UNI = {h: BN[h]["unidade_tematica"] for h in BN}


def achar_ciclo(arestas):
    adj = collections.defaultdict(list)
    for o, d in arestas:
        adj[o].append(d)
    est, pilha = {}, []

    def dfs(u):
        est[u] = 1
        pilha.append(u)
        for v in adj[u]:
            if est.get(v) == 1:
                return pilha[pilha.index(v):] + [v]
            if not est.get(v):
                r = dfs(v)
                if r:
                    return r
        est[u] = 2
        pilha.pop()
        return None

    for u in list(adj):
        if not est.get(u):
            r = dfs(u)
            if r:
                return r
    return None


# ---------- 3. Saeb: correspondências por item e inverso por habilidade
mapa_mod = runpy.run_path(str(B / "modelo/saeb_mapa.py"))
mapa, COMPL, SEM_SAEB = mapa_mod["SAEB_BNCC"], mapa_mod["BNCC_SAEB_COMPLEMENTO"], mapa_mod["BNCC_SEM_SAEB"]
sb = json.load(open(B / "work/saeb_bncc_raw.json", encoding="utf-8"))
st = json.load(open(B / "work/saeb_trad_raw.json", encoding="utf-8"))
check(len(sb["habilidades"]) == 148, "Saeb-BNCC: esperado 148 habilidades")
check(len(st) == 65, "Saeb tradicional: esperado 65 descritores")
MATRIZ = {h["codigo"]: "matriz_saeb_bncc" for h in sb["habilidades"]} | {d["id"]: "matriz_saeb_tradicional" for d in st}
ANO_SAEB = {h["codigo"]: h["ano"] for h in sb["habilidades"]} | {d["id"]: d["ano"] for d in st}
check(set(mapa) == set(MATRIZ), f"mapa Saeb incompleto/excedente: {set(MATRIZ) ^ set(mapa)}")
corr = collections.defaultdict(list)  # item Saeb -> [{habilidade_bncc, grau, origem, justificativa}]
for cod, (forte, parcial, nota) in mapa.items():
    for g, s in (("forte", forte), ("parcial", parcial)):
        for h in s.split():
            corr[cod].append(dict(habilidade_bncc=h, grau=g, justificativa=nota))
for h, (itens, just) in COMPL.items():
    check(h in BN, f"complemento: BNCC inexistente {h}")
    for cod in itens.split():
        check(cod in MATRIZ, f"complemento: Saeb inexistente {cod}")
        check(all(x["habilidade_bncc"] != h for x in corr[cod]), f"complemento repete par {h}-{cod}")
        corr[cod].append(dict(habilidade_bncc=h, grau="parcial", justificativa=just))
for cod, lst in corr.items():
    check(lst, f"{cod}: sem correspondência")
    for x in lst:
        check(x["habilidade_bncc"] in BN, f"{cod}: BNCC inexistente {x['habilidade_bncc']}")
saeb_da_hab = collections.defaultdict(lambda: {"matriz_saeb_bncc": [], "matriz_saeb_tradicional": []})
for cod, lst in corr.items():
    for x in lst:
        saeb_da_hab[x["habilidade_bncc"]][MATRIZ[cod]].append(dict(codigo=cod, grau=x["grau"]))
sem_saeb = sorted(h for h in BN if not any(saeb_da_hab[h].values()))
check(sem_saeb == sorted(SEM_SAEB), f"habilidades sem Saeb não documentadas: {set(sem_saeb) ^ set(SEM_SAEB)}")


def saeb_de(h):
    return {k: sorted(v, key=lambda x: x["codigo"]) for k, v in saeb_da_hab[h].items()}


# ---------- 4. Grafo de pré-requisitos entre HABILIDADES (derivado do modelo conceitual)
arestas = {}  # (origem, destino) -> dict


def add(o, d, tipo, deriv, just):
    a = arestas.setdefault((o, d), dict(tipos=set(), deriv=[], justs=[]))
    a["tipos"].add(tipo)
    a["deriv"].append(deriv)
    if just not in a["justs"]:
        a["justs"].append(just)


for c in conceitos:  # progressão vertical dentro da mesma linha de conteúdo
    hs = c["habilidades"]
    for h in hs:
        ant = [ANO[s] for s in hs if ANO[s] < ANO[h]]
        for s in hs:
            if ant and ANO[s] == max(ant):
                add(s, h, "n", dict(tipo="progressao_vertical", conceito=c["id"]),
                    f"Progressão de '{c['nome']}': o que é trabalhado no {ANO[s]}º ano é retomado e ampliado no {ANO[h]}º ano.")
for c in conceitos:  # dependência entre conteúdos
    for o, t, j in c["pre"]:
        for h in c["habilidades"]:
            cand = [s for s in CI[o]["habilidades"] if s not in c["habilidades"] and ANO[s] <= ANO[h]]
            antes = [s for s in cand if ANO[s] < ANO[h]]
            usar = antes or cand
            if not usar:
                continue
            m = max(ANO[s] for s in usar)
            for s in usar:
                if ANO[s] == m:
                    add(s, h, t, dict(tipo="dependencia_entre_conteudos", conceito_origem=o, conceito_destino=c["id"]), j)

removidas = []
while True:
    ciclo = achar_ciclo(arestas)
    if not ciclo:
        break
    pares = list(zip(ciclo, ciclo[1:]))
    # remove a aresta do mesmo ano mais fraca (facilitadora antes de necessária)
    pares.sort(key=lambda p: ("n" in arestas[p]["tipos"], ANO[p[0]] < ANO[p[1]]))
    removidas.append(pares[0])
    del arestas[pares[0]]
for (o, d) in arestas:
    check(ANO[o] <= ANO[d], f"aresta {o}->{d} volta no tempo")
    check(o != d, f"laço {o}")

pre_hab = collections.defaultdict(list)
dep_hab = collections.defaultdict(list)
for (o, d), a in arestas.items():
    pre_hab[d].append((o, "n" in a["tipos"]))
    dep_hab[o].append(d)

rels = []
for (o, d), a in sorted(arestas.items(), key=lambda kv: (kv[0][1], kv[0][0])):
    rels.append(dict(
        id=f"R{len(rels) + 1:04d}",
        origem=o, origem_ano=ANO[o], origem_unidade=UNI[o], origem_descricao=BN[o]["descricao"],
        destino=d, destino_ano=ANO[d], destino_unidade=UNI[d], destino_descricao=BN[d]["descricao"],
        tipo="pre_requisito_necessario" if "n" in a["tipos"] else "facilitador",
        escopo="intraeixo" if UNI[o] == UNI[d] else "intereixos",
        justificativa_pedagogica=" ".join(a["justs"]),
        saeb_origem=saeb_de(o), saeb_destino=saeb_de(d),
        derivacao=a["deriv"],
        natureza="proposta pedagógica iTeach entre habilidades oficiais (não é determinação da BNCC nem do INEP)"))

# ---------- 5. Saeb: saída com habilidades e pré-requisitos correlacionados
EXTRA_CONCEITO = {"9A1.2": ["A23"], "SAEB9_D33": ["A23"]}  # inequação: sem habilidade BNCC


def bloco_saeb(cod):
    lst = sorted(corr[cod], key=lambda x: (x["grau"] != "forte", x["habilidade_bncc"]))
    base = [x["habilidade_bncc"] for x in lst if x["grau"] == "forte"] or [x["habilidade_bncc"] for x in lst]
    proprias = {x["habilidade_bncc"] for x in lst}
    P = {o for h in base for o, n in pre_hab[h] if n} - proprias
    pre_saeb = sorted(y for y in corr if y != cod and MATRIZ[y] == MATRIZ[cod] and ANO_SAEB[y] <= ANO_SAEB[cod]
                      and P & {x["habilidade_bncc"] for x in corr[y]})
    out = dict(correspondencia_bncc_proposta=[dict(x, ano_bncc=ANO[x["habilidade_bncc"]]) for x in lst],
               habilidades_bncc_prerequisito=sorted(P, key=lambda h: (ANO[h], h)),
               itens_saeb_prerequisito=pre_saeb,
               natureza_correspondencia="proposta iTeach; o INEP não publica correspondência código a código")
    extra = EXTRA_CONCEITO.get(cod)
    if extra:
        out["lacunas_sem_habilidade_bncc"] = [dict(conceito=CI[x]["nome"], tipo=TIPO_LAC[t], dificuldade=dif, intervencao_sugerida=iv)
                                             for x in extra for (t, dif, _, iv) in CI[x]["lac"]]
    return out


matriz_bncc = []
for h in sb["habilidades"]:
    d = {k: h[k] for k in ("codigo", "ano", "eixo_conhecimento", "eixo_cognitivo", "descricao", "status_extracao")}
    if h.get("nota"):
        d["nota_oficial"] = h["nota"]
    d["nota_correspondencia"] = mapa[h["codigo"]][2]
    d.update(bloco_saeb(h["codigo"]))
    matriz_bncc.append(d)
matriz_trad = []
for x in st:
    d = dict(id=x["id"], codigo=x["codigo"], ano=x["ano"], serie_equivalente=x["serie_equivalente"], tema=x["tema"],
             descricao=x["descricao"], conferencia_pde_2008=x["conferido_pde_2008"], nota_correspondencia=mapa[x["id"]][2])
    d.update(bloco_saeb(x["id"]))
    matriz_trad.append(d)
distrib = {
    "fonte": FONTES["saeb_prelim"] + " (Tabelas 5 a 7, percentual previsto de itens por eixo do conhecimento)",
    "2": {"Números": 35, "Álgebra": 10, "Geometria": 20, "Grandezas e medidas": 20, "Probabilidade e estatística": 15},
    "5": {"Números": 35, "Álgebra": 13, "Geometria": 17, "Grandezas e medidas": 21, "Probabilidade e estatística": 14},
    "9": {"Números": 26, "Álgebra": 22, "Geometria": 22, "Grandezas e medidas": 15, "Probabilidade e estatística": 15},
}
for a, d in distrib.items():
    if a != "fonte":
        check(sum(d.values()) == 100, f"distribuição do {a}º ano não soma 100")
saeb = {
    "matriz_saeb_bncc": dict(
        nome="Matriz de Referência de Matemática do Saeb alinhada à BNCC (2º, 5º e 9º anos)",
        fonte=FONTES["saeb_bncc"], conferencia=FONTES["saeb_prelim"],
        estrutura_codigo="[ano][eixo do conhecimento N/A/G/M/E][eixo cognitivo 1/2].[n]",
        eixos_cognitivos={"1": "Compreender e aplicar conceitos e procedimentos", "2": "Resolver problemas e argumentar"},
        nota_extracao=("O PDF de 2022 usa fonte com codificação quebrada; o texto foi decodificado por tabela de substituição "
                       "e conferido com o documento preliminar. status_extracao: 'verificado' = idêntico ao preliminar; "
                       "'verificado_caixa_2022' = idêntico exceto caixa/pontuação; 'texto_2022_difere_da_preliminar' = vale o texto de 2022."),
        distribuicao_itens_por_eixo=distrib, habilidades=matriz_bncc),
    "matriz_saeb_tradicional": dict(
        nome="Matriz de Referência de Matemática do Saeb (tópicos e descritores) — 5º ano (4ª série) e 9º ano (8ª série)",
        fonte=FONTES["saeb_trad"], conferencia=FONTES["pde_2008"], descritores=matriz_trad),
    "leitura_dos_campos": {
        "habilidades_bncc_prerequisito": "habilidades BNCC que são pré-requisito necessário das habilidades do item; investigar se o aluno errar o item",
        "itens_saeb_prerequisito": "itens da mesma matriz, do mesmo ano ou anterior, que avaliam essas habilidades pré-requisito"},
}

# ---------- 6. Lacunas por habilidade
def investigar(h, c, ids):
    res = []
    for X in ids:
        hs = [s for s in CI[X]["habilidades"] if s != h]
        S = [s for s in hs if (s, h) in arestas]
        if not S:
            cand = [s for s in hs if ANO[s] <= ANO[h]]
            if cand:
                m = max(ANO[s] for s in cand)
                S = [s for s in cand if ANO[s] == m]
        res += [s for s in S if s not in res]
    if not res:
        res = [o for o, n in pre_hab[h] if n]
    return sorted(res, key=lambda s: (ANO[s], s))


lacunas = []
n_lac = 0
for h in sorted(BN):
    itens = []
    for cid in conceitos_por_hab[h]:
        c = CI[cid]
        for i, (t, dif, inv, interv) in enumerate(c["lac"], 1):
            inv_h = investigar(h, c, inv.split() or nec[cid])
            itens.append(dict(id=f"{h}-{cid}-L{i}", tipo=TIPO_LAC[t], dificuldade=dif, conteudo=c["nome"],
                              habilidades_a_investigar=[dict(codigo=s, ano=ANO[s], saeb=saeb_de(s)) for s in inv_h],
                              intervencao_sugerida=interv))
    check(itens, f"{h}: sem lacuna diagnóstica")
    n_lac += len(itens)
    lacunas.append(dict(habilidade_bncc=h, ano=ANO[h], unidade_tematica=UNI[h], descricao=BN[h]["descricao"], saeb=saeb_de(h),
                        prerequisitos_necessarios=[o for o, n in sorted(pre_hab[h]) if n], lacunas=itens))

# ---------- 7. Conteúdos (eixo → objetos de conhecimento e conteúdos/subconteúdos)
objetos = collections.OrderedDict()
for ano, unid, objs, cods in site:
    for o in objs:
        objetos.setdefault((ano, unid, o), set()).update(cods.split())
conteudos = {"natureza": ("objetos de conhecimento e habilidades: BNCC oficial; conteúdos e subconteúdos: decomposição proposta pelo iTeach "
                          "para organizar as habilidades. Os pré-requisitos ficam no nível das habilidades (relacionamentos_curriculares.json)."),
             "eixos": []}
for e in EIXOS:
    objs = [dict(ano=a, objeto_conhecimento=o, habilidades=sorted(cs)) for (a, u, o), cs in objetos.items() if u == e]
    cs = [dict(id=c["id"], nome=c["nome"], anos=c["anos"], habilidades_bncc=c["habilidades"],
               saeb=sorted({x["codigo"] for h in c["habilidades"] for v in saeb_da_hab[h].values() for x in v} | {k for k, v in EXTRA_CONCEITO.items() if c["id"] in v}),
               subconteudos=[dict(id=f"{c['id']}.{i}", nome=s) for i, s in enumerate(c["subconceitos"], 1)])
          for c in conceitos if c["eixo"] == e]
    conteudos["eixos"].append(dict(eixo=e, objetos_conhecimento=objs, conteudos=cs))

# ---------- 8. BNCC enriquecida
for h in bncc:
    k = h["codigo"]
    h["saeb_correlacionado"] = saeb_de(k)
    if k in SEM_SAEB:
        h["saeb_observacao"] = "Sem item Saeb correspondente: " + SEM_SAEB[k] + " Correlação apenas indireta, pelos pré-requisitos."
    h["prerequisitos"] = [dict(codigo=o, tipo="necessario" if n else "facilitador") for o, n in sorted(pre_hab[k], key=lambda x: (ANO[x[0]], x[0]))]
    h["e_prerequisito_de"] = sorted(dep_hab[k], key=lambda s: (ANO[s], s))
    h["conteudos_iteach"] = conceitos_por_hab[k]

# ---------- gravar
dump("bncc_habilidades.json", dict(fonte=FONTES["bncc_pdf"], conferencia=FONTES["bncc_site"], total=len(bncc), habilidades=bncc))
dump("conteudos_matematica.json", conteudos)
dump("saeb_descritores.json", saeb)
cnt_tipo = collections.Counter(r["tipo"] for r in rels)
cnt_esc = collections.Counter(r["escopo"] for r in rels)
dump("relacionamentos_curriculares.json", dict(
    natureza="pré-requisitos entre habilidades oficiais da BNCC, cada uma com seus itens Saeb correlacionados; propostas pedagógicas do iTeach",
    tipos={"pre_requisito_necessario": "sem a habilidade de origem a de destino não pode ser construída",
           "facilitador": "ajuda a aprender o destino, mas não é indispensável"},
    total=len(rels), relacionamentos=rels))
dump("lacunas_diagnosticas.json", dict(natureza="proposta iTeach, organizada por habilidade BNCC", tipos=list(TIPO_LAC.values()), habilidades=lacunas))
dump("base_curricular_completa.json", dict(
    gerado_em=datetime.date.today().isoformat(), fontes=FONTES,
    bncc_habilidades=bncc, conteudos=conteudos, saeb=saeb, relacionamentos=rels, lacunas=lacunas))

# ---------- 9. Relatório
n_obj = len(objetos)
n_sub = sum(len(c["subconceitos"]) for c in conceitos)
sem_pre = [h for h in BN if not pre_hab[h]]
sem_pre_nec = [h for h in BN if not any(n for _, n in pre_hab[h])]
L = []
w = L.append
w("# Relatório de validação — Base de Matemática iTeach (1º ao 9º ano)\n")
w(f"Gerado por `scripts/montar_base.py` em {datetime.date.today().isoformat()}. "
  f"Resultado das checagens automáticas: **{'TODAS PASSARAM' if not erros else f'{len(erros)} FALHA(S)'}**.\n")
w("Os pré-requisitos ligam **habilidades oficiais da BNCC** entre si. Cada habilidade, e cada relação, traz os itens do Saeb "
  "correlacionados (matriz alinhada à BNCC e matriz tradicional, mantidas separadas). Os conteúdos e subconteúdos só organizam as habilidades.\n")
w("## Totais\n")
w("| Item | Total |\n|---|---|")
w(f"| Habilidades BNCC (EF01MA01–EF09MA23) | {len(bncc)} |")
w(f"| Objetos de conhecimento BNCC (ano + unidade + objeto, conforme site oficial) | {n_obj} |")
w(f"| Conteúdos / subconteúdos (organização iTeach) | {len(conceitos)} / {n_sub} |")
w(f"| Habilidades Saeb da matriz alinhada à BNCC (2º/5º/9º) | {len(matriz_bncc)} ({', '.join(str(sum(1 for h in matriz_bncc if h['ano'] == a)) for a in (2, 5, 9))}) |")
w(f"| Descritores da matriz Saeb tradicional (5º/9º) | {len(matriz_trad)} ({', '.join(str(sum(1 for h in matriz_trad if h['ano'] == a)) for a in (5, 9))}) |")
w(f"| Pares BNCC↔Saeb propostos | {sum(len(v) for v in corr.values())} (forte {sum(x['grau'] == 'forte' for v in corr.values() for x in v)}, parcial {sum(x['grau'] == 'parcial' for v in corr.values() for x in v)}) |")
w(f"| Relacionamentos habilidade→habilidade | {len(rels)} |")
w(f"| — necessários / facilitadores | {cnt_tipo['pre_requisito_necessario']} / {cnt_tipo['facilitador']} |")
w(f"| — mesma unidade temática / entre unidades | {cnt_esc['intraeixo']} / {cnt_esc['intereixos']} |")
w(f"| — por progressão vertical / por dependência entre conteúdos | {sum(any(x['tipo'] == 'progressao_vertical' for x in r['derivacao']) for r in rels)} / {sum(any(x['tipo'] == 'dependencia_entre_conteudos' for x in r['derivacao']) for r in rels)} (uma relação pode ter as duas origens) |")
w(f"| Lacunas diagnósticas (por habilidade) | {n_lac} |\n")

w("## Cobertura por ano e unidade temática\n")
w("Cada célula: habilidades BNCC / com item Saeb correlacionado / com pré-requisito necessário.\n")
w("| Ano | " + " | ".join(EIXOS) + " |\n|---|" + "---|" * len(EIXOS))
for a in range(1, 10):
    cel = []
    for e in EIXOS:
        hs = [h for h in BN if ANO[h] == a and UNI[h] == e]
        cel.append(f"{len(hs)} / {sum(1 for h in hs if h not in sem_saeb)} / {sum(1 for h in hs if h not in sem_pre_nec)}")
    w(f"| {a}º | " + " | ".join(cel) + " |")
w("")
w(f"Habilidades sem nenhum pré-requisito: {len(sem_pre)} ({', '.join(sorted(sem_pre))}). " +
  ("Todas são do 1º ano: pontos de entrada do currículo.\n" if all(ANO[h] == 1 for h in sem_pre) else "Além das do 1º ano, há habilidades que iniciam uma linha de conteúdo sem antecedente na BNCC.\n"))
w("## Saeb\n")
w("| Matriz | Ano | Itens | Com correspondência forte | Só parcial | Com pré-requisitos BNCC |\n|---|---|---|---|---|---|")
for nome, lst in (("Alinhada à BNCC", matriz_bncc), ("Tradicional", matriz_trad)):
    for a in sorted({x["ano"] for x in lst}):
        xs = [x for x in lst if x["ano"] == a]
        f = sum(any(c["grau"] == "forte" for c in x["correspondencia_bncc_proposta"]) for x in xs)
        w(f"| {nome} | {a}º | {len(xs)} | {f} | {len(xs) - f} | {sum(bool(x['habilidades_bncc_prerequisito']) for x in xs)} |")
w("")
w("Status de extração da matriz alinhada à BNCC: " + ", ".join(f"{k} = {v}" for k, v in collections.Counter(h["status_extracao"] for h in matriz_bncc).items()) + ".\n")
w("Conferência da matriz tradicional com o caderno PDE/Prova Brasil 2008: " + ", ".join(f"{k} = {v}" for k, v in collections.Counter(d["conferencia_pde_2008"] for d in matriz_trad).items()) + ".\n")
w("## Checagens automáticas\n")
for txt in ["247 códigos BNCC únicos no PDF, idênticos ao conjunto do site oficial; ano e unidade iguais no PDF e no site",
            "todo item Saeb (148 + 65) tem ao menos uma habilidade BNCC correspondente, e todos os códigos existem",
            f"{len(BN) - len(sem_saeb)} das 247 habilidades BNCC têm item Saeb correlacionado; as {len(sem_saeb)} restantes estão documentadas abaixo",
            "toda relação liga duas habilidades BNCC existentes e nunca vai de um ano para outro anterior",
            "grafo de pré-requisitos entre habilidades sem ciclos",
            "toda habilidade tem lacunas diagnósticas; toda lacuna aponta para habilidades existentes",
            "distribuições de itens por eixo somam 100%"]:
    w(f"- {txt}")
if removidas:
    w(f"- {len(removidas)} relações do mesmo ano foram descartadas para eliminar ciclos: " + ", ".join(f"{o}→{d}" for o, d in removidas))
if erros:
    w("\n**Falhas:**\n")
    for e in erros:
        w(f"- {e}")
w("")
w("## Registros não verificados e limitações\n")
dif = [h["codigo"] for h in matriz_bncc if h["status_extracao"] == "texto_2022_difere_da_preliminar"]
lim = [
    "**Habilidades BNCC sem item Saeb**: " + "; ".join(f"{k} ({v})" for k, v in sorted(SEM_SAEB.items())) +
    " Ligam-se ao Saeb só indiretamente, pelas habilidades que dependem delas. Não foi criada equivalência para não inventar correspondência.",
    f"**{len(COMPL)} habilidades** só tinham ligação com o Saeb por síntese (o item avalia algo que a habilidade prepara). Foram ligadas com grau parcial e justificativa própria (`BNCC_SAEB_COMPLEMENTO` em `modelo/saeb_mapa.py`).",
    "**Como os pré-requisitos foram obtidos**: derivados do modelo de conteúdos (`modelo/*.py`). Há dois tipos. Na progressão vertical, a habilidade do ano anterior na mesma linha de conteúdo é pré-requisito da seguinte. Na dependência entre conteúdos, cada habilidade de destino recebe as habilidades mais recentes, até o seu ano, do conteúdo de origem. A derivação de cada relação está no campo `derivacao`.",
    "**EF07MA33**: o PDF não traz o símbolo π na extração de texto. Ele foi restaurado conforme o site oficial; é a única descrição que difere do PDF.",
    "**Objetos de conhecimento**: o agrupamento segue as tabelas do site oficial. Para EF09MA01 e EF09MA02 o site traz os objetos numa única célula.",
    "**Versões da BNCC**: vale a versão final de 2018. Em relação à de 2017 só mudam EF02MA06 e EF03MA05 (campo `nota`).",
    f"**Matriz Saeb-BNCC (2022)**: o texto foi decodificado de uma fonte com codificação quebrada; 117 itens foram confirmados no documento preliminar e {len(dif)} diferem dele. Nesses casos vale o texto de 2022, sem segunda fonte: {', '.join(dif)}.",
    "**Matriz tradicional**: 4 descritores do 5º ano (D3, D4, D6, D25) têm redação diferente do caderno PDE 2008; vale o texto atual do INEP.",
    "**Correspondência Saeb↔BNCC**: o INEP não publica correspondência código a código. Todas as correspondências são propostas do iTeach, graduadas em forte ou parcial.",
    "**Itens Saeb sem habilidade BNCC explícita**: inequação (9A1.2, SAEB9_D33; as lacunas desse conteúdo ficam no próprio item); finalidade da pesquisa (5E1.6, 9E1.3); funções afim e quadrática (9A1.8, 9A2.5); fórmula geral do 2º grau (9A1.7); número de diagonais (SAEB9_D8); homotetia (SAEB9_D7). Todos foram ligados só com grau parcial.",
    "**Distribuição de itens por eixo**: vem da versão preliminar dos documentos de referência do Saeb e pode ter mudado nas edições aplicadas.",
    "**Pré-requisitos e lacunas** são propostas pedagógicas: não foram validados com dados de alunos nem revisados por especialistas externos.",
]
for x in lim:
    w(f"- {x}")
w("")
w("## Fontes\n")
for k, v in FONTES.items():
    w(f"- {k}: {v}")
(OUT / "relatorio_validacao.md").write_text("\n".join(L) + "\n", encoding="utf-8")

print(f"BNCC {len(bncc)} | sem Saeb {len(sem_saeb)} | rels {len(rels)} ({dict(cnt_tipo)}, {dict(cnt_esc)}) | "
      f"sem pré {len(sem_pre)} | sem pré nec {len(sem_pre_nec)} | ciclos removidos {len(removidas)} | lacunas {n_lac}")
if erros:
    print("FALHAS:", *erros, sep="\n- ")
    sys.exit(1)
print("todas as checagens passaram")
