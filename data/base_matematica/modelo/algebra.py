# Eixo Álgebra — mesma notação de numeros.py
EIXO = "Álgebra"
CONCEITOS = []


def C(id, nome, anos, habs, sub, pre=(), lac=()):
    CONCEITOS.append(dict(id=id, eixo=EIXO, nome=nome, anos=anos, habilidades=habs.split(), subconceitos=sub,
                          pre=list(pre), lac=list(lac)))


C("A01", "Classificação e ordenação por atributos", [1], "EF01MA09",
  ["Atributos (cor, forma, tamanho, medida)", "Critério de classificação", "Ordenação segundo um atributo"],
  pre=[("M01", "f", "Comparar medidas permite ordenar por tamanho.")],
  lac=[("c", "Muda de critério no meio da classificação.", "", "Jogos com blocos lógicos explicitando o critério em voz alta."),
       ("i", "Não descobre o critério usado por outra pessoa.", "", "Atividade 'adivinhe minha regra' com coleções separadas.")])

C("A02", "Sequências repetitivas (padrões)", [1, 2], "EF01MA10 EF02MA10 EF02MA11",
  ["Unidade que se repete", "Descrição do padrão com palavras, símbolos ou desenhos", "Elementos ausentes"],
  pre=[("A01", "n", "Identificar o padrão exige observar atributos dos elementos.")],
  lac=[("c", "Continua a sequência copiando o último elemento.", "A01", "Identificar e circular a unidade que se repete antes de continuar."),
       ("i", "Não descreve o padrão, apenas o continua.", "", "Pedir a regra por escrito ou oralmente e testar em outro colega.")])

C("A03", "Sequências recursivas de números naturais", [1, 2, 3], "EF01MA10 EF02MA09 EF02MA10 EF02MA11 EF03MA10",
  ["Regra de formação (mais 1, mais 2, menos 1...)", "Sequências crescentes e decrescentes", "Adições ou subtrações sucessivas por um mesmo número", "Elementos ausentes"],
  pre=[("A02", "n", "Reconhecer regularidades começa com padrões repetitivos."), ("N09", "n", "A regra recursiva é aplicada com adição ou subtração."), ("N08", "f", "Saltos na reta visualizam a sequência.")],
  lac=[("c", "Identifica a diferença entre os dois primeiros termos, mas não verifica nos demais.", "A02", "Tabelar as diferenças entre termos consecutivos."),
       ("k", "Erros de cálculo ao aplicar a regra em sequências decrescentes.", "N09", "Usar a reta numérica com saltos para trás.")])

C("A04", "Sequências de múltiplos e regularidade dos restos", [4], "EF04MA11 EF04MA12",
  ["Sequência dos múltiplos de um número", "Números que deixam o mesmo resto na divisão", "Investigação com calculadora"],
  pre=[("A03", "n", "São sequências recursivas de razão fixa."), ("N16", "n", "Restos são obtidos por divisão."), ("N14", "n", "Os termos são produtos da tabuada.")],
  lac=[("c", "Não reconhece que 3, 7, 11, 15 têm o mesmo resto na divisão por 4.", "N16", "Tabela de divisões com quociente e resto lado a lado."),
       ("i", "Confunde múltiplos com 'números da sequência que terminam igual'.", "N38", "Quadro de 100 colorindo múltiplos.")])

C("A05", "Ideia de igualdade (equivalência)", [3], "EF03MA11",
  ["Sinal de = como relação de equivalência (não 'dá o resultado')", "Diferentes sentenças com mesma soma ou diferença"],
  pre=[("N09", "n", "Comparar somas exige calcular fatos básicos."), ("N10", "f", "Problemas aditivos dão sentido às sentenças.")],
  lac=[("c", "Em 8 + 4 = __ + 5 responde 12 (lê o = como 'resultado').", "N09", "Balança de dois pratos e sentenças verdadeiras/falsas."),
       ("i", "Recusa sentenças do tipo 12 = 7 + 5.", "", "Explorar igualdades escritas nos dois sentidos.")])

C("A06", "Relações inversas entre as operações", [4], "EF04MA13",
  ["Adição e subtração como inversas", "Multiplicação e divisão como inversas", "Uso da calculadora para verificar"],
  pre=[("N11", "n", "Exige cálculos de adição e subtração."), ("N16", "n", "Exige divisão e sua relação com a multiplicação."), ("N18", "f", "Relações inversas como estratégia de cálculo.")],
  lac=[("c", "Não usa a operação inversa para verificar ou para descobrir termos.", "N16", "Famílias de fatos e máquina de 'entrada e saída' com a operação inversa."),
       ("p", "Para desfazer × 4 usa − 4.", "N16", "Desfazer operações concretas com material.")])

