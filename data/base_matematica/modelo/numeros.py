# Eixo Números — conceitos, pré-requisitos e lacunas (proposta pedagógica iTeach, não determinação da BNCC).
# C(id, nome, anos, habilidades BNCC, subconceitos, pre=[(id_origem, "n"|"f", justificativa)],
#   lac=[(tipo, dificuldade, ids a investigar, intervenção)])
# tipo de pré-requisito: n = necessário, f = facilita.  tipo de lacuna: c=conceitual p=procedimental k=cálculo i=interpretação
EIXO = "Números"
CONCEITOS = []


def C(id, nome, anos, habs, sub, pre=(), lac=()):
    CONCEITOS.append(dict(id=id, eixo=EIXO, nome=nome, anos=anos, habilidades=habs.split(), subconceitos=sub,
                          pre=list(pre), lac=list(lac)))


C("N01", "Funções sociais do número: quantidade, ordem e código", [1], "EF01MA01",
  ["Número como quantidade (cardinal)", "Número como posição (ordinal)", "Número como código de identificação", "Número como medida"],
  lac=[("c", "Trata qualquer número como quantidade (ex.: acha que o número da camisa indica quantos jogadores há).", "", "Explorar números do cotidiano (telefone, placa, camisa, calendário) e classificá-los por função em roda de conversa."),
       ("i", "Confunde ordinal com cardinal ('o 3º da fila' entendido como 'três pessoas').", "", "Atividades de fila e corrida com registro de posição e de quantidade lado a lado.")])

C("N02", "Contagem e quantificação de coleções", [1, 2], "EF01MA02 EF01MA04 EF02MA02",
  ["Correspondência um a um (pareamento)", "Sequência numérica oral", "Contagem por agrupamentos (2 em 2, 5 em 5, 10 em 10)", "Estimativa de quantidades", "Registro da contagem"],
  pre=[("N01", "f", "Reconhecer o número como quantidade dá sentido ao resultado da contagem.")],
  lac=[("p", "Pula ou repete objetos ao contar; não controla o que já foi contado.", "", "Contar movendo os objetos para outro lado; contar em pares com conferência do colega."),
       ("c", "Não compreende que o último número dito representa a quantidade total (cardinalidade).", "N01", "Perguntar 'quantos são?' após cada contagem e pedir para mostrar a coleção correspondente."),
       ("k", "Estimativas muito distantes da quantidade real.", "", "Estimar, contar e comparar a estimativa com o resultado em rotinas curtas.")])

C("N03", "Comparação de quantidades", [1, 2], "EF01MA03 EF02MA03",
  ["Correspondência um a um entre coleções", "Ideias de 'mais', 'menos' e 'mesma quantidade'", "Comparação por estimativa"],
  pre=[("N02", "n", "Comparar coleções exige quantificá-las ou parear seus elementos.")],
  lac=[("c", "Julga a coleção mais espalhada como 'maior' (não conservação de quantidade).", "N02", "Parear elementos das duas coleções com barbante; espalhar e juntar a mesma coleção e recontar."),
       ("i", "Confunde 'tem mais' com 'é maior' (tamanho dos objetos).", "", "Comparar coleções de objetos grandes e pequenos com mesma quantidade.")])

C("N04", "Leitura e escrita de números naturais", [1, 2, 3, 4, 5], "EF01MA04 EF03MA01 EF04MA01 EF05MA01",
  ["Escrita com algarismos", "Escrita por extenso (língua materna)", "Relação entre fala e escrita numérica", "Leitura de números com zeros intercalados"],
  pre=[("N02", "n", "A escrita numérica registra quantidades obtidas por contagem."), ("N05", "n", "Ler e escrever números de várias ordens depende do valor posicional.")],
  lac=[("c", "Escreve como fala: 'cento e cinco' vira 1005 (escrita aditiva).", "N05 N06", "Usar fichas sobrepostas (100 + 5) e quadro de ordens para mostrar por que o zero ocupa a dezena."),
       ("i", "Lê 2050 como 'duzentos e cinquenta'.", "N05", "Leitura em voz alta com separação de classes e conferência no quadro valor de lugar.")])

C("N05", "Sistema de numeração decimal: agrupamentos e valor posicional", [1, 2, 3, 4, 5, 6], "EF01MA07 EF02MA01 EF03MA02 EF04MA02 EF05MA01 EF06MA02",
  ["Agrupamentos e trocas na base 10", "Valor posicional (valor relativo) e valor absoluto", "Papel do zero", "Ordens e classes", "Comparação com outros sistemas de numeração (romano, egípcio, babilônico)"],
  pre=[("N02", "n", "Agrupar de 10 em 10 é uma forma de contagem; sem contagem segura não há agrupamento."),
       ("N06", "f", "Compor e decompor números torna visível o valor de cada algarismo.")],
  lac=[("c", "Não reconhece que o mesmo algarismo vale diferente conforme a posição (o 3 em 35 e em 53).", "N02", "Material dourado e ábaco com troca explícita de 10 unidades por 1 dezena."),
       ("c", "Ignora o zero como marcador de ordem vazia.", "N02", "Representar no ábaco números com ordens vazias e escrever o número correspondente."),
       ("p", "Ao trocar no material, não faz a troca de 10 por 1 da ordem seguinte.", "", "Jogos de 'nunca 10' com dados e material dourado.")])

