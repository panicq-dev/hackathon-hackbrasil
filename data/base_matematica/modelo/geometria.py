# Eixo Geometria — mesma notação de numeros.py
EIXO = "Geometria"
CONCEITOS = []


def C(id, nome, anos, habs, sub, pre=(), lac=()):
    CONCEITOS.append(dict(id=id, eixo=EIXO, nome=nome, anos=anos, habilidades=habs.split(), subconceitos=sub,
                          pre=list(pre), lac=list(lac)))


C("G01", "Localização de pessoas e objetos a partir de pontos de referência", [1], "EF01MA11 EF01MA12",
  ["Termos de posição (direita, esquerda, frente, atrás, acima, abaixo)", "Localização em relação a si", "Localização em relação a outro ponto de referência", "Lateralidade relativa ao referencial"],
  lac=[("c", "Usa direita/esquerda sempre a partir de si, mesmo quando o referencial é outra pessoa.", "", "Atividades em duplas frente a frente descrevendo posições."),
       ("i", "Não entende instruções orais de posição.", "", "Jogos de comando com o corpo antes do registro no papel.")])

C("G02", "Deslocamentos, trajetos, roteiros e esboços de plantas", [2, 3], "EF02MA12 EF02MA13 EF03MA12",
  ["Mais de um ponto de referência", "Mudanças de direção e sentido", "Roteiros e croquis", "Maquetes e plantas de ambientes familiares"],
  pre=[("G01", "n", "Descrever deslocamentos exige vocabulário de posição.")],
  lac=[("c", "Não relaciona a planta (vista de cima) com o ambiente real.", "G01", "Construir maquete da sala e desenhá-la vista de cima."),
       ("i", "Perde-se ao seguir roteiros com mudança de direção.", "G01", "Percorrer o trajeto fisicamente e registrar cada curva.")])

C("G03", "Localização e deslocamento em malhas quadriculadas, mapas e plantas", [4], "EF04MA16",
  ["Malha quadriculada", "Giros de 1/4, 1/2 e volta completa", "Direção e sentido", "Representações cartográficas"],
  pre=[("G02", "n", "A malha formaliza deslocamentos já descritos informalmente."), ("G16", "f", "Giros de 1/4 de volta relacionam-se ao ângulo reto.")],
  lac=[("p", "Conta os pontos da malha em vez das casas (ou o inverso).", "G02", "Explicitar a convenção e percorrer com o dedo."),
       ("c", "Confunde giro para a direita e para a esquerda.", "G01", "Usar o próprio corpo e uma seta móvel sobre a malha.")])

C("G04", "Representações para localizar objetos no plano: mapas, células de planilha e coordenadas", [5], "EF05MA14",
  ["Coordenadas alfanuméricas (B3)", "Células de planilhas eletrônicas", "Coordenadas geográficas (noção)"],
  pre=[("G03", "n", "Coordenadas organizam a malha quadriculada."), ("N08", "f", "Os eixos numerados usam a ideia de reta numérica.")],
  lac=[("p", "Inverte linha e coluna ao localizar.", "G03", "Jogo de batalha naval com convenção explícita."),
       ("i", "Não lê a legenda ou a orientação do mapa.", "G02", "Roteiro de leitura de mapa (título, legenda, rosa dos ventos).")])

C("G05", "Algoritmos para deslocamentos e construções passo a passo", [6], "EF06MA23",
  ["Instruções ordenadas", "Deslocamento no plano segundo pontos de referência e distâncias", "Fluxogramas de construção"],
  pre=[("G03", "n", "Os passos descrevem deslocamentos na malha."), ("N43", "n", "Algoritmo e fluxograma são estudados em Números.")],
  lac=[("i", "Escreve passos ambíguos ou fora de ordem.", "N43", "Um colega executa literalmente as instruções escritas."),
       ("c", "Não prevê o resultado de uma sequência de passos.", "G03", "Simular a execução passo a passo na malha.")])

