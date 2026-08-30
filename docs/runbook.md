# Runbook operacional — comunicação (trilha C)

> Cada cenário tem **sintoma → diagnóstico → comando → critério de resolvido**. Os mecanismos citados
> existem no código e têm teste; onde o procedimento depende de infraestrutura ainda não provisionada
> (fila BullMQ, banco), o passo indica o ponto de acoplamento.

## 0. Parada de emergência do broadcast — **testada de verdade**

O motor de broadcast consulta um predicado `pararAgora` **a cada lote** (`apps/worker/src/notificacao/broadcast.ts`).
O teste `"pararAgora=true interrompe no limite do lote seguinte"` em `broadcast.test.ts` prova o comportamento:
com o sinal ligado, o lote corrente termina e nenhum lote novo começa.

**Acionamento em produção:** o predicado lê uma chave de kill-switch (Redis `broadcast:parar` = `"1"`).

```bash
# parar AGORA (efeito no próximo lote, ≤ tamanhoLote mensagens depois)
redis-cli SET broadcast:parar 1
# verificar
redis-cli GET broadcast:parar
```

**Critério de resolvido:** o job termina com `interrompido: true` no resultado e o contador de enviados
para de crescer. Reprocessar depois é seguro: a idempotência por `(inscricaoId, template, ciclo)` garante
que ninguém recebe duas vezes (teste `"reprocessar após falha parcial não reenvia quem já recebeu"`).

---

## 1. Broadcast travado na fila

**Sintoma:** dry-run aprovado, envio disparado, contador de enviados parado; famílias não recebem.

**Diagnóstico:**
1. O worker está vivo? `pnpm -F @creche/worker run bench:broadcast` numa réplica local responde em segundos —
   se o motor local roda e a fila não, o problema é infra (Redis/BullMQ), não código.
2. Backoff em curso? Erros `LIMITE_EXCEDIDO` são recuperáveis e geram espera exponencial (1s→2s→4s).
   Ver o log seguro: entradas `nivel:"erro"` com `tipo:"LIMITE_EXCEDIDO"` indicam ritmo alto demais para a tier.
3. Falhas definitivas acumulando? `falhasDefinitivas` no resultado parcial: `NUMERO_INVALIDO` não trava a
   fila — segue para o próximo. Fila parada + zero erros = worker morto ou fila desconectada.

**Comando:** reiniciar o worker e **reprocessar o mesmo job** com o mesmo `RegistroEnvios` — nunca criar
ciclo novo para "destravar" (criaria segunda onda para quem já recebeu).

**Resolvido quando:** `enviados + puladosJaEnviados + rejeitados + falhasDefinitivas = total` do comprovante.

---

## 2. Webhook fora do ar

**Sintoma:** mensagens saem, mas nenhum status `sent/delivered/read/failed` chega; timeline de contato (D-11)
sem entradas novas; tarefas de ligação param de ser geradas.

**Diagnóstico:**
1. A Meta reenvia webhooks não confirmados por até dias — a perda não é imediata.
2. Endpoint responde? `curl -i https://<host>/webhook/whatsapp` (GET de verificação).
3. Assinatura rejeitando tudo? Log seguro com `"assinatura inválida"` em série = segredo do app rotacionado
   sem atualizar a configuração.

**Comando:** corrigir o segredo/endpoint e aguardar o reenvio automático da Meta. O processamento é
idempotente (teste `"o mesmo status duas vezes não gera segundo evento"`) — a rajada de reenvios não
duplica timeline nem tarefas.

**Resolvido quando:** novos eventos `contato.registrado` voltam a aparecer e a fila de reenvio da Meta esvazia.

---

## 3. Template rejeitado pela Meta

**Sintoma:** status `REJECTED` no WhatsApp Manager; envio com o template falha com `TEMPLATE_NAO_APROVADO`.

**Diagnóstico:** ler o motivo no Manager. Causas comuns: corpo com variável demais, categoria errada,
conteúdo interpretado como promocional.

