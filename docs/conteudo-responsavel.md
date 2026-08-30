# Conteúdo ao responsável — fonte única (C-04)

> **Gerado por script — não edite à mão.** Fonte: `apps/portal/src/acompanhamento/textos.ts`,
> `autoatendimento.ts` e `apps/api/src/acompanhamento/{contato,token}.ts`.
> Regenerar: `pnpm -F @creche/fixtures exec tsx apps/portal/scripts/gerarConteudoDoc.ts`
> Os testes de conteúdo falham se este arquivo dessincronizar do código.

## Regras de escrita (valem para todo texto novo)

1. **Nenhum texto promete vaga.** Nem "sua vaga", nem "você será chamado", nem "reservada".
2. **Sem jargão administrativo:** "deferimento", "indeferido", "classificação prévia", "pleito", "protocolo" não entram.
3. **Chance em frequência natural** ("entre X e Y de cada 100 famílias"), nunca porcentagem seca.
4. Erros técnicos nunca chegam crus: cada validação tem mensagem própria em linguagem simples.

## Portal — página de acompanhamento

- **`titulo`** — Acompanhe sua inscrição na creche
- **`avisoAnonimizacao`** — Atenção: este sistema está em construção e usa dados anonimizados para teste. As informações desta página não representam a situação real de nenhuma criança.
- **`avisoSemPromessa`** — Estar na fila não garante vaga. Esta página mostra sua posição e uma estimativa, não uma reserva.
- **`posicaoDesconhecida`** — A posição nesta creche ainda não foi calculada. Assim que a classificação sair, ela aparece aqui.
- **`chance.ALTA`** — Chance alta
- **`chance.MEDIA`** — Chance média
- **`chance.BAIXA`** — Chance baixa
- **`chance.SEM_BASE`** — Sem base suficiente para estimar
- **`faixaSemBase`** — Não houve casos parecidos o bastante nos anos anteriores para fazer uma estimativa. Isso não quer dizer chance zero — quer dizer que não sabemos.
- **`explicacaoAusente`** — A estimativa desta creche ainda está sendo calculada. Volte a esta página mais tarde.
- **`prazo.documentosTitulo`** — Documentos que você precisa levar
- **`passos.matriculado`** — Matrícula confirmada. Não é preciso fazer mais nada.
- **`passos.convocado`** — Leve os documentos à creche dentro do prazo. Sem isso, a vaga não é garantida.
- **`passos.prazoExpirado`** — Procure a creche onde você foi chamado ou a CRE da sua região.
- **`passos.naFila`** — Você está na fila. Não é preciso fazer nada agora.
- **`passos.mantenhaContato`** — Mantenha seu telefone atualizado nesta página. É por ele que a creche vai avisar você.
- **`passos.semOpcoes`** — Não encontramos creches escolhidas nesta inscrição. Procure a CRE da sua região.
- **`rotulos.opcoes`** — Creches que você escolheu
- **`rotulos.posicao`** — Sua posição na fila
- **`rotulos.chance`** — Estimativa de chance
- **`rotulos.proximosPassos`** — O que acontece agora
- **`convocacao.botaoAceitar`** — Quero esta vaga
- **`convocacao.botaoRecusar`** — Não quero esta vaga
- **`convocacao.consequenciaAceite`** — Ao confirmar, você se compromete a levar os documentos à creche dentro do prazo. A matrícula só é concluída com os documentos entregues.
- **`convocacao.perguntaContinuidade`** — Você não quer esta vaga. Quer continuar na fila das suas outras opções?
- **`convocacao.continuidadeSim`** — Sim, quero continuar na fila das outras creches
- **`convocacao.continuidadeNao`** — Não, quero sair do processo
- **`convocacao.consequenciaRecusa`** — Você abre mão da vaga nesta creche e continua na fila das suas outras opções. Esta creche específica não será oferecida de novo neste ciclo.
- **`convocacao.consequenciaDesistencia`** — Atenção: você vai sair da fila de TODAS as creches deste processo, não só desta. Para voltar, será preciso fazer uma nova inscrição no próximo período.
- **`convocacao.confirmacaoFinalDesistencia`** — Última confirmação: tem certeza de que quer sair do processo inteiro? Depois deste passo, o portal não consegue desfazer.
- **`convocacao.comprovanteDesistencia`** — Sua saída do processo foi registrada. Guarde este comprovante. Se mudar de ideia, procure a CRE da sua região.
- **`convocacao.conviteForaDasOpcoes`** — Existe uma vaga disponível em uma creche que você não escolheu. É um convite: recusar não muda sua posição na fila das creches que você escolheu.
- **`convocacao.remanejamentoAviso`** — A vaga da criança mudou de creche. Veja abaixo o antes e o depois. Se isso for um problema para a família, você pode contestar.
- **`convocacao.remanejamentoContestar`** — Falar com a CRE sobre esta mudança