C("G06", "Plano cartesiano (1º quadrante) e pares ordenados", [5, 6], "EF05MA15 EF06MA16",
  ["Eixos, origem e coordenadas", "Par ordenado (x, y)", "Localização de vértices de polígonos", "Mudanças de direção e sentido no plano"],
  pre=[("G04", "n", "Generaliza as coordenadas de malhas e mapas."), ("N08", "n", "Cada eixo é uma reta numérica."), ("N26", "f", "Coordenadas podem ser racionais.")],
  lac=[("c", "Inverte x e y ao marcar ou ler pontos.", "G04", "Regra 'primeiro anda, depois sobe' e verificação com o par (2, 5) ≠ (5, 2)."),
       ("p", "Marca o ponto no cruzamento errado por contar a partir de 1.", "N08", "Destacar a origem 0 e contar intervalos, não traços.")])

C("G07", "Plano cartesiano nos quatro quadrantes e transformações por coordenadas", [7], "EF07MA19 EF07MA20",
  ["Coordenadas negativas", "Simétrico em relação aos eixos e à origem", "Multiplicação das coordenadas por um inteiro (ampliação/redução e reflexão)"],
  pre=[("G06", "n", "Amplia o 1º quadrante."), ("N44", "n", "Coordenadas negativas exigem os números inteiros."), ("G17", "f", "Simetria de reflexão já estudada em malhas.")],
  lac=[("k", "Erra o sinal do simétrico em relação ao eixo x (troca o sinal de x).", "N44", "Dobrar o papel no eixo e comparar coordenadas."),
       ("c", "Não percebe que multiplicar coordenadas por −1 reflete a figura.", "G17", "Explorar em software de geometria dinâmica.")])

C("G08", "Distância entre dois pontos e ponto médio no plano cartesiano", [9], "EF09MA16",
  ["Distância entre pontos (via Pitágoras, sem fórmula pronta)", "Ponto médio de um segmento", "Cálculo de perímetros e áreas a partir de coordenadas"],
  pre=[("G07", "n", "Os pontos podem estar em qualquer quadrante."), ("G33", "n", "A distância é a hipotenusa de um triângulo retângulo."), ("N52", "f", "Resultados podem ser irracionais.")],
  lac=[("p", "Soma as diferenças de x e de y em vez de usar Pitágoras.", "G33", "Desenhar o triângulo retângulo entre os pontos."),
       ("k", "Erro de sinal ao subtrair coordenadas negativas.", "N45", "Revisar subtração de inteiros na reta.")])

C("G09", "Figuras geométricas espaciais: reconhecimento e nomeação", [1, 2, 3], "EF01MA13 EF02MA14 EF03MA13",
  ["Cubo, bloco retangular, pirâmide, cone, cilindro, esfera", "Relação com objetos do mundo físico", "Superfícies planas e arredondadas"],
  lac=[("c", "Chama o cubo de quadrado (confunde figura espacial com plana).", "G13", "Manipular sólidos e contornar suas faces no papel."),
       ("i", "Não reconhece a figura em posição não usual.", "", "Apresentar sólidos em diferentes posições.")])

C("G10", "Características de figuras espaciais e planificações", [3, 4, 5], "EF03MA14 EF04MA17 EF05MA16",
  ["Faces, vértices e arestas", "Prismas retos, pirâmides, cilindros e cones", "Planificações", "Relações entre representações planas e espaciais"],
  pre=[("G09", "n", "É preciso reconhecer e nomear as figuras."), ("G13", "n", "As faces são figuras planas.")],
  lac=[("c", "Não identifica qual planificação monta o sólido.", "G09", "Desmontar embalagens e remontá-las."),
       ("p", "Conta arestas ou vértices em dobro no desenho em perspectiva.", "G09", "Marcar com adesivos no sólido concreto.")])

