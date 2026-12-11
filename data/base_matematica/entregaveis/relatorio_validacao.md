# Relatório de validação — Base de Matemática iTeach (1º ao 9º ano)

Gerado por `scripts/montar_base.py` em 2026-12-10. Resultado das checagens automáticas: **TODAS PASSARAM**.

Os pré-requisitos ligam **habilidades oficiais da BNCC** entre si. Cada habilidade, e cada relação, traz os itens do Saeb correlacionados (matriz alinhada à BNCC e matriz tradicional, mantidas separadas). Os conteúdos e subconteúdos só organizam as habilidades.

## Totais

| Item | Total |
|---|---|
| Habilidades BNCC (EF01MA01–EF09MA23) | 247 |
| Objetos de conhecimento BNCC (ano + unidade + objeto, conforme site oficial) | 211 |
| Conteúdos / subconteúdos (organização iTeach) | 163 / 542 |
| Habilidades Saeb da matriz alinhada à BNCC (2º/5º/9º) | 148 (33, 56, 59) |
| Descritores da matriz Saeb tradicional (5º/9º) | 65 (28, 37) |
| Pares BNCC↔Saeb propostos | 484 (forte 224, parcial 260) |
| Relacionamentos habilidade→habilidade | 935 |
| — necessários / facilitadores | 710 / 225 |
| — mesma unidade temática / entre unidades | 657 / 278 |
| — por progressão vertical / por dependência entre conteúdos | 131 / 840 (uma relação pode ter as duas origens) |
| Lacunas diagnósticas (por habilidade) | 688 |

## Cobertura por ano e unidade temática

Cada célula: habilidades BNCC / com item Saeb correlacionado / com pré-requisito necessário.

| Ano | Números | Álgebra | Geometria | Grandezas e medidas | Probabilidade e estatística |
|---|---|---|---|---|---|
| 1º | 8 / 8 / 6 | 2 / 2 / 1 | 4 / 4 / 0 | 5 / 5 / 1 | 3 / 3 / 2 |
| 2º | 8 / 8 / 8 | 3 / 3 / 3 | 4 / 4 / 4 | 5 / 5 / 5 | 3 / 3 / 3 |
| 3º | 9 / 9 / 9 | 2 / 2 / 2 | 5 / 5 / 5 | 8 / 8 / 8 | 4 / 4 / 4 |
| 4º | 10 / 10 / 10 | 5 / 5 / 5 | 4 / 4 / 4 | 6 / 6 / 6 | 3 / 3 / 3 |
| 5º | 9 / 9 / 9 | 4 / 4 / 4 | 5 / 5 / 5 | 3 / 3 / 3 | 4 / 4 / 4 |
| 6º | 13 / 12 / 13 | 2 / 2 / 2 | 8 / 8 / 8 | 6 / 6 / 6 | 5 / 4 / 5 |
| 7º | 12 / 9 / 12 | 6 / 6 / 6 | 10 / 9 / 10 | 5 / 5 / 5 | 4 / 4 / 4 |
| 8º | 5 / 5 / 5 | 8 / 8 / 8 | 5 / 5 / 5 | 3 / 3 / 3 | 6 / 6 / 6 |
| 9º | 5 / 5 / 5 | 4 / 4 / 4 | 8 / 8 / 8 | 2 / 2 / 2 | 4 / 4 / 4 |

Habilidades sem nenhum pré-requisito: 6 (EF01MA01, EF01MA11, EF01MA12, EF01MA13, EF01MA15, EF01MA20). Todas são do 1º ano: pontos de entrada do currículo.

## Saeb

| Matriz | Ano | Itens | Com correspondência forte | Só parcial | Com pré-requisitos BNCC |
|---|---|---|---|---|---|
| Alinhada à BNCC | 2º | 33 | 27 | 6 | 23 |
| Alinhada à BNCC | 5º | 56 | 46 | 10 | 55 |
| Alinhada à BNCC | 9º | 59 | 41 | 18 | 58 |
| Tradicional | 5º | 28 | 22 | 6 | 27 |
| Tradicional | 9º | 37 | 29 | 8 | 36 |

Status de extração da matriz alinhada à BNCC: verificado = 89, texto_2022_difere_da_preliminar = 31, verificado_caixa_2022 = 28.

Conferência da matriz tradicional com o caderno PDE/Prova Brasil 2008: texto idêntico = 61, redação difere no caderno PDE 2008 = 4.

## Checagens automáticas

- 247 códigos BNCC únicos no PDF, idênticos ao conjunto do site oficial; ano e unidade iguais no PDF e no site
- todo item Saeb (148 + 65) tem ao menos uma habilidade BNCC correspondente, e todos os códigos existem
- 241 das 247 habilidades BNCC têm item Saeb correlacionado; as 6 restantes estão documentadas abaixo
- toda relação liga duas habilidades BNCC existentes e nunca vai de um ano para outro anterior
- grafo de pré-requisitos entre habilidades sem ciclos
- toda habilidade tem lacunas diagnósticas; toda lacuna aponta para habilidades existentes
- distribuições de itens por eixo somam 100%
- 6 relações do mesmo ano foram descartadas para eliminar ciclos: EF06MA05→EF06MA04, EF02MA04→EF02MA01, EF01MA04→EF01MA07, EF01MA06→EF01MA07, EF04MA18→EF04MA16, EF02MA16→EF02MA17

