# S0 — Semana 0: contratos e fixtures

> **Bloqueia as quatro trilhas.** Executar por um único agente, em ordem, antes de qualquer tarefa A/B/C/D.
> Objetivo: depois de S0, os agentes A, B, C e D conseguem trabalhar **sem se falar**, cada um contra os tipos
> e fixtures definidos aqui.
>
> **Ler antes de começar:** [`README.md`](README.md) inteiro e [`FATOS-DOS-DADOS.md`](FATOS-DOS-DADOS.md) inteiro.

---

### S0-01 — Esqueleto do monorepo

| | |
|---|---|
| **Depende de** | — |
| **Bloqueia** | tudo |

**Criar:**
```
creche/
├── package.json               # pnpm workspaces, scripts lint/typecheck/test/e2e
├── pnpm-workspace.yaml
├── tsconfig.base.json         # strict: true, noUncheckedIndexedAccess: true
├── vitest.config.ts
├── .github/workflows/ci.yml   # lint → typecheck → test
├── packages/{contracts,fixtures,core-inscricao,core-probabilidade,geo,core-alocacao,core-metricas,autorizacao}/
├── apps/{api,worker,portal,dashboard,painel}/
├── etl/
└── docs/{adr,api,dados,privacidade}/
```

`apps/painel/` é **um** app com dois perfis de acesso (SRE/CRE e unidade), não dois apps. A razão é dura: o
Status do Processo tem de ser idêntico nas duas visões, e duas bases de código produzem duas verdades.

Cada `packages/*` e `apps/*` nasce com `package.json`, `tsconfig.json` estendendo o base, e um `index.ts`
exportando vazio.

**Aceite:**
```bash
pnpm install && pnpm typecheck && pnpm test
```
- [ ] Comando acima verde (testes: zero, mas a suíte roda)
- [ ] `tsconfig.base.json` tem `"strict": true` e `"noUncheckedIndexedAccess": true`
- [ ] CI roda os três passos em push

**Proibido:** adicionar dependência fora da stack fixada no `README.md`.

---

### S0-02 — Pacote `@creche/contracts`

| | |
|---|---|
| **Depende de** | S0-01 |
| **Bloqueia** | A-*, B-*, C-*, D-* |

Este é **o** artefato que permite paralelismo. Defina tudo com Zod e derive os tipos — nunca escreva o tipo
e o schema separados.

**Criar `packages/contracts/src/`:**

`dominio.ts`
```ts
export const Grupamento = z.enum(['BERCARIO', 'MATERNAL_I', 'MATERNAL_II']);
export const Horario    = z.enum(['INTEGRAL', 'PARCIAL']);
export const Situacao   = z.enum([
  'ATIVO','SELECIONADO','SELECIONADO_DA_LISTA','LISTA_DE_ESPERA',
  'CONFIRMADO','CANCELADO','CANCELADO_PELO_SISTEMA','CANCELADO_NA_CONFIRMACAO',
]);
export const UnidadeId = z.string().regex(/^[1-9]\d{3,6}$/); // normalizado, sem zeros à esquerda
export const Cep       = z.string().regex(/^\d{8}$/);
export const TelefoneE164 = z.string().regex(/^\+55\d{10,11}$/);
```

> Os enums são a forma **canônica interna**. O ETL traduz os valores crus (`"Maternal II "`,
> `Cancelado na confirmacao`) para eles. Ver `FATOS-DOS-DADOS.md` §5.2 e §4.

`pontuacao.ts`
```ts
export const ItemPontuado = z.object({
  pergId: z.number().int(), pontos: z.number().int().min(0),
  respondido: z.boolean(),          // false = sem resposta registrada (2,4% dos casos)
  resposta: z.enum(['SIM','NAO']).nullable(),
  ehDesempate: z.boolean(),
});
export const Pontuacao = z.object({
  total: z.number().int().min(0),
  versaoRegua: z.string(),          // ex.: "2025" / prm_id 195
  somaMaximaDaRegua: z.number().int(),  // 100 em 2024-25, 465 em 2021-23
  itens: z.array(ItemPontuado),
  chavesDesempate: z.array(z.union([z.boolean(), z.number(), z.string()])),
});
```