C("G11", "Relação entre vértices, faces e arestas de prismas e pirâmides", [6], "EF06MA17",
  ["Polígono da base determina V, F e A", "Generalização para prismas e pirâmides de n lados"],
  pre=[("G10", "n", "Exige conhecer elementos de prismas e pirâmides."), ("G18", "n", "O polígono da base é classificado pelo número de lados."), ("A03", "f", "Regularidades em tabelas favorecem a generalização.")],
  lac=[("c", "Não relaciona o número de faces laterais com os lados da base.", "G10", "Tabela base × V × F × A para vários sólidos."),
       ("i", "Confunde prisma e pirâmide em desenhos.", "G10", "Comparar sólidos concretos e seus desenhos.")])

C("G12", "Vistas ortogonais e perspectiva", [9], "EF09MA17",
  ["Vistas frontal, lateral e superior", "Desenho em perspectiva"],
  pre=[("G10", "n", "Relacionar representação plana e espacial."), ("M24", "f", "Plantas baixas são vistas superiores.")],
  lac=[("c", "Desenha a vista frontal com elementos que estão escondidos.", "G10", "Fotografar empilhamentos de cubos de cada lado."),
       ("i", "Não associa as três vistas ao mesmo objeto.", "G10", "Montar o objeto com cubos a partir das vistas.")])

C("G13", "Figuras planas: reconhecimento e nomeação", [1, 2], "EF01MA14 EF02MA15",
  ["Círculo, quadrado, retângulo e triângulo", "Figuras em diferentes disposições", "Contornos de faces de sólidos"],
  pre=[("G09", "f", "Faces de sólidos dão origem às figuras planas.")],
  lac=[("c", "Não reconhece o quadrado girado ('losango') como quadrado.", "", "Girar figuras e discutir o que muda e o que não muda."),
       ("c", "Considera que triângulo só é o equilátero 'em pé'.", "", "Coleções variadas de triângulos.")])

C("G14", "Classificação de figuras planas quanto aos lados", [3], "EF03MA15",
  ["Quantidade de lados", "Posição relativa dos lados (paralelos)", "Comprimento dos lados", "Vértices"],
  pre=[("G13", "n", "Classificar exige reconhecer as figuras."), ("M03", "f", "Comparar comprimentos de lados.")],
  lac=[("c", "Classifica pela aparência global, não pelas propriedades.", "G13", "Fichas de propriedades para cada figura."),
       ("p", "Não identifica lados paralelos.", "G22", "Usar trilhos e régua deslizando.")])

C("G15", "Congruência de figuras planas", [3], "EF03MA16",
  ["Sobreposição", "Malhas quadriculadas e triangulares", "Tecnologias digitais"],
  pre=[("G13", "n", "Comparar figuras planas."), ("M01", "f", "Comparação direta por sobreposição.")],
  lac=[("c", "Acha que figuras em posições diferentes não são congruentes.", "G13", "Recortar e sobrepor girando."),
       ("p", "Reproduz figura na malha com um quadradinho a mais.", "G03", "Contar lado a lado e conferir vértices.")])

C("G16", "Ângulos retos e não retos", [4], "EF04MA18",
  ["Ângulo como giro e como abertura", "Ângulo reto (dobradura, esquadro)", "Ângulos maiores e menores que o reto"],
  pre=[("G14", "n", "Ângulos são observados em figuras poligonais."), ("G03", "f", "Giros de 1/4 de volta.")],
  lac=[("c", "Julga o ângulo pelo comprimento dos lados desenhados.", "G13", "Comparar ângulos iguais com lados de tamanhos diferentes."),
       ("i", "Não reconhece ângulo reto fora da posição horizontal/vertical.", "G13", "Verificar com esquadro de papel em várias posições.")])

C("G17", "Simetria de reflexão", [4], "EF04MA19",
  ["Eixo de simetria", "Figuras simétricas e pares de figuras", "Construção em malha e software"],
  pre=[("G15", "n", "Partes simétricas são congruentes."), ("G03", "f", "Construção em malha quadriculada.")],
  lac=[("c", "Translada a figura em vez de refleti-la.", "G15", "Dobraduras e espelho."),
       ("p", "Erra a distância ao eixo em eixos inclinados.", "G03", "Contar casas perpendicularmente ao eixo.")])

