# ADR 0001 — Monorepo pnpm + TypeScript

## Contexto

O projeto se divide em quatro trilhas (A, B, C, D) que rodam em paralelo depois da S0, mais um pacote de
contratos comum (`@creche/contracts`) e um de fixtures (`@creche/fixtures`) que as quatro consomem. Cada
trilha só pode editar seus próprios diretórios (regra do `docs/execucao/README.md`), mas todas precisam
importar os mesmos tipos e rodar contra as mesmas fixtures sem se esperar.

## Decisão

Um monorepo único, gerenciado por pnpm workspaces, com TypeScript `strict` em todos os pacotes:

```
packages/{contracts,fixtures,core-inscricao,core-probabilidade,geo,core-alocacao,core-metricas,autorizacao}/
apps/{api,worker,portal,dashboard,painel}/
etl/
```

- `pnpm-workspace.yaml` declara `packages/*`, `apps/*` e `etl` como membros do workspace.
- Cada pacote tem `package.json` próprio, com nome `@creche/<nome>`, e `tsconfig.json` que estende
  `tsconfig.base.json` (`strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`).
- `tsconfig.json` na raiz usa *project references* (`tsc -b`) para orquestrar o build/typecheck de todos os
  pacotes de uma vez, na ordem certa de dependência.
- Cada pacote tem seu próprio `vitest.config.ts` local (`include: ["src/**/*.test.ts"]`): sem isso,
  `pnpm -F <pacote> test` resolve o `vitest.config.ts` da raiz com glob relativo ao cwd errado e não acha
  nenhum teste — foi medido, não é uma preferência de estilo.
- Uma trilha depende do código de outra só através de pacotes do workspace (ex.: `packages/geo`,
  `packages/contracts`), nunca por caminho relativo cruzando `apps/`.

## Alternativas descartadas

- **Múltiplos repositórios (um por trilha).** Resolveria o isolamento de arquivos, mas o pedido do projeto é
  que as quatro trilhas produzam *um* sistema coeso, com o mesmo `Status do Processo` em todas as telas.
  Repositórios separados tornam o contrato compartilhado (`@creche/contracts`) um pacote publicado e
  versionado externamente — complexidade desnecessária no estágio atual, sem ganho real de isolamento (as
  trilhas já são isoladas por convenção de diretório, reforçável em CI).
- **npm/yarn workspaces em vez de pnpm.** pnpm foi escolhido pela stack fixada no `README.md` de execução;
  não há uma razão específica do projeto para revisitar essa escolha aqui.
- **Um `tsconfig.json` só, sem project references.** Mais simples de configurar, mas perde a checagem
  incremental por pacote e mistura os `include` de todas as trilhas num único `tsc` — mudança em uma trilha
  força recompilar a árvore inteira.

## Consequências

- Toda trilha nova (`packages/notificacao`, criado por C-05, por exemplo) precisa registrar sua entrada em
  `tsconfig.json` (`references`) e no `pnpm-workspace.yaml` (já coberto por `packages/*`) para entrar no
  `pnpm typecheck` da raiz.
- `pnpm install` na raiz resolve dependências para o workspace inteiro; uma trilha que precisa de uma
  biblioteca nova declara-a no `package.json` do seu próprio pacote (nunca na raiz, para não vazar
  dependência entre trilhas sem querer).
- O gate de CI (`pnpm lint && pnpm typecheck && pnpm test`) roda uma vez para o repositório inteiro — é o
  portão de saída de cada trilha e da própria S0.