`inscricao.ts` — **os campos novos pedidos**, e a forma deles é o que importa
```ts
export const TipoEndereco = z.enum(['RESIDENCIA', 'TRABALHO', 'OUTRO']);
export const EnderecoReferencia = z.object({
  id: z.string(), tipo: TipoEndereco, cep: Cep, bairro: z.string().nullable(),
  rotulo: z.string().max(60).nullable(), usarNoRanking: z.boolean(),
});

export const MotivoJustificativa = z.enum([
  'RESIDENCIA', 'TRABALHO', 'PERICULOSIDADE',        // confirmados pelo pedido
  'APOIO_FAMILIAR', 'TRANSPORTE', 'IRMAO_NA_UNIDADE', 'SAUDE', 'OUTRO',  // 🟡 A-2
]);
export const JustificativaOpcao = z.object({          // UMA POR OPÇÃO, não por inscrição
  ordemOpcao: z.number().int().min(1).max(6),
  motivo: MotivoJustificativa,
  enderecoReferenciaId: z.string().nullable(),
  texto: z.string().max(500).nullable(),              // sensível quando motivo = PERICULOSIDADE
});

export const ContatoResponsavel = z.object({
  tipo: z.enum(['PRINCIPAL', 'ADICIONAL', 'EMERGENCIA']),
  nome: z.string().nullable(), parentesco: z.string().nullable(),
  telefone: TelefoneE164, email: z.string().email().nullable(),
  aceitaWhatsapp: z.boolean(), verificadoEm: z.string().datetime().nullable(),
});
export const JanelaContato = z.object({
  diaSemana: z.number().int().min(0).max(6),
  horaInicio: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  horaFim:    z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
});
export const CanalContato = z.enum(['WHATSAPP', 'LIGACAO', 'PRESENCIAL', 'EMAIL', 'SMS']);
```

> **Três decisões de forma que valem mais que qualquer implementação depois:** justificativa é **por opção**;
> endereço é **lista**; contato é **lista com tipo**. Cardinalidade errada aqui vira migração de dado de
> produção com criança na fila. Ver a nota de modelagem em `trilha-A.md` A-01.

`probabilidade.ts`
```ts
export const PedidoProbabilidade = z.object({
  ano: z.number().int(), unidadeId: UnidadeId, grupamento: Grupamento, horario: Horario,
  pontuacaoTotal: z.number().int(), somaMaximaDaRegua: z.number().int(),
  ordemOpcao: z.number().int().min(1).max(6),
  enderecos: z.array(EnderecoReferencia),   // lista, não CEP único — A-08/B-06
});
export const Probabilidade = z.object({
  p: z.number().min(0).max(1),
  ic80: z.tuple([z.number(), z.number()]),
  faixa: z.enum(['ALTA','MEDIA','BAIXA','INSUFICIENTE']),
  amostra: z.number().int().min(0),
  baseadoEm: z.enum(['HISTORICO','MISTO','CICLO_ATUAL','SEM_BASE']),
  distanciaKm: z.number().nullable(),      // null nas 20 unidades sem geo
  enderecoMaisProximoId: z.string().nullable(),  // de qual endereço declarado — B-10
  explicacao: z.string(),                  // texto para o cidadão, obrigatório
  calculadoEm: z.string().datetime(),
});
```