C("N06", "Composição e decomposição de números naturais", [1, 2, 3, 4, 5], "EF01MA07 EF02MA04 EF03MA02 EF04MA02",
  ["Decomposição aditiva (35 = 30 + 5)", "Decomposição em ordens (3 dezenas e 5 unidades)", "Diferentes decomposições do mesmo número", "Decomposição polinomial (3×10 + 5; potências de 10)"],
  pre=[("N05", "n", "Decompor em ordens pressupõe valor posicional."), ("N09", "f", "Fatos de adição permitem decomposições variadas (35 = 20 + 15).")],
  lac=[("c", "Decompõe 352 como 3 + 5 + 2.", "N05", "Fichas escalonadas (300, 50, 2) sobrepostas para formar o número."),
       ("p", "Só aceita a decomposição canônica; não vê 352 = 34 dezenas + 12 unidades.", "N05", "Trocas no material dourado registrando várias decomposições do mesmo número.")])

C("N07", "Comparação e ordenação de números naturais", [1, 2, 3, 4, 5, 6], "EF01MA05 EF02MA01 EF03MA01 EF04MA01 EF05MA01 EF06MA01",
  ["Comparação pela quantidade de algarismos", "Comparação ordem a ordem", "Ordem crescente e decrescente", "Sinais >, < e ="],
  pre=[("N05", "n", "Comparar números com o mesmo número de algarismos exige comparar ordem a ordem."), ("N03", "f", "A comparação de quantidades dá significado a 'maior' e 'menor'.")],
  lac=[("c", "Considera 98 maior que 102 porque 9 e 8 são algarismos 'maiores'.", "N05", "Comparar com material dourado e na reta numérica; explicitar a regra da quantidade de ordens."),
       ("i", "Inverte os sinais > e <.", "", "Associar o sinal à abertura voltada ao maior número e ler a sentença em voz alta.")])

C("N08", "Reta numérica com números naturais", [1, 3], "EF01MA05 EF03MA04",
  ["Origem, sentido e unidade da reta", "Localização de naturais", "Distância entre pontos e contagem de intervalos", "Uso da reta para adição e subtração"],
  pre=[("N07", "n", "A reta organiza os números segundo a ordem."), ("N02", "n", "Marcar pontos na reta é contar intervalos unitários.")],
  lac=[("c", "Conta as marcas em vez dos intervalos (erro de 'um a mais').", "N02", "Saltos na reta desenhada no chão, contando os pulos e não as marcas."),
       ("i", "Não identifica a escala de uma reta graduada de 10 em 10 ou de 100 em 100.", "N05", "Retas parcialmente graduadas: descobrir o valor de cada intervalo antes de localizar.")])

C("N09", "Fatos básicos de adição e subtração", [1, 2, 3], "EF01MA06 EF02MA05 EF03MA03",
  ["Somas até 10 e até 20", "Complementos de 10", "Dobros e quase dobros", "Subtração como fato inverso da adição"],
  pre=[("N02", "n", "Os fatos básicos são sínteses de contagens."), ("N06", "f", "Decompor (8 + 5 = 8 + 2 + 3) apoia a memorização de fatos.")],
  lac=[("k", "Conta nos dedos todos os fatos, inclusive 5 + 5.", "N02", "Jogos de memória de fatos (dominó, bingo) e estratégia de completar 10."),
       ("c", "Não relaciona 7 + 5 = 12 com 12 − 5 = 7.", "", "Famílias de fatos com triângulos numéricos.")])

C("N10", "Significados da adição e da subtração", [1, 2, 3, 4], "EF01MA08 EF02MA06 EF03MA06 EF04MA03",
  ["Juntar e acrescentar", "Separar e retirar", "Comparar (quanto a mais/a menos)", "Completar (quanto falta)", "Transformações sucessivas"],
  pre=[("N09", "n", "Resolver problemas aditivos exige cálculos de adição e subtração."), ("N03", "f", "A ideia de comparar quantidades sustenta o significado de comparação.")],
  lac=[("i", "Escolhe a operação pela palavra-chave ('ganhou' → somar) mesmo quando o problema pede subtração.", "", "Representar o problema com desenho/esquema de barras antes de escolher a operação."),
       ("c", "Não reconhece problemas de comparação e de completar como subtração.", "N09", "Problemas com esquema parte-todo e de comparação com barras lado a lado."),
       ("i", "Dificuldade com o estado inicial desconhecido ('tinha alguns, ganhou 5, ficou com 12').", "", "Dramatizar e usar reta numérica para operar de trás para frente.")])

C("N11", "Cálculo de adição e subtração com naturais (mental e escrito)", [3, 4, 6], "EF03MA05 EF04MA03 EF06MA03",
  ["Estratégias de cálculo mental (decomposição, arredondamento)", "Algoritmo convencional da adição com reagrupamento", "Algoritmo da subtração com recurso (desagrupamento)", "Verificação pela operação inversa"],
  pre=[("N09", "n", "Os algoritmos usam fatos básicos em cada ordem."), ("N05", "n", "Reagrupar e desagrupar são trocas entre ordens."), ("N06", "f", "Decomposição sustenta o cálculo mental.")],
  lac=[("p", "Na subtração, subtrai o menor do maior em cada ordem (52 − 17 = 45).", "N05", "Resolver com material dourado desagrupando 1 dezena e só depois registrar o algoritmo."),
       ("p", "Esquece o 'vai um' ou o soma na ordem errada.", "N05", "Algoritmo com decomposição escrita (50 + 2) antes da forma compacta."),
       ("k", "Desalinha as ordens ao armar a conta.", "N05", "Papel quadriculado e quadro de ordens para armar contas.")])

C("N12", "Multiplicação como adição de parcelas iguais", [2, 3], "EF02MA07 EF03MA07",
  ["Grupos com a mesma quantidade", "Escrita multiplicativa (3 × 4)", "Contagem em saltos"],
  pre=[("N10", "n", "A primeira ideia de multiplicação é a soma repetida."), ("N02", "f", "Contar de 2 em 2, 5 em 5 antecipa a multiplicação.")],
  lac=[("c", "Soma os fatores (3 × 4 = 7).", "N10", "Montar grupos com material concreto e registrar a soma repetida ao lado da multiplicação."),
       ("i", "Não distingue o número de grupos da quantidade em cada grupo.", "", "Problemas com desenhos de grupos e perguntas 'quantos grupos? quantos em cada?'.")])

