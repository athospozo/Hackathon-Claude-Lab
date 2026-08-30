# Trilha A — Inscrição e Classificação

> **Agente A.** Executar após o portão de saída da S0. Roda em paralelo com B e C, sem esperá-las.
> **Ler antes da primeira tarefa:** [`README.md`](README.md) e [`FATOS-DOS-DADOS.md`](FATOS-DOS-DADOS.md).

**Objetivo da trilha:** a inscrição funciona ponta a ponta e a fila sai ordenada corretamente, **mesmo se B
e C nunca ficarem prontas**. Onde A precisa de B ou C, usa um *fake* (A-02).

### Propriedade de arquivos (só o agente A edita)
```
packages/core-inscricao/**
apps/api/src/inscricao/**   apps/api/src/fila/**
docs/regua-pontuacao/**     docs/adr/00[1-9]*-inscricao-*.md
```
Mudança em `packages/contracts/**` → commit separado `CONTRACT:` + aviso no relatório.

### Níveis
| Nível | Tarefas | Entrega |
|---|---|---|
| **A0 — Esqueleto correto** | A-01 … A-07 | Fila ordenada corretamente pela régua vigente |
| **A1 — Campos novos** | A-08 … A-10 | CEP de preferência, motivo, telefones, consentimento |
| **A2 — Fila viva** | A-11 … A-14 | Convocação, prazo de 3 dias, antiociosidade, auditoria |

---

## A0 — Esqueleto correto

### A-01 — Modelo de domínio e schema do banco
**Depende de:** S0-04 · **Bloqueia:** A-03…A-14

**Criar:** `packages/core-inscricao/src/dominio/*.ts`, `apps/api/src/db/schema.ts` (Drizzle)

Entidades: `Processo`, `Inscricao`, `OpcaoCreche`, `Crianca`, `Responsavel`, `Unidade`, `RespostaPergunta`,
`ReguaPontuacao`, `EventoFila`.

Restrições que **precisam existir no banco**, não só no código:
- `UNIQUE (processoId, inscricaoId, ordemOpcao)` — não existe duas 5ª opções
- `CHECK (ordemOpcao BETWEEN 1 AND 6)` — 6 é raro (11 linhas) mas real, ver §5.5
- `UNIQUE (inscricaoId, pergId)` em respostas
- `unidadeId` sempre normalizado (sem zeros à esquerda)

**Aceite:**
```bash
pnpm -F @creche/api run db:migrate && pnpm -F @creche/api test schema
```
- [ ] Migração aplica e reverte limpo
- [ ] Teste: inserir duas opções com mesma ordem viola constraint
- [ ] Teste: `ordemOpcao = 7` é rejeitada; `= 6` é aceita
- [ ] `docs/dados/schema.md` gerado a partir do Drizzle

---

### A-02 — Fakes de B e C (o que desbloqueia o paralelismo)
**Depende de:** S0-02 · **Bloqueia:** A-07, A-12

Sem isto, A trava esperando B e C. Com isto, A é autossuficiente.

**Criar:** `packages/core-inscricao/src/portas/`
```ts
export interface PortaProbabilidade {
  estimar(pedido: PedidoProbabilidade): Promise<Probabilidade>;
}
export interface PortaNotificacao {
  publicar(evento: EventoDominio): Promise<void>;
}
```
E as implementações fake em `test/fakes/`: `ProbabilidadeFake` devolve `p` determinístico derivado do hash do
`unidadeId` (nunca aleatório); `NotificacaoFake` acumula eventos num array inspecionável.

**Aceite:**
```bash
pnpm -F @creche/core-inscricao test portas
```
- [ ] Fake de probabilidade devolve o mesmo valor para a mesma entrada, sempre
- [ ] Saída do fake valida contra o schema `Probabilidade` de `@creche/contracts`
- [ ] Nenhum arquivo de `core-inscricao` importa `core-probabilidade` diretamente

**Proibido:** `Math.random()` em qualquer fake.

---

### A-03 — Carga da régua versionada
**Depende de:** A-01

A régua é **dado**, nunca código. Trocar de ano não pode exigir deploy.

