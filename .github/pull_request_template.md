## Tarefa

<!-- ID e título, ex.: "A-04: motor de pontuação puro" -->

## Definition of Done

- [ ] Todos os comandos da seção *Aceite* da tarefa rodados, com saída verde colada abaixo
- [ ] `pnpm lint && pnpm typecheck && pnpm test` verde
- [ ] Sem `any`, sem `@ts-ignore`, sem `console.log` residual
- [ ] Função de negócio é pura e testada sem mock de banco (relógio e aleatoriedade entram por parâmetro)
- [ ] Documento correspondente em `docs/` atualizado (a tarefa diz qual)
- [ ] Nenhum arquivo fora da propriedade da minha trilha foi alterado — ou, se `packages/contracts/` mudou,
      o commit está separado, prefixado `CONTRACT:`, e as outras trilhas afetadas estão avisadas abaixo
- [ ] Nenhuma métrica de vaga foi recalculada fora de `packages/core-metricas` (regra invíolável #9)
- [ ] PII (telefone, CEP, nome, token, contato de emergência, texto de justificativa) não aparece em log
      nem em payload fora do escopo de perfil correto

## Saída dos comandos de aceite

```
$ <comando>
<saída resumida, verde>
```

## Decisões tomadas

<!-- ou "nenhuma" -->

## Descobertas para as outras trilhas

<!-- ou "nenhuma" -->

## Bloqueio 🟡

<!-- se a tarefa parou numa decisão aberta: o que falta, quem decide, e o que já foi entregue mesmo assim -->
