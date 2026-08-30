# Protocolo de execução por agente

> Este diretório contém planos escritos para serem **executados por um modelo de IA**, não apenas lidos.
> Cada tarefa é atômica, tem entrada declarada, arquivos declarados, e critério de aceite verificável por
> comando. Se você é um agente e recebeu uma trilha, leia este arquivo inteiro antes da primeira tarefa.

## Mapa de documentos

| Arquivo | Papel | Quem lê |
|---|---|---|
| [`FATOS-DOS-DADOS.md`](FATOS-DOS-DADOS.md) | Constantes verificadas sobre as bases. Fonte da verdade factual | **Todos, obrigatório** |
| [`S0-contratos.md`](S0-contratos.md) | Semana 0: contratos e fixtures. Bloqueia as quatro trilhas | Todos, primeiro |
| [`trilha-A.md`](trilha-A.md) | Inscrição e Classificação | Agente A |
| [`trilha-B.md`](trilha-B.md) | Probabilidade e Território | Agente B |
| [`trilha-C.md`](trilha-C.md) | Comunicação com a família e dashboard macro | Agente C |
| [`trilha-D.md`](trilha-D.md) | Seleção, Matrícula e Remanejamento (2 níveis de acesso) | Agente D |
| [`INT-integracao.md`](INT-integracao.md) | Integração final das quatro trilhas | Quem conduz o marco |
| [`../../ESBOCO_PROJETO.md`](../../ESBOCO_PROJETO.md) | Contexto, justificativa, riscos — o *porquê* | Todos, uma vez |

## Ordem de execução

```
S0 (sequencial, um agente só)  ──►  A ‖ B ‖ C ‖ D (paralelo)  ──►  INT (integração)
```

Nada de A, B, C ou D começa antes de **S0 estar 100 % concluída**. Depois disso, as quatro trilhas rodam sem
se esperar. As tarefas `INT-*` só executam quando as quatro estiverem verdes.

**As quatro tarefas que criam o paralelismo** — faça-as cedo, dentro de cada trilha: A-02, D-02 (portas e
fakes), A-15 (outbox de eventos) e C-05 (adaptador fake de WhatsApp). Sem elas, as trilhas viram fila.

### Divisão de responsabilidade que não pode escorregar

| Assunto | Dono único |
|---|---|
| Régua, pontuação, ordenação da fila, `calcularPrazo` | **A** |
| Probabilidade, geocodificação, distância, ranking para a família | **B** |
| WhatsApp, portal do responsável, dashboard macro da SME | **C** |
| Oferta de vagas, alocação, matrícula, recusa, desistência, remanejamento | **D** |
| **Métricas de vaga** (as 6 do Status do Processo) | **D-04**, definição canônica e única |
| Painéis operacionais (unidade e SRE/CRE) | **D** |

Se duas trilhas parecem precisar da mesma regra, ela pertence a **uma** e as outras consomem por contrato.
Duas implementações da mesma métrica é o defeito mais caro deste projeto — dois painéis do mesmo sistema
mostrando números diferentes destroem a confiança que justifica o produto.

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
8. **PII nunca vai para log.** Telefone, CEP, nome, token, contato de emergência e texto de justificativa
   (em especial `PERICULOSIDADE`) são mascarados. Há teste para isso (C-12).
9. **Uma métrica, uma definição.** Se você precisa de "vagas ociosas", importe de `packages/core-metricas`
   (D-04). Recalcular em SQL de painel, em componente de tela ou em outra trilha é proibido, mesmo que o
   resultado pareça igual hoje.
10. **Minimização é do servidor, não da tela.** Campo sensível que o perfil não pode ver **não entra no
    payload**. Filtrar no front-end não é minimizar: se chegou no navegador, vazou. Ver D-09.
11. **Ociosidade nunca reordena prioridade.** Vaga ociosa influencia *qual* vaga é oferecida a quem já está na
    vez, nunca *quem* é atendido primeiro. A prioridade é a régua de `03_QueryC`. Property em D-06.
12. **Sem `JOIN` entre contextos.** A inscrição (A) e a seleção/matrícula (D) conversam por evento e read
    model declarados em `packages/contracts`. Um `JOIN` entre os dois significa que falta um contrato.

---

## Decisões travadas (🟡) — pare e pergunte

Estas tarefas **não podem** ser executadas por decisão autônoma do agente. São escolhas de política pública,
de custo ou de contrato institucional. Ao chegar numa delas: implemente tudo ao redor, deixe o ponto de
decisão atrás de uma interface configurável, e **pergunte**.

| # | Pergunta em aberto | Trava |
|---|---|---|
| A-1 | Qual a ordem oficial de desempate? | A-05 |
| A-2 | Quais os motivos de justificativa além de residência/trabalho/periculosidade? A justificativa pontua? | A-08 |
| A-3 | Existe overbooking na alocação? Qual o teto? | D-07 |
| B-2 | Qual a fonte de CEP → coordenada? | B-06 |
| B-3 | Como pesar proximidade contra probabilidade no ranking mostrado à família? | B-11 |
| C-1 | A Prefeitura já tem número/BSP de WhatsApp? | C-05 |
| C-2 | Os 3 dias são corridos ou úteis? | A-11, C-09 |
| D-1 | Quais os pesos do score de casamento vaga↔candidato? | D-06 |
| D-2 | O sistema pode alocar em unidade que a família **não** escolheu? | D-07, D-14 |
| D-3 | Remanejamento pode mover quem já está **matriculado**? Sob qual consentimento? | D-14 |
| D-4 | A unidade pode ver os **itens** da pontuação e o texto de periculosidade (dado sensível)? | D-09, D-10 |
| D-5 | Qual a semântica oficial dos 8 valores de `situacao` do histórico? | D-01, D-04 |
| D-6 | A desistência total pode ser registrada pela unidade/SRE, ou é ato só do responsável? | D-05 |

**As 🟡 de D-4 e D-5 têm prioridade de calendário.** D-4 porque envolve o jurídico e define o payload de todas
as telas de unidade — descobrir depois que a unidade não podia ver um campo obriga a refazer telas. D-5 porque
todo número histórico de painel depende dela, e um painel de gestor com semântica errada é pior que
painel nenhum.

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