**Criar:** `packages/core-inscricao/src/regua/carregar.ts`
Tabela `regua_pontuacao (ano, prmId, ichPergId, pergId, pontos, ehDesempate, ordem, texto, vigenteDe, vigenteAte)`.

**Aceite:**
```bash
pnpm -F @creche/core-inscricao test regua
```
- [ ] Teste: carregada de `fixtures/regua-completa.json`, produz 65 linhas, 5 anos, 24 `pergId` distintos
- [ ] Teste: **soma 2024 === 100** e **soma 2025 === 100**
- [ ] Teste: **soma 2021 === 465**, 2022 === 465, 2023 === 465
- [ ] Teste: `ehDesempate === true` ⟺ `pontos === 0`, nas 65 linhas
- [ ] Teste: das 13 perguntas de 2023, exatamente 3 aparecem em 2024
- [ ] Teste: `pergId = 2` tem 100 pontos em 2021–2023 e 25 em 2024
- [ ] Teste: adicionar régua de 2026 fictícia não exige mudar nenhum `.ts`

**Atualizar doc:** `docs/regua-pontuacao/README.md` explicando o versionamento.

---

### A-04 — Motor de pontuação (função pura)
**Depende de:** A-03 · **Bloqueia:** A-05, A-07

```ts
export function calcularPontuacao(
  respostas: ReadonlyArray<RespostaPergunta>,
  regua: ReguaVigente,
): Pontuacao;   // puro: sem I/O, sem Date, sem random
```

Regras:
1. Pergunta com `resposta = 'SIM'` e `pontos > 0` soma `pontos`.
2. Pergunta com `ehDesempate` soma **0** e entra em `chavesDesempate`.
3. Pergunta **sem resposta registrada** → `respondido: false`, soma 0, e **não** é tratada como `'NAO'`.
4. `total` nunca excede `somaMaximaDaRegua`.

**Aceite:**
```bash
pnpm -F @creche/core-inscricao test pontuacao
```
- [ ] Teste table-driven com os 5 anos, a partir de `fixtures/regua-completa.json`
- [ ] Teste: candidato 2025 com CadÚnico + educação especial = **76 pontos**
- [ ] Teste: candidato 2025 que responde `SIM` a tudo = **exatamente 100**
- [ ] Teste: candidato 2021 que responde `SIM` a tudo = **exatamente 465**
- [ ] Teste: inscrição de `fixtures/casos-limite.json` **sem nenhuma resposta** → `total = 0`, todos os itens com `respondido: false`, sem exceção lançada
- [ ] Teste: pergunta de desempate respondida `SIM` não altera `total`
- [ ] Property (fast-check): `0 <= total <= somaMaximaDaRegua` para qualquer combinação de respostas
- [ ] Property: acrescentar uma resposta `SIM` nunca **reduz** o total

**Proibido:** `if (ano === 2025)` em qualquer lugar. O comportamento vem da régua carregada.

---

### A-05 — Ordenação da fila e desempate 🟡 A-1
**Depende de:** A-04 · **Bloqueia:** A-07, A-12

> 🟡 **PARE E PERGUNTE** a ordem oficial de desempate antes de fixar. Implemente a cadeia como **lista
> configurável de comparadores**, com o padrão abaixo, e deixe explícito que é provisório.

Padrão provisório: `pontos DESC` → `irmão matriculado` → `responsável < 18 anos` → `dataCriacao ASC` →
`hash estável do inscricaoId`.

O hash final garante ordem total determinística sem viés em empate absoluto.

**Aceite:**
```bash
pnpm -F @creche/core-inscricao test fila
```
- [ ] Teste: cada critério da cadeia desempata isoladamente, na ordem certa
- [ ] Teste: dois candidatos idênticos em tudo recebem ordem estável e **igual entre execuções**
- [ ] Teste: ordenar a mesma lista embaralhada 100× produz sempre o mesmo resultado
- [ ] Property: a relação de ordem é total, antissimétrica e transitiva
- [ ] Comparadores declarados em array, trocáveis sem alterar o algoritmo