`selecao.ts` — o contexto de seleção e matrícula (Trilha D)
```ts
export const EstadoOpcao = z.enum([
  'CLASSIFICADA', 'ALOCADA_AGUARDANDO_RESPONSAVEL', 'MATRICULADA',
  'RECUSADA_PELO_RESPONSAVEL', 'PRAZO_EXPIRADO', 'REMANEJADA',
  'PRETERIDA', 'ENCERRADA_SEM_VAGA',
]);
export const EstadoInscricao = z.enum(['ATIVA', 'MATRICULADA', 'DESISTENCIA', 'ENCERRADA_SEM_VAGA']);

// as 6 estatísticas pedidas — definição canônica computada em packages/core-metricas (D-04)
export const StatusDoProcesso = z.object({
  escopo: z.object({ tipo: z.enum(['UNIDADE','MICROAREA','CRE','MUNICIPIO']), id: z.string() }),
  ciclo: z.string(),
  vagasTotais: z.number().int().min(0),
  vagasReservadas: z.number().int().min(0),
  matriculados: z.number().int().min(0),
  alocadosAguardandoResponsavel: z.number().int().min(0),
  vagasOciosas: z.number().int().min(0),          // nunca negativo — ver sobrealocacao
  sobrealocacao: z.number().int().min(0),
  recusas: z.number().int().min(0),               // da vaga em questão
  desistencias: z.number().int().min(0),          // do processo inteiro
  naoSomavel: z.array(z.string()),                // métricas que não podem ser somadas entre escopos
  interpretacaoValidada: z.boolean(),             // 🟡 D-5: carimbo de "proxy não validado"
  calculadoEm: z.string().datetime(),
});

export const ScoreCasamento = z.object({
  total: z.number(),
  componentes: z.object({ ordem: z.number(), proximidade: z.number(),
                          justificativa: z.number(), ociosidade: z.number() }),
  pesosUsados: z.record(z.string(), z.number()),
  versaoScore: z.string(),
});

export const Perfil = z.enum(['SME_ADMIN','SRE_GESTOR','SRE_TECNICO','UNIDADE_GESTOR','UNIDADE_SECRETARIA']);
export const Escopo = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('MUNICIPIO') }),
  z.object({ tipo: z.literal('CRE'), cre: z.number().int().min(1).max(11) }),   // 11 CREs, §6
  z.object({ tipo: z.literal('UNIDADE'), unidadeId: UnidadeId }),
]);

export const DesfechoContato = z.enum([
  'FALOU_COM_RESPONSAVEL','FALOU_COM_TERCEIRO','NAO_ATENDEU','NUMERO_INVALIDO',
  'MENSAGEM_ENTREGUE','MENSAGEM_LIDA','COMPARECEU','PROMETEU_COMPARECER','SEM_SUCESSO_OUTRO',
]);
export const RegistroContato = z.object({
  inscricaoId: z.string(), unidadeId: UnidadeId.nullable(),
  quando: z.string().datetime(), canal: CanalContato,
  direcao: z.enum(['SAIDA','ENTRADA']),
  autor: z.object({ tipo: z.enum(['SISTEMA','UNIDADE','SRE']), id: z.string() }),
  desfecho: DesfechoContato,
  observacao: z.string().max(500).nullable(),      // OPCIONAL — obrigatório mata o histórico (D-11)
  proximoPasso: z.string().max(200).nullable(),
  proximaTentativaEm: z.string().datetime().nullable(),
});
```

`eventos.ts`
```ts
const Envelope = { agregadoId: z.string(), seq: z.number().int().min(0), em: z.string().datetime() };

export const EventoDominio = z.discriminatedUnion('tipo', [
  // A → D, C
  z.object({ tipo: z.literal('inscricao.criada'),    /* ... */ }),
  z.object({ tipo: z.literal('pontuacao.calculada'), /* ... */ }),
  z.object({ tipo: z.literal('fila.reordenada'),     /* ... */ }),  // agregado por unidade, não por candidato
  z.object({ tipo: z.literal('prazo.expirado'),      /* ... */ }),
  // D → C, A
  z.object({ tipo: z.literal('candidato.admitido'),  payload: z.object({
      inscricaoId: z.string(), unidadeId: UnidadeId, planoId: z.string(),
      prazoMatriculaAte: z.string().datetime(), documentosExigidos: z.array(z.string()) }) }),
  z.object({ tipo: z.literal('matricula.efetivada'),      /* ... */ }),
  z.object({ tipo: z.literal('vaga.recusada'),            /* ... */ }),  // da vaga
  z.object({ tipo: z.literal('desistencia.registrada'),   /* ... */ }),  // do processo
  z.object({ tipo: z.literal('vaga.liberada'),            /* ... */ }),
  z.object({ tipo: z.literal('oferta.alterada'),          /* ... */ }),
  z.object({ tipo: z.literal('remanejamento.aplicado'),   /* ... */ }),
  z.object({ tipo: z.literal('oferta.fora.das.opcoes'),   /* ... */ }),  // 🟡 D-2: convite, não alocação
  // C → D
  z.object({ tipo: z.literal('contato.registrado'),       /* ... */ }),
]);
```
Todo evento carrega o `Envelope` — `seq` monotônico por agregado é o que permite ao consumidor descartar
reentrega e chegada fora de ordem (A-15, D-02).