C("N13", "Dobro, metade, triplo e terça parte", [2], "EF02MA08",
  ["Dobro e triplo como multiplicação por 2 e 3", "Metade e terça parte como divisão em 2 e 3 partes iguais"],
  pre=[("N12", "n", "Dobro e triplo são casos de parcelas iguais."), ("N02", "n", "Repartir igualmente exige contagem.")],
  lac=[("c", "Acha que metade é 'um pedaço qualquer'.", "", "Dobraduras e partilhas concretas verificando se as partes são iguais."),
       ("i", "Confunde dobro com 'mais dois'.", "N12", "Comparar 'dobro de 6' e '6 + 2' com material.")])

C("N14", "Fatos básicos da multiplicação (tabuadas)", [3, 4], "EF03MA03 EF04MA05",
  ["Tabuadas de 2, 3, 4, 5 e 10", "Tabuadas até 9 × 9", "Relação entre tabuadas (dobro da de 2 = de 4)", "Comutatividade dos fatos"],
  pre=[("N12", "n", "Os fatos multiplicativos resumem somas de parcelas iguais."), ("N09", "f", "Fatos de adição apoiam a construção das tabuadas.")],
  lac=[("k", "Erros de memória em fatos como 7 × 8 e 6 × 7.", "N12", "Construir a tabuada por relações (7 × 8 = 7 × 4 × 2) e jogos de fixação."),
       ("c", "Não percebe que 3 × 7 = 7 × 3.", "", "Configurações retangulares giradas 90°.")])

C("N15", "Significados da multiplicação (configuração retangular, proporcionalidade, combinatória)", [3, 4], "EF03MA07 EF04MA06",
  ["Disposição retangular", "Proporcionalidade (se 1 custa x, 3 custam 3x)", "Comparação (vezes mais)", "Combinatória (primeiras ideias)"],
  pre=[("N12", "n", "Os demais significados ampliam a ideia de grupos iguais."), ("N14", "f", "Cálculo fluente libera atenção para o significado.")],
  lac=[("i", "Em 'Ana tem 3 vezes mais que João' soma 3.", "N12", "Esquemas de barras representando 'vezes'."),
       ("c", "Conta um a um os quadradinhos de um retângulo em vez de multiplicar linhas por colunas.", "N12", "Malhas em que parte das linhas está coberta, induzindo a multiplicação.")])

C("N16", "Divisão: repartição equitativa, medida e resto", [3, 4], "EF03MA08 EF04MA07",
  ["Divisão como partilha (quanto cada um recebe)", "Divisão como medida (quantas vezes cabe)", "Resto e sua interpretação", "Relação divisão–multiplicação"],
  pre=[("N12", "n", "Dividir é encontrar o fator desconhecido de uma multiplicação."), ("N14", "n", "O cálculo da divisão usa os fatos multiplicativos."), ("N13", "f", "Metade e terça parte são as primeiras divisões.")],
  lac=[("c", "Não aceita divisões com resto ou ignora o resto no contexto (ônibus para 50 pessoas com 40 lugares).", "N12", "Problemas em que o resto muda a resposta (arredondar para cima) e discussão do significado."),
       ("i", "Não diferencia partilha de medida, errando a pergunta do problema.", "", "Resolver pares de problemas com os mesmos números e significados diferentes."),
       ("k", "Divide o menor pelo maior quando a ordem dos números no texto é inversa.", "N12", "Retomar a escrita 'quantos grupos de ... cabem em ...'.")])

C("N17", "Partes do inteiro pela divisão (metade, terça, quarta, quinta e décima partes)", [3], "EF03MA09",
  ["Quociente como parte de um todo", "Nomes das partes (meio, terço, quarto, quinto, décimo)"],
  pre=[("N16", "n", "A parte é o quociente de uma divisão exata."), ("N13", "n", "Generaliza metade e terça parte.")],
  lac=[("c", "Acha que a quinta parte é maior que a quarta parte porque 5 > 4.", "N16", "Repartir a mesma quantidade em 4 e em 5 e comparar as partes."),
       ("i", "Confunde 'décima parte de 30' com '30 − 10'.", "N16", "Repartição concreta em 10 grupos.")])

C("N18", "Propriedades das operações e relações inversas no cálculo", [4], "EF04MA04 EF04MA05",
  ["Comutativa e associativa", "Distributiva da multiplicação em relação à adição", "Elemento neutro", "Adição/subtração e multiplicação/divisão como operações inversas"],
  pre=[("N11", "n", "As propriedades são justificadas a partir de cálculos já dominados."), ("N14", "n", "A distributiva decompõe fatos multiplicativos (7 × 12 = 7 × 10 + 7 × 2)."), ("N06", "f", "Decomposição é a base da distributiva no cálculo mental.")],
  lac=[("c", "Aplica comutatividade à subtração e à divisão (8 − 3 = 3 − 8).", "N10", "Testar a troca de ordem em exemplos concretos e discutir quando vale."),
       ("p", "Distribui só a primeira parcela: 3 × (10 + 2) = 30 + 2.", "N14", "Representar 3 × 12 com área retangular dividida em 3 × 10 e 3 × 2.")])