---

### A-06 — Ingestão de respostas com o estado "sem resposta"
**Depende de:** A-01

**Aceite:**
```bash
pnpm -F @creche/core-inscricao test respostas
```
- [ ] Teste: junção A↔B da fixture reproduz a proporção de **2,4 % de inscrições sem resposta**
- [ ] Teste: resposta órfã (sem inscrição) é registrada em log de rejeição, não descartada em silêncio
- [ ] Teste: `pergunta_legenda` nula não quebra o parser

---

### A-07 — API de inscrição e de fila
**Depende de:** A-02, A-04, A-05

**Criar:** `apps/api/src/inscricao/rotas.ts`
- `POST /inscricoes` — cria com até 6 opções
- `GET /inscricoes/:id` — devolve pontuação e, por opção, posição na fila + probabilidade (via `PortaProbabilidade`)
- `GET /fila?unidade&grupamento&horario&ano` — paginada

**Aceite:**
```bash
pnpm -F @creche/api test inscricao
```
- [ ] Teste: `POST` com 7 opções → 400 com erro tipado
- [ ] Teste: `GET /inscricoes/:id` funciona com `ProbabilidadeFake`, sem B implementada
- [ ] Teste: `GET /fila` de unidade inexistente → 404, não lista vazia
- [ ] Teste: toda resposta valida contra os schemas de `@creche/contracts`
- [ ] OpenAPI gerado dos schemas Zod em `docs/api/openapi.yaml`

---

## A1 — Campos novos

### A-08 — Preferência territorial e motivo 🟡 A-2
**Depende de:** A-01

> 🟡 **PARE E PERGUNTE** o enum de `motivoPreferencia`. Proposta a validar:
> `TRABALHO` · `RESIDENCIA_FUTURA` · `APOIO_FAMILIAR` · `TRANSPORTE` · `IRMAO_NA_UNIDADE` · `SAUDE` · `OUTRO`.

Campos: `cepPreferencia` (pode diferir do CEP de residência), `motivoPreferencia` (enum),
`motivoPreferenciaTexto` (livre, obrigatório só se `OUTRO`).

**Aceite:**
```bash
pnpm -F @creche/api test preferencia
```
- [ ] Teste: `cepPreferencia` diferente do CEP de residência é aceito e persistido separadamente
- [ ] Teste: `OUTRO` sem texto → 400
- [ ] Teste: enum novo pode ser acrescentado por migração, sem mudar código de validação
- [ ] Campo exposto em agregação para o dashboard (contrato para C-11)

---

### A-09 — Telefones e janelas de contato
**Depende de:** A-01

Campos: `telefoneContato` (E.164), `janelasContato: Array<{diaSemana, horaInicio, horaFim}>`,
`telefoneEmergencia` + `nomeContatoEmergencia` + `parentesco`.

**Aceite:**
```bash
pnpm -F @creche/api test contato
```
- [ ] Teste: telefone fora de E.164 → 400; `+5521987654321` aceito
- [ ] Teste: janela com `horaInicio >= horaFim` → 400
- [ ] Teste: janelas sobrepostas no mesmo dia são mescladas, não duplicadas
- [ ] Teste: `estaEmJanelaDeContato(agora, janelas)` é pura e usa `America/Sao_Paulo`
- [ ] Teste: telefone aparece **mascarado** em log (`+55219****4321`)

---

### A-10 — Consentimento de WhatsApp
**Depende de:** A-01 · **Bloqueia:** C-05

Sem este campo a Trilha C não pode disparar nada. É a base legal do envio.

`consentimentoWhatsapp: { concedidoEm, canal, versaoTermo, revogadoEm }`

**Aceite:**
```bash
pnpm -F @creche/api test consentimento
```
- [ ] Teste: consentimento é **imutável** — revogar cria registro novo, não edita o antigo
- [ ] Teste: `podeReceberWhatsapp(responsavel)` é `false` sem consentimento e `false` após revogação
- [ ] Teste: histórico completo de consentimentos é recuperável (auditoria LGPD)
- [ ] Atualizar `docs/privacidade/ripd.md` com o campo novo

