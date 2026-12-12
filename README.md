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
| **Avaliações** (`/avaliacoes`) | Gerar avaliações com IA, revisar o rascunho, publicar para os alunos e abrir o relatório de respostas de cada uma. |
| **Banco de Questões** (`/banco-de-questoes`) | Questões compartilhadas entre professores: buscar, votar 👍/👎, montar uma avaliação só com questões do banco (sem chamar a IA) ou acrescentá-las a um rascunho. |
| **Lixeira** (`/lixeira`) | Turmas, alunos e avaliações vão para a lixeira antes de serem excluídos; dá para restaurar. |
| **Configurações** (`/configuracoes`) | Escolher o avatar do perfil. |

### Rascunho e publicação

Toda avaliação nova, gerada pela IA ou montada no banco de questões, nasce como **rascunho**: só o professor a vê.

| Situação | O professor pode | O aluno vê? |
|---|---|---|
| **Rascunho** | Editar (tirar questões ou trazer outras do banco), publicar ou mover para a lixeira | Não |
| **Publicada** | Ver questões e respostas, mover para a lixeira ou **editar**, o que a devolve ao rascunho até ser publicada de novo | Sim |

Editar uma avaliação que já tem respostas renumera as questões; o painel avisa antes, porque os relatórios antigos podem
ficar desalinhados.

### Aluno

1. Cadastra-se em `/register` com o **código da turma** e a matrícula.
2. Vê em `/avaliacoes` as avaliações **publicadas** da sua turma atual (e as gerais, sem turma, criadas pelo professor
   dela). Rascunhos e avaliações na lixeira nunca aparecem, e o servidor recusa respondê-las mesmo com o link.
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

As questões são geradas em lotes de 3, em paralelo, cada uma com um contexto diferente (compras, viagem, esporte...).
Se o banco de questões já tem questões bem votadas sobre o tema, elas são reaproveitadas e só o que falta vai para a IA.

### 2. Durante a prova, o erro vira uma investigação

Quando o aluno erra uma etapa, o sistema trata o erro como **sintoma**, não como veredito. Várias causas competem para explicá-lo:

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
Cada dificuldade aparece com seus códigos BNCC e com o que vem antes dela ("Depende de: ...").

### Pré-requisitos ligados à BNCC

Os pré-requisitos que o diagnóstico investiga saem de relações entre conteúdos da BNCC, não de uma lista escrita à mão:

| Camada | Onde está | O que tem |
|---|---|---|
| Habilidades BNCC | `data/base_matematica/entregaveis/bncc_habilidades.json` | as 247 habilidades de Matemática do EF (código, ano, descrição) |
| Conteúdos iTeach | `entregaveis/conteudos_matematica.json` | 163 conteúdos que decompõem as habilidades (ex.: `N31 Adição e subtração de frações`, EF06MA10) |
| Relações entre conteúdos | `entregaveis/relacionamentos_conteudos.md` (e `.json`) | 397 relações "conteúdo X (códigos) → conteúdo Y (códigos)", necessárias ou facilitadoras, com justificativa |
| Relações entre habilidades | `entregaveis/relacionamentos_curriculares.json` | 935 relações "habilidade → habilidade" derivadas das anteriores |
| Catálogo do app | `src/lib/causasRaizBase.json` | as dificuldades do catálogo ligadas a habilidades e conteúdos, os pré-requisitos diretos e as relações que sustentam cada um |

Exemplo: *Operações Básicas* é pré-requisito de *Regra de Sinais* porque `N11 Cálculo de adição e subtração com naturais`
(EF03MA05, EF04MA03, EF06MA03) é necessário para `N45 Operações com números inteiros` (EF07MA04): "os cálculos dos módulos
são de naturais".

As relações entram em todo o fluxo: no diagnóstico (que hipóteses testar depois de um erro), na geração das perguntas de
pré-requisito (a IA recebe a habilidade BNCC a testar), na geração das questões (códigos BNCC por dificuldade), nos insights
do aluno e nas telas do professor. Em código: `habilidadesBnccDe`, `conteudosIteachDe`, `relacoesDePrerequisito` e
`explicarPrerequisitos`, em `src/lib/causasRaiz.ts`.

Para mudar uma relação, edite `data/base_matematica/modelo/*.py` (ou o mapeamento dificuldade → habilidades/conteúdos em
`scripts/gerar_causas_raiz.py`) e gere de novo, a partir de `data/base_matematica`:

