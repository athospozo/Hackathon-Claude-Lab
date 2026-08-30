# Trilha A — Inscrição e Classificação

> **Agente A.** Executar após o portão de saída da S0. Roda em paralelo com B e C, sem esperá-las.
> **Ler antes da primeira tarefa:** [`README.md`](README.md) e [`FATOS-DOS-DADOS.md`](FATOS-DOS-DADOS.md).

**Objetivo da trilha:** a inscrição funciona ponta a ponta e a fila sai ordenada corretamente, **mesmo se B,
C e D nunca ficarem prontas**. Onde A precisa das outras, usa um *fake* (A-02).

> **Fronteira com a Trilha D, em uma frase: A decide quem tem direito; D decide quem fica com qual vaga.**
> A é dona da inscrição, da régua, da pontuação, da ordenação da fila, do cálculo de prazo e da auditoria da
> fila. **Oferta de vagas, alocação, matrícula, recusa, desistência, remanejamento e as métricas de vaga são
> da Trilha D** (D-03 a D-08). A publica eventos; D consome. A **não** aloca ninguém.

### Propriedade de arquivos (só o agente A edita)
```
packages/core-inscricao/**
apps/api/src/inscricao/**   apps/api/src/fila/**
docs/regua-pontuacao/**     docs/adr/00[1-9]*-inscricao-*.md
```
Mudança em `packages/contracts/**` → commit separado `CONTRACT:` + aviso no relatório.

`calcularPrazo` (A-11) é exportado de `packages/core-inscricao` e **importado pela Trilha D**. É a única
dependência de código entre as duas trilhas — mantenha-a pura e estável.

### Níveis
| Nível | Tarefas | Entrega |
|---|---|---|
| **A0 — Esqueleto correto** | A-01 … A-07 | Fila ordenada corretamente pela régua vigente |
| **A1 — Campos novos** | A-08 … A-10, A-15 | Justificativa por opção, endereços, contatos, consentimento |
| **A2 — Fila viva** | A-11 … A-14 | Prazo de 3 dias, expiração, auditoria, carga |

---

## A0 — Esqueleto correto

### A-01 — Modelo de domínio e schema do banco
**Depende de:** S0-04 · **Bloqueia:** A-03…A-14

**Criar:** `packages/core-inscricao/src/dominio/*.ts`, `apps/api/src/db/schema.ts` (Drizzle)

Entidades: `Processo`, `Inscricao`, `OpcaoCreche`, `Crianca`, `Responsavel`, `Unidade`, `RespostaPergunta`,
`ReguaPontuacao`, `EventoFila` — e as quatro que os campos novos exigem: `EnderecoReferencia`,
`ContatoResponsavel`, `JanelaContato`, `JustificativaOpcao`.

Duas decisões de modelagem que precisam estar certas desde o primeiro dia, porque mudá-las depois custa
migração de dado de produção:

1. **`JustificativaOpcao` pertence à opção, não à inscrição.** A família justifica *cada* escolha: a 1ª
   opção pode ser perto de casa e a 3ª perto do trabalho. Um campo por inscrição perde exatamente a
   informação que o gestor precisa. Chave: `(inscricaoId, ordemOpcao)`.
2. **`EnderecoReferencia` é lista, não campo.** Residência, trabalho e outros pontos de referência convivem;
   é a lista inteira que alimenta o ranking de proximidade (B-10) e o casamento de vaga (D-06).

Restrições que **precisam existir no banco**, não só no código:
- `UNIQUE (processoId, inscricaoId, ordemOpcao)` — não existe duas 5ª opções
- `CHECK (ordemOpcao BETWEEN 1 AND 6)` — 6 é raro (11 linhas) mas real, ver §5.6
- `UNIQUE (inscricaoId, pergId)` em respostas
- `UNIQUE (inscricaoId, ordemOpcao)` em `justificativa_opcao` — uma justificativa por opção, e obrigatória
- `UNIQUE (inscricaoId, tipo)` em `endereco_referencia` para `RESIDENCIA` — só existe uma residência
- `unidadeId` sempre normalizado (sem zeros à esquerda)