---

## A2 — Fila viva e antiociosidade

### A-11 — Convocação e prazo de 3 dias
**Depende de:** A-05, A-10 · 🟡 depende de **C-2** para o tipo de dia

> 🟡 3 dias **corridos ou úteis**? Implemente `calcularPrazo(inicio, 3, politica)` com
> `politica: 'CORRIDOS' | 'UTEIS'` e padrão `CORRIDOS`, marcado como provisório.

**Aceite:**
```bash
pnpm -F @creche/core-inscricao test prazo
```
- [ ] Teste: prazo cruzando **virada de mês**, **virada de ano**, **29/fev** e **feriado municipal**
- [ ] Teste: cálculo em `America/Sao_Paulo`, não em UTC — inclusive para convocação às 23h
- [ ] Teste: política `UTEIS` pula sábado, domingo e feriado do calendário configurável
- [ ] Teste: o prazo devolvido é o mesmo que o servidor da creche informaria no balcão (caso tabelado)
- [ ] Emite evento `candidato.admitido` com `prazoMatriculaAte` (contrato para C-09)

---

### A-12 — Reciclagem de vaga e antiociosidade 🟡 A-3
**Depende de:** A-11, A-02

> 🟡 **PARE E PERGUNTE** se há overbooking e qual o teto. Implemente
> `fatorConvocacao: number` com **padrão `1.0` (sem overbooking)**. Não escolha sozinho: convocar mais gente
> do que há vaga é decisão de política pública, com consequência real para famílias.

Job: prazo vencido → vaga volta ao pool → próximo da fila convocado automaticamente.

**Aceite:**
```bash
pnpm -F @creche/core-inscricao test reciclagem
```
- [ ] Teste: prazo expirado libera a vaga **exatamente uma vez** — rodar o job 3× produz 1 liberação
- [ ] Teste: vaga liberada convoca o próximo pela ordem de A-05, não por ordem de chegada
- [ ] Teste: matrícula efetivada no último minuto do prazo **não** é reciclada (teste de borda no segundo)
- [ ] Teste: `fatorConvocacao = 1.0` convoca exatamente `nVagas`
- [ ] Teste: com `fatorConvocacao > 1.0`, existe teto rígido que impede convocar mais que `nVagas × teto`
- [ ] Métrica `vagas_ociosas_por_unidade` exposta (contrato para C-11)

---

### A-13 — Auditoria imutável da fila
**Depende de:** A-05

Fila de creche é judicializável. Sem trilha de auditoria o sistema é indefensável.

**Aceite:**
```bash
pnpm -F @creche/api test auditoria
```
- [ ] Teste: toda mudança de posição grava `quem`, `quando`, `posiçãoAntes`, `posiçãoDepois`, `motivo`
- [ ] Teste: `UPDATE` e `DELETE` na tabela de auditoria são negados pelo banco (não só pelo código)
- [ ] Teste: é possível **reconstruir a fila de qualquer data passada** a partir do log
- [ ] Teste: mudança de régua no meio do processo fica registrada como evento

---

### A-14 — Carga e desempenho
**Depende de:** A-07, A-12

**Aceite:**
```bash
pnpm -F @creche/api run bench:fila
```
- [ ] Volume real de um ciclo: **82.690 inscrições e ~350.000 opções** (pico de 2024)
- [ ] `GET /fila` paginada responde em **< 300 ms** (p95) nesse volume
- [ ] Recálculo completo da fila de uma unidade em < 2 s
- [ ] Sem N+1: número de queries independe do tamanho da página

---

## Portão de saída da Trilha A
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm -F @creche/api run bench:fila
```
- [ ] A-01…A-14 concluídas ou explicitamente bloqueadas em 🟡, com o entorno entregue
- [ ] Cobertura ≥ 90 % em `packages/core-inscricao/src/{pontuacao,fila,prazo}.ts`
- [ ] `docs/regua-pontuacao/`, `docs/api/openapi.yaml` e `docs/dados/schema.md` atualizados
- [ ] Relatório lista o que ficou pendente de A-1, A-2, A-3
