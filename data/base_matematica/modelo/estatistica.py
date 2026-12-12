# Eixo Probabilidade e estatística — mesma notação de numeros.py
EIXO = "Probabilidade e estatística"
CONCEITOS = []


def C(id, nome, anos, habs, sub, pre=(), lac=()):
    CONCEITOS.append(dict(id=id, eixo=EIXO, nome=nome, anos=anos, habilidades=habs.split(), subconceitos=sub,
                          pre=list(pre), lac=list(lac)))


C("E01", "Noção de acaso: certo, possível, impossível", [1, 2], "EF01MA20 EF02MA21",
  ["Eventos certos, prováveis e impossíveis", "Pouco provável, muito provável, improvável"],
  lac=[("c", "Acha que um evento é certo porque já aconteceu antes.", "", "Experimentos repetidos com dados e moedas."),
       ("i", "Confunde 'improvável' com 'impossível'.", "", "Classificar eventos em uma linha de chances.")])

C("E02", "Resultados possíveis e chances de ocorrência", [3, 4, 5], "EF03MA25 EF04MA26 EF05MA22",
  ["Listagem de todos os resultados possíveis", "Eventos mais e menos prováveis", "Resultados igualmente prováveis ou não"],
  pre=[("E01", "n", "Classificar eventos aleatórios."), ("N02", "n", "Contar resultados.")],
  lac=[("c", "Considera que, na soma de dois dados, todas as somas têm a mesma chance.", "N20", "Montar a tabela das 36 combinações."),
       ("p", "Esquece resultados ao listar o espaço.", "N20", "Árvore de possibilidades.")])

C("E03", "Probabilidade clássica (resultados equiprováveis)", [5, 6], "EF05MA23 EF06MA30",
  ["Casos favoráveis / casos possíveis", "Representação fracionária, decimal e percentual", "Probabilidade entre 0 e 1"],
  pre=[("E02", "n", "Exige o espaço amostral."), ("N22", "n", "A probabilidade é expressa por fração."), ("N27", "f", "Converter para decimal e porcentagem.")],
  lac=[("c", "Expressa a probabilidade como 'casos favoráveis : desfavoráveis'.", "N22", "Representar parte-todo com diagramas."),
       ("k", "Erra a conversão da fração para porcentagem.", "N27", "Tabela de frações usuais e porcentagens.")])

C("E04", "Probabilidade frequentista: experimentos e simulações", [6, 7], "EF06MA30 EF07MA34",
  ["Frequência relativa", "Aproximação da probabilidade em muitas repetições", "Simulações"],
  pre=[("E03", "n", "Compara-se a frequência com a probabilidade teórica."), ("N27", "n", "Frequência relativa em fração, decimal e %."), ("E08", "f", "Registro em tabelas.")],
  lac=[("c", "Espera que poucos lançamentos reproduzam a probabilidade exata.", "E03", "Juntar resultados da turma e observar a estabilização."),
       ("c", "Falácia do jogador: após muitas caras, 'agora sai coroa'.", "E01", "Discutir independência dos lançamentos.")])

C("E05", "Espaço amostral pelo princípio multiplicativo e soma das probabilidades", [8], "EF08MA22",
  ["Construção do espaço amostral", "Princípio multiplicativo", "Soma das probabilidades de todos os elementos = 1"],
  pre=[("E03", "n", "Probabilidade clássica."), ("N20", "n", "Princípio multiplicativo.")],
  lac=[("p", "Conta o espaço amostral somando em vez de multiplicar.", "N20", "Árvore de possibilidades."),
       ("c", "Não verifica que a soma das probabilidades dá 1.", "N31", "Conferir somando frações.")])

C("E06", "Eventos dependentes e independentes", [9], "EF09MA20",
  ["Com e sem reposição", "Probabilidade de eventos sucessivos", "Produto de probabilidades"],
  pre=[("E05", "n", "Espaço amostral de experimentos compostos."), ("N32", "n", "Multiplicação de frações.")],
  lac=[("c", "Não altera o espaço amostral nas retiradas sem reposição.", "E05", "Simular com bolas de uma urna."),
       ("k", "Soma probabilidades em vez de multiplicar.", "N32", "Árvore com probabilidades nos ramos.")])

C("E07", "Leitura de tabelas simples", [1, 2], "EF01MA21 EF02MA22",
  ["Título, linhas e colunas", "Localização de informação"],
  pre=[("N04", "n", "Ler os números registrados.")],
  lac=[("i", "Não localiza o dado no cruzamento correto.", "", "Leitura guiada com régua ou dedo."),
       ("i", "Ignora o título da tabela.", "", "Perguntar 'do que trata a tabela?' antes de ler.")])

C("E08", "Tabelas de dupla entrada", [2, 3, 4], "EF02MA22 EF03MA26 EF03MA27 EF04MA27",
  ["Cruzamento de duas variáveis", "Leitura, interpretação e comparação", "Resolução de problemas com dados"],
  pre=[("E07", "n", "Leitura de tabelas simples."), ("N11", "f", "Comparar e totalizar valores.")],
  lac=[("i", "Lê só uma das entradas.", "E07", "Destacar linha e coluna com cores."),
       ("p", "Soma valores de categorias que não deveriam ser somadas.", "E07", "Perguntar o que cada célula significa.")])