C("G18", "Polígonos: elementos, nomeação e classificação (regulares e não regulares)", [5, 6], "EF05MA17 EF06MA18",
  ["Lados, vértices e ângulos", "Nomeação pelo número de lados", "Polígonos regulares", "Desenho com instrumentos e tecnologias"],
  pre=[("G14", "n", "Generaliza a classificação por lados."), ("G16", "n", "Ângulos são elementos dos polígonos.")],
  lac=[("c", "Considera regular qualquer polígono com lados iguais (losango).", "G16", "Contraexemplos com lados iguais e ângulos diferentes."),
       ("c", "Inclui figuras com lados curvos ou abertas como polígonos.", "G14", "Classificação com exemplos e não exemplos.")])

C("G19", "Ampliação e redução de figuras (semelhança intuitiva)", [5, 6], "EF05MA18 EF06MA21",
  ["Congruência de ângulos correspondentes", "Proporcionalidade entre lados", "Malhas quadriculadas e plano cartesiano"],
  pre=[("G18", "n", "Os elementos comparados são de polígonos."), ("A09", "n", "Lados correspondentes variam proporcionalmente."), ("G16", "f", "Comparar ângulos.")],
  lac=[("c", "Amplia somando o mesmo valor a todos os lados (raciocínio aditivo).", "A09", "Comparar a figura deformada com a ampliada correta."),
       ("c", "Acha que ampliar muda os ângulos.", "G16", "Medir ângulos da original e da ampliação.")])

C("G20", "Triângulos: características e classificação", [6], "EF06MA19",
  ["Quanto aos lados (equilátero, isósceles, escaleno)", "Quanto aos ângulos (acutângulo, retângulo, obtusângulo)"],
  pre=[("G18", "n", "O triângulo é um polígono."), ("M23", "n", "Classificar por ângulos exige medir ângulos.")],
  lac=[("c", "Acha que um triângulo não pode ser isósceles e retângulo ao mesmo tempo.", "G18", "Construir exemplos que combinem as duas classificações."),
       ("p", "Classifica pela aparência sem medir.", "M23", "Medir com régua e transferidor.")])

C("G21", "Quadriláteros: classificação e inclusão de classes", [6], "EF06MA20",
  ["Paralelogramos, retângulos, losangos, quadrados, trapézios", "Inclusão e intersecção de classes", "Propriedades de lados e ângulos"],
  pre=[("G18", "n", "O quadrilátero é um polígono."), ("G22", "n", "Paralelismo define as classes."), ("G16", "n", "Ângulos retos definem retângulos.")],
  lac=[("c", "Nega que o quadrado é um retângulo.", "G18", "Diagrama de inclusão com propriedades."),
       ("i", "Não usa a definição, apenas o protótipo visual.", "G14", "Classificar a partir de listas de propriedades.")])

C("G22", "Retas paralelas e perpendiculares e construções com instrumentos", [6], "EF06MA22",
  ["Paralelas e perpendiculares", "Régua, esquadro e softwares", "Construção de quadriláteros"],
  pre=[("G16", "n", "Perpendicularidade é definida pelo ângulo reto."), ("M03", "f", "Medir segmentos.")],
  lac=[("c", "Acha que retas perpendiculares precisam ser horizontal e vertical.", "G16", "Construções em várias inclinações."),
       ("p", "Não sabe deslizar o esquadro sobre a régua para traçar paralelas.", "", "Demonstração e prática guiada.")])

C("G23", "Transformações geométricas: translação, rotação, reflexão e composições", [7, 8], "EF07MA21 EF08MA18",
  ["Simetria de translação", "Simetria de rotação", "Simetria de reflexão", "Composição de transformações"],
  pre=[("G17", "n", "A reflexão já é conhecida."), ("G07", "f", "Transformações por coordenadas."), ("M23", "f", "A rotação usa ângulos.")],
  lac=[("c", "Confunde rotação com reflexão.", "G17", "Usar papel vegetal: girar versus virar."),
       ("p", "Na translação desloca cada vértice de forma diferente.", "G03", "Vetor de deslocamento desenhado na malha.")])