C("N19", "Algoritmos da multiplicação e da divisão", [4, 5, 6], "EF04MA06 EF04MA07 EF05MA08 EF06MA03",
  ["Multiplicação por decomposição", "Algoritmo convencional da multiplicação", "Divisão por estimativas sucessivas", "Algoritmo da divisão (chave) com divisor de até dois algarismos"],
  pre=[("N14", "n", "Os algoritmos executam fatos multiplicativos em cada ordem."), ("N18", "n", "O algoritmo da multiplicação é a propriedade distributiva organizada."), ("N16", "n", "O algoritmo da divisão formaliza partilha e medida."), ("N11", "n", "Os algoritmos envolvem subtrações e adições intermediárias.")],
  lac=[("p", "Na multiplicação por 2 algarismos, não desloca a segunda linha (esquece o valor da dezena).", "N05 N18", "Multiplicação por decomposição (23 × 14 = 23 × 10 + 23 × 4) antes do algoritmo compacto."),
       ("p", "Esquece o zero no quociente (612 ÷ 6 = 12).", "N05", "Divisão por estimativas com registro das ordens; estimar a ordem de grandeza do quociente antes."),
       ("k", "Erros de tabuada dentro do algoritmo.", "N14", "Tabela de múltiplos do divisor ao lado do cálculo.")])

C("N20", "Problemas de contagem e princípio multiplicativo", [4, 5, 8], "EF04MA08 EF05MA09 EF08MA03",
  ["Combinações de elementos de duas coleções", "Árvore de possibilidades e tabela", "Princípio multiplicativo", "Contagem com restrições"],
  pre=[("N15", "n", "O princípio multiplicativo é o significado combinatório da multiplicação."), ("N02", "f", "Contagens organizadas (listas) precedem a multiplicação.")],
  lac=[("c", "Soma as opções (3 camisas e 4 calças = 7 combinações).", "N15", "Montar todas as combinações com recortes e organizar em árvore/tabela."),
       ("p", "Lista possibilidades sem sistema, esquecendo ou repetindo casos.", "", "Ensinar árvore de possibilidades e tabelas de dupla entrada.")])

C("N21", "Frações unitárias como unidades de medida", [4], "EF04MA09",
  ["1/2, 1/3, 1/4, 1/5, 1/10 e 1/100", "Fração unitária na reta numérica", "Quanto maior o denominador, menor a parte"],
  pre=[("N17", "n", "As frações unitárias formalizam metade, terça, quarta, quinta e décima partes."), ("N08", "f", "A reta numérica dá suporte à fração como medida.")],
  lac=[("c", "Considera 1/5 maior que 1/3 porque 5 > 3.", "N17", "Tiras de papel de mesmo tamanho dobradas em partes iguais e comparação direta."),
       ("i", "Não reconhece que as partes precisam ser iguais.", "N17", "Analisar figuras divididas em partes desiguais e decidir se representam frações.")])

C("N22", "Fração: significados parte-todo e quociente; frações maiores que a unidade", [5, 6, 7], "EF05MA03 EF06MA07 EF07MA08",
  ["Numerador e denominador", "Parte de um todo contínuo e de um conjunto discreto", "Fração como resultado de divisão (3 ÷ 4 = 3/4)", "Frações impróprias e números mistos", "Fração na reta numérica"],
  pre=[("N21", "n", "Toda fração é composta de frações unitárias (3/4 = 3 × 1/4)."), ("N16", "n", "O significado de quociente vem da divisão."), ("N08", "f", "A reta permite ver frações maiores que 1.")],
  lac=[("c", "Lê a fração como dois números independentes (3/4 'três e quatro').", "N21", "Construir a fração com frações unitárias: 3/4 é 1/4 + 1/4 + 1/4."),
       ("c", "Não aceita frações maiores que a unidade ou não as localiza na reta.", "N08", "Juntar pedaços de várias pizzas; marcar 5/4 na reta passando do 1."),
       ("i", "Em conjuntos discretos, usa a quantidade de objetos como denominador errado.", "N16", "Problemas com coleções agrupadas em partes iguais.")])

C("N23", "Frações equivalentes e simplificação", [5, 6], "EF05MA04 EF06MA07",
  ["Equivalência por representação de área e na reta", "Multiplicar/dividir numerador e denominador pelo mesmo número", "Simplificação e fração irredutível"],
  pre=[("N22", "n", "A equivalência compara partes de um mesmo todo."), ("N14", "n", "Gerar equivalentes exige multiplicações e divisões."), ("N38", "f", "Divisores comuns orientam a simplificação.")],
  lac=[("c", "Acha que 2/4 é maior que 1/2 'porque tem números maiores'.", "N22", "Sobrepor tiras de fração e marcar na reta frações equivalentes."),
       ("p", "Soma o mesmo número ao numerador e ao denominador para obter equivalentes.", "N22", "Contraexemplos com desenho: 1/2 e 2/3 não ocupam a mesma área.")])

C("N24", "Comparação e ordenação de frações", [5, 6, 7], "EF05MA05 EF06MA07 EF07MA08",
  ["Mesmo denominador", "Mesmo numerador", "Denominadores diferentes (redução ao mesmo denominador)", "Comparação com referenciais (1/2, 1)"],
  pre=[("N23", "n", "Comparar frações com denominadores diferentes exige equivalentes."), ("N21", "n", "Mesmo numerador: compara-se o tamanho das partes unitárias.")],
  lac=[("c", "Compara só denominadores ou só numeradores.", "N21 N23", "Usar referência de 1/2 e retas numéricas paralelas."),
       ("p", "Ao igualar denominadores, altera só o denominador.", "N23", "Revisitar equivalência com representação de área.")])