**Aceite:**
```bash
pnpm -F @creche/contracts test
pnpm -F @creche/contracts typecheck
```
- [ ] Todo tipo exportado é `z.infer` de um schema — zero `interface` duplicando schema
- [ ] Teste: `Situacao` aceita os 8 valores e rejeita `'Cancelado na confirmação'` (com til)
- [ ] Teste: `UnidadeId` rejeita `'0101601'` (com zero à esquerda) e aceita `'101601'`
- [ ] Teste: `JustificativaOpcao` com `motivo: 'OUTRO'` ou `'PERICULOSIDADE'` e `texto: null` é **inválido**
- [ ] Teste: `Escopo` com `cre: 12` é inválido (existem 11, §6); `cre: 11` é válido
- [ ] Teste: `JanelaContato` rejeita `'25:00'` e `'9:00'`, aceita `'09:00'`
- [ ] Teste: `StatusDoProcesso` rejeita `vagasOciosas` negativo — sobrealocação tem campo próprio
- [ ] Teste: `RegistroContato` aceita `observacao: null` (campo opcional é requisito de produto, D-11)
- [ ] Teste: cada schema tem ao menos um caso válido e um inválido
- [ ] `grep -rn "any" packages/contracts/src` não retorna nada

**Proibido:** colocar lógica de negócio aqui. Só forma de dado. Em especial: **não** implemente aqui o cálculo
das 6 métricas nem o score — isso é D-04 e D-06.

---

### S0-03 — ETL das bases para Postgres

| | |
|---|---|
| **Depende de** | S0-02 |
| **Bloqueia** | S0-04 |

**Criar `etl/src/`** com um carregador por fonte. Node/TS: `zlib.createGunzip()` + `csv-parse` em stream
(nunca `readFileSync`), e `exceljs` para XLSX.

**Regras obrigatórias de parsing** (cada uma tem teste em S0-04):

| Fonte | Regra |
|---|---|
| Todas | `NULL` (string) → `null` |
| `01_QueryA` | `grupamento` → `.trim()` antes de mapear o enum |
| `01_QueryA` | `unidade` → normalizar via `normalizarCodigoUnidade` (S0-02/geo) |
| `01_QueryA` | `situacao` → enum; `Cancelado na confirmacao` sem acento |
| `01_QueryA` | `CEP` de 4 chars é a string `NULL`, não um CEP curto |
| `02_QueryB` | ler em stream; nunca materializar 4,3 M linhas |
| `04_Unidades` | `header: false`, 9 posições fixas |
| XLSX geo | parser que respeita referência de célula; célula vazia **não** desloca coluna |
| `OferecimentosEvagas/*.xlsx` | oferta de vagas por ano — públicas (`totalalunoscreche20XX`) e conveniadas (`Parceiras20XX`), unificadas em uma tabela com `fonte`. É o **denominador** de vaga ociosa (D-03) |
| Shapefile | dissolver polígonos por `(cre, cod_territ)` antes de qualquer join — `7.28` tem 2 polígonos (§5.5) |

