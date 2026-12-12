# iTeach — Plataforma de Avaliações Inteligentes

**🌐 Deploy:** [iteach-hackbrasil.vercel.app](https://iteach-hackbrasil.vercel.app)

> Solução desenvolvida para o **HackBrasil 2026**  
> Stack: Next.js 16 · React 19 · PostgreSQL (Neon) · Groq AI · Tailwind CSS v4

---

## O Problema

Professores aplicam provas, corrigem e sabem **quem errou**. Raramente sabem **por que erraram**.

Quando o erro é "questão 3 errada", o professor não consegue agir de forma cirúrgica. Quando ele percebe que metade da turma tem dificuldade com frações, já se passaram semanas — e o aluno já foi para a próxima avaliação carregando a mesma lacuna.

A correção existe. O diagnóstico, não.

---

## A Solução

O **iTeach** é uma plataforma onde professores geram avaliações via IA e recebem, automaticamente, um **mapa de lacunas de aprendizagem** da turma — por conceito, por aluno, por questão.

A IA não apenas cria as perguntas. Ela **rotula cada etapa de resolução** com a causa raiz de erro mais provável antes mesmo de o aluno responder. Cada resposta registrada alimenta um diagnóstico coletivo e individual em tempo real.

---

## Análise de Causas Raiz

Esta é a funcionalidade central do iTeach e o que o diferencia de qualquer sistema de avaliação existente.

### O problema que ela resolve

Um sistema tradicional registra: **"aluno X errou a questão 3"**.

O iTeach registra: **"aluno X errou o campo `valorX2` da questão 3, cuja causa raiz mapeada é `Fórmula de Bhaskara`"**.

Quando isso acontece para 15 alunos em 4 avaliações diferentes, o sistema consegue dizer com precisão: **"esta turma tem dificuldade recorrente com Fórmula de Bhaskara — 23 erros registrados em 3 avaliações"**.

### Como funciona tecnicamente

Ao gerar uma avaliação, a IA cria questões com múltiplas etapas de resolução. Para cada etapa (campo de validação), ela atribui um `erroProvavel` — a lacuna de aprendizagem mais provável caso o aluno erre aquele campo:

```json
{
  "enunciado": "Uma loja oferece 15% de desconto num produto de R$ 300,00...",
  "camposValidacao": [
    { "id": "desconto",   "label": "Valor do desconto (R$)", "respostaCorreta": "45"  },
    { "id": "precoFinal", "label": "Preço final (R$)",        "respostaCorreta": "255" }
  ],
  "mapeamentoDeErros": [
    { "id": "desconto",   "erroProvavel": "Porcentagem"           },
    { "id": "precoFinal", "erroProvavel": "Operações com Decimais" }
  ]
}
```

Cada campo de `camposValidacao` tem exatamente um item correspondente em `mapeamentoDeErros` com o mesmo `id`. Quando o aluno erra o campo `desconto`, o sistema registra automaticamente `"Porcentagem"` como causa raiz daquele erro.

### A camada de normalização

A IA cria os rótulos livremente. O problema: ela pode gerar `"Soma de Fração"`, `"Adição de Frações"` ou `"soma frações"` para o mesmo conceito. Tratados como itens distintos, o diagnóstico se fragmenta.

A solução é uma camada de canonicalização que opera antes do armazenamento:

1. **Remove acentos** via `NFD` + regex Unicode
2. **Normaliza plural/singular** em português com regras morfológicas (`-ões → -ão`, `-ais → -al`, `-s final` etc.)
3. **Filtra preposições e conectores** (`de`, `da`, `do`, `com`, `para`...)
4. **Mapeia para um rótulo canônico** quando há correspondência

```
"Soma de Fração"      → chave: "soma fracao"    → "Soma de Frações"
"Equações 2º grau"    → chave: "equacao 2 grau" → "Equação de 2º Grau"
"Interpretação enunciado" → chave: "interpretacao enunciado" → "Interpretação de Enunciado"
"Cálculo de Volume"   → chave: "calculo volume" → mantida como nova causa raiz
```

Causas raiz inéditas (que a IA cria para conteúdos específicos do professor) são preservadas. O sistema não impõe um catálogo fixo — ele apenas evita fragmentação por variação de escrita.

### O que o professor vê

Ao abrir uma avaliação:

**Lacunas da turma** — ranking dinâmico de causas raiz, ordenado por ocorrências totais:
```
Fórmula de Bhaskara      ████████████  12 ocorrências
Soma de Frações          ████████      8 ocorrências
Interpretação de Enunciado ██████      6 ocorrências
```

**Por aluno** — cada respondente expande para mostrar:
- % de acerto geral
- Lista de `lacunasIdentificadas` (apenas os campos que errou)
- Diagnóstico questão a questão, campo a campo

**Faixas de desempenho automáticas:**
| Faixa | Critério |
|---|---|
| `consolidado` | ≥ 80% de acerto |
| `em desenvolvimento` | 50–79% |
| `precisa de apoio` | < 50% |

**Exportação JSON** — estrutura completa `RelatorioConsolidado` com todos os dados para análise externa ou integração com outros sistemas.

### O que o aluno recebe

Após enviar as respostas, o aluno vê imediatamente quais campos acertou ou errou e qual a causa raiz de cada erro.

Além disso, um modelo Groq analisa o padrão de erros individuais e gera **insights pedagógicos personalizados** — sem comparar com colegas, sem rótulos de desempenho:

- **Resumo** das dificuldades identificadas (≤ 25 palavras)
- **Conteúdos para retomar** (máx. 3 itens, baseados nos erros reais)
- **Recomendações de estudo** concretas: recuperação ativa, prática espaçada, autoexplicação, exemplos resolvidos com retirada gradual de apoio
- **Próxima prática sugerida** (≤ 30 palavras)

O prompt do Groq é construído com as evidências individuais do aluno (erros, campos em branco, formato das questões) e instrui o modelo a não inventar dificuldades, não usar linguagem avaliativa e falar diretamente com o estudante em linguagem acolhedora.

---

## Fluxo Completo

### Perfil Professor

```
1. Cadastro/Login  →  painel de turmas

2. Cria turma
   • turma recebe código único (ex: "ab3f7c2e")
   • professor repassa o código para os alunos

3. Abre o Gerador de Avaliação
   • informa tema principal e orientações detalhadas
   • define quantidade de questões
   • sistema verifica banco comunitário:
     → se há questões compatíveis, as reaprovita (zero tokens)
     → questões faltantes são geradas pelo Groq
   • Groq gera questões estilo vestibular (ENEM, FUVEST, ETEC)
     com enunciados contextualizados, mínimo 3 etapas por questão,
     mapeamento de erros em cada campo
   • sistema normaliza e valida os rótulos de causas raiz

4. Avaliação publicada para a turma

5. Acompanha em tempo real:
   • quantos alunos responderam
   • lacunas de aprendizagem agregadas da turma
   • diagnóstico individual por aluno
   • histórico de evolução (% médio por avaliação)
   • pode exportar JSON completo

6. Gerencia o banco de questões da comunidade
   • publica questões geradas para outros professores usarem
   • avalia questões com 👍 / 👎
   • busca por tema
   • cria avaliações diretamente do banco (sem acionar a IA)

7. Lixeira com restauração
   • turmas, avaliações e alunos vão para lixeira antes de excluir
   • pode restaurar ou excluir permanentemente
```

### Perfil Aluno

```
1. Cadastro com código da turma + matrícula

2. Vê avaliações ativas da sua turma

3. Responde questão a questão
   • campos texto, número ou alternativa
   • sem gabarito visível durante a resolução

4. Envia respostas
   → recebe feedback imediato campo a campo
   → vê quais causas raiz estão nos seus erros
   → recebe insights personalizados gerados pela IA
```

---

## Arquitetura Técnica

### Estrutura de dados central

```
avaliacoes
├── id (UUID)
├── professor_id → professores
├── turma_id → turmas
├── conteudo (JSONB)          ← questoes[] com camposValidacao + mapeamentoDeErros
├── ativo (boolean)
└── lixeira_id (UUID, nullable)

respostas_avaliacoes
├── avaliacao_id → avaliacoes
├── aluno_id → alunos
└── respostas (JSONB)         ← { [campoId]: valorRespondido }
```

O diagnóstico é **calculado em tempo de execução** (não armazenado): ao abrir o modal de respostas, o servidor cruza `conteudo` da avaliação com `respostas` de cada aluno e computa lacunas, faixas e rankings na hora.

### Pipeline de geração de questão

```
Professor informa tema
        ↓
Verifica banco comunitário (SQL fulltext)
        ↓
Calcula qtd faltante
        ↓
Monta prompt para Groq (openai/gpt-oss-120b)
  · estilo vestibular, múltiplas etapas, mapeamento de erros
  · lista canônica de causas raiz no prompt (orientação, não restrição)
  · response_format: json_object, temperature: 0.2
        ↓
Groq retorna JSON
        ↓
normalizarQuestoesGeradas()
  · corrige IDs ausentes
  · canonicaliza causas raiz
  · garante 1-para-1 entre camposValidacao e mapeamentoDeErros
        ↓
Persiste em avaliacoes.conteudo (JSONB)
```

### Autenticação

Sessão própria sem dependência de biblioteca externa: token `base64url(payload).HMAC-SHA256(payload)`, armazenado em cookie HttpOnly, validade de 7 dias. Senhas com bcrypt custo 10.

### Pipeline de análise de causas raiz

```
Para cada resposta do aluno:
  Para cada campo da questão:
    verificarAcerto(respostaCorreta, respostaDada)
      · comparação normalizada (lowercase, vírgula→ponto)
      · suporte a frações ("1/2" == "0.5", tolerância 0.0001)
    
    Se errou:
      obterCausaRaiz(questao, campoId)
        → questao.mapeamentoDeErros.find(id == campoId).erroProvavel
        → canonicalizarCausaRaiz(erroProvavel)
      
      errosPorCausa.set(causaRaiz, count + 1)

agruparCausasRaiz(errosPorCausa)
  · filtra causas com < 2 ocorrências (MINIMO_ERROS_CAUSA_RAIZ)
  · ordena por totalErros DESC
  · calcula percentualSobreErros
```

---

## Stack Completa

| Camada | Tecnologia | Detalhe |
|---|---|---|
| Framework | Next.js 16 | App Router, Server Actions, RSC |
| UI | React 19 + Tailwind CSS v4 | Design system Playful Neo-Brutalism |
| Banco | PostgreSQL (Neon serverless) | Drizzle ORM, migrações versionadas |
| IA | Groq SDK | `openai/gpt-oss-120b`, `response_format: json_object` |
| Auth | bcryptjs + cookie HMAC | Sessão própria, sem NextAuth |
| Deploy | Vercel | Edge-ready, Neon serverless driver |
| Testes | Vitest + Stryker | Mutation testing na camada de lógica |

---

## Testes

A lógica de negócio — causas raiz, desempenho, estatísticas, filtros — é coberta por testes unitários com Vitest e validada contra mutation testing com Stryker.

```bash
npm test                  # Suíte completa Vitest
npm run test:coverage     # Cobertura V8 → coverage/
npm run test:mutation     # Stryker → reports/mutation/
```

Limiares Stryker: **85%** (alerta alto) · **70%** (alerta baixo) · **60%** (falha de build).  
Escopo: `app/src/lib/**/*.ts` — a camada onde vivem `causasRaiz`, `desempenho`, `estatisticasAluno`, `insightsPedagogicos` e os filtros.

---

## Executar Localmente

### Pré-requisitos
- Node.js 20+
- PostgreSQL (recomendado: [Neon](https://neon.tech) — plano free suficiente)
- Chave de API Groq ([console.groq.com](https://console.groq.com))

### Configuração

```env
# .env
DATABASE_URL=postgresql://usuario:senha@host/banco
GROQ_API_KEY=gsk_...
SESSION_SECRET=string-aleatoria-longa
```

```bash
npm install
npm run db:migrate   # aplica as migrações incrementais
npm run dev          # http://localhost:3000
```

### Criar primeiro professor

Acesse `/register`, selecione perfil **Professor** e cadastre-se.  
Para criar alunos: crie uma turma no dashboard, copie o código e cadastre via `/register` com perfil **Aluno**.

---

## Acesso de Demonstração

**URL:** [iteach-hackbrasil.vercel.app](https://iteach-hackbrasil.vercel.app)

| Perfil | E-mail | Senha |
|---|---|---|
| Professor | `m@m.com` | `Maria1010` |

---

Feito com foco em inovação pedagógica e engenharia de software — HackBrasil 2026.
