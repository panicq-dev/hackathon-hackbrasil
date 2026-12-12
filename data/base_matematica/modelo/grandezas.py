# Eixo Grandezas e medidas — mesma notação de numeros.py
EIXO = "Grandezas e medidas"
CONCEITOS = []


def C(id, nome, anos, habs, sub, pre=(), lac=()):
    CONCEITOS.append(dict(id=id, eixo=EIXO, nome=nome, anos=anos, habilidades=habs.split(), subconceitos=sub,
                          pre=list(pre), lac=list(lac)))


C("M01", "Comparação direta de grandezas (comprimento, massa, capacidade)", [1], "EF01MA15",
  ["Vocabulário comparativo (mais alto, mais curto, mais pesado, cabe mais)", "Comparação por sobreposição ou justaposição", "Ordenação"],
  lac=[("c", "Compara comprimentos sem alinhar as extremidades.", "", "Alinhar objetos pela base antes de comparar."),
       ("c", "Associa objeto maior a mais pesado sempre.", "", "Balança de pratos com objetos grandes e leves.")])

C("M02", "Medição com unidades não padronizadas e dependência da unidade", [2, 3], "EF02MA16 EF02MA17 EF03MA17",
  ["Palmos, passos, copos como unidades", "Iteração da unidade sem sobreposição ou lacunas", "Quanto menor a unidade, maior o número de vezes"],
  pre=[("M01", "n", "Medir é comparar com uma unidade."), ("N02", "n", "Medir envolve contar quantas vezes a unidade cabe.")],
  lac=[("c", "Acha que a unidade maior produz número maior.", "M01", "Medir o mesmo objeto com palitos de dois tamanhos e comparar."),
       ("p", "Deixa espaços ou sobrepõe a unidade ao iterar.", "M01", "Usar várias cópias da unidade enfileiradas.")])

C("M03", "Comprimento com unidades padronizadas (m, cm, mm)", [2, 3, 4], "EF02MA16 EF03MA19 EF04MA20",
  ["Metro, centímetro, milímetro", "Uso da régua e da fita métrica", "Estimativa de comprimentos"],
  pre=[("M02", "n", "A unidade padronizada resolve o problema da variação das unidades."), ("N05", "f", "Relações entre m, cm e mm seguem a base 10.")],
  lac=[("p", "Começa a medir a partir do 1 da régua (não do zero).", "M02", "Medir com réguas quebradas, contando intervalos."),
       ("c", "Não tem referências para estimar (1 m, 1 cm).", "M02", "Construir referenciais corporais (palmo ≈ 20 cm).")])

C("M04", "Massa e capacidade com unidades padronizadas", [2, 3, 4], "EF02MA17 EF03MA20 EF04MA20",
  ["Quilograma, grama, miligrama", "Litro e mililitro", "Instrumentos (balança, recipientes graduados)", "Estimativas"],
  pre=[("M02", "n", "Mesma lógica de medir com unidade."), ("M01", "n", "Comparação de massas e capacidades.")],
  lac=[("c", "Confunde massa com volume/tamanho.", "M01", "Comparar objetos de mesmo tamanho e massas diferentes."),
       ("p", "Lê errado a graduação do recipiente.", "N25", "Leitura de escalas graduadas com intervalos variados.")])

C("M05", "Escolha da unidade e do instrumento adequados", [3], "EF03MA18",
  ["Adequação ao tamanho do que se mede", "Instrumentos para comprimento, tempo e capacidade"],
  pre=[("M03", "n", "Conhecer unidades de comprimento."), ("M04", "n", "Unidades de capacidade."), ("M08", "f", "Instrumentos de medida de tempo.")],
  lac=[("c", "Escolhe km para medir um lápis ou mm para uma estrada.", "M03", "Classificar situações por unidade adequada."),
       ("i", "Não associa o instrumento à grandeza.", "M04", "Estações de medida com instrumentos variados.")])

C("M06", "Transformações entre unidades de medida", [5, 6, 7], "EF05MA19 EF06MA24 EF07MA29",
  ["Múltiplos e submúltiplos do metro, grama e litro", "Conversão como multiplicação/divisão por potências de 10", "Unidades de tempo (não decimais)"],
  pre=[("M03", "n", "Unidades padronizadas de comprimento."), ("M04", "n", "Unidades de massa e capacidade."), ("N29", "n", "Converter é multiplicar ou dividir decimais por 10, 100, 1000."), ("N05", "f", "Analogia com o sistema de numeração decimal.")],
  lac=[("p", "Multiplica quando deveria dividir (km → m dividindo).", "N05", "Pensar: unidade menor → número maior."),
       ("c", "Converte horas como decimais (1,5 h = 1 h 50 min).", "M09", "Relógio e reta do tempo com 60 minutos."),
       ("k", "Desloca a vírgula o número errado de casas.", "N29", "Quadro de unidades preenchido casa a casa.")])