**Aceite:**
```bash
pnpm -F @creche/etl run load -- --fonte=queryC
pnpm -F @creche/etl run verify
```
- [ ] `verify` confere contra `FATOS-DOS-DADOS.md` e falha se divergir: 837.179 / 4.357.119 / 65 / 2.188 / 1.941 / 233 registros
- [ ] `verify` confere: 872 unidades distintas na QueryA, 852 com geo, 20 sem
- [ ] `verify` confere: soma da régua = 100 em 2024 e 2025, 465 em 2021–2023
- [ ] `verify` confere: **11 CREs** e **232 pares `(cre, cod_territ)` distintos** em 233 polígonos (§5.5)
- [ ] `verify` confere: a oferta de vagas carrega para os 5 anos e toda unidade com oferta tem `unidadeId` normalizado
- [ ] Carga da QueryB completa com uso de memória < 512 MB (medir com `--max-old-space-size=512`)

**Proibido:** commitar dado carregado. O `etl` gera; o git guarda só o código.

---

### S0-04 — Pacote `@creche/fixtures`

| | |
|---|---|
| **Depende de** | S0-03 |
| **Bloqueia** | A-*, B-*, C-*, D-* |

Amostra **determinística e versionada** para todos os testes das quatro trilhas. Sem ela, cada agente inventa
a sua e os testes divergem.

**Gerar via `pnpm -F @creche/fixtures run gerar` (script reproduzível, seed fixa `20260830`):**

| Fixture | Conteúdo |
|---|---|
| `regua-completa.json` | as 65 linhas da QueryC, todos os anos — **íntegra, não amostra** |
| `inscricoes-2025.json` | 500 inscrições de 2025 com todas as opções e todas as respostas |
| `inscricoes-2024.json` | 500 inscrições de 2024 (para validação temporal de B-09) |
| `unidades-com-geo.json` | 30 unidades com lat/long, cobrindo os 4 tipos principais |
| `unidades-sem-geo.json` | **as 20 unidades sem geo, lista exata de `FATOS-DOS-DADOS.md` §5.1** |
| `casos-limite.json` | inscrição sem nenhuma resposta · `opcao = 6` · CEP nulo · bairro nulo · `"Maternal II "` cru · unidade de 5 e de 7 dígitos |
| `microareas.json` | as 233 microáreas com `cre` + `cod_territ`, **incluindo os 2 polígonos de `7.28`** (§5.5) |
| `nascidos-vivos.json` | nascidos vivos por bairro, 2016–2026 |
| `oferta-vagas.json` | oferta por unidade/grupamento/horário, de `OferecimentosEvagas/` (denominador de D-03) |
| `fila-classificada.json` | read model `ItemFila` de 30 unidades — alimenta o `FilaFake` de D-02 |
| `campos-novos.json` | justificativas por opção (as 3 confirmadas + `OUTRO`), 1–3 endereços por inscrição, contato de emergência, janelas de contato |
| `casos-limite-selecao.json` | recusa com "quero continuar" · recusa com "não quero" (desistência) · prazo expirado · sobrealocação · unidade com oferta e fila zero · unidade com fila e sem oferta · candidato sem janela de contato |

As duas últimas são o que permite às trilhas A, C e D testarem os campos novos e a máquina de estados sem
esperar as outras. Os endereços e contatos das fixtures são **sintéticos plausíveis** — as bases anonimizadas
não têm telefone nem endereço completo (só bairro e CEP). Isso é a única exceção à regra "nada inventado à
mão", e ela é explícita: gerada por script com seed fixa, marcada como sintética em cada registro, e nunca
usada para produzir indicador.

**Aceite:**
```bash
pnpm -F @creche/fixtures run gerar && git diff --exit-code packages/fixtures/data
pnpm -F @creche/fixtures test
```
- [ ] Rodar `gerar` duas vezes produz bytes idênticos (determinismo)
- [ ] Todas as fixtures validam contra os schemas de `@creche/contracts`
- [ ] Todo registro sintético tem `sintetico: true` — nenhum teste de indicador o consome
- [ ] `casos-limite-selecao.json` cobre os 7 casos listados, verificado por teste que conta os casos
- [ ] Suíte inteira do repositório roda em **< 30 s**
- [ ] Nenhum arquivo de fixture passa de 5 MB