## Registros não verificados e limitações

- **Habilidades BNCC sem item Saeb**: EF06MA04 (Algoritmos e fluxogramas não são avaliados pelo Saeb.); EF06MA34 (Fluxogramas não são avaliados pelo Saeb.); EF07MA05 (Comparar algoritmos de resolução não tem item correspondente.); EF07MA06 (Reconhecer estrutura comum de problemas não tem item correspondente.); EF07MA07 (Fluxogramas não são avaliados pelo Saeb.); EF07MA25 (Rigidez geométrica dos triângulos não tem item correspondente.) Ligam-se ao Saeb só indiretamente, pelas habilidades que dependem delas. Não foi criada equivalência para não inventar correspondência.
- **29 habilidades** só tinham ligação com o Saeb por síntese (o item avalia algo que a habilidade prepara). Foram ligadas com grau parcial e justificativa própria (`BNCC_SAEB_COMPLEMENTO` em `modelo/saeb_mapa.py`).
- **Como os pré-requisitos foram obtidos**: derivados do modelo de conteúdos (`modelo/*.py`). Há dois tipos. Na progressão vertical, a habilidade do ano anterior na mesma linha de conteúdo é pré-requisito da seguinte. Na dependência entre conteúdos, cada habilidade de destino recebe as habilidades mais recentes, até o seu ano, do conteúdo de origem. A derivação de cada relação está no campo `derivacao`.
- **EF07MA33**: o PDF não traz o símbolo π na extração de texto. Ele foi restaurado conforme o site oficial; é a única descrição que difere do PDF.
- **Objetos de conhecimento**: o agrupamento segue as tabelas do site oficial. Para EF09MA01 e EF09MA02 o site traz os objetos numa única célula.
- **Versões da BNCC**: vale a versão final de 2018. Em relação à de 2017 só mudam EF02MA06 e EF03MA05 (campo `nota`).
- **Matriz Saeb-BNCC (2022)**: o texto foi decodificado de uma fonte com codificação quebrada; 117 itens foram confirmados no documento preliminar e 31 diferem dele. Nesses casos vale o texto de 2022, sem segunda fonte: 2N1.3, 2N1.5, 2M1.6, 5N1.1, 5N1.4, 5N1.7, 5N1.8, 5N2.2, 5N2.3, 5N2.4, 5N2.7, 5A1.1, 5G1.1, 5G1.2, 5G1.6, 5G1.7, 5G2.1, 5M1.6, 5M2.2, 5M2.6, 5E1.1, 5E1.3, 5E1.5, 5E2.2, 9N1.4, 9N2.3, 9G1.5, 9G1.10, 9G2.1, 9G2.6, 9E1.5.
- **Matriz tradicional**: 4 descritores do 5º ano (D3, D4, D6, D25) têm redação diferente do caderno PDE 2008; vale o texto atual do INEP.
- **Correspondência Saeb↔BNCC**: o INEP não publica correspondência código a código. Todas as correspondências são propostas do iTeach, graduadas em forte ou parcial.
- **Itens Saeb sem habilidade BNCC explícita**: inequação (9A1.2, SAEB9_D33; as lacunas desse conteúdo ficam no próprio item); finalidade da pesquisa (5E1.6, 9E1.3); funções afim e quadrática (9A1.8, 9A2.5); fórmula geral do 2º grau (9A1.7); número de diagonais (SAEB9_D8); homotetia (SAEB9_D7). Todos foram ligados só com grau parcial.
- **Distribuição de itens por eixo**: vem da versão preliminar dos documentos de referência do Saeb e pode ter mudado nas edições aplicadas.
- **Pré-requisitos e lacunas** são propostas pedagógicas: não foram validados com dados de alunos nem revisados por especialistas externos.

## Fontes

- bncc_pdf: BNCC, versão final homologada (MEC, 2018) — PDF '2018-bncc.pdf', páginas de Matemática do EF
- bncc_site: https://basenacionalcomum.mec.gov.br/abase/ (tabelas de Matemática, anos iniciais e finais)
- saeb_bncc: https://download.inep.gov.br/educacao_basica/saeb/matriz-de-referencia-de-matematica_BNCC.pdf
- saeb_prelim: https://download.inep.gov.br/publicacoes/institucionais/avaliacoes_e_exames_da_educacao_basica/saeb_documentos_referencia_versao_preliminar.pdf
- saeb_trad: https://download.inep.gov.br/educacao_basica/prova_brasil_saeb/menu_do_professor/o_que_cai_nas_provas/Matriz_de_Referencia_de_Matematica.pdf
- pde_2008: https://download.inep.gov.br/educacao_basica/prova_brasil_saeb/menu_do_professor/cadernos/prova%20brasil_matriz.pdf