C("M07", "Tempo: períodos do dia, calendário e datas", [1, 2], "EF01MA16 EF01MA17 EF01MA18 EF02MA18",
  ["Sequência de acontecimentos", "Dias da semana e meses do ano", "Escrita de datas", "Uso do calendário"],
  pre=[("N04", "f", "Leitura e escrita de números do calendário.")],
  lac=[("c", "Não ordena dias da semana e meses.", "", "Calendário de sala atualizado diariamente."),
       ("p", "Escreve datas em ordem errada ou sem o ano.", "", "Modelo dd/mm/aaaa e atividades de registro.")])

C("M08", "Leitura de horas em relógios analógicos e digitais", [2, 3], "EF02MA19 EF03MA22 EF03MA23",
  ["Relógio digital", "Relógio analógico (ponteiros)", "Relação hora–minuto–segundo"],
  pre=[("M07", "n", "Noções de período e sequência temporal."), ("N14", "f", "Contagem de 5 em 5 minutos."), ("N17", "f", "Meia hora e quarto de hora.")],
  lac=[("p", "Troca os ponteiros de horas e minutos.", "M07", "Relógios com ponteiros de cores diferentes."),
       ("c", "Lê 2h45 como 'quase duas horas'.", "N17", "Relacionar a posição do ponteiro das horas com os minutos.")])

C("M09", "Intervalos de tempo (duração)", [2, 3, 4], "EF02MA18 EF02MA19 EF03MA22 EF04MA22",
  ["Duração entre duas datas", "Horário de início e término", "Horas, minutos e segundos"],
  pre=[("M08", "n", "Ler os horários de início e fim."), ("N09", "n", "Calcular diferenças entre horários e datas."), ("N11", "f", "Cálculos com números maiores (minutos, dias).")],
  lac=[("k", "Subtrai horários como números decimais (10h20 − 9h50 = 0h70).", "M06", "Calcular por complemento na reta do tempo."),
       ("c", "Não inclui ou exclui corretamente os dias extremos de um intervalo.", "M07", "Contar no calendário marcando os dias.")])

C("M10", "Sistema monetário brasileiro: cédulas, moedas e equivalências", [1, 2, 3], "EF01MA19 EF02MA20 EF03MA24",
  ["Reconhecimento de cédulas e moedas", "Equivalência de valores", "Comparação de valores", "Real e centavos"],
  pre=[("N07", "n", "Comparar valores numéricos."), ("N06", "n", "Compor valores com cédulas é composição numérica."), ("N25", "f", "Centavos usam a notação decimal.")],
  lac=[("c", "Considera que mais moedas significam mais dinheiro.", "N06", "Trocas no 'mercadinho' com equivalências."),
       ("p", "Lê R$ 2,50 como 2 reais e 5 centavos.", "N25", "Relacionar centavos com centésimos.")])

C("M11", "Situações de compra e venda: troco, desconto e formas de pagamento", [3, 4], "EF03MA24 EF04MA25",
  ["Troco", "Desconto", "Pagamento à vista e a prazo", "Consumo ético e responsável"],
  pre=[("M10", "n", "Exige o sistema monetário."), ("N11", "n", "Troco é subtração."), ("N28", "f", "Valores com centavos.")],
  lac=[("k", "Erra o troco ao subtrair com reserva.", "N11", "Calcular troco por complemento (contando para frente)."),
       ("i", "Não percebe que a prazo pode custar mais.", "N15", "Comparar o total de parcelas com o preço à vista.")])

C("M12", "Temperatura e grau Celsius", [4], "EF04MA23 EF04MA24",
  ["Temperatura como grandeza", "Grau Celsius", "Máximas e mínimas", "Gráficos de colunas da variação"],
  pre=[("N07", "n", "Comparar temperaturas."), ("E09", "n", "Registrar variações em gráfico de colunas."), ("N44", "f", "Temperaturas negativas.")],
  lac=[("c", "Não reconhece temperaturas abaixo de zero.", "N44", "Termômetro como reta numérica vertical."),
       ("i", "Não lê a variação diária no gráfico.", "E09", "Calcular a diferença entre máxima e mínima.")])

