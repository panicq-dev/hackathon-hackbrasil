# iTeach — Plataforma de Avaliações Inteligentes

**🌐 Deploy:** [iteach-hackbrasil.vercel.app](https://iteach-hackbrasil.vercel.app)

> Solução desenvolvida para o **HackBrasil 2026**
> Stack: Next.js 16 · React 19 · PostgreSQL · Groq · Tailwind CSS v4

---

## Sumário

1. [O problema e a solução](#o-problema-e-a-solução)
2. [O que a plataforma faz](#o-que-a-plataforma-faz)
3. [Como o diagnóstico funciona](#como-o-diagnóstico-funciona)
4. [Como o código está organizado](#como-o-código-está-organizado)
5. [Como configurar e rodar](#como-configurar-e-rodar)
6. [Testes](#testes)
7. [Deploy](#deploy)
8. [Acesso de demonstração](#acesso-de-demonstração)

---

## O problema e a solução

Professores aplicam provas, corrigem e sabem **quem errou**. Raramente sabem **por que erraram**.
"Questão 3 errada" não diz se o aluno não sabe frações, se leu mal o enunciado ou se chutou.

O **iTeach** gera avaliações de Matemática com IA e, enquanto o aluno responde, **investiga a causa de cada erro**
com perguntas curtas. O professor recebe um mapa de lacunas de aprendizagem por turma, por aluno e por questão.

---

## O que a plataforma faz

### Professor

| Tela | O que dá para fazer |
|---|---|
| **Dashboard** (`/dashboard`) | Criar turmas. Cada turma ganha um código de 8 caracteres, que os alunos usam no cadastro. |
| **Turma** (`/dashboard/turmas/[id]`) | Desempenho por ano e bimestre, alunos por faixa (consolidado ≥ 80%, em desenvolvimento 50–79%, precisa de apoio < 50%) e as dificuldades mais frequentes da turma. |
| **Aluno** (`/dashboard/turmas/[id]/alunos/[alunoId]`) | Evolução do aluno, questões críticas, causas raiz e **insights gerados pela IA** (resumo, conteúdos para retomar, recomendações de estudo, próxima prática). |
| **Avaliações** (`/avaliacoes`) | Gerar avaliações com IA e abrir o relatório de respostas de cada uma. |
| **Banco de Questões** (`/banco-de-questoes`) | Questões compartilhadas entre professores: buscar, votar 👍/👎 e montar uma avaliação só com questões do banco, sem chamar a IA. |
| **Lixeira** (`/lixeira`) | Turmas, alunos e avaliações vão para a lixeira antes de serem excluídos; dá para restaurar. |
| **Configurações** (`/configuracoes`) | Escolher o avatar do perfil. |

### Aluno

1. Cadastra-se em `/register` com o **código da turma** e a matrícula.
2. Vê as avaliações ativas da turma em `/avaliacoes`.
3. Responde **uma questão por vez**, sem ver o gabarito nem se acertou.
4. Quando erra, o sistema faz **perguntas diagnósticas curtas** (ex.: "Quanto é 2³?") para descobrir a causa.
5. Ao terminar, vê o resultado da investigação: quais dificuldades apareceram e de onde vêm.

Uma avaliação respondida não pode ser refeita.

---

## Como o diagnóstico funciona

### 1. A IA gera questões já preparadas para o diagnóstico

Cada questão tem várias etapas (`camposValidacao`). Para cada etapa, a IA informa a causa mais provável de erro
(`erroProvavel`), os erros típicos (`errosComuns`) e uma árvore de perguntas para testar essa hipótese (`diagnostico`):

```json
{
  "enunciado": "Uma loja oferece 15% de desconto num produto de R$ 300,00...",
  "camposValidacao": [
    { "id": "desconto", "label": "Valor do desconto (R$)", "tipo": "numero", "respostaCorreta": "45" }
  ],
  "mapeamentoDeErros": [
    {
      "id": "desconto",
      "erroProvavel": "Porcentagem",
      "errosComuns": [{ "valor": "15", "causa": "Interpretação de Enunciado" }],
      "diagnostico": {
        "hipotese": "Porcentagem",
        "pergunta": "Quanto é 10% de 50?",
        "respostaCorreta": "5",
        "confirmacao": { "pergunta": "Quanto é 20% de 30?", "respostaCorreta": "6" },
        "seErrar": { "hipotese": "Operações Básicas", "pergunta": "Quanto é 50 ÷ 10?", "respostaCorreta": "5" }
      }
    }
  ]
}
```

Depois que a IA responde, o servidor **valida e normaliza** tudo (`normalizarQuestoesGeradas`):
ids únicos, uma causa para cada etapa e nomes de causa padronizados. Por exemplo, "Soma de Fração", "soma frações" e
"Adição de Frações" viram todos "Soma de Frações", para o diagnóstico não se fragmentar.

As questões são geradas em lotes de até 6, em paralelo, cada uma com um contexto diferente (compras, viagem, esporte...).
No plano gratuito do Groq (8 mil tokens por minuto), uma prova de 10 cabe em 2 chamadas, e o Groq deixa as 2 entrarem
juntas; uma 3ª chamada esperaria cerca de 1 minuto pela cota. Se outra prova acabou de gastar a cota, o Groq responde
413 e o sistema espera 30 s e tenta de novo (`comEsperaDaCota` em `src/lib/usoTokens.ts`). O revisor e as perguntas de
pré-requisito usam um teto de saída que cabe no limite por minuto.
Se o banco de questões já tem questões bem votadas sobre o tema, elas são reaproveitadas e só o que falta vai para a IA.

Nenhuma questão chega ao aluno sem passar por duas conferências:

1. **Conferência do código** (`src/lib/conferenciaQuestoes.ts`, sem IA): a IA escreve a conta de cada etapa e o servidor
   calcula o gabarito. A questão é **recusada** se tiver menos de 3 etapas, se a conta usar um número que não está no
   enunciado nem é resultado de etapa anterior (`#1`, `#2`...) ou diferença de dois dados (a taxa de variação), se a
   resposta já aparecer no enunciado (até em outra unidade, como 1,75 kg → 1750 g, quando a etapa pede uma medida), se uma etapa pedir "a raiz" de uma equação com duas raízes positivas sem dizer qual,
   ou se nenhuma etapa cobrar o conteúdo pedido (para equação do 2º grau, alguma conta tem de usar Bhaskara). Quando o
   número que a IA escreveu não bate com a conta, vale a conta, e o revisor tem de chegar a ela.
2. **Revisor independente** (`src/lib/revisorQuestoes.ts`): outro modelo (`openai/gpt-oss-20b`) resolve a questão só com o
   enunciado, sem ver o gabarito, e julga critério por critério: dados coerentes, resposta única, resposta escondida,
   conteúdo pedido e situação com sentido. A questão só passa se ele chegar aos mesmos números e aprovar os 5 critérios.

Para equação do 2º grau, **o código escolhe a equação de cada questão** (uma raiz positiva e uma negativa, sem repetir
equação nem gabarito na prova) e calcula ele mesmo as etapas 1 (Δ) e 2 (a raiz positiva). A IA só escreve a situação em
que a equação aparece e a 3ª etapa, que usa a raiz. Assim a resposta é única e o Δ não depende da conta da IA. Quando
uma questão é recusada, o terminal mostra o começo do enunciado e as etapas que a IA devolveu, para saber o que corrigir.

A geração (`src/lib/geracaoQuestoes.ts`) pede o que falta com uma folga de 20%, repõe só as questões recusadas (dizendo
à IA por que saíram) e **nunca entrega uma prova com menos questões do que o professor pediu**: se não chegar à
quantidade em 4 rodadas, nenhuma avaliação é criada e a tela avisa o professor. Duas questões iguais, ou com os mesmos
gabaritos, contam uma vez só. As questões do banco passam pelas mesmas regras.

### 2. Durante a prova, o erro vira uma investigação

O aluno erra uma etapa → o sistema trata o erro como **sintoma** e não como veredito. Várias causas competem para explicá-lo:

- **lacuna de conteúdo** (ex.: não sabe porcentagem);
- **lacuna mais básica** (ex.: a dificuldade com porcentagem vem de divisão) — testada pelos pré-requisitos do catálogo;
- **interpretação de enunciado** (ex.: respondeu com um número copiado do enunciado);
- **erro de procedimento** (ex.: acertou as etapas anteriores e errou uma conta depois);
- **possível chute** (ex.: respondeu rápido demais para o seu próprio ritmo, ou repetiu a mesma resposta).

Cada hipótese tem uma "crença" que sobe quando o aluno erra uma pergunta sobre ela e desce quando acerta.
Um erro isolado não confirma nada: é preciso uma pergunta de confirmação. Ao final, cada conclusão tem uma **confiança**
(alta, média ou baixa). No relatório, só confiança alta conta como lacuna; confiança média aparece como **suspeita**.

Toda a investigação roda no servidor (`src/lib/diagnosticoAdaptativo.ts`), **sem chamar a IA**. O navegador só envia o
histórico de respostas; o servidor refaz o fluxo do zero a cada passo, então o resultado nunca depende do que o cliente diz.

### 3. O professor vê o resultado consolidado

O relatório de cada avaliação cruza as respostas com o diagnóstico salvo e mostra, por aluno e por turma:
% de acerto, lacunas confirmadas, suspeitas e, campo a campo, a dificuldade observada e sua possível origem.

---

## Como o código está organizado

```
app/                  rotas do Next.js: cada página tem page.tsx (servidor) + XView.tsx (tela)
app/actions/          server actions: checam sessão e permissão, validam a entrada e chamam src/
src/componentes/      componentes React reaproveitados (DashboardChrome é a moldura das telas logadas)
src/lib/              regras de negócio puras e testáveis: correção, diagnóstico, relatório, prompts da IA
src/db/               acesso ao banco: conexão e consultas compartilhadas
src/types/            tipos comuns (questão, avaliação, perfil)
drizzle/              esquema do banco (schema.ts) e migrações SQL
scripts/              script que aplica as migrações
```

Arquivos centrais, para quem está começando:

| Arquivo | Responsabilidade |
|---|---|
| `app/actions/gerarAvaliacao.ts` | Gera uma avaliação (banco de questões + IA) e grava no banco |
| `src/lib/promptQuestoes.ts` | O texto enviado à IA e a validação do que ela devolve |
| `src/lib/geracaoQuestoes.ts` | As rodadas de geração: quantidade exata ou nenhuma avaliação |
| `src/lib/conferenciaQuestoes.ts` | A conferência do código: gabarito pela conta, resposta fora do enunciado, conteúdo pedido |
| `src/lib/revisorQuestoes.ts` | O revisor independente, que resolve cada questão sem ver o gabarito |
| `src/lib/sessaoAdaptativa.ts` | O fluxo "uma questão por vez" do aluno |
| `src/lib/diagnosticoAdaptativo.ts` | A investigação das causas de cada erro |
| `src/lib/relatorioAvaliacao.ts` | A correção e o relatório consolidado que o professor vê |
| `src/lib/causasRaiz.ts` | O catálogo de dificuldades e a padronização dos nomes |
| `src/lib/session.ts` | Login: cookie assinado com HMAC-SHA256 (chave do `SESSION_SECRET` ou derivada do `DATABASE_URL`), validade de 7 dias |

**Regra de segurança importante:** tudo que é exportado de um arquivo `"use server"` vira um endpoint que qualquer pessoa
pode chamar. Por isso toda action checa a sessão logo no início, e funções que não checam (como
`buscarQuestoesParaReaproveitar`, que devolve gabaritos) ficam em `src/db`, fora de `app/actions`.

---

## Como configurar e rodar

### Pré-requisitos

- **Node.js 20** ou mais novo
- **PostgreSQL** — recomendado: [Neon](https://neon.tech) (o plano gratuito basta)
- **Chave da API do Groq** — crie em [console.groq.com](https://console.groq.com)

### 1. Instalar as dependências

```bash
npm install
```

### 2. Criar o arquivo `.env`

Crie um arquivo `.env` na raiz do projeto (ele já está no `.gitignore` e não vai para o repositório):

```env
DATABASE_URL=postgresql://usuario:senha@host/banco?sslmode=require
GROQ_API_KEY=gsk_...
```

| Variável | Obrigatória | Para que serve |
|---|---|---|
| `DATABASE_URL` | Sim | Conexão com o PostgreSQL. No Neon, copie a *connection string* do painel. |
| `GROQ_API_KEY` | Sim, para gerar avaliações e insights | Chamadas à IA. Sem ela, o resto do sistema funciona, mas não gera questões nem insights. |
| `GROQ_LIMITE_TPM` | Não | Limite de tokens por minuto de cada modelo no seu plano do Groq. Padrão: `8000` (gratuito). No plano Developer, `250000` devolve o teto cheio de saída. |
| `GROQ_MODELO_REVISOR` | Não | Modelo do revisor independente de questões. Padrão: `openai/gpt-oss-20b` (outra cota de tokens por minuto, diferente da do gerador). |
| `SESSION_SECRET` | Não | Chave que assina o cookie de login. Se não for definida, é derivada do `DATABASE_URL`. Defina uma se quiser que trocar a senha do banco não deslogue todo mundo. |

### 3. Preparar o banco de dados

```bash
npm run db:migrate
```

Esse comando aplica as migrações de `drizzle/0001` a `drizzle/0004` (lixeira, avatares de perfil) dentro de uma transação.
As migrações são idempotentes: pode rodar de novo sem problema.

A tabela `respostas_avaliacoes` é criada sozinha na primeira vez que alguém abre as avaliações.

> **Atenção, banco novo:** as migrações acima **alteram** tabelas que já existem (`professores`, `alunos`, `turmas`,
> `avaliacoes`, `questoes`...). O SQL que cria essas tabelas base não está versionado no repositório; o esquema delas
> está descrito em `drizzle/schema.ts`. O caminho mais simples é usar uma cópia do banco do time (no Neon, crie um
> *branch* do banco existente). Note que a tabela `turmas` usa a função `gerar_codigo_turma()` para criar os códigos,
> que também precisa existir no banco.

### 4. Rodar

```bash
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000).

### 5. Criar os primeiros usuários

1. Acesse `/register`, escolha **Professor** e cadastre-se.
2. No dashboard, crie uma turma e copie o código dela.
3. Volte a `/register`, escolha **Aluno** e cadastre-se com esse código e uma matrícula.

### Comandos disponíveis

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento em `localhost:3000` |
| `npm run build` | Build de produção |
| `npm start` | Sobe o build de produção |
| `npm run lint` | ESLint |
| `npm test` | Testes (Vitest) |
| `npm run test:coverage` | Testes com cobertura → `coverage/` |
| `npm run test:mutation` | Testes de mutação (Stryker) → `reports/mutation/` |
| `npm run db:migrate` | Aplica as migrações SQL |

---

## Testes

As regras de negócio (`src/lib`) e as server actions têm testes unitários com Vitest. O banco e a API do Groq são
substituídos por *mocks*, então os testes não precisam de `.env` nem de internet.

```bash
npm test
```

A camada `src/lib` também passa por **testes de mutação** com Stryker: ele altera o código de propósito e confere se
algum teste percebe. Limiares: 85% (bom), 70% (alerta), abaixo de 60% o comando falha.

---

## Deploy

O projeto roda na **Vercel**. Para publicar:

1. Importe o repositório na Vercel.
2. Em **Settings → Environment Variables**, cadastre `DATABASE_URL` e `GROQ_API_KEY`.
3. Faça o deploy. Variáveis novas só valem a partir do próximo deploy.

Se alterar o banco, rode `npm run db:migrate` apontando o `.env` para o banco de produção.

---

## Stack

| Camada | Tecnologia | Detalhe |
|---|---|---|
| Framework | Next.js 16 | App Router, Server Actions, React Server Components |
| UI | React 19 + Tailwind CSS v4 | Ícones com lucide-react |
| Banco | PostgreSQL | Driver `pg`; esquema documentado com Drizzle (`drizzle/schema.ts`) |
| IA | Groq SDK | `openai/gpt-oss-120b`, respostas em JSON validadas e com nova tentativa automática |
| Login | bcryptjs + cookie HMAC | Sessão própria, sem bibliotecas de autenticação |
| Testes | Vitest + Stryker | Unitários e de mutação |
| Deploy | Vercel | |

---

## Acesso de demonstração

**URL:** [iteach-hackbrasil.vercel.app](https://iteach-hackbrasil.vercel.app)

| Perfil | E-mail | Senha |
|---|---|---|
| Professor | `m@m.com` | `Maria1010` |

---

Feito com foco em inovação pedagógica e engenharia de software — HackBrasil 2026.