**Aceite:**
```bash
pnpm -F @creche/api run db:migrate && pnpm -F @creche/api test schema
```
- [ ] Migração aplica e reverte limpo
- [ ] Teste: inserir duas opções com mesma ordem viola constraint
- [ ] Teste: `ordemOpcao = 7` é rejeitada; `= 6` é aceita
- [ ] Teste: opção sem justificativa não pode existir (constraint, não validação de aplicação)
- [ ] Teste: duas residências para a mesma inscrição violam constraint; dois endereços de trabalho, não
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
- `POST /inscricoes` — cria com até 6 opções, cada uma com justificativa (A-08)
- `GET /inscricoes/:id` — devolve pontuação e, por opção, posição na fila + probabilidade (via `PortaProbabilidade`)
- `GET /fila?unidade&grupamento&horario&ano` — paginada
- `GET /unidades-proximas?inscricaoId` — **lista ordenada** de creches próximas aos endereços declarados,
  com probabilidade e distância (via `PortaProbabilidade` / ranking de B-11). É a tela que o pedido descreve
  como "as creches mais próximas visíveis de forma fácil e ordenada"

**Aceite:**
```bash
pnpm -F @creche/api test inscricao
```
- [ ] Teste: `POST` com 7 opções → 400 com erro tipado
- [ ] Teste: `POST` sem justificativa em alguma opção → 400 (A-08)
- [ ] Teste: `GET /inscricoes/:id` funciona com `ProbabilidadeFake`, sem B implementada
- [ ] Teste: `GET /fila` de unidade inexistente → 404, não lista vazia
- [ ] Teste: `GET /unidades-proximas` devolve ordem **estável** e paginada, com `distanciaKm: null` tratado no fim
      da lista e marcado — nunca como distância 0
- [ ] Teste: `GET /unidades-proximas` funciona com um único endereço e com três, e a ordem muda de acordo
- [ ] Teste: toda resposta valida contra os schemas de `@creche/contracts`
- [ ] OpenAPI gerado dos schemas Zod em `docs/api/openapi.yaml`

---

## A1 — Campos novos

### A-08 — Justificativa por opção e endereços de referência 🟡 A-2
**Depende de:** A-01 · **Bloqueia:** B-10, D-06, D-10

Duas mudanças de forma, não só de campo. Leia a nota de modelagem em A-01 antes.

**(a) Uma justificativa para cada opção de vaga.** Chave `(inscricaoId, ordemOpcao)`, obrigatória.

```ts
export const MotivoJustificativa = z.enum([
  'RESIDENCIA',      // é perto de onde a criança mora
  'TRABALHO',        // é perto do trabalho do responsável
  'PERICULOSIDADE',  // o trajeto ou a região da alternativa é área de risco
  'APOIO_FAMILIAR', 'TRANSPORTE', 'IRMAO_NA_UNIDADE', 'SAUDE', 'OUTRO',
]);
export const JustificativaOpcao = z.object({
  ordemOpcao: z.number().int().min(1).max(6),
  motivo: MotivoJustificativa,
  enderecoReferenciaId: z.string().nullable(), // qual endereço sustenta o motivo
  texto: z.string().max(500).nullable(),       // obrigatório em OUTRO e PERICULOSIDADE
});
```

> 🟡 **A-2 — parcialmente resolvida.** `RESIDENCIA`, `TRABALHO` e `PERICULOSIDADE` estão **confirmadas pelo
> pedido**. Os outros cinco valores são proposta e precisam de validação da SME, junto com duas perguntas:
> o texto livre é obrigatório em mais algum motivo? A justificativa **pontua** ou é só informação?
> **Padrão provisório: não pontua.** Justificativa que vale ponto vira formulário preenchido estrategicamente,
> e a régua de prioridade é a de `03_QueryC`, não a nossa (premissa do projeto). Ela entra no **casamento de
> vaga** (D-06), que é outra coisa.