C("A07", "Propriedades da igualdade (princípio de equivalência)", [4, 5, 6], "EF04MA14 EF05MA10 EF06MA14",
  ["Somar/subtrair o mesmo número nos dois membros", "Multiplicar/dividir os dois membros pelo mesmo número", "Igualdade preservada"],
  pre=[("A05", "n", "Só se preserva uma igualdade compreendida como equivalência."), ("A06", "f", "As operações inversas justificam as transformações.")],
  lac=[("c", "Opera em só um membro da igualdade.", "A05", "Balança: o que se faz de um lado se faz do outro."),
       ("p", "Multiplica apenas um termo de um membro (2·(x + 1) vira 2x + 1 no outro lado).", "N18", "Representar cada membro como uma quantidade inteira em caixas.")])

C("A08", "Termo desconhecido em sentenças matemáticas", [4, 5], "EF04MA15 EF05MA11",
  ["Sentenças com lacuna (□ + 7 = 15)", "Tradução de problemas em sentença com termo desconhecido", "Resolução por operação inversa ou tentativa e verificação"],
  pre=[("A06", "n", "Descobrir o termo usa a operação inversa."), ("A05", "n", "A sentença precisa ser lida como igualdade.")],
  lac=[("p", "Em □ − 4 = 9 responde 5.", "A06", "Testar a resposta substituindo na sentença."),
       ("i", "Não consegue escrever a sentença que representa o problema.", "N10", "Esquemas de barra antes da sentença.")])

C("A09", "Proporcionalidade direta (noção)", [5], "EF05MA12",
  ["Relação quantidade × preço", "Receitas e escalas simples", "Tabelas de proporcionalidade (dobro → dobro)"],
  pre=[("N15", "n", "O significado proporcional da multiplicação é a base."), ("N16", "n", "Calcular o valor unitário exige divisão.")],
  lac=[("c", "Usa raciocínio aditivo: se 2 custam 6, 4 custam 8.", "N15", "Tabelas em que se dobra/triplica as duas colunas."),
       ("i", "Aplica proporcionalidade em situações não proporcionais (idade, tarifas fixas).", "", "Comparar situações proporcionais e não proporcionais.")])

C("A10", "Partilha em partes desiguais e razão entre as partes", [5, 6], "EF05MA13 EF06MA15",
  ["Partilha com uma parte o dobro/triplo da outra", "Razão entre as partes e entre parte e todo", "Relações aditivas e multiplicativas na partilha"],
  pre=[("A09", "n", "A partilha proporcional usa proporcionalidade."), ("N16", "n", "Calcula-se dividindo o todo pelo número de partes-unidade."), ("N22", "f", "Razão parte-todo é uma fração.")],
  lac=[("p", "Divide o total por 2 e depois dobra uma das partes.", "A09", "Modelo de barras: uma barra para uma parte, duas barras para a outra."),
       ("i", "Confunde razão parte-parte com parte-todo.", "N33", "Desenhar as partes e o todo separadamente.")])

C("A11", "Linguagem algébrica: variável e incógnita", [7], "EF07MA13",
  ["Letra como incógnita (valor fixo desconhecido)", "Letra como variável (relação entre grandezas)", "Tradução da linguagem natural para a algébrica"],
  pre=[("A08", "n", "A incógnita generaliza o termo desconhecido."), ("A03", "f", "Regularidades preparam a ideia de variável.")],
  lac=[("c", "Interpreta a letra como abreviação (3m = '3 metros' ou 3 maçãs).", "A08", "Trabalhar letras como números em tabelas de valores."),
       ("i", "Traduz 'o dobro de um número mais 3' como 2(x + 3).", "N18", "Leitura frase a frase com construção progressiva da expressão.")])

C("A12", "Expressões algébricas para regularidades de sequências", [7, 8], "EF07MA14 EF07MA15 EF08MA10 EF08MA11",
  ["Sequências recursivas e não recursivas", "Termo geral em função da posição", "Fluxograma que gera a sequência", "Recursão em outras áreas"],
  pre=[("A03", "n", "Generaliza a regra recursiva."), ("A11", "n", "Expressar o termo geral exige linguagem algébrica."), ("N43", "f", "Fluxogramas descrevem algoritmos de geração.")],
  lac=[("c", "Encontra a regra recursiva mas não a expressão da posição (termo geral).", "A03", "Tabela posição × termo para a figura n."),
       ("p", "Escreve n + 3 para a sequência 4, 7, 10 (confunde razão com termo).", "A11", "Testar a expressão para vários n.")])

C("A13", "Equivalência de expressões algébricas", [7], "EF07MA16",
  ["Expressões diferentes para a mesma regularidade", "Verificação por substituição", "Equivalência via propriedades das operações"],
  pre=[("A12", "n", "As expressões comparadas descrevem sequências."), ("N18", "n", "Propriedades justificam a equivalência.")],
  lac=[("c", "Julga equivalência testando um único valor.", "A12", "Testar com vários valores e justificar algebricamente."),
       ("p", "Junta termos não semelhantes (2n + 3 = 5n).", "N18", "Modelos com fichas de área (algebra tiles).")])

