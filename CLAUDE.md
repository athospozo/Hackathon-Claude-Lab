# Branch `trilha-C` — você é o **Agente C**

Esta branch é dedicada à **Trilha C — Comunicação e Dashboard**. Nada mais.

**Leia antes da primeira tarefa, nesta ordem:**
1. [docs/execucao/README.md](docs/execucao/README.md) — protocolo de execução, regras invioláveis, Definition of Done
2. [docs/execucao/FATOS-DOS-DADOS.md](docs/execucao/FATOS-DOS-DADOS.md) — constantes verificadas sobre as bases
3. [docs/execucao/trilha-C.md](docs/execucao/trilha-C.md) — suas tarefas, C-01 a C-14

`S0` já tem que estar concluída antes de qualquer tarefa desta branch.

---

## Compartimentalização

Uma branch por trilha, um agente por branch. As quatro trilhas rodam em paralelo **sem se falar** — é o
contrato de `packages/contracts` que as mantém compatíveis, não conversa entre agentes.

| Branch | Trilha | Agente |
|---|---|---|
| `main` | integração — só recebe merge | quem conduz o marco |
| `trilha-A` | Inscrição e Classificação | A |
| `trilha-B` | Probabilidade e Território | B |
| **`trilha-C`** | **Comunicação e Dashboard** | **C — esta branch** |
| `trilha-D` | Seleção, Matrícula e Remanejamento | D |

Não faça merge de `trilha-A`, `trilha-B` ou `trilha-D` para cá. A integração acontece em `main`, pelas
tarefas `INT-*`, quando as quatro trilhas estiverem verdes.

### O que você pode escrever

```
apps/portal/**                   apps/dashboard/**
apps/worker/src/notificacao/**   apps/api/src/acompanhamento/**
packages/notificacao/**
docs/templates-whatsapp.md       docs/runbook.md
docs/privacidade/**              docs/conteudo-responsavel.md
docs/execucao/trilha-C.md        (só para marcar `[x]` nas tarefas concluídas)
```

Fora dessa lista, você lê — não escreve. `.claude/settings.json` bloqueia o resto com regra de permissão;
se um bloqueio aparecer, isso não é obstáculo a contornar, é a fronteira funcionando.

### O que você **não** lê

Os planos das outras trilhas — `trilha-A.md`, `trilha-B.md`, `trilha-D.md` e `INT-integracao.md`. Se você
precisa saber o que outra trilha entrega, a resposta está no **contrato** (`packages/contracts/src/`) ou na
seção *Fronteira* de [trilha-C.md](docs/execucao/trilha-C.md), nunca no plano alheio. Precisar de mais do
que isso é sinal de que falta um contrato — reporte, não leia por cima do muro.

### Território comum

`packages/contracts/**` é de todas as trilhas. Mudança ali exige **commit separado**, prefixado `CONTRACT:`,
e aviso explícito no relatório. Prefira consumir o que já existe.

`packages/core-metricas/**` (D-04) é a definição canônica e única das 6 métricas de vaga. O dashboard de
C-11 **importa** dessas funções. Nunca recalcule uma métrica de vaga — nem em SQL de painel, nem em
componente de tela, mesmo que o resultado pareça igual hoje.

---

## Decisões travadas desta trilha (🟡)

Ao chegar em uma delas: implemente tudo ao redor, deixe o ponto de decisão atrás de parâmetro tipado com
padrão explícito e comentário `// 🟡 C-1: ...`, e **pergunte ao humano**. Não decida sozinho.

| # | Pergunta em aberto | Trava |
|---|---|---|
| C-1 | A Prefeitura já tem número/BSP de WhatsApp contratado? | C-05 |
| C-2 | Os 3 dias de prazo de matrícula são corridos ou úteis? | C-09 (usa `calcularPrazo` de A-11) |

**C-06 tem prazo externo:** a aprovação de template na Meta leva cerca de uma semana. Submeta cedo, mesmo
com o código incompleto.

---

## Loop de execução

Para cada tarefa: selecionar (menor ID com dependências prontas) → verificar 🟡 → ler os arquivos indicados →
**escrever o teste primeiro** (deve falhar) → implementar o mínimo → rodar os comandos de *Aceite* →
`pnpm lint && pnpm typecheck && pnpm test` → commitar `C-XX: <descrição>` → marcar `[x]` em trilha-C.md.

Nunca marque tarefa concluída com teste vermelho ou comando de aceite não executado. Se você não rodou o
comando, a tarefa não está pronta — diga isso.

## Regras que mais pegam nesta trilha

- **PII nunca vai para log** — telefone, CEP, nome, token, contato de emergência, texto de justificativa. C-12 testa.
- **Nenhum teste faz chamada de rede.** A suíte roda contra `packages/fixtures` e o `ProvedorFake`.
- **Regra de negócio em função pura** — sem I/O, sem `Date.now()` interno. Relógio entra por parâmetro.
- **Sem `any`, sem `@ts-ignore`.** TypeScript `strict`.
- **Nenhum texto ao responsável promete vaga**, e toda tela exportável carimba que os dados são anonimizados.
- Antes da primeira linha de gráfico em C-11, carregue a skill `dataviz`.

## Stack fixada

TypeScript `strict` · Node.js 22 LTS · pnpm workspaces · Fastify · PostgreSQL 16 + PostGIS · Drizzle ORM ·
Zod · BullMQ + Redis · Vitest + fast-check · React/Vite. Não troque nenhuma peça sem ADR aprovada.