⚠️ **`PERICULOSIDADE` é dado sensível.** O texto livre pode narrar violência, ameaça ou tráfico. Ele nasce com
visibilidade restrita: categoria visível à unidade, texto só no nível SRE (🟡 D-4, D-09). Não replique esse
texto em log, em export nem em payload de unidade.

**(b) Endereços de referência, em lista** — é o que permite mostrar "as creches mais próximas" de forma
ordenada e útil, para uma família cuja vida acontece em dois pontos da cidade:

```ts
export const TipoEndereco = z.enum(['RESIDENCIA', 'TRABALHO', 'OUTRO']);
export const EnderecoReferencia = z.object({
  id: z.string(), tipo: TipoEndereco, cep: Cep, bairro: z.string().nullable(),
  rotulo: z.string().max(60).nullable(),   // "trabalho da mãe"
  usarNoRanking: z.boolean(),              // a família escolhe o que pesa na ordenação
});
```

O ranking de proximidade (B-10/B-11) recebe a **lista** e ordena pela **menor distância a qualquer endereço
com `usarNoRanking`**. Uma creche a 800 m do trabalho é ótima mesmo estando a 12 km de casa — e o sistema
antigo, com um CEP só, chamaria isso de opção ruim.

**Aceite:**
```bash
pnpm -F @creche/api test justificativa
pnpm -F @creche/api test enderecos
```
- [ ] Teste: opção sem justificativa → 400; as 5 opções com justificativas **diferentes** é caso válido
- [ ] Teste: `OUTRO` e `PERICULOSIDADE` sem texto → 400; os demais motivos aceitam texto nulo
- [ ] Teste: `enderecoReferenciaId` que não pertence à inscrição → 400
- [ ] Teste: motivo `TRABALHO` sem nenhum endereço de trabalho cadastrado → 400 com mensagem que explica o que fazer
- [ ] Teste: endereço de residência é obrigatório; trabalho e outros são opcionais e múltiplos
- [ ] Teste: dois endereços de trabalho são aceitos; duas residências, não
- [ ] Teste: `usarNoRanking: false` em todos os endereços → ranking cai para a residência, e o sistema avisa
- [ ] Teste: enum novo de motivo entra por migração, sem mudar código de validação
- [ ] Teste: a justificativa **não** altera `Pontuacao` em nenhuma hipótese — property sobre A-04
- [ ] Teste: texto de `PERICULOSIDADE` não aparece em log nem em resposta de API sem escopo SRE
- [ ] Contrato de agregação exposto para C-11 (mapa de justificativa) e para D-06 (casamento)

---

### A-09 — Contatos, contato adicional e janelas de atendimento
**Depende de:** A-01 · **Bloqueia:** C-08, C-14, D-10, D-11

O problema que este campo resolve é concreto e recorrente: **o responsável troca de telefone e de e-mail**, e
a rede perde a família justamente na hora da convocação — que é onde 38,2 % das vagas morrem (§4).

```ts
export const ContatoResponsavel = z.object({
  tipo: z.enum(['PRINCIPAL', 'ADICIONAL', 'EMERGENCIA']),
  nome: z.string().nullable(),          // obrigatório em ADICIONAL e EMERGENCIA
  parentesco: z.string().nullable(),    // idem
  telefone: TelefoneE164,
  email: z.string().email().nullable(),
  aceitaWhatsapp: z.boolean(),
  verificadoEm: z.string().datetime().nullable(),
});
export const JanelaContato = z.object({
  diaSemana: z.number().int().min(0).max(6),  // 0 = domingo
  horaInicio: z.string().regex(/^\d{2}:\d{2}$/),
  horaFim: z.string().regex(/^\d{2}:\d{2}$/),
});
// + canalPreferido: 'WHATSAPP' | 'LIGACAO' | 'EMAIL' | 'SMS'
```