C("A14", "Grandezas diretamente e inversamente proporcionais", [7, 8, 9], "EF07MA17 EF08MA12 EF08MA13 EF09MA08",
  ["Tabelas e sentenças algébricas de proporcionalidade", "Proporcionalidade inversa (produto constante)", "Grandezas não proporcionais", "Gráfico de grandezas proporcionais"],
  pre=[("A09", "n", "Proporcionalidade direta é o ponto de partida."), ("A11", "n", "Expressar a relação (y = kx) usa variáveis."), ("N33", "n", "A constante é uma razão."), ("G06", "f", "Gráficos no plano cartesiano.")],
  lac=[("c", "Trata toda relação crescente como diretamente proporcional.", "A09", "Analisar tabelas e verificar razão constante."),
       ("i", "Em proporção inversa (mais operários, menos dias) monta como direta.", "A09", "Perguntar 'se dobrar, aumenta ou diminui?' antes de calcular.")])

C("A15", "Equações polinomiais do 1º grau", [7], "EF07MA18",
  ["Equação ax + b = c", "Resolução pelas propriedades da igualdade", "Verificação da solução", "Problemas representados por equações"],
  pre=[("A07", "n", "A resolução aplica as propriedades da igualdade."), ("A11", "n", "A incógnita representa o valor desconhecido."), ("N45", "n", "Coeficientes e soluções podem ser negativos."), ("N46", "f", "Soluções e coeficientes racionais.")],
  lac=[("p", "'Passa para o outro lado' trocando a operação errada (2x = 8 → x = 8 − 2).", "A07", "Resolver com balança e registrar a operação feita nos dois membros."),
       ("k", "Erros de sinal ao isolar a incógnita.", "N45", "Destacar cada etapa e verificar substituindo."),
       ("i", "Não consegue montar a equação do problema.", "A11", "Tradução por partes com tabela 'o que sei / o que procuro'.")])

C("A16", "Valor numérico de expressões algébricas", [8], "EF08MA06",
  ["Substituição de variáveis", "Ordem das operações", "Uso das propriedades das operações", "Fórmulas de outras áreas"],
  pre=[("A11", "n", "Substitui-se a variável por números."), ("N46", "n", "Valores podem ser racionais e negativos."), ("N47", "f", "Expressões com potências.")],
  lac=[("k", "Substitui x = −2 em x² e obtém −4.", "N47", "Usar parênteses sempre na substituição."),
       ("p", "Ignora a prioridade das operações.", "N18", "Marcar as etapas da ordem das operações.")])

C("A17", "Cálculo algébrico: termos semelhantes e propriedade distributiva", [8, 9], "EF08MA06 EF09MA09",
  ["Redução de termos semelhantes", "Distributiva com expressões algébricas", "Multiplicação de polinômios simples"],
  pre=[("A13", "n", "Transformar expressões preservando equivalência."), ("N18", "n", "A distributiva numérica é generalizada."), ("N47", "f", "Produtos de potências de mesma base (x · x = x²).")],
  lac=[("p", "Distribui só para o primeiro termo: 3(x + 2) = 3x + 2.", "N18", "Modelo de área para a distributiva."),
       ("c", "Soma x + x = x².", "A13", "Substituir valores e comparar x + x com x · x.")])

C("A18", "Equação linear com duas incógnitas e reta no plano cartesiano", [8], "EF08MA07",
  ["Pares ordenados que satisfazem a equação", "Infinitas soluções", "Gráfico da equação é uma reta"],
  pre=[("A15", "n", "Resolver para uma variável dado o valor da outra."), ("G07", "n", "Representar pares ordenados nos quatro quadrantes."), ("A16", "n", "Calcular valores da tabela.")],
  lac=[("c", "Acha que a equação tem uma única solução.", "A15", "Tabela com vários pares e plotagem."),
       ("p", "Troca as coordenadas ao marcar pontos.", "G06", "Revisar convenção (x, y) com jogos de batalha naval.")])

C("A19", "Sistemas de equações do 1º grau com duas incógnitas", [8], "EF08MA08",
  ["Modelagem com duas condições", "Método da substituição", "Método da adição", "Interpretação gráfica (interseção de retas)"],
  pre=[("A18", "n", "Cada equação do sistema é uma reta."), ("A15", "n", "Os métodos recaem em equações de 1º grau."), ("A17", "n", "A substituição usa a distributiva.")],
  lac=[("p", "Na substituição, troca a variável só em um termo.", "A17", "Usar parênteses ao substituir expressões."),
       ("i", "Não identifica as duas condições no enunciado.", "A15", "Grifar as duas informações e escrever uma equação para cada."),
       ("c", "Não relaciona a solução com o ponto de interseção.", "A18", "Resolver e plotar o sistema em software de geometria dinâmica.")])

