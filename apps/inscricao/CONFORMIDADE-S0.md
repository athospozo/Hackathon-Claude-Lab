# Parecer de conformidade — formulário de inscrição × direção S0

> Avaliação do protótipo `apps/inscricao` (antes `apps/painel`) contra os
> entregáveis da Semana 0 (S0-02 contratos, S0-03 ETL, S0-04 fixtures, S0-05
> ADRs) e `docs/execucao/trilha-A.md`. Primeira versão: 30/08/2026. Atualizada
> após o alinhamento de 30/08/2026 (itens 1-3 executados) e após a leitura de
> `trilha-C.md`/`trilha-D.md`, que revelou a colisão de diretório do item 4
> (movido de `apps/painel` para `apps/inscricao` antes de a Trilha D começar).

## ✅ Conforme

| Direção | Situação no painel |
|---|---|
| **Cardinalidades da S0-02** (justificativa por opção; endereço em lista; contato com tipo) | Respeitadas desde a v1; agora também **validadas contra o contrato** em `contratos.test.ts` |
| `MotivoJustificativa` (8 valores, 🟡 A-2) | Enum idêntico ao contrato, 🟡 anotado |
| Texto obrigatório em `OUTRO`/`PERICULOSIDADE` | Validado em `validarInscricao.ts` **e** pelo `.refine` do próprio contrato (dupla checagem na fronteira) |
| `JanelaContato` | Mesma regex do contrato; forma idêntica, sem conversão necessária |
| **ADR 0002/0004/0006** | Régua como dado; inscrição não aloca; unidade não vê itens da régua |
| A-02 — fakes determinísticos | Sem `Math.random()`; **agora também validados contra o schema `Probabilidade`** (item 2 do plano, resolvido) |
| A-07 — distância desconhecida | `distanciaKm: null` → "indisponível", nunca 0 — agora com coordenada **real** da unidade |
| `docs/decisoes-abertas.md` | Nenhuma decisão 🟡 foi tomada por conta própria |
| **Importa `@creche/contracts`** | Resolvido — `dominio/contratos.ts` é a única fronteira de conversão digitação↔canônico |
| **Usa `normalizarCodigoUnidade` de `@creche/geo`** | Resolvido — a duplicata local foi removida |
| **Consome `@creche/fixtures`** | Resolvido — `unidades.ts` lê `unidades-com-geo.json` e `oferta-vagas.json` diretamente; zero unidade inventada |

## ⚠️ Ainda em aberto (por decisão explícita, não por descuido)

1. **Régua 2026 sem `pergId` oficial.** O catálogo `03_QueryC`/`@creche/contracts`
   só cobre 2021-2025; o processo 2026 (Res. SME 542/2025) não está nos dados
   publicados (README.md: "O processo vigente não está incluído"). Forçar um
   `pergId` para os 12 critérios de 2026 seria inventar dado — `regua2026.ts`
   continua com identificadores próprios (`"cadunico"`, `"educacao_especial"`,
   …) até o catálogo oficial existir. Quando existir, migrar para
   `Pontuacao`/`ItemPontuado`.
2. **`Grupamento` do contrato não distingue Berçário I/II.** A Res. 542/2026
   (Art. 3º) introduz a subdivisão só para a oferta da Rede Privada Parceira;
   o catálogo histórico tem um `BERCARIO` só. Em vez de propor um `CONTRACT:`
   alterando o enum compartilhado (o que exigiria reabrir ETL/fixtures/testes
   de S0 por uma distinção que ainda não tem dado oficial), o painel colapsa
   os dois na fronteira (`contratos.ts`) e documenta a razão inline. Se a SME
   confirmar a subdivisão para 2026 com um `perg_id`/catálogo próprio, este é
   o ponto certo para reabrir a decisão.
3. **CEP → coordenada da família (🟡 B-2)** continua sem geocodificação real
   — dona é a Trilha B/TI, decisão bloqueante conforme
   `docs/decisoes-abertas.md`. O painel resolve só o lado da ESCOLA com dado
   real (`unidades-com-geo.json`); o lado da família segue com fallback por
   centroide de bairro, extraído de CEPs reais de
   `04_UnidadesEscolaresComEndereco.csv` (não inventado, mas também não
   geocodificação de verdade).
4. ~~**Destinação do diretório.**~~ **Resolvido.** `trilha-D.md` confirma:
   `apps/painel/**` é território exclusivo do agente D (raio-X do candidato
   D-10, painel da unidade D-12, painel do SRE/CRE D-13). `trilha-C.md`
   confirma que `apps/portal/**` e `apps/dashboard/**` são de C. Nenhum plano
   reserva um app para o formulário de inscrição da família — por isso o
   app foi renomeado de `apps/painel` para **`apps/inscricao`** (nome neutro,
   git history preservado via `git mv`), liberando `apps/painel` para a
   Trilha D começar com o placeholder original da S0-01.
5. **Regras de negócio ainda vivem no protótipo, não em `packages/core-inscricao`.**
   Régua, pontuação e validação (`regua2026.ts`, `validarInscricao.ts`) são
   standalone no painel. Quando A-01…A-04 forem implementadas, extrair para o
   pacote compartilhado e fazer o painel consumi-lo — não duplicar.

## O que foi feito nesta rodada de alinhamento

1. `apps/inscricao/package.json` ganhou `@creche/contracts`, `@creche/geo` e
   `@creche/fixtures` como dependências de workspace; `next.config.mjs` ganhou
   `transpilePackages` e um `extensionAlias` de webpack (esses pacotes
   publicam `.ts` fonte direto, com imports `NodeNext` de extensão `.js` —
   o Next precisa dessas duas configurações para resolver e transpilar).
2. Novo módulo [`dominio/contratos.ts`](src/dominio/contratos.ts): fronteira
   única de conversão digitação → canônico, com `estimarProbabilidadeContrato`
   validando a saída do fake contra `Probabilidade`. Testado em
   `contratos.test.ts` (14 casos).
3. [`dominio/unidades.ts`](src/dominio/unidades.ts) reescrito: fonte de dado
   é `@creche/fixtures` (22 unidades reais tipo Creche/EDI/Creche Parceira,
   com latitude/longitude reais), cruzado com `oferta-vagas.json` para
   grupamentos/vagas/turnos **reais** de 2025 quando disponíveis (marca
   `ofertaReal: false` quando cai no fallback). Testado em `unidades.test.ts`
   (7 casos).
4. [`dominio/geo.ts`](src/dominio/geo.ts) reescrito: agrupamento por **CRE**
   (o territorial oficial do projeto) em vez de uma "microrregião" inventada
   pelo painel; distância usa a coordenada **real** da unidade, não mais
   jitter por hash sobre centroide de bairro. Tabela CEP→bairro atualizada
   com CEPs reais cruzados de `04_UnidadesEscolaresComEndereco.csv` para os
   11 bairros com creche real na fixture (CREs 2, 3, 7, 8, 9, 10).
5. `exemplo.ts`, `README.md`, páginas e componentes atualizados para os novos
   CEPs/unidades reais. Suíte inteira: **157 testes passando** (era 136 antes
   desta rodada); `pnpm lint`, `pnpm typecheck` e `next build` verdes.
6. `apps/painel` → `apps/inscricao` (git mv, história preservada); pacote
   renomeado para `@creche/inscricao`; `apps/painel` recriado como o
   placeholder original da S0-01 (`export {}`), livre para a Trilha D.