C("N25", "Representação decimal: décimos, centésimos e milésimos", [4, 5, 6], "EF04MA10 EF05MA02 EF06MA01",
  ["Extensão do sistema de numeração decimal à direita da vírgula", "Décimos, centésimos e milésimos", "Relação com o sistema monetário (centavos)", "Relação com medidas (cm, mm)"],
  pre=[("N05", "n", "A escrita decimal estende o valor posicional."), ("N21", "n", "1/10 e 1/100 dão significado a décimo e centésimo."), ("M10", "f", "Reais e centavos oferecem contexto para centésimos.")],
  lac=[("c", "Trata a parte decimal como outro número natural (0,12 > 0,8 porque 12 > 8).", "N05 N21", "Quadro de ordens com décimos e centésimos; material dourado com a placa como inteiro."),
       ("i", "Lê 2,05 como 'dois vírgula cinco'.", "N05", "Leitura com o nome da ordem: 'dois inteiros e cinco centésimos'.")])

C("N26", "Comparação, ordenação e reta numérica de números racionais positivos", [5, 6, 7], "EF05MA02 EF05MA05 EF06MA01 EF07MA10",
  ["Comparação de decimais ordem a ordem", "Localização de decimais e frações na reta", "Densidade (sempre há um número entre dois racionais)"],
  pre=[("N25", "n", "Comparar decimais exige entender as ordens decimais."), ("N24", "n", "Ordenar racionais nas duas representações exige comparar frações."), ("N08", "n", "Localizar na reta generaliza a reta dos naturais.")],
  lac=[("c", "Acha que o decimal com mais casas é maior (0,125 > 0,5).", "N25", "Completar com zeros para igualar casas e comparar com dinheiro/medida."),
       ("i", "Localiza 0,3 entre 3 e 4 na reta.", "N08 N25", "Retas com zoom: dividir o intervalo [0,1] em 10 partes.")])

C("N27", "Relações entre representações fracionária, decimal e percentual", [6], "EF06MA08",
  ["Fração decimal ↔ número decimal", "Conversão de fração em decimal pela divisão", "Fração, decimal e porcentagem como representações do mesmo número"],
  pre=[("N22", "n", "Fração como quociente justifica a conversão pela divisão."), ("N25", "n", "Ler décimos e centésimos dá o decimal de frações decimais."), ("N19", "n", "A conversão usa o algoritmo da divisão."), ("N34", "f", "Porcentagem é fração de denominador 100.")],
  lac=[("c", "Converte 1/4 em 1,4.", "N22 N25", "Associar 1/4 à divisão 1 ÷ 4 e à representação em centésimos (25/100)."),
       ("p", "Para a divisão no meio, sem saber continuar com casas decimais.", "N19", "Divisão com material: trocar 1 unidade por 10 décimos.")])

C("N28", "Adição e subtração com números decimais", [5, 6], "EF05MA07 EF06MA11",
  ["Alinhamento das vírgulas (mesma ordem)", "Cálculo mental com decimais", "Problemas com dinheiro e medidas"],
  pre=[("N25", "n", "Somar decimais é somar ordens correspondentes."), ("N11", "n", "O algoritmo é o mesmo dos naturais.")],
  lac=[("p", "Alinha os números pela direita, somando décimos com centésimos (2,5 + 1,25 = 1,50).", "N25", "Completar com zeros e usar quadro de ordens; contexto de dinheiro."),
       ("k", "Erros no reagrupamento entre décimos e unidades.", "N11", "Material dourado com a placa como unidade.")])

C("N29", "Multiplicação e divisão com números decimais", [5, 6], "EF05MA08 EF06MA11",
  ["Decimal × natural e decimal ÷ natural", "Multiplicação e divisão por 10, 100 e 1000", "Decimal × decimal (posição da vírgula)", "Divisão com quociente decimal"],
  pre=[("N25", "n", "A posição da vírgula expressa ordens decimais."), ("N19", "n", "Os algoritmos são os dos naturais."), ("N22", "f", "Ver 0,3 × 0,2 como 3/10 × 2/10 explica as casas decimais.")],
  lac=[("c", "Acredita que multiplicar sempre aumenta e dividir sempre diminui.", "N22", "Explorar 8 × 0,5 e 8 ÷ 0,5 com contextos e retas."),
       ("p", "Ao multiplicar por 10 'acrescenta um zero' ao decimal (2,5 × 10 = 2,50).", "N05", "Deslocamento das ordens no quadro valor de lugar."),
       ("k", "Coloca a vírgula no produto alinhada como na adição.", "N25", "Estimar o resultado antes (2,4 × 3,1 ≈ 7).")])

C("N30", "Fração de uma quantidade", [6], "EF06MA09",
  ["Fração unitária de uma quantidade (1/4 de 20)", "Fração não unitária de uma quantidade (3/4 de 20)", "Uso da calculadora"],
  pre=[("N22", "n", "Requer o significado parte-todo em conjuntos discretos."), ("N16", "n", "Calcula-se dividindo pelo denominador."), ("N14", "n", "Depois multiplica-se pelo numerador.")],
  lac=[("p", "Divide pelo numerador e multiplica pelo denominador.", "N22", "Representar a quantidade em barras divididas no denominador."),
       ("i", "Não identifica qual é o todo no enunciado.", "N22", "Grifar o todo e desenhar a barra antes de calcular.")])

C("N31", "Adição e subtração de frações", [6], "EF06MA10",
  ["Mesmo denominador", "Denominadores diferentes (equivalentes/mmc)", "Números mistos"],
  pre=[("N23", "n", "Somar frações de denominadores diferentes exige reescrevê-las como equivalentes."), ("N22", "n", "Só se somam partes de mesmo tamanho."), ("N40", "f", "O mmc fornece um denominador comum econômico.")],
  lac=[("p", "Soma numeradores e denominadores (1/2 + 1/3 = 2/5).", "N22 N23", "Modelos de área e de reta mostrando que 2/5 < 1/2; reescrever com equivalentes."),
       ("k", "Erra ao converter número misto em fração imprópria.", "N22", "Representar 2 1/3 com desenhos de inteiros divididos em terços.")])

