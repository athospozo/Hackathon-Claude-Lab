# ADR 0007 — ETL grava NDJSON local em vez de Postgres (decisão de ambiente, não de arquitetura)

## Contexto

A stack fixada (`docs/execucao/README.md`) declara PostgreSQL 16 + PostGIS como banco do projeto, e S0-03
("ETL das bases para Postgres") pressupõe um servidor Postgres acessível para o `load` gravar. O ambiente de
desenvolvimento em que a S0 foi executada não tinha Postgres nem Docker funcional disponíveis (o Docker do
Windows não estava integrado ao WSL, e não havia `sudo` sem senha para instalar via `apt`). Diante disso, três
opções foram apresentadas ao humano responsável pelo projeto: usar um Postgres embarcado via WASM
(`pglite`), esperar por um Postgres externo configurado manualmente, ou gravar a saída do ETL em
JSON/NDJSON local. A opção escolhida foi a terceira.

## Decisão

O `load` de cada fonte (`etl/src/fontes/*.ts`) grava sua saída normalizada como NDJSON em `etl/out/`
(gitignorado — nunca commitado, por proibição explícita de S0-03), mais um resumo agregado em
`etl/out/<fonte>.summary.json`. O comando `verify` lê esses resumos e confere os números contra
`FATOS-DOS-DADOS.md`. Nenhuma linha de código do ETL grava em uma tabela Postgres hoje.

Isso é uma decisão de **ambiente de execução local**, não uma revisão da stack fixada: o alvo real de
produção continua sendo PostgreSQL 16 + PostGIS, e o próximo passo de infraestrutura — não coberto por esta
ADR — é substituir o par `abrirEscritaNdjson`/`escreverResumo` por um adaptador Drizzle real, assim que
houver um Postgres acessível (local via Docker, ou um servidor de desenvolvimento compartilhado).

## Alternativas descartadas

- **Postgres embarcado via `pglite` (WASM).** Seria mais fiel ao contrato de "escreve em Postgres de
  verdade" sem depender de infraestrutura externa, e ficou registrada como a opção tecnicamente preferível.
  Não foi a escolhida porque o humano responsável pelo projeto optou explicitamente pela alternativa mais
  simples (JSON/NDJSON) diante das três opções apresentadas.
- **Aguardar um Postgres externo configurado antes de continuar a S0.** Pausaria todo o trabalho de S0-03 em
  diante até alguém provisionar um servidor — descartada porque bloquearia as quatro trilhas sem necessidade:
  nenhuma das checagens de `verify` (contagens, somas, joins) depende de o dado estar em Postgres
  especificamente, só de estar carregado e consultável.

## Consequências

- `pnpm -F @creche/etl run load` e `run verify` funcionam sem nenhuma variável de ambiente de banco — mais
  simples para rodar localmente, mas **não** exercita nada específico de SQL, transação ou índice de
  Postgres/PostGIS.
- Quando as trilhas A/B/C/D precisarem de fato de tabelas relacionais (schema de `apps/api` via Drizzle, em
  A-01), elas não devem depender do formato de saída do ETL como se fosse a fonte de verdade definitiva —
  o schema de aplicação é migração própria, o ETL é só a ponte de ingestão.
- Se e quando um Postgres real ficar disponível, a troca é isolada ao módulo `etl/src/lib/saida.ts` e aos
  `carregar*` de cada fonte — a lógica de parsing (CSV/XLSX/shapefile) não muda, porque já está desacoplada
  do destino da escrita.