**Comando:**
1. Ajustar o corpo em `packages/notificacao/src/templates.ts` — **é a única fonte**; o teste de sincronia
   com `docs/templates-whatsapp.md` obriga a atualizar o documento no mesmo commit.
2. `pnpm -F @creche/notificacao test templates` — verde antes de resubmeter.
3. Resubmeter no Manager e registrar a nova data de submissão no documento.

**Resolvido quando:** status `APPROVED` registrado no documento e envio de teste com o fake substituído
pelo provedor real retorna `EnvioId`.

**Atenção:** o relógio de ~1 semana reinicia a cada resubmissão. Cadência C-09 sem template aprovado
degrada para tarefa de ligação — as famílias continuam sendo avisadas, por telefone.

---

## 4. Prazo calculado errado (como corrigir sem reenviar para todos)

**Sintoma:** a data na mensagem não bate com a do balcão da creche.

**Diagnóstico:** a trilha C **não calcula prazo** — ela ecoa `prazoMatriculaAte` do evento
`candidato.admitido` (teste de igualdade em `cadencia.test.ts`). Logo o erro está: (a) no emissor do evento
(D-07/`calcularPrazo` de A-11), ou (b) na formatação de fuso — mas o formatador é único
(`formatarDataCurtaSaoPaulo`) e compartilhado com o portal, então (b) erraria nos dois lugares ao mesmo tempo.

**Comando:**
1. Corrigir a origem (trilha A/D) e reemitir os eventos **apenas das inscrições afetadas**.
2. Reprocessar a cadência dessas inscrições: o novo evento gera novo plano; enviar **só**
   `lembrete_prazo_d1` corrigido para os afetados — a idempotência por chave impede reenvio do
   `admissao_documentos` original para quem já o recebeu.
3. **Nunca** disparar broadcast geral de correção sem novo dry-run com contagem conferida.

**Resolvido quando:** amostra de inscrições afetadas mostra data da mensagem = data do evento = data do
portal (as três saem da mesma função).

---

## 5. Rollback de disparo em andamento

**Sintoma:** disparo correto tecnicamente, errado de conteúdo/política (ex.: ciclo errado aprovado no dry-run).

**Comando:**
1. Parada de emergência (cenário 0) — estanca em um lote.
2. Congelar o `RegistroEnvios` do ciclo: ele é a lista exata de quem recebeu (chave por inscrição).
3. Mensagem de correção **apenas** para as chaves já marcadas, com template próprio de correção e novo
   dry-run — o comprovante divergente impede reaproveitar o dry-run do disparo errado
   (teste `"comprovante de outro template ou ciclo é recusado"`).

**Resolvido quando:** nº de correções enviadas = nº de chaves marcadas antes da parada.

---

## 6. Número bloqueado pela Meta

**Sintoma:** todos os envios falham com `CREDENCIAL_INVALIDA` ou erro de conta; Manager mostra número
restrito (violação de qualidade ou de política).

**Diagnóstico:** taxa de denúncia/bloqueio pelos usuários derruba a qualidade do número. Verificar o
rating no Manager. Causa raiz comum: mensagem fora de janela sem template, ou broadcast para quem não
consentiu — os dois são bloqueados por código aqui (template obrigatório; consentimento por destinatário),
então investigar se houve envio por fora do sistema.

**Comando:**
1. Suspender disparos (cenário 0) até entender a causa — insistir piora o rating.
2. Abrir contestação no suporte da Meta.
3. Enquanto isso, a comunicação crítica (convocação) degrada para tarefa de ligação em lote, usando as
   janelas de contato de C-14 e o contato adicional de A-09.

**Resolvido quando:** número reativado no Manager e envio de teste retorna `EnvioId`; ou número novo
provisionado (exige re-submissão dos templates — cenário 3 — e atualização do `numeroRemetenteId`).