C("A20", "Equação do 2º grau do tipo ax² = b", [8], "EF08MA09",
  ["Isolar x²", "Duas soluções simétricas", "Uso de tecnologias"],
  pre=[("A15", "n", "Isolar o termo com a incógnita."), ("N49", "n", "Requer raiz quadrada.")],
  lac=[("c", "Considera apenas a raiz positiva.", "N45", "Verificar que (−3)² = 9 também satisfaz."),
       ("p", "Divide b por 2 em vez de extrair a raiz.", "N49", "Relacionar com área de quadrado de lado x.")])

C("A21", "Produtos notáveis e fatoração", [9], "EF09MA09",
  ["Quadrado da soma e da diferença", "Produto da soma pela diferença", "Fator comum em evidência", "Trinômio quadrado perfeito e diferença de quadrados"],
  pre=[("A17", "n", "Produtos notáveis são produtos de polinômios."), ("M16", "f", "Modelos de área visualizam (a + b)².")],
  lac=[("c", "(a + b)² = a² + b².", "A17", "Modelo de área do quadrado de lado a + b."),
       ("p", "Não reconhece o trinômio quadrado perfeito para fatorar.", "A21", "Comparar expansões e fatorações em pares.")])

C("A22", "Equações do 2º grau por fatoração", [9], "EF09MA09",
  ["Produto nulo (ab = 0 ⇒ a = 0 ou b = 0)", "Resolução por fator comum e por produtos notáveis", "Problemas modelados por equações do 2º grau"],
  pre=[("A21", "n", "A resolução depende de fatorar."), ("A20", "n", "Casos incompletos ax² = b."), ("A15", "n", "Cada fator gera equação do 1º grau.")],
  lac=[("c", "Divide ambos os membros por x e perde a raiz x = 0.", "A21", "Usar o produto nulo em vez de dividir por x."),
       ("i", "Não descarta soluções sem sentido no contexto (medida negativa).", "A15", "Verificar a solução no contexto.")])

C("A23", "Inequações do 1º grau (presente no Saeb, sem habilidade específica na BNCC EF)", [9], "",
  ["Desigualdades e propriedades", "Inversão do sinal ao multiplicar por negativo"],
  pre=[("A15", "n", "As técnicas de resolução são as da equação."), ("N44", "n", "Comparar números inteiros e racionais.")],
  lac=[("p", "Não inverte o sentido da desigualdade ao multiplicar por número negativo.", "N44", "Testar valores na reta numérica.")])

C("A24", "Funções: dependência unívoca e representações", [9], "EF09MA06",
  ["Variável dependente e independente", "Representações numérica (tabela), algébrica (lei) e gráfica", "Função afim e linear como exemplos"],
  pre=[("A14", "n", "Relações de proporcionalidade são exemplos de funções."), ("A16", "n", "Calcular valores pela lei."), ("A18", "n", "Gráficos de relações lineares."), ("E11", "f", "Gráficos de linhas representam variações.")],
  lac=[("c", "Considera função toda relação (inclui um x com dois y).", "A14", "Analisar tabelas e diagramas que não são funções."),
       ("i", "Lê o gráfico ponto a ponto sem perceber crescimento/decrescimento.", "E11", "Descrever o comportamento do gráfico com palavras.")])

C("A25", "Razão entre grandezas de espécies diferentes", [9], "EF09MA07",
  ["Velocidade média", "Densidade demográfica", "Consumo e outras taxas"],
  pre=[("N33", "n", "É uma razão entre medidas."), ("M06", "n", "Exige unidades compatíveis (km/h, m/s).")],
  lac=[("i", "Inverte a razão (h/km em vez de km/h).", "N33", "Analisar a unidade resultante antes de calcular."),
       ("p", "Não converte unidades antes de calcular.", "M06", "Tabela de conversão e análise dimensional.")])

C("A26", "Proporcionalidade com várias grandezas: escalas, divisão proporcional e taxa de variação", [9], "EF09MA08",
  ["Escalas em mapas e plantas", "Divisão em partes proporcionais", "Taxa de variação", "Proporcionalidade com mais de duas grandezas"],
  pre=[("A14", "n", "Generaliza direta e inversa."), ("A10", "n", "Divisão proporcional estende a partilha."), ("M24", "f", "Escalas aparecem em plantas.")],
  lac=[("i", "Interpreta escala 1:100 como 100 cm de desenho para 1 cm real.", "M24", "Medir um objeto e comparar com o desenho."),
       ("p", "Em problemas com três grandezas, não analisa cada par separadamente.", "A14", "Tabela de grandezas com setas de direta/inversa.")])