Ao menos **um** contato `ADICIONAL` ou `EMERGENCIA` é exigido, e ele existe para um uso específico: quando o
número principal falha (`failed` no webhook de C-08), é para ele que a rede liga. `verificadoEm` é o carimbo
que D-10 usa para marcar "possivelmente desatualizado" e C-14 atualiza no autoatendimento.

**Janelas e canal preferencial** respondem ao pedido de dia e horário para a escola entrar em contato. Elas
não são decorativas: alimentam a fila de ligação de C-08, o `proximaTentativaEm` de D-11 e o destaque
"está na janela agora" no raio-X (D-10).

**Aceite:**
```bash
pnpm -F @creche/api test contato
```
- [ ] Teste: telefone fora de E.164 → 400; `+5521987654321` aceito
- [ ] Teste: inscrição sem nenhum contato `ADICIONAL`/`EMERGENCIA` → 400
- [ ] Teste: contato `EMERGENCIA` sem nome ou sem parentesco → 400
- [ ] Teste: contato adicional com o **mesmo** telefone do principal → 400 (não é contato de reserva)
- [ ] Teste: janela com `horaInicio >= horaFim` → 400
- [ ] Teste: janelas sobrepostas no mesmo dia são mescladas, não duplicadas
- [ ] Teste: janela que cruza a meia-noite é rejeitada com mensagem clara, ou modelada como duas janelas — decida e teste
- [ ] Teste: `estaEmJanelaDeContato(agora, janelas)` é **pura**, recebe o relógio por parâmetro e usa `America/Sao_Paulo`
- [ ] Teste: `proximaJanela(agora, janelas)` devolve o próximo horário útil de contato, inclusive virando a semana
- [ ] Teste: inscrição **sem** janela declarada devolve "sem preferência", não uma janela padrão inventada
- [ ] Teste: telefone e e-mail aparecem **mascarados** em log (`+55219****4321`)
- [ ] Teste: alterar contato preserva o valor anterior no histórico (auditoria) — nunca sobrescreve em silêncio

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

### A-15 — Publicação de eventos para a seleção e matrícula
**Depende de:** A-05, A-04 · **Bloqueia:** D-02

O canal pelo qual a inscrição "se comunica com o sistema unificado de seleção e matrícula". Uma regra e
nenhuma exceção: **evento e read model, nunca acesso ao banco do outro lado.**

Padrão **outbox transacional**: o evento é gravado na mesma transação que muda o estado, e um publisher o
entrega. Sem isso, existe o caso em que a fila reordenou e ninguém soube — e o painel do gestor mostra fila
velha sem nenhum erro aparente.

Eventos publicados por A: `inscricao.criada` · `pontuacao.calculada` · `fila.reordenada` · `prazo.expirado`.
Todos com `seq` monotônico por agregado, para que D descarte reentrega e chegada fora de ordem (D-02).

Read model exposto por A (consumido por D e C): `ItemFila { inscricaoId, unidadeId, grupamento, horario,
posicao, pontuacaoTotal, somaMaximaDaRegua, chavesDesempate, dataInscricao }` — **sem os itens da pontuação**,
que são dado sensível e só saem por endpoint com escopo próprio (D-09).

**Aceite:**
```bash
pnpm -F @creche/api test outbox
```
- [ ] Teste: evento e mudança de estado são atômicos — falha na publicação **não** perde o evento
- [ ] Teste: `seq` é monotônico por agregado, sem lacuna e sem repetição, inclusive sob escrita concorrente
- [ ] Teste: publisher entrega ao menos uma vez e o consumidor deduplica (par com D-02)
- [ ] Teste: nenhum evento carrega telefone, CEP, nome ou item de pontuação — verificado no JSON serializado
- [ ] Teste: o read model `ItemFila` valida contra `@creche/contracts` e não expõe itens da régua
- [ ] Teste: reordenação de fila de uma unidade gera **um** evento agregado, não um por candidato (10.000 eventos por reordenação derrubam a fila de mensagens)

**Proibido:** expor conexão de banco, view ou schema de A para a Trilha D consumir por SQL.