C("N32", "Multiplicação e divisão de frações", [7], "EF07MA11 EF07MA12",
  ["Fração × natural e fração de fração", "Fração × fração", "Divisão de frações (quantas vezes cabe; inverso multiplicativo)", "Propriedades operatórias nos racionais"],
  pre=[("N30", "n", "Fração de fração estende fração de uma quantidade."), ("N23", "n", "Simplificação é usada nos resultados."), ("N18", "n", "Propriedades das operações são estendidas aos racionais.")],
  lac=[("p", "Divide frações invertendo a primeira ou ambas as frações.", "N16", "Interpretar a divisão como medida: quantos 1/4 cabem em 3/2?"),
       ("c", "Acha que o produto de duas frações menores que 1 é maior que cada uma.", "N22", "Modelo de área (retângulo) para 2/3 × 3/4."),
       ("k", "Não simplifica ou simplifica somando termos.", "N23", "Simplificar apenas por fatores comuns; decomposição em primos.")])

C("N33", "Fração como razão e como operador", [7], "EF07MA08 EF07MA09",
  ["Razão parte-parte e parte-todo", "Fração como operador multiplicativo", "Comparação de razões"],
  pre=[("N22", "n", "A razão é uma nova leitura da fração."), ("N30", "n", "Operador generaliza 'fração de uma quantidade'.")],
  lac=[("i", "Confunde razão parte-parte com parte-todo (2 meninos para 3 meninas = 2/3 do total).", "N22", "Esquemas de barras distinguindo parte e todo."),
       ("c", "Não reconhece que 2:3 e 4:6 expressam a mesma razão.", "N23", "Tabelas de razões equivalentes em receitas.")])

C("N34", "Porcentagem: noções e representações (10%, 25%, 50%, 75%, 100%)", [5], "EF05MA06",
  ["Porcentagem como fração de denominador 100", "10% = décima parte, 25% = quarta parte, 50% = metade, 75% = três quartos", "Cálculo mental de porcentagens simples"],
  pre=[("N17", "n", "Associa porcentagens a décima, quarta parte e metade."), ("N21", "n", "1/100 é a unidade de medida da porcentagem."), ("N27", "f", "Relaciona representações do mesmo número.")],
  lac=[("c", "Interpreta 25% como 'tirar 25'.", "N17", "Malha 10 × 10 pintando 25 quadradinhos e associando à quarta parte."),
       ("k", "Calcula 10% dividindo por 100.", "N17", "Relacionar 10% a 1/10 e a dividir por 10.")])

C("N35", "Porcentagem por proporcionalidade (sem regra de três)", [6], "EF06MA13",
  ["Cálculo de 1%, 10%, 5% e composições", "Porcentagem de uma quantidade", "Uso de calculadora e educação financeira"],
  pre=[("N34", "n", "Amplia as porcentagens de referência."), ("N29", "n", "Cálculos com decimais aparecem nas porcentagens."), ("A09", "n", "A estratégia se apoia na proporcionalidade direta.")],
  lac=[("p", "Calcula 15% como 15 ÷ 100 sem multiplicar pela quantidade.", "N30", "Decompor 15% = 10% + 5% e calcular cada parte da quantidade."),
       ("i", "Não identifica sobre qual valor incide a porcentagem.", "N30", "Destacar 'de quanto' em cada enunciado.")])

C("N36", "Acréscimos e decréscimos percentuais simples", [7, 8], "EF07MA02 EF08MA04",
  ["Aumento e desconto percentual", "Fator multiplicativo (1,1 para +10%)", "Uso de tecnologias digitais"],
  pre=[("N35", "n", "Calcula-se a porcentagem da quantidade antes de somar/subtrair."), ("N28", "n", "Somar e subtrair valores decimais (dinheiro).")],
  lac=[("c", "Acha que +20% e depois −20% retorna ao valor inicial.", "N35", "Simular com valores e planilha; discutir que as bases mudam."),
       ("p", "Subtrai a taxa do valor (R$ 80 com 10% de desconto = R$ 70).", "N35", "Calcular primeiro o valor do desconto e depois o preço final.")])

C("N37", "Percentuais sucessivos e taxas percentuais", [9], "EF09MA05",
  ["Aplicação de percentuais sucessivos", "Determinação da taxa percentual", "Juros simples e compostos (contexto de educação financeira)"],
  pre=[("N36", "n", "Percentuais sucessivos são acréscimos/decréscimos aplicados em sequência."), ("N41", "f", "Juros compostos envolvem potências."), ("N33", "f", "A taxa percentual é uma razão.")],
  lac=[("c", "Soma taxas sucessivas (10% + 10% = 20%).", "N36", "Calcular passo a passo e comparar com o fator 1,1 × 1,1."),
       ("p", "Calcula a taxa dividindo pelo valor final em vez do inicial.", "N33", "Identificar a base (valor de referência) antes de montar a razão.")])

C("N38", "Múltiplos, divisores e critérios de divisibilidade", [6], "EF06MA04 EF06MA05 EF06MA06",
  ["Múltiplos de um número", "Divisores de um número", "Relações 'é múltiplo de', 'é divisor de', 'é fator de'", "Critérios de divisibilidade (2, 3, 4, 5, 6, 8, 9, 10, 100, 1000)", "Paridade"],
  pre=[("N14", "n", "Múltiplos são produtos da tabuada."), ("N16", "n", "Ser divisor significa dividir com resto zero."), ("A04", "f", "Sequências de múltiplos antecipam a noção.")],
  lac=[("c", "Confunde múltiplo e divisor ('12 é divisor de 3').", "N16", "Fazer listas de múltiplos e divisores e verbalizar a relação com divisões de resto zero."),
       ("p", "Aplica o critério do 3 olhando só o último algarismo.", "N05", "Investigar critérios com tabelas de números e calculadora.")])