### Textos com variável (exemplos)

- **`posicaoConhecida(3, 10)`** — Você está na posição 3 de 10 nesta creche.
- **`faixaTexto(60, 80)`** — Em anos parecidos, entre 60 e 80 de cada 100 famílias nesta situação conseguiram vaga.
- **`turma("Berçário", "integral")`** — Berçário, horário integral
- **`prazo.convocado("EM Madrid", "05/03/2026")`** — Você foi chamado para a EM Madrid. Leve os documentos até 05/03/2026.
- **`prazo.expirado("EM Madrid", "05/03/2026")`** — O prazo para levar os documentos à EM Madrid terminou em 05/03/2026. Procure a creche ou a CRE da sua região para saber o que fazer agora.
- **`rotulos.opcao(1)`** — 1ª opção

## Portal — autoatendimento de contato (C-14)

- **título** — Meus dados de contato
- **aviso** — Mantenha seu telefone e e-mail atualizados. É por eles que a creche e a CRE avisam você quando houver novidade na sua inscrição.

- **campo `telefonePrincipal`** — rótulo: Meu telefone
  - ajuda: Formato: +55 seguido do DDD e do número, por exemplo +5521999998888.
- **campo `emailPrincipal`** — rótulo: Meu e-mail
  - ajuda: Opcional. Usamos só para reforçar avisos importantes.
- **campo `contatoAdicional`** — rótulo: Contato adicional (alguém que também pode ser avisado)
  - ajuda: Use para um parente ou responsável que continua alcançável se você trocar de número.
  - subcampo: Nome
  - subcampo: Parentesco
  - subcampo: Telefone
- **campo `canalPreferido`** — rótulo: Como você prefere ser avisado
  - ajuda: WhatsApp, ligação, e-mail, SMS ou presencial.
- **campo `janelasContato`** — rótulo: Melhor horário para te ligarem
  - ajuda: Opcional. Ajuda a creche a te encontrar sem tentar em hora errada.

### Confirmações de alteração

- **`telefonePrincipal`** — Dados atualizados: Atualizamos seu telefone. Se você não fez essa alteração, procure a creche ou a CRE da sua região imediatamente.
- **`emailPrincipal`** — Dados atualizados: Atualizamos seu e-mail. Se você não fez essa alteração, procure a creche ou a CRE da sua região imediatamente.
- **`contatoAdicional`** — Dados atualizados: Atualizamos seu contato adicional. Se você não fez essa alteração, procure a creche ou a CRE da sua região imediatamente.
- **`janelasContato`** — Dados atualizados: Atualizamos seu melhor horário de contato. Se você não fez essa alteração, procure a creche ou a CRE da sua região imediatamente.
- **`canalPreferido`** — Dados atualizados: Atualizamos seu canal preferido de contato. Se você não fez essa alteração, procure a creche ou a CRE da sua região imediatamente.

## API — mensagens que chegam ao responsável

- **acesso negado (404 genérico, C-01)** — Não encontramos esta página. O endereço pode estar incompleto ou ter passado da validade. Procure a creche onde você se inscreveu ou a CRE da sua região para receber um novo endereço.
- **campo proibido (403, C-14)** — Não é possível alterar este dado por aqui. Opções de creche, respostas do questionário e pontuação só podem ser corrigidas durante o período de inscrição, na CRE da sua região.
- **muitas alterações (429, C-14)** — Você fez muitas alterações em pouco tempo. Espere um pouco e tente novamente, ou procure a creche se precisar de ajuda agora.

- **erro `telefoneInvalido`** — Este número de telefone não parece completo. Use o formato +55 seguido do DDD e do número.
- **erro `emailInvalido`** — Este e-mail não parece válido. Confira se está escrito corretamente.
- **erro `nomeContatoAdicionalObrigatorio`** — Para cadastrar um contato adicional, informe o nome dele.
- **erro `parentescoObrigatorio`** — Para cadastrar um contato adicional, informe o parentesco com a criança.
- **erro `horaInvalida`** — O horário informado não é válido. Use o formato HH:MM, como 08:00.
- **erro `diaInvalido`** — O dia da semana precisa ser um número de 0 (domingo) a 6 (sábado).
