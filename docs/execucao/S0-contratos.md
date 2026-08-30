# S0 — Semana 0: contratos e fixtures

> **Bloqueia as três trilhas.** Executar por um único agente, em ordem, antes de qualquer tarefa A/B/C.
> Objetivo: depois de S0, os agentes A, B e C conseguem trabalhar **sem se falar**, cada um contra os tipos e
> fixtures definidos aqui.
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
├── packages/{contracts,fixtures,core-inscricao,core-probabilidade,geo}/
├── apps/{api,worker,portal,dashboard}/
├── etl/
└── docs/{adr,api,dados,privacidade}/
```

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
| **Bloqueia** | A-*, B-*, C-* |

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

`probabilidade.ts`
```ts
export const PedidoProbabilidade = z.object({
  ano: z.number().int(), unidadeId: UnidadeId, grupamento: Grupamento, horario: Horario,
  pontuacaoTotal: z.number().int(), somaMaximaDaRegua: z.number().int(),
  ordemOpcao: z.number().int().min(1).max(6),
  cepPreferencia: Cep.nullable(),
});
export const Probabilidade = z.object({
  p: z.number().min(0).max(1),
  ic80: z.tuple([z.number(), z.number()]),
  faixa: z.enum(['ALTA','MEDIA','BAIXA','INSUFICIENTE']),
  amostra: z.number().int().min(0),
  baseadoEm: z.enum(['HISTORICO','MISTO','CICLO_ATUAL','SEM_BASE']),
  distanciaKm: z.number().nullable(),      // null nas 20 unidades sem geo
  explicacao: z.string(),                  // texto para o cidadão, obrigatório
  calculadoEm: z.string().datetime(),
});
```

`eventos.ts`
```ts
export const EventoDominio = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('inscricao.criada'),    /* ... */ }),
  z.object({ tipo: z.literal('fila.reordenada'),     /* ... */ }),
  z.object({ tipo: z.literal('candidato.admitido'),  payload: z.object({
      inscricaoId: z.string(), unidadeId: UnidadeId,
      prazoMatriculaAte: z.string().datetime(), documentosExigidos: z.array(z.string()) }) }),
  z.object({ tipo: z.literal('matricula.efetivada'), /* ... */ }),
  z.object({ tipo: z.literal('prazo.expirado'),      /* ... */ }),
]);
```

**Aceite:**
```bash
pnpm -F @creche/contracts test
pnpm -F @creche/contracts typecheck
```
- [ ] Todo tipo exportado é `z.infer` de um schema — zero `interface` duplicando schema
- [ ] Teste: `Situacao` aceita os 8 valores e rejeita `'Cancelado na confirmação'` (com til)
- [ ] Teste: `UnidadeId` rejeita `'0101601'` (com zero à esquerda) e aceita `'101601'`
- [ ] Teste: cada schema tem ao menos um caso válido e um inválido
- [ ] `grep -rn "any" packages/contracts/src` não retorna nada

**Proibido:** colocar lógica de negócio aqui. Só forma de dado.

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

**Aceite:**
```bash
pnpm -F @creche/etl run load -- --fonte=queryC
pnpm -F @creche/etl run verify
```
- [ ] `verify` confere contra `FATOS-DOS-DADOS.md` e falha se divergir: 837.179 / 4.357.119 / 65 / 2.188 / 1.941 / 233 registros
- [ ] `verify` confere: 872 unidades distintas na QueryA, 852 com geo, 20 sem
- [ ] `verify` confere: soma da régua = 100 em 2024 e 2025, 465 em 2021–2023
- [ ] Carga da QueryB completa com uso de memória < 512 MB (medir com `--max-old-space-size=512`)

**Proibido:** commitar dado carregado. O `etl` gera; o git guarda só o código.

---

### S0-04 — Pacote `@creche/fixtures`

| | |
|---|---|
| **Depende de** | S0-03 |
| **Bloqueia** | A-*, B-*, C-* |

Amostra **determinística e versionada** para todos os testes das três trilhas. Sem ela, cada agente inventa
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
| `microareas.json` | as 233 microáreas com `cre` + `cod_territ` |
| `nascidos-vivos.json` | nascidos vivos por bairro, 2016–2026 |

**Aceite:**
```bash
pnpm -F @creche/fixtures run gerar && git diff --exit-code packages/fixtures/data
pnpm -F @creche/fixtures test
```
- [ ] Rodar `gerar` duas vezes produz bytes idênticos (determinismo)
- [ ] Todas as fixtures validam contra os schemas de `@creche/contracts`
- [ ] Suíte inteira do repositório roda em **< 30 s**
- [ ] Nenhum arquivo de fixture passa de 5 MB

**Proibido:** fixture com dado inventado à mão. Tudo sai das bases reais, por script.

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
- `docs/glossario.md` — CRE, microárea, grupamento, polo, designação, `prm_id`/`plm_id`/`ipl_id`, CDEI, EDI, CIEP
- `docs/decisoes-abertas.md` — a tabela 🟡 do `README.md`, com dono e prazo por linha
- `.github/pull_request_template.md` — checklist da Definition of Done

**Aceite:**
- [ ] Cada ADR tem: contexto, decisão, alternativas descartadas, consequências
- [ ] `docs/decisoes-abertas.md` lista as 7 decisões 🟡 com dono nomeado
- [ ] Template de PR bloqueia merge sem doc atualizada

---

## Portão de saída da S0

Só libere A, B e C quando **todos** passarem:

```bash
pnpm install && pnpm lint && pnpm typecheck && pnpm test
pnpm -F @creche/etl run verify
pnpm -F @creche/fixtures run gerar && git diff --exit-code packages/fixtures/data
```

- [ ] `@creche/contracts` publicado no workspace e importável pelas três trilhas
- [ ] `@creche/fixtures` determinístico
- [ ] `etl verify` bate com todos os números de `FATOS-DOS-DADOS.md`
- [ ] Suíte completa < 30 s
- [ ] `docs/decisoes-abertas.md` entregue ao humano com as 7 perguntas 🟡

**Ao terminar, reporte ao humano:** "S0 concluída. As 7 decisões abertas precisam de resposta antes de
A-05, A-08, A-12, B-06, B-11, C-05 e C-09. As trilhas A, B e C podem começar em paralelo agora."
