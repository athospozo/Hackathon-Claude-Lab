# ADR 0004 — Inscrição e seleção como contextos separados (evento + read model, não banco compartilhado)

## Contexto

A Trilha A (inscrição, régua, pontuação, fila) e a Trilha D (oferta de vagas, alocação, matrícula,
remanejamento) têm fronteira de responsabilidade explícita: **"A decide quem tem direito; D decide quem fica
com qual vaga"** (`docs/execucao/trilha-A.md`). As duas rodam em paralelo, sem se esperar, e são donas de
esquemas de dado diferentes. Se D lesse a tabela de fila de A diretamente por SQL, qualquer mudança de schema
em A quebraria D silenciosamente, e a garantia de "A nunca aloca ninguém" viraria só uma convenção de código,
não uma fronteira real.

## Decisão

A e D se comunicam exclusivamente por **evento de domínio publicado** e **read model somente-leitura**,
nunca por acesso direto a banco:

- A publica `inscricao.criada`, `pontuacao.calculada`, `fila.reordenada` e `prazo.expirado`; D publica
  `candidato.admitido`, `matricula.efetivada`, `vaga.recusada`, `desistencia.registrada`, entre outros —
  todos definidos em `packages/contracts/src/eventos.ts`, com um envelope comum (`agregadoId`, `seq`, `em`).
- `seq` é monotônico por agregado — é o que permite ao consumidor **descartar reentrega e reordenar
  entregas fora de ordem** sem duplicar nem perder efeito (A-15 do lado de A, D-02 do lado de D).
- O padrão de publicação é **outbox transacional**: o evento é gravado na mesma transação que muda o
  estado, e um publisher separado o entrega depois. Sem isso existe uma janela real onde a fila reordena e
  o evento nunca sai — o painel do gestor mostra fila velha sem nenhum erro aparente, porque nada quebrou,
  só nada foi avisado.
- O read model que A expõe (`ItemFila`) é deliberadamente pobre: posição, pontuação total, chaves de
  desempate — **sem os itens da régua**, que são dado sensível e só saem por um endpoint com escopo próprio
  (D-09). D consome esse read model, nunca a tabela de origem.
- **Proibido, e testado:** expor conexão de banco, view ou schema de uma trilha para a outra consumir por
  SQL. A regra geral (#12 do `docs/execucao/README.md`) é ainda mais direta: **"Sem `JOIN` entre contextos.
  Um `JOIN` entre os dois significa que falta um contrato."**

## Alternativas descartadas

- **Banco compartilhado com `JOIN` direto entre as tabelas de A e D.** Mais simples de escrever num primeiro
  momento, mas viola a premissa que justifica trilhas paralelas: qualquer coluna nova ou renomeada em A
  quebra D sem aviso em tempo de compilação, e não há como impor no banco a regra "A nunca aloca ninguém" —
  a única barreira seria disciplina de equipe, que falha sob prazo.
- **Chamada síncrona (REST/RPC) de D para A a cada decisão de alocação.** Acopla a disponibilidade de D à
  disponibilidade de A em tempo real, e não resolve o problema de reentrega/duplicação que o evento com `seq`
  resolve de graça. Também não explica por que o read model existe: D precisa consultar `ItemFila` repetidas
  vezes (a cada tentativa de alocação), não só reagir a mudanças pontuais.
- **Publicar o evento fora da transação que muda o estado (best-effort, sem outbox).** Foi descartado
  explicitamente: é exatamente o cenário que produz o "painel mostra fila velha, sem erro" — a falha mais
  cara de debugar, porque nada no sistema indica que algo está errado.

## Consequências

- Mudança de schema em `packages/contracts/src/eventos.ts` é território comum: exige commit separado
  prefixado `CONTRACT:` e aviso explícito no relatório às outras trilhas afetadas.
- Toda trilha consumidora de evento precisa deduplicar por `(agregadoId, seq)` — não pode assumir entrega
  única nem ordem de chegada.
- O evento `fila.reordenada` é agregado por unidade, não por candidato, por uma razão de escala: uma
  reordenação de fila de 10.000 candidatos não pode virar 10.000 eventos — derrubaria a fila de mensagens.