---

## A2 — Fila viva e prazos

### A-11 — Cálculo de prazo (função pura compartilhada) 🟡 C-2
**Depende de:** A-05, A-10 · **Bloqueia:** C-09, D-07, D-08

A **convocação** é da Trilha D (é decisão sobre vaga). O **cálculo do prazo** é de A e vive aqui, exportado,
porque três lugares diferentes têm de chegar exatamente à mesma data: a mensagem de WhatsApp (C-09), o portal
(C-10) e o raio-X que a secretária lê no balcão (D-10). Uma segunda implementação = três datas diferentes.

```ts
export function calcularPrazo(
  inicio: Date, dias: number, politica: 'CORRIDOS' | 'UTEIS', feriados: ReadonlyArray<string>,
): Date;   // puro: relógio e calendário entram por parâmetro
```

> 🟡 3 dias **corridos ou úteis**? Padrão provisório `CORRIDOS`, marcado como tal. Não decida sozinho.

**Aceite:**
```bash
pnpm -F @creche/core-inscricao test prazo
```
- [ ] Teste: prazo cruzando **virada de mês**, **virada de ano**, **29/fev** e **feriado municipal**
- [ ] Teste: cálculo em `America/Sao_Paulo`, não em UTC — inclusive para admissão às 23h
- [ ] Teste: política `UTEIS` pula sábado, domingo e feriado do calendário configurável
- [ ] Teste: o prazo devolvido é o mesmo que o servidor da creche informaria no balcão (caso tabelado)
- [ ] Teste: a função é pura — mesma entrada, mesma saída, sem `Date.now()` interno
- [ ] Teste: importável por `@creche/core-alocacao` sem arrastar nenhuma dependência de I/O de A

**Proibido:** emitir `candidato.admitido` daqui. Quem admite é D-07, que chama esta função.

---

### A-12 — Expiração de prazo e evento `prazo.expirado`
**Depende de:** A-11, A-02

A owns o relógio da fila: detecta o prazo vencido e **avisa**. Quem devolve a vaga ao pool e aloca o próximo é
D-08 — e o overbooking (🟡 A-3, `fatorConvocacao`) mora em D-07, junto com a oferta de vagas.

Job: prazo vencido → publica `prazo.expirado` → a opção volta a `CLASSIFICADA` **com a posição original
preservada** (D-01) → D-08 recicla a vaga.

**Aceite:**
```bash
pnpm -F @creche/core-inscricao test expiracao
```
- [ ] Teste: prazo expirado publica `prazo.expirado` **exatamente uma vez** — rodar o job 3× produz 1 evento
- [ ] Teste: matrícula efetivada no último segundo do prazo **não** gera expiração (teste de borda no segundo)
- [ ] Teste: a posição original na fila é preservada ao voltar para `CLASSIFICADA`
- [ ] Teste: expiração em massa (10.000 prazos no mesmo minuto) não perde nem duplica evento
- [ ] Teste: o evento não carrega PII — só ids e timestamps

**Proibido:** liberar vaga, alocar candidato ou calcular ociosidade aqui. Isso é `packages/core-alocacao` e
`packages/core-metricas` (D-04, D-08). A métrica `vagas_ociosas_por_unidade` tem **uma** definição, e é a de
D-04 — não crie uma segunda versão nesta trilha.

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
- [ ] A-01…A-15 concluídas ou explicitamente bloqueadas em 🟡, com o entorno entregue
- [ ] Cobertura ≥ 90 % em `packages/core-inscricao/src/{pontuacao,fila,prazo}.ts`
- [ ] `docs/regua-pontuacao/`, `docs/api/openapi.yaml` e `docs/dados/schema.md` atualizados
- [ ] Nenhuma métrica de vaga, alocação ou matrícula implementada nesta trilha (é D-04/D-07)
- [ ] `calcularPrazo` exportado, puro e consumível pela Trilha D
- [ ] Relatório lista o que ficou pendente de A-1, A-2 (parcial) e A-3
