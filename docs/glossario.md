# Glossário

> Termos que aparecem nos dados, no pedido original e nos planos de execução — e onde eles divergem entre
> si. Ler antes de nomear qualquer campo novo: duas trilhas usando a mesma palavra para coisas diferentes é
> o tipo de erro que só aparece tarde.

**SRE = CRE.** O pedido original fala em "SRE" (Subsecretaria/Superintendência Regional de Educação); os
dados e os relatórios da rede falam em "CRE" (Coordenadoria Regional de Educação). São **o mesmo nível de
gestão regional** — 11 no município do Rio de Janeiro, numeradas de 1 a 11 (`FATOS-DOS-DADOS.md` §6). O
código usa `CRE` em todo lugar (é o que está nos dados); "SRE" só aparece em texto voltado ao usuário, quando
o pedido original usa esse termo.

**Microárea.** Subdivisão territorial dentro de uma CRE, identificada por `cod_territ` no formato
`<cre>.<n>` (ex.: `7.28`). Existem 233 microáreas no shapefile de referência, mas só 232 pares
`(cre, cod_territ)` distintos — a microárea `7.28` tem dois polígonos separados (§5.5 de
`FATOS-DOS-DADOS.md`), provavelmente um enclave ou ilha da mesma microárea. **Dissolver por
`(cre, cod_territ)` antes de somar** é o que evita contar a `7.28` duas vezes num agregado territorial.

**Grupamento.** Faixa etária de atendimento: `BERCARIO` (Berçário), `MATERNAL_I`, `MATERNAL_II`. Vem cru dos
dados como `"Berçário"`, `"Maternal I"` e `"Maternal II "` (entre aspas e com espaço à direita) — sempre
`.trim()` antes de mapear para o enum canônico.

**Polo.** Agrupamento de unidades usado no arquivo de oferta conveniada (`Parceiras20XX.xlsx`) para fins de
gestão de vagas entre creches parceiras próximas. Aparece como coluna solta em algumas planilhas de oferta;
não tem, até S0, um papel definido no domínio de inscrição ou seleção.

**Designação.** O código numérico de uma unidade escolar/creche no sistema da SME (`esc_codigo` /
`Designacao` / `DESIGNACAO`, dependendo do arquivo). Aparece com e sem zeros à esquerda dependendo da fonte
— `packages/geo` normaliza (`normalizarCodigoUnidade`) removendo os zeros à esquerda, porque é assim que o
join entre `01_QueryA` (872 códigos, com zero à esquerda) e o arquivo de geolocalização (mesmos códigos, sem
zero à esquerda) fecha 852/872 (97,7 %) em vez de 150/872 (17,2 %).

**`prm_id` / `plm_id` / `ipl_id`.** As três colunas que, juntas, identificam uma inscrição de forma única em
`01_QueryA` e `02_QueryB` (`chaveInscricao` no ETL). `prm_id` identifica o **processo seletivo do ano**
(179 = 2021, 181 = 2022, 184 = 2023, 194 = 2024, 195 = 2025); `plm_id` e `ipl_id` identificam a inscrição
dentro daquele processo. A chave é única mesmo entre anos, porque `prm_id` já diferencia o processo.

**CDEI, EDI, CIEP.** Tipos de unidade que aparecem no arquivo de geolocalização, ao lado de "Escola" e
"Creche"/"Creche Parceira": CDEI (Centro de Educação Infantil), EDI (Espaço de Desenvolvimento Infantil),
CIEP (Centro Integrado de Educação Pública). Contagem em `FATOS-DOS-DADOS.md` §6: Escola 930, Creche
Parceira 372, EDI 286, Creche 247, CIEP 101, CEJA 2, CDEI 1, Núcleo 1, Clube 1 — 1.941 no total.

**Remanejamento.** Mover um candidato **já alocado** (ou, sob decisão aberta D-3, já matriculado) de uma
unidade para outra, tipicamente para reduzir ociosidade estrutural sem furar a prioridade de quem já está na
fila (regra invíolável #11 do `docs/execucao/README.md`). É posse exclusiva da Trilha D (D-14); a Trilha A
nunca remaneja ninguém.

**Vaga ociosa.** Vaga que existe (foi ofertada) mas não está ocupada por matrícula efetivada, num
determinado ciclo/unidade/grupamento/horário. Tem **uma** definição canônica, em `packages/core-metricas`
(D-04) — nenhuma outra trilha recalcula essa métrica, mesmo que o número pareça bater hoje. Ver regra
invíolável #9.

**Recusa vs. desistência — a distinção que mais estraga painel de gestão quando alguém a esquece.**

| | Recusa | Desistência |
|---|---|---|
| **Escopo** | De **uma vaga** específica que foi oferecida | Do **processo inteiro** |
| **Efeito na fila** | Família pode continuar na fila das outras opções | Família sai de todas as filas |
| **Quem decide** | A própria família, ao responder à convocação | A própria família (ver decisão aberta D-6 sobre se a unidade/SRE pode registrar) |
| **Evento** | `vaga.recusada` | `desistencia.registrada` |

A pergunta que separa as duas nunca pode ser inferida: o portal da família (C-10) faz a pergunta explícita
— "você não quer esta vaga; quer continuar na fila das suas outras opções?" — e o **sim** é recusa, o
**não** é desistência. Recusar por 5 telas separadas não é desistir, e desistir não é recusar 5 vezes.