C("G24", "Circunferência como lugar geométrico", [7], "EF07MA22",
  ["Centro, raio e diâmetro", "Construção com compasso", "Lugar geométrico de pontos equidistantes"],
  pre=[("M03", "n", "Raio é uma distância medida."), ("G13", "n", "Reconhecimento do círculo.")],
  lac=[("c", "Confunde circunferência (linha) com círculo (região).", "G13", "Pintar a região e contornar a linha."),
       ("c", "Não entende que todos os pontos estão à mesma distância do centro.", "M03", "Atividade com barbante fixado num ponto.")])

C("G25", "Ângulos formados por paralelas cortadas por transversal", [7, 9], "EF07MA23 EF09MA10",
  ["Ângulos correspondentes, alternos e colaterais", "Ângulos opostos pelo vértice", "Verificação com software", "Demonstração das relações"],
  pre=[("G22", "n", "Exige reconhecer retas paralelas."), ("M23", "n", "Medir e comparar ângulos.")],
  lac=[("c", "Confunde alternos internos com colaterais.", "M23", "Colorir pares de ângulos e medir."),
       ("i", "Não identifica quais retas são paralelas na figura.", "G22", "Marcar as paralelas com setas antes de analisar.")])

C("G26", "Triângulos: construção, condição de existência, soma dos ângulos internos e rigidez", [7], "EF07MA24 EF07MA25 EF07MA26",
  ["Construção com régua e compasso", "Desigualdade triangular", "Soma dos ângulos internos = 180°", "Rigidez geométrica", "Algoritmo/fluxograma de construção"],
  pre=[("G20", "n", "Triângulos e suas classificações."), ("G24", "n", "A construção usa a circunferência."), ("G25", "f", "Justificar a soma 180° pelas paralelas.")],
  lac=[("c", "Acredita que três segmentos quaisquer formam triângulo.", "G24", "Tentar construir com canudos de medidas dadas."),
       ("k", "Erra o terceiro ângulo por subtração incorreta.", "N11", "Recortar os ângulos e juntá-los num ângulo raso.")])

C("G27", "Polígonos regulares: ângulos internos e externos e construção", [7, 8, 9], "EF07MA27 EF07MA28 EF08MA16 EF09MA15",
  ["Soma dos ângulos internos por decomposição em triângulos", "Ângulo interno e externo de polígono regular", "Construção por ângulo central", "Ladrilhamentos", "Algoritmos/fluxogramas de construção"],
  pre=[("G26", "n", "A soma dos ângulos parte da decomposição em triângulos."), ("G18", "n", "Polígonos regulares."), ("G24", "n", "Construção inscrita na circunferência."), ("N43", "f", "Fluxogramas.")],
  lac=[("p", "Decompõe o polígono em n triângulos a partir de um vértice (conta errado).", "G26", "Desenhar as diagonais de um vértice e contar triângulos."),
       ("c", "Confunde ângulo central com ângulo interno.", "G24", "Construir em software e comparar as medidas.")])

C("G28", "Congruência de triângulos e propriedades de quadriláteros", [8], "EF08MA14",
  ["Casos de congruência (LLL, LAL, ALA, LAAo)", "Demonstração de propriedades de paralelogramos"],
  pre=[("G26", "n", "Construção de triângulos dados elementos."), ("G21", "n", "Propriedades dos quadriláteros a demonstrar."), ("G15", "f", "Ideia intuitiva de congruência.")],
  lac=[("c", "Aceita AAA como caso de congruência.", "G26", "Construir triângulos com mesmos ângulos e tamanhos diferentes."),
       ("i", "Não identifica os elementos correspondentes.", "G15", "Marcar elementos congruentes com cores.")])