C("N39", "Números primos e compostos; decomposição em fatores primos", [6], "EF06MA05",
  ["Definição de número primo", "Crivo de Eratóstenes", "Decomposição em fatores primos", "1 não é primo nem composto"],
  pre=[("N38", "n", "Primo é definido pelo número de divisores.")],
  lac=[("c", "Considera 1 primo ou todo ímpar primo (9, 15).", "N38", "Contar divisores em tabelas e discutir a definição."),
       ("p", "Para a decomposição antes de chegar só a fatores primos.", "N38", "Árvore de fatores verificando se cada folha é primo.")])

C("N40", "Máximo divisor comum e mínimo múltiplo comum", [7], "EF07MA01",
  ["Divisores e múltiplos comuns", "mdc e mmc por listagem e por decomposição", "Problemas de encontros periódicos e partilhas"],
  pre=[("N38", "n", "mdc e mmc vêm de listas de divisores e múltiplos."), ("N39", "f", "A decomposição em primos torna o cálculo eficiente.")],
  lac=[("i", "Não reconhece se o problema pede mmc ou mdc.", "N38", "Representar o problema (linha do tempo para encontros; partilha para mdc)."),
       ("c", "Confunde mmc com produto dos números.", "N38", "Comparar listas de múltiplos comuns de 4 e 6.")])

C("N41", "Potenciação com números naturais e racionais", [6], "EF06MA03 EF06MA11",
  ["Potência como multiplicação de fatores iguais", "Base e expoente", "Quadrados e cubos", "Potências de 10"],
  pre=[("N14", "n", "Potência é multiplicação de fatores iguais."), ("N05", "f", "Potências de 10 estruturam o SND.")],
  lac=[("c", "Multiplica base pelo expoente (2³ = 6).", "N14", "Expandir a potência como produto de fatores iguais e visualizar com cubos."),
       ("k", "Erra potências com base decimal (0,2² = 0,4).", "N29", "Calcular como fração (2/10 × 2/10).")])

C("N42", "Estimativas e arredondamento", [6], "EF06MA12",
  ["Arredondamento para múltiplos de 10, 100, 1000", "Estimativa do resultado de operações", "Ordem de grandeza"],
  pre=[("N05", "n", "Arredondar depende do valor posicional."), ("N08", "f", "A reta mostra o múltiplo mais próximo.")],
  lac=[("p", "Arredonda 347 para 400 ao pedir a centena mais próxima.", "N08", "Localizar o número na reta entre as centenas vizinhas."),
       ("i", "Não usa estimativa para checar resultados absurdos.", "", "Rotina de estimar antes de calcular.")])

C("N43", "Algoritmos e fluxogramas na resolução de problemas", [6, 7], "EF06MA04 EF07MA05 EF07MA06 EF07MA07",
  ["Algoritmo em linguagem natural", "Fluxograma (início, decisão, repetição, fim)", "Diferentes algoritmos para um mesmo problema", "Problemas de mesma estrutura"],
  pre=[("N38", "f", "O exemplo canônico da BNCC é decidir a paridade."), ("N11", "f", "Algoritmos de cálculo são exemplos de procedimentos passo a passo.")],
  lac=[("c", "Não representa decisões (sim/não) no fluxograma.", "", "Construir fluxogramas de rotinas cotidianas com decisões."),
       ("i", "Não percebe que problemas com mesma estrutura têm a mesma resolução.", "N10", "Comparar enunciados e destacar a estrutura comum.")])

C("N44", "Números inteiros: significado, ordenação e reta numérica", [7], "EF07MA03",
  ["Números negativos em contextos (temperatura, saldo, altitude)", "Simétrico e módulo", "Ordenação de inteiros", "Reta numérica com negativos"],
  pre=[("N08", "n", "A reta dos naturais é estendida para a esquerda do zero."), ("N07", "n", "Comparar inteiros generaliza a ordem dos naturais."), ("M12", "f", "Temperaturas negativas dão contexto.")],
  lac=[("c", "Considera −8 maior que −3.", "N08", "Termômetro e reta: quanto mais à direita, maior."),
       ("i", "Não interpreta o sinal negativo em contextos (dívida, abaixo do nível do mar).", "", "Situações de saldo bancário e elevador com subsolo.")])

C("N45", "Operações com números inteiros", [7], "EF07MA04",
  ["Adição e subtração (deslocamentos na reta)", "Subtração como adição do oposto", "Multiplicação e divisão (regra de sinais)", "Expressões numéricas com inteiros"],
  pre=[("N44", "n", "Operar exige ordenar e localizar inteiros."), ("N11", "n", "Os cálculos dos módulos são de naturais."), ("N18", "f", "Propriedades justificam a regra de sinais.")],
  lac=[("p", "Aplica 'menos com menos dá mais' na adição (−3 − 5 = 8).", "N44", "Deslocamentos na reta e fichas de duas cores (zeros)."),
       ("c", "Não entende subtrair um negativo como somar.", "N44", "Padrões: 5 − 2, 5 − 1, 5 − 0, 5 − (−1)..."),
       ("k", "Erros de sinal em expressões longas.", "N18", "Resolver por etapas, destacando o sinal de cada termo.")])