C("M13", "Perímetro", [4, 5, 6], "EF04MA20 EF06MA24",
  ["Contorno de figuras", "Soma das medidas dos lados", "Perímetro em malhas"],
  pre=[("M03", "n", "Medir comprimentos."), ("N11", "n", "Somar medidas."), ("G18", "f", "Lados dos polígonos.")],
  lac=[("c", "Confunde perímetro com área.", "M14", "Contornar com barbante versus cobrir com quadradinhos."),
       ("p", "Esquece lados não indicados na figura.", "G21", "Marcar cada lado contado.")])

C("M14", "Área: comparação e medida em malha", [3, 4], "EF03MA21 EF04MA21",
  ["Comparação por superposição", "Contagem de quadradinhos e metades", "Figuras diferentes com mesma área"],
  pre=[("M01", "n", "Comparação direta de superfícies."), ("M02", "n", "O quadradinho é uma unidade de área.")],
  lac=[("c", "Acha que figuras de formas diferentes não podem ter a mesma área.", "M01", "Recortar e recompor figuras."),
       ("p", "Conta as meias unidades como inteiras.", "N17", "Juntar metades para formar inteiros.")])

C("M15", "Relação entre área e perímetro", [5], "EF05MA20",
  ["Mesmo perímetro, áreas diferentes", "Mesma área, perímetros diferentes"],
  pre=[("M13", "n", "Calcular perímetros."), ("M14", "n", "Calcular áreas.")],
  lac=[("c", "Acha que área e perímetro variam sempre juntos.", "M13", "Investigar retângulos com 12 quadradinhos."),
       ("i", "Não sabe qual grandeza o problema pede.", "M13", "Discutir situações: cerca (perímetro) × piso (área).")])

C("M16", "Área de figuras planas por expressões de cálculo", [6, 7, 8], "EF06MA24 EF07MA31 EF07MA32 EF08MA19",
  ["Área do retângulo e do quadrado", "Área do triângulo, paralelogramo, trapézio e losango", "Decomposição e composição de figuras", "Unidades de área (cm², m²)"],
  pre=[("M14", "n", "Área como cobertura por unidades."), ("N15", "n", "A organização retangular dá a fórmula do retângulo."), ("G21", "n", "Reconhecer os quadriláteros."), ("A16", "f", "Uso de expressões com letras.")],
  lac=[("p", "Usa o lado inclinado como altura.", "G22", "Desenhar a altura perpendicular à base."),
       ("c", "Esquece de dividir por 2 na área do triângulo.", "M14", "Mostrar o triângulo como metade do paralelogramo."),
       ("k", "Converte m² para cm² multiplicando por 100.", "M06", "Desenhar 1 m² dividido em cm².")])

C("M17", "Área do círculo", [8], "EF08MA19",
  ["Fórmula A = πr²", "Aproximações de π", "Setores e coroas (problemas)"],
  pre=[("M18", "n", "Exige o número π."), ("M16", "n", "Noção de área por expressões."), ("N41", "n", "Elevar o raio ao quadrado.")],
  lac=[("p", "Usa o diâmetro no lugar do raio.", "G24", "Identificar o raio na figura antes de calcular."),
       ("c", "Confunde área (πr²) com comprimento (2πr).", "M18", "Comparar unidades: cm × cm = cm².")])

C("M18", "Comprimento da circunferência e o número π", [7], "EF07MA33",
  ["π como razão entre comprimento e diâmetro", "Comprimento C = 2πr", "Problemas, inclusive de natureza histórica"],
  pre=[("G24", "n", "Elementos da circunferência."), ("N33", "n", "π é uma razão."), ("N29", "n", "Cálculos com aproximações decimais.")],
  lac=[("c", "Considera π como 3,14 exato.", "N50", "Medir objetos redondos e calcular C/d."),
       ("p", "Usa raio em vez de diâmetro em C = πd.", "G24", "Destacar a relação d = 2r.")])

C("M19", "Volume: noção e medida por empilhamento", [5], "EF05MA21",
  ["Volume como grandeza de sólidos", "Empilhamento de cubos", "Unidade cúbica não padronizada"],
  pre=[("G09", "n", "Reconhecer sólidos."), ("N15", "f", "Contar camadas usa multiplicação.")],
  lac=[("p", "Conta apenas os cubos visíveis.", "G10", "Montar e desmontar a pilha contando camadas."),
       ("c", "Confunde volume com área da superfície.", "M14", "Comparar quantos cubos cabem × quantos quadrados cobrem.")])

C("M20", "Volume do bloco retangular e unidades cúbicas", [6, 7, 8], "EF06MA24 EF07MA30 EF08MA21",
  ["V = comprimento × largura × altura", "m³, dm³, cm³", "Volume de recipientes"],
  pre=[("M19", "n", "Noção de volume por cubos."), ("N15", "n", "Multiplicação de três fatores."), ("M06", "f", "Conversão de unidades.")],
  lac=[("k", "Converte m³ em dm³ multiplicando por 10 ou 100.", "M06", "Montar 1 dm³ com 1000 cm³ (material dourado)."),
       ("p", "Usa medidas em unidades diferentes na fórmula.", "M06", "Uniformizar unidades antes de calcular.")])