```bash
python -I -X utf8 scripts/montar_base.py .
python -I -X utf8 scripts/gerar_relacionamentos_conteudos.py .
python -I -X utf8 scripts/gerar_causas_raiz.py . ../../src/lib/causasRaizBase.json
```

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
scripts/              scripts do banco: migrações, contas de demonstração e histórico das turmas
data/                 base curricular de Matemática (BNCC + Saeb): fontes oficiais, modelo e scripts Python
```

A pasta `data/base_matematica` guarda as fontes oficiais (BNCC e matrizes do Saeb), a decomposição pedagógica proposta
pelo iTeach (`modelo/`) e os `entregaveis/` gerados a partir delas. O catálogo de pré-requisitos usado pelo diagnóstico,
`src/lib/causasRaizBase.json`, sai desses entregáveis: não edite à mão, rode
`data/base_matematica/scripts/gerar_causas_raiz.py`.

Arquivos centrais, para quem está começando:

| Arquivo | Responsabilidade |
|---|---|
| `app/actions/gerarAvaliacao.ts` | Gera uma avaliação (banco de questões + IA) e grava no banco |
| `src/lib/promptQuestoes.ts` | O texto enviado à IA e a validação do que ela devolve |
| `src/lib/sessaoAdaptativa.ts` | O fluxo "uma questão por vez" do aluno |
| `src/lib/diagnosticoAdaptativo.ts` | A investigação das causas de cada erro |
| `src/lib/relatorioAvaliacao.ts` | A correção e o relatório consolidado que o professor vê |
| `src/lib/causasRaiz.ts` | O catálogo de dificuldades e a padronização dos nomes |
| `src/lib/session.ts` | Login: cookie assinado com HMAC-SHA256 (chave do `SESSION_SECRET` ou derivada do `DATABASE_URL`), validade de 7 dias. Após 5 senhas erradas, o e-mail fica bloqueado por 15 minutos (`limiteTentativas.ts`, guardado na tabela `tentativas_login` do Postgres, então vale para todas as instâncias) |

**Regra de segurança importante:** tudo que é exportado de um arquivo `"use server"` vira um endpoint que qualquer pessoa
pode chamar. Por isso toda action checa a sessão logo no início, e funções que não checam (como
`buscarQuestoesParaReaproveitar`, que devolve gabaritos) ficam em `src/db`, fora de `app/actions`.

---

## Como configurar e rodar

### Pré-requisitos

- **Node.js 20** ou mais novo
- **PostgreSQL**; recomendado: [Neon](https://neon.tech) (o plano gratuito basta)
- **Chave da API do Groq**: crie em [console.groq.com](https://console.groq.com)

### 1. Instalar as dependências

```bash
npm install
```

### 2. Criar o arquivo `.env`

Copie o modelo `.env.example` para `.env` na raiz do projeto e preencha (o `.env` está no `.gitignore` e não vai para o repositório):

```bash
cp .env.example .env
```

O conteúdo mínimo é:

```env
DATABASE_URL=postgresql://usuario:senha@host/banco?sslmode=require
GROQ_API_KEY=gsk_...
```

| Variável | Obrigatória | Para que serve |
|---|---|---|
| `DATABASE_URL` | Sim | Conexão com o PostgreSQL. No Neon, copie a *connection string* do painel. |
| `GROQ_API_KEY` | Sim, para gerar avaliações e insights | Chamadas à IA. Sem ela, o resto do sistema funciona, mas não gera questões nem insights. |
| `SESSION_SECRET` | Não | Chave que assina o cookie de login. Se não for definida, é derivada do `DATABASE_URL`. Defina uma se quiser que trocar a senha do banco não deslogue todo mundo. |

### 3. Preparar o banco de dados

```bash
npm run db:migrate
```

Esse comando aplica as migrações de `drizzle/0001` a `drizzle/0007` (lixeira, avatares de perfil, matrícula única por turma, rascunho de avaliações e limite de tentativas de login) dentro de uma transação.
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

### Contas fictícias para teste

Na tela de login em desenvolvimento, há três contas demonstrativas para o perfil selecionado. Clique em uma para preencher e-mail e senha. Para que elas consigam entrar, prepare um banco de teste separado: configure `DATABASE_URL` e `DEMO_DATABASE_URL` apontando para esse mesmo banco (nunca para produção), rode as migrações e execute:

```powershell
$env:ALLOW_DEMO_USERS = "true"
npm run db:seed:demo
```

O script cria/atualiza três professores, uma turma de demonstração e três alunos. Por segurança, ele recusa execução em produção, exige confirmação explícita e usa `DEMO_DATABASE_URL`; para um banco remoto de teste, também é necessário definir `ALLOW_REMOTE_DEMO_DATABASE=true`. As credenciais de teste só aparecem na interface fora do ambiente de produção.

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
| `npm run db:seed:demo` | Cria/atualiza as contas fictícias em banco separado de teste |
| `npm run db:historico` | Gera um histórico de avaliações para as turmas (dados de demonstração dos gráficos) |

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

Sem cadastro e sem senha: na página inicial ou em `/login`, clique em **Demo do professor** ou **Demo do aluno**
(ou abra [`/demo`](https://iteach-hackbrasil.vercel.app/demo)). O servidor entra em contas fictícias criadas por
`npm run db:seed:demo`, que grava senhas aleatórias: nenhuma senha de demonstração fica no código.