C("E09", "Gráficos de colunas, barras e pictóricos", [1, 2, 3, 4], "EF01MA21 EF02MA22 EF03MA26 EF03MA27 EF04MA27",
  ["Leitura de colunas e barras", "Pictogramas e legenda", "Escala do eixo", "Comparação de categorias"],
  pre=[("E07", "n", "Os dados do gráfico vêm de tabelas."), ("N07", "n", "Comparar quantidades.")],
  lac=[("i", "Ignora a escala e lê a altura em quadradinhos.", "E10", "Ler o eixo antes das barras."),
       ("i", "No pictograma, conta ícones sem usar a legenda (1 ícone = 10).", "N15", "Destacar a legenda e multiplicar.")])

C("E10", "Variáveis, frequências e elementos constitutivos de gráficos", [6], "EF06MA31",
  ["Título, eixos, legenda, fonte e data", "Variável e frequência", "Diferentes tipos de gráfico"],
  pre=[("E09", "n", "Leitura de gráficos."), ("E13", "n", "Identificar variáveis.")],
  lac=[("i", "Não identifica a fonte nem a data dos dados.", "E09", "Checklist de elementos do gráfico."),
       ("c", "Confunde a variável com a frequência.", "E13", "Construir a tabela de frequências a partir do gráfico.")])

C("E11", "Gráficos de linhas", [5], "EF05MA24 EF05MA25",
  ["Variação ao longo do tempo", "Leitura de tendências", "Construção"],
  pre=[("E09", "n", "Leitura de eixos e escalas."), ("G06", "f", "Pontos no plano cartesiano.")],
  lac=[("i", "Lê pontos isolados sem perceber a tendência.", "E09", "Descrever o gráfico com 'subiu, desceu, ficou estável'."),
       ("c", "Usa gráfico de linhas para dados categóricos.", "E21", "Discutir quando a linha faz sentido (dados no tempo).")])

C("E12", "Gráficos de setores", [7], "EF07MA37",
  ["Setores proporcionais às frequências", "Leitura de gráficos da mídia", "Quando usar setores"],
  pre=[("N35", "n", "Os setores representam porcentagens."), ("M23", "n", "Construção usa ângulos centrais."), ("E10", "n", "Elementos do gráfico.")],
  lac=[("k", "Calcula o ângulo do setor sem proporcionalidade (ex.: 25% = 25°).", "A09", "Relacionar 100% a 360°."),
       ("c", "Usa setores quando as categorias não formam um todo.", "E21", "Verificar se as partes somam 100%.")])

C("E13", "Variáveis categóricas e numéricas", [4, 5, 6], "EF04MA28 EF05MA25 EF06MA31",
  ["Variável categórica", "Variável numérica (discreta e contínua)", "Frequência"],
  pre=[("E14", "f", "A pesquisa dá sentido aos tipos de variável.")],
  lac=[("c", "Trata códigos numéricos (CEP, número da camisa) como variável numérica.", "", "Perguntar se faz sentido calcular a média."),
       ("i", "Não identifica a variável de uma pergunta de pesquisa.", "", "Elaborar perguntas e classificar as respostas.")])

C("E14", "Pesquisa: coleta, organização e representação de dados", [1, 2, 3, 4, 5, 6], "EF01MA22 EF02MA23 EF03MA28 EF04MA28 EF05MA25 EF06MA33",
  ["Formular pergunta", "Coletar dados", "Organizar em listas, tabelas e gráficos", "Comunicar resultados em texto"],
  pre=[("E07", "n", "Organizar em tabelas."), ("E09", "n", "Representar em gráficos."), ("N02", "n", "Contagem de respostas.")],
  lac=[("p", "Perde ou repete dados na tabulação.", "N02", "Contagem com marcas (tally) e conferência do total."),
       ("i", "Escreve conclusões que os dados não sustentam.", "E09", "Separar 'o que os dados mostram' de 'o que eu acho'.")])

C("E15", "Planilhas eletrônicas para registro e representação de dados", [6], "EF06MA33",
  ["Células, linhas e colunas", "Fórmulas simples", "Geração de gráficos"],
  pre=[("E14", "n", "Ter dados a organizar."), ("G04", "n", "Localização de células.")],
  lac=[("p", "Digita totais calculados à mão em vez de usar fórmulas.", "G04", "Exemplos com fórmula =SOMA."),
       ("i", "Seleciona intervalos errados ao criar gráficos.", "E10", "Conferir o gráfico gerado com a tabela.")])

C("E16", "Fluxogramas simples e relações entre objetos", [6], "EF06MA34",
  ["Leitura de fluxogramas", "Relações entre objetos representados"],
  pre=[("N43", "n", "Algoritmos e fluxogramas."), ("E07", "f", "Leitura de representações organizadas.")],
  lac=[("i", "Não segue o caminho do fluxograma nas decisões.", "N43", "Percorrer com casos concretos."),
       ("c", "Não diferencia símbolos de decisão e de ação.", "N43", "Legenda de símbolos.")])

