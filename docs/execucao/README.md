# Protocolo de execução por agente

> Este diretório contém planos escritos para serem **executados por um modelo de IA**, não apenas lidos.
> Cada tarefa é atômica, tem entrada declarada, arquivos declarados, e critério de aceite verificável por
> comando. Se você é um agente e recebeu uma trilha, leia este arquivo inteiro antes da primeira tarefa.

## Mapa de documentos

| Arquivo | Papel | Quem lê |
|---|---|---|
| [`FATOS-DOS-DADOS.md`](FATOS-DOS-DADOS.md) | Constantes verificadas sobre as bases. Fonte da verdade factual | **Todos, obrigatório** |
| [`S0-contratos.md`](S0-contratos.md) | Semana 0: contratos e fixtures. Bloqueia as três trilhas | Todos, primeiro |
| [`trilha-A.md`](trilha-A.md) | Inscrição e Classificação | Agente A |
| [`trilha-B.md`](trilha-B.md) | Probabilidade e Território | Agente B |
| [`trilha-C.md`](trilha-C.md) | Comunicação e Dashboard | Agente C |
| [`../../ESBOCO_PROJETO.md`](../../ESBOCO_PROJETO.md) | Contexto, justificativa, riscos — o *porquê* | Todos, uma vez |

## Ordem de execução

```
S0 (sequencial, um agente só)  ──►  A ‖ B ‖ C (paralelo)  ──►  INT (integração)
```

Nada de A, B ou C começa antes de **S0 estar 100 % concluída**. Depois disso, as três trilhas rodam sem se
esperar. As tarefas `INT-*` no fim de cada trilha só executam quando as três estiverem verdes.

---

## Loop de execução (siga literalmente)

Para cada tarefa, nesta ordem:

1. **Selecionar** a tarefa de menor ID cujas dependências estejam todas concluídas.
2. **Verificar bloqueio 🟡.** Se a tarefa cita uma decisão em aberto não resolvida → **pare e pergunte ao
   humano**. Não escolha por conta própria. (Ver "Decisões travadas" abaixo.)
3. **Ler** os arquivos listados em *Ler antes*. Não pule — contêm as constantes que evitam retrabalho.
4. **Escrever o teste primeiro**, a partir da seção *Aceite*. Ele deve falhar.
5. **Implementar** o mínimo que faz o teste passar. Não implemente o nível seguinte.
6. **Rodar** os comandos de aceite. Todos devem passar.
7. **Rodar o gate completo:** `pnpm lint && pnpm typecheck && pnpm test`.
8. **Commitar** com `<ID>: <descrição>` (ex.: `A-04: motor de pontuação puro`).
9. **Marcar** `[x]` na tarefa neste repositório de planos e registrar no relatório o que foi feito.

Se um passo falhar, corrija antes de seguir. **Nunca marque uma tarefa como concluída com teste vermelho ou
comando de aceite não executado.** Se você não rodou o comando, a tarefa não está pronta — diga isso.

---

## Regras invioláveis

1. **Não invente fatos sobre os dados.** Tudo o que você precisa saber está em `FATOS-DOS-DADOS.md`. Se
   precisar de um número que não está lá, meça e **reporte a medição** junto com o comando usado.
2. **Não altere arquivos fora da sua trilha.** Cada trilha declara seus diretórios em *Propriedade de
   arquivos*. `packages/contracts/` é território comum: mudança ali exige commit separado, prefixado
   `CONTRACT:`, e aviso explícito às outras duas trilhas no relatório.
3. **Regra de negócio mora em função pura.** Sem I/O, sem `Date.now()` interno, sem acesso a banco. Relógio
   e aleatoriedade entram por parâmetro. Isso é o que torna os testes determinísticos.
4. **Não use `any`.** TypeScript em `strict`. Se o tipo é difícil, o modelo está errado.
5. **Não faça a próxima tarefa "de brinde".** Escopo da tarefa é o escopo do commit.
6. **Não otimize antes de medir.** Especificamente: não substitua o baseline estatístico por machine learning
   sem o teste comparativo de B-09.
7. **Nenhum teste lê os arquivos grandes.** A suíte roda contra `packages/fixtures`. Um teste que descompacta
   436 MB está errado por definição.
8. **PII nunca vai para log.** Telefone, CEP, nome e token são mascarados. Há teste para isso (C-12).

---

## Decisões travadas (🟡) — pare e pergunte

Estas tarefas **não podem** ser executadas por decisão autônoma do agente. São escolhas de política pública,
de custo ou de contrato institucional. Ao chegar numa delas: implemente tudo ao redor, deixe o ponto de
decisão atrás de uma interface configurável, e **pergunte**.

| # | Pergunta em aberto | Trava |
|---|---|---|
| A-1 | Qual a ordem oficial de desempate? | A-05 |
| A-2 | Quais são as opções de `motivoPreferencia`? | A-08 |
| A-3 | Existe overbooking na convocação? Qual o teto? | A-12 |
| B-2 | Qual a fonte de CEP → coordenada? | B-06 |
| B-3 | Como pesar proximidade contra probabilidade no ranking? | B-11 |
| C-1 | A Prefeitura já tem número/BSP de WhatsApp? | C-05 |
| C-2 | Os 3 dias são corridos ou úteis? | C-09 |

Como deixar "configurável" corretamente: a decisão vira parâmetro tipado com valor padrão explícito e um
comentário `// 🟡 A-3: padrão conservador até decisão da SME`. Nunca um `if` escondido no meio da lógica.

---

## Definition of Done (vale para toda tarefa)

- [ ] Todos os comandos da seção *Aceite* rodados, com saída verde colada no relatório
- [ ] `pnpm lint && pnpm typecheck && pnpm test` verde
- [ ] Sem `any`, sem `@ts-ignore`, sem `console.log` residual
- [ ] Função de negócio é pura e testada sem mock de banco
- [ ] Documento correspondente em `docs/` atualizado (a tarefa diz qual)
- [ ] Commit único, mensagem `<ID>: <descrição>`

---

## Formato de relatório ao concluir uma tarefa

```
## <ID> — <título>   ✅ concluída | ⛔ bloqueada

Arquivos: <lista>
Aceite:
  $ <comando>
  <saída resumida, verde>
Decisões tomadas: <ou "nenhuma">
Descobertas para as outras trilhas: <ou "nenhuma">
Próxima tarefa: <ID>
```

Se bloqueada, substitua por: **o que falta, quem decide, e o que já foi entregue mesmo assim.**

---

## Stack fixada

TypeScript `strict` · Node.js 22 LTS · pnpm workspaces · Fastify · PostgreSQL 16 + PostGIS · Drizzle ORM ·
Zod · BullMQ + Redis · Vitest + fast-check · React/Vite (dashboard e portal).

Não troque nenhuma dessas peças sem ADR aprovada.