**Proibido:** fixture com dado inventado à mão fora da exceção declarada acima. Todo o resto sai das bases
reais, por script.

---

### S0-05 — Documentação inicial e ADRs

| | |
|---|---|
| **Depende de** | S0-01 |
| **Bloqueia** | — (mas é entregável de S0) |

**Criar:**
- `docs/adr/0001-monorepo-pnpm-typescript.md`
- `docs/adr/0002-regua-de-pontuacao-como-dado-versionado.md` — a régua vive em tabela, não em código
- `docs/adr/0003-baseline-estatistico-antes-de-ml.md` — com o critério de B-09
- `docs/adr/0004-inscricao-e-selecao-como-contextos-separados.md` — por que evento e read model, e não
  banco compartilhado, entre a inscrição (A) e a seleção/matrícula (D)
- `docs/adr/0005-prioridade-lexicografica-e-score-de-casamento.md` — **a ADR mais importante do projeto**:
  por que a ociosidade nunca reordena prioridade, e por que alocação gulosa explicável em vez de
  emparelhamento estável (Gale-Shapley) ótimo. Registrar a alternativa descartada com honestidade
- `docs/adr/0006-minimizacao-por-perfil-de-acesso.md` — por que a unidade não vê os itens da pontuação
- `docs/glossario.md` — **SRE = CRE** (o pedido diz SRE, o dado diz CRE, são o mesmo nível; 11 no município),
  microárea, grupamento, polo, designação, `prm_id`/`plm_id`/`ipl_id`, CDEI, EDI, CIEP, remanejamento,
  vaga ociosa, recusa vs. desistência
- `docs/decisoes-abertas.md` — a tabela 🟡 do `README.md`, com dono e prazo por linha
- `docs/papeis-e-acessos.md` — esqueleto da matriz perfil × campo × operação (preenchida em D-09)
- `.github/pull_request_template.md` — checklist da Definition of Done

**Aceite:**
- [ ] Cada ADR tem: contexto, decisão, alternativas descartadas, consequências
- [ ] `docs/decisoes-abertas.md` lista as **13 decisões 🟡** com dono nomeado e prazo
- [ ] `docs/glossario.md` deixa explícito que **recusa é da vaga e desistência é do processo** — a distinção
      que mais estraga painel de gestão quando alguém a esquece
- [ ] Template de PR bloqueia merge sem doc atualizada

---

## Portão de saída da S0

Só libere A, B, C e D quando **todos** passarem:

```bash
pnpm install && pnpm lint && pnpm typecheck && pnpm test
pnpm -F @creche/etl run verify
pnpm -F @creche/fixtures run gerar && git diff --exit-code packages/fixtures/data
```

- [ ] `@creche/contracts` publicado no workspace e importável pelas quatro trilhas
- [ ] `@creche/fixtures` determinístico
- [ ] `etl verify` bate com todos os números de `FATOS-DOS-DADOS.md`
- [ ] Suíte completa < 30 s
- [ ] `docs/decisoes-abertas.md` entregue ao humano com as 13 perguntas 🟡

**Ao terminar, reporte ao humano:** "S0 concluída. As 13 decisões abertas precisam de resposta antes de
A-05, A-08, A-11, B-06, B-11, C-05, C-09, D-01, D-05, D-06, D-07, D-09 e D-14. **D-4 (a unidade pode ver os
itens sensíveis da pontuação?) e D-5 (semântica oficial de `situacao`) são as mais urgentes** — a primeira
define o payload de todas as telas de unidade e envolve o jurídico; a segunda define todo número histórico de
painel. As trilhas A, B, C e D podem começar em paralelo agora."