C("G29", "Mediatriz, bissetriz e construções geométricas", [8], "EF08MA15 EF08MA17",
  ["Mediatriz e bissetriz como lugares geométricos", "Construção de ângulos de 90°, 60°, 45° e 30°", "Polígonos regulares com instrumentos"],
  pre=[("G24", "n", "Construções com compasso."), ("G22", "n", "Perpendicularidade."), ("M23", "f", "Medida de ângulos para verificar.")],
  lac=[("c", "Confunde mediatriz com mediana ou altura.", "G22", "Comparar as três construções no mesmo triângulo."),
       ("p", "Abre o compasso com raio menor que a metade do segmento.", "G24", "Discutir por que os arcos não se cruzam.")])

C("G30", "Arcos, ângulos centrais e ângulos inscritos na circunferência", [9], "EF09MA11",
  ["Ângulo central e arco correspondente", "Ângulo inscrito é a metade do central", "Uso de softwares"],
  pre=[("G24", "n", "Elementos da circunferência."), ("M23", "n", "Medida de ângulos."), ("G26", "f", "Soma dos ângulos internos do triângulo na justificativa.")],
  lac=[("c", "Considera o ângulo inscrito igual ao central.", "G24", "Medir em software variando o vértice."),
       ("i", "Não identifica o arco correspondente ao ângulo.", "G24", "Destacar com cores o arco 'enxergado' pelo ângulo.")])

C("G31", "Semelhança de triângulos", [9], "EF09MA12",
  ["Condições necessárias e suficientes (AA, LAL, LLL)", "Razão de semelhança"],
  pre=[("G19", "n", "Ampliação e redução são a base intuitiva."), ("G28", "n", "Casos de congruência estruturam os de semelhança."), ("N33", "n", "Razão de semelhança.")],
  lac=[("c", "Acha que lados proporcionais em quadriláteros bastam para semelhança.", "G19", "Contraexemplo: quadrado e losango de mesmo lado."),
       ("p", "Monta proporção com lados não correspondentes.", "G28", "Reposicionar os triângulos na mesma orientação.")])

C("G32", "Teorema de Tales: paralelas cortadas por secantes", [9], "EF09MA14",
  ["Feixe de paralelas", "Segmentos proporcionais"],
  pre=[("G25", "n", "Paralelas cortadas por transversais."), ("A14", "n", "Proporcionalidade direta."), ("G31", "f", "Semelhança justifica o teorema.")],
  lac=[("p", "Monta a proporção cruzando segmentos de secantes diferentes de forma incorreta.", "A14", "Tabela com segmentos de cada secante."),
       ("c", "Aplica Tales sem retas paralelas.", "G25", "Verificar paralelismo antes de aplicar.")])

C("G33", "Relações métricas no triângulo retângulo e teorema de Pitágoras", [9], "EF09MA13 EF09MA14",
  ["Hipotenusa e catetos", "Teorema de Pitágoras e demonstrações", "Relações métricas via semelhança", "Aplicações"],
  pre=[("G31", "n", "As relações métricas são demonstradas por semelhança."), ("N41", "n", "Usa quadrados de números."), ("N49", "n", "Calcular um lado exige raiz quadrada."), ("M16", "f", "Demonstração por áreas.")],
  lac=[("c", "Aplica Pitágoras em triângulos não retângulos.", "G20", "Verificar a existência de ângulo reto antes."),
       ("p", "Soma os catetos e depois eleva ao quadrado.", "N41", "Modelos com quadrados sobre os lados."),
       ("i", "Não identifica a hipotenusa quando o triângulo está girado.", "G20", "Marcar o ângulo reto e o lado oposto a ele.")])

C("G34", "Argumentação e demonstração em geometria", [8, 9], "EF08MA14 EF09MA10 EF09MA13",
  ["Hipótese e tese", "Encadeamento lógico de propriedades", "Diferença entre verificar e demonstrar"],
  pre=[("G28", "n", "Os casos de congruência são as ferramentas das demonstrações iniciais."), ("G25", "f", "Relações entre ângulos são usadas como justificativas.")],
  lac=[("c", "Considera que medir em um desenho prova uma propriedade.", "G28", "Discutir casos gerais e contraexemplos."),
       ("i", "Não distingue o que é dado do que se quer provar.", "", "Quadro hipótese/tese em cada problema.")])