C("N46", "Operações com números racionais (positivos e negativos)", [7], "EF07MA10 EF07MA11 EF07MA12",
  ["Racionais negativos na reta", "Quatro operações com racionais", "Expressões numéricas com frações e decimais", "Resolução de problemas"],
  pre=[("N45", "n", "Regras de sinais vêm dos inteiros."), ("N32", "n", "Multiplicação e divisão de frações."), ("N31", "n", "Adição e subtração de frações."), ("N29", "n", "Operações com decimais.")],
  lac=[("k", "Acumula erros de sinal e de frações na mesma expressão.", "N45 N31", "Separar o tratamento do sinal do cálculo do módulo."),
       ("i", "Escolhe a representação menos conveniente (decimal infinito em vez de fração).", "N27", "Discutir quando converter para fração ou decimal.")])

C("N47", "Potências de expoente inteiro e propriedades", [8], "EF08MA01",
  ["Propriedades (produto e quociente de mesma base, potência de potência)", "Expoente zero", "Expoente negativo", "Potências de base negativa"],
  pre=[("N41", "n", "Generaliza a potência de expoente natural."), ("N45", "n", "Bases e expoentes negativos usam regras de sinais."), ("N32", "f", "Expoente negativo produz frações (2⁻³ = 1/8).")],
  lac=[("c", "Acha que 2⁻³ é negativo (−8).", "N41", "Padrão: 2³, 2², 2¹, 2⁰, 2⁻¹ dividindo por 2 a cada passo."),
       ("p", "Multiplica os expoentes no produto de mesma base (2³ × 2² = 2⁶).", "N41", "Expandir em fatores e contar."),
       ("c", "Considera −3² = 9.", "N45", "Distinguir (−3)² de −3² pela ordem das operações.")])

C("N48", "Notação científica", [8, 9], "EF08MA01 EF09MA04",
  ["Forma a × 10ⁿ com 1 ≤ a < 10", "Números muito grandes e muito pequenos", "Operações em notação científica"],
  pre=[("N47", "n", "Usa potências de 10 com expoentes inteiros."), ("N29", "n", "Multiplicar/dividir por potências de 10 desloca a vírgula.")],
  lac=[("p", "Escreve 0,0045 como 4,5 × 10³.", "N47", "Relacionar o sentido do deslocamento ao sinal do expoente."),
       ("c", "Não reconhece 34 × 10⁵ como fora da notação científica.", "N25", "Conferir a condição 1 ≤ a < 10.")])

C("N49", "Radiciação e relação com potenciação; expoente fracionário", [8, 9], "EF08MA02 EF09MA03",
  ["Raiz quadrada e cúbica como operação inversa", "Quadrados perfeitos e estimativa de raízes", "Raiz como potência de expoente fracionário", "Propriedades de radicais"],
  pre=[("N41", "n", "A raiz desfaz a potência."), ("N47", "n", "Expoentes fracionários exigem as propriedades das potências."), ("N42", "f", "Estimativa de raízes não exatas.")],
  lac=[("c", "Calcula √16 como 8 (divide por 2).", "N41", "Quadrados com área conhecida: qual é o lado?"),
       ("p", "Soma radicandos (√9 + √16 = √25).", "N41", "Verificar numericamente que √9 + √16 = 7 ≠ 5."),
       ("k", "Não estima raízes não exatas (√50 entre 7 e 8).", "N42", "Tabela de quadrados perfeitos e reta numérica.")])

C("N50", "Dízimas periódicas e fração geratriz", [8], "EF08MA05",
  ["Período e anteperíodo", "Dízimas originadas de frações", "Procedimento para obter a fração geratriz"],
  pre=[("N27", "n", "Dízimas surgem da divisão numerador ÷ denominador."), ("A15", "f", "O método algébrico usa equação do 1º grau.")],
  lac=[("c", "Acha que 0,999... é menor que 1.", "N27", "Comparar 1/3 + 1/3 + 1/3 com 0,333... × 3."),
       ("p", "Usa o período como numerador com denominador 10 (0,333... = 3/10).", "N27", "Dividir 3 por 10 e comparar com 1 ÷ 3.")])

C("N51", "Números irracionais", [9], "EF09MA01 EF09MA02",
  ["Segmentos incomensuráveis (diagonal do quadrado)", "Representação decimal infinita não periódica", "π e √2 como exemplos", "Localização aproximada na reta"],
  pre=[("N50", "n", "Diferencia decimais periódicas (racionais) de não periódicas."), ("N49", "n", "√2 surge como raiz não exata."), ("G33", "f", "Pitágoras mostra a medida da diagonal do quadrado."), ("M18", "f", "π aparece como razão entre comprimento e diâmetro.")],
  lac=[("c", "Considera 3,14 igual a π ou 1,41 igual a √2.", "N49", "Discutir aproximação e calcular com mais casas em calculadora."),
       ("c", "Acha que todo decimal infinito é irracional.", "N50", "Classificar dízimas periódicas e não periódicas.")])

C("N52", "Números reais: reta, operações e problemas", [9], "EF09MA02 EF09MA03 EF09MA04",
  ["Conjunto dos reais e subconjuntos (N, Z, Q, I)", "Reta real", "Operações com reais e aproximações", "Problemas com notação científica"],
  pre=[("N51", "n", "Os reais reúnem racionais e irracionais."), ("N46", "n", "Operações com racionais são base das operações com reais."), ("N49", "n", "Cálculos com radicais e expoentes fracionários."), ("N48", "f", "Problemas com grandezas extremas.")],
  lac=[("c", "Não relaciona os conjuntos numéricos por inclusão.", "N51", "Diagrama de conjuntos com exemplos e contraexemplos."),
       ("k", "Erros de arredondamento acumulados em problemas.", "N42", "Discutir quando arredondar (só no final).")])