C("E17", "Interpretação de dados em textos, tabelas e gráficos de outras áreas", [5, 6], "EF05MA24 EF06MA32",
  ["Dados de outras áreas e contextos", "Sínteses e conclusões", "Temas sociais (ambiente, trânsito, consumo)"],
  pre=[("E08", "n", "Tabelas."), ("E09", "n", "Gráficos de colunas e barras."), ("E11", "n", "Gráficos de linhas."), ("N35", "f", "Porcentagens nos dados.")],
  lac=[("i", "Responde com conhecimento prévio, não com os dados.", "E09", "Exigir a localização do dado que justifica."),
       ("i", "Não relaciona informação do texto com a do gráfico.", "E09", "Atividades de correspondência texto–gráfico.")])

C("E18", "Média aritmética e amplitude", [7], "EF07MA35",
  ["Média como indicador de tendência", "Cálculo da média", "Amplitude como dispersão"],
  pre=[("N16", "n", "A média envolve divisão."), ("N46", "n", "Médias podem ser decimais."), ("E14", "f", "Dados de pesquisa.")],
  lac=[("c", "Acha que a média tem de ser um dos valores dos dados.", "N16", "Média como 'nivelamento' com cubos."),
       ("p", "Esquece valores zero ao calcular a média.", "N16", "Conferir número de dados com a tabela.")])

C("E19", "Medidas de tendência central (média, moda, mediana)", [8], "EF08MA25",
  ["Moda", "Mediana (dados ordenados)", "Relação com a dispersão"],
  pre=[("E18", "n", "Média e amplitude."), ("N26", "n", "Ordenar dados.")],
  lac=[("p", "Calcula a mediana sem ordenar os dados.", "N26", "Ordenar sempre antes."),
       ("c", "Não sabe qual medida representa melhor dados com valores extremos.", "E18", "Comparar média e mediana com e sem um valor extremo.")])

C("E20", "Distribuição de frequências em classes", [8], "EF08MA24",
  ["Variável contínua", "Intervalos de classe", "Histograma"],
  pre=[("E13", "n", "Variável numérica contínua."), ("E10", "n", "Frequências.")],
  lac=[("p", "Cria classes sobrepostas ou com lacunas.", "N26", "Usar intervalos do tipo [a, b)."),
       ("c", "Lê o histograma como gráfico de colunas de categorias.", "E09", "Comparar com gráfico de colunas.")])

C("E21", "Escolha e construção do gráfico adequado", [8, 9], "EF08MA23 EF09MA22",
  ["Colunas, setores, linhas: quando usar", "Construção com ou sem planilhas"],
  pre=[("E09", "n", "Colunas e barras."), ("E11", "n", "Linhas."), ("E12", "n", "Setores."), ("E15", "f", "Planilhas.")],
  lac=[("c", "Escolhe o gráfico pela aparência, não pelo tipo de dado.", "E13", "Quadro tipo de variável × gráfico."),
       ("p", "Constrói eixos com escala irregular.", "E09", "Papel quadriculado e verificação da escala.")])

C("E22", "População, censo e amostra", [7, 8], "EF07MA36 EF08MA26",
  ["Pesquisa censitária e amostral", "Razões para amostrar", "Representatividade"],
  pre=[("E14", "n", "Realizar pesquisa."), ("N33", "f", "Proporção da amostra.")],
  lac=[("c", "Acha que qualquer amostra representa a população.", "E14", "Comparar amostras enviesadas e aleatórias."),
       ("i", "Não distingue quando o censo é inviável.", "E14", "Discutir custos e destruição de itens testados.")])

C("E23", "Pesquisa amostral e relatório", [8, 9], "EF08MA27 EF09MA23",
  ["Técnicas de amostragem (casual simples, sistemática, estratificada)", "Relatório com gráficos e medidas", "Tendência central e amplitude no relatório"],
  pre=[("E22", "n", "Censo e amostra."), ("E19", "n", "Medidas de tendência central."), ("E21", "n", "Gráficos adequados.")],
  lac=[("p", "Escolhe amostra por conveniência sem notar o viés.", "E22", "Analisar casos de pesquisas enviesadas."),
       ("i", "Relatório sem conclusões baseadas nas medidas.", "E19", "Roteiro de relatório.")])

C("E24", "Leitura crítica de gráficos divulgados pela mídia", [9], "EF09MA21",
  ["Escalas inadequadas", "Eixos truncados", "Legendas omitidas", "Proporções distorcidas"],
  pre=[("E10", "n", "Elementos dos gráficos."), ("E21", "n", "Adequação do gráfico."), ("A09", "f", "Proporcionalidade das representações.")],
  lac=[("i", "Não percebe o eixo truncado.", "E10", "Refazer o gráfico com eixo a partir do zero."),
       ("c", "Aceita gráficos de setores que somam mais de 100%.", "E12", "Conferir somas.")])