C("M21", "Relação entre litro e decímetro cúbico", [8], "EF08MA20",
  ["1 L = 1 dm³", "1 m³ = 1000 L", "Capacidade de recipientes"],
  pre=[("M20", "n", "Unidades cúbicas."), ("M04", "n", "Litro como unidade de capacidade.")],
  lac=[("c", "Não relaciona capacidade com volume.", "M04", "Encher um cubo de 1 dm³ com 1 L de água."),
       ("k", "Converte 1 m³ em 100 L.", "M20", "Decompor 1 m³ em 10 × 10 × 10 dm³.")])

C("M22", "Volume de prismas e cilindros retos", [9], "EF09MA19",
  ["V = área da base × altura", "Cilindro: V = πr²h", "Problemas em contextos"],
  pre=[("M20", "n", "Generaliza o volume do bloco."), ("M16", "n", "Área da base poligonal."), ("M17", "n", "Área da base circular.")],
  lac=[("c", "Aplica a fórmula do bloco a prismas de base não retangular.", "M20", "Decompor o volume em camadas de base × 1."),
       ("p", "Esquece de elevar o raio ao quadrado.", "M17", "Calcular primeiro a área da base, separadamente.")])

C("M23", "Ângulo como grandeza e sua medida", [6], "EF06MA25 EF06MA26 EF06MA27",
  ["Abertura de ângulo", "Grau como unidade", "Transferidor e tecnologias", "Ângulo de visão e outros contextos"],
  pre=[("G16", "n", "Ângulo reto e não reto."), ("M02", "f", "Medir é comparar com uma unidade.")],
  lac=[("p", "Lê a escala errada do transferidor (interna × externa).", "G16", "Estimar antes de medir: agudo ou obtuso?"),
       ("c", "Acha que o ângulo depende do tamanho dos lados desenhados.", "G16", "Prolongar os lados e medir de novo.")])

C("M24", "Plantas baixas, vistas aéreas e escalas", [6], "EF06MA28",
  ["Leitura e desenho de plantas simples", "Vista aérea", "Escala"],
  pre=[("G02", "n", "Esboço de plantas e croquis."), ("M03", "n", "Medidas de comprimento."), ("A09", "f", "Escala é proporcionalidade.")],
  lac=[("i", "Não usa a escala para obter medidas reais.", "A09", "Medir na planta e converter com tabela."),
       ("c", "Confunde planta baixa com fachada.", "G12", "Comparar foto, planta e vista frontal.")])

C("M25", "Variação do perímetro e da área com a ampliação/redução", [6], "EF06MA29",
  ["Lado dobrado → perímetro dobrado", "Lado dobrado → área quadruplicada", "Proporcionalidade e não proporcionalidade"],
  pre=[("M15", "n", "Relação área × perímetro."), ("G19", "n", "Ampliação e redução."), ("A09", "n", "Proporcionalidade direta.")],
  lac=[("c", "Acha que dobrar o lado dobra a área.", "M14", "Desenhar o quadrado ampliado e contar quadradinhos."),
       ("i", "Generaliza sem testar casos.", "A09", "Tabela lado × perímetro × área.")])

C("M26", "Unidades para medidas muito grandes ou muito pequenas", [9], "EF09MA18",
  ["Ano-luz, unidade astronômica", "Nanômetro, micrômetro", "Capacidade de armazenamento (bytes)"],
  pre=[("N48", "n", "Notação científica expressa essas medidas."), ("M06", "n", "Conversão entre unidades.")],
  lac=[("c", "Considera ano-luz uma medida de tempo.", "M06", "Analisar a definição e calcular a distância."),
       ("k", "Erra os expoentes ao converter.", "N47", "Revisar potências de 10.")])

C("M27", "Problemas com medidas de grandezas em contextos diversos", [7], "EF07MA29",
  ["Grandezas de outras áreas do conhecimento", "Seleção de dados relevantes", "Verificação de unidades"],
  pre=[("M06", "n", "Conversões são frequentes nesses problemas."), ("N46", "n", "Cálculos com racionais.")],
  lac=[("i", "Usa dados irrelevantes do enunciado.", "M06", "Grifar dados e a pergunta antes de calcular."),
       ("p", "Opera com unidades diferentes sem converter.", "M06", "Verificação dimensional do resultado.")])
