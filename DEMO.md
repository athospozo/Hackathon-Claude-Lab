# Guia de demonstração — Trilha C num único PC

> Branch `trilha-C` · 14/14 tarefas · 332 testes verdes · tudo roda offline, sem banco, sem conta externa.
> **Requisitos:** Node.js 22+ e pnpm instalados. Nada mais.

## Preparação (1 minuto, uma vez)

```powershell
git clone https://github.com/athospozo/Hackathon-Claude-Lab.git
cd Hackathon-Claude-Lab
git checkout trilha-C
pnpm install        # só na primeira vez ou após trocar de branch
```

(Se o repositório já estiver clonado, basta `git checkout trilha-C` + `pnpm install`.)

## A demo em um comando

```powershell
pnpm demo
```

Regenera as duas telas a partir das fixtures e abre as duas no navegador. Individualmente:
`pnpm demo:portal` · `pnpm demo:dashboard` (arquivos em `apps/portal/dist/preview.html` e `apps/dashboard/dist/preview.html`).

---

## Roteiro sugerido (~7 minutos)

### 1. O portal do responsável — 2 min

**Tela:** `apps/portal/dist/preview.html` (inscrição real das fixtures anonimizadas)

O que apontar:
- **Sem login.** A segurança inteira vem de um token opaco de 256 bits, guardado só em hash,
  comparado em tempo constante. Link expirado, revogado ou inventado recebem o **mesmo 404** — não dá
  para descobrir se uma inscrição existe testando links.
- **A chance nunca é um número seco:** "entre X e Y de cada 100 famílias" + explicação, sempre.
  `amostra = 0` vira "sem base suficiente", nunca "0 %".
- **Bloco de convocação:** prazo, contagem regressiva, documentos. A data é a mesma do WhatsApp e do
  balcão — as três saem da mesma função (`formatarDataCurtaSaoPaulo`).
- **Autoatendimento:** a família atualiza o próprio telefone ali (o problema real: contato
  desatualizado). Redimensione a janela para ~360 px → continua legível (celular).
- Aviso de dados anonimizados no topo; nenhum texto promete vaga — há teste para isso.

### 2. O dashboard da SME — 2 min

**Tela:** `apps/dashboard/dist/preview.html` (formato do contrato D-04; valores sintéticos determinísticos)

O que apontar:
- **KPI row do funil**: fila → alocados → matriculados → recusas → desistências (contagem **distinta**
  por inscrição — a mesma família em 3 filas conta 1).
- **Ociosas × fila por microárea**: onde o desequilíbrio é estrutural. A bandeira ⚑ marca unidades sem
  microárea — agregadas por CRE, **nunca somem do total**.
- **Perda na confirmação por CRE** (referência histórica do município: 38,2 %).
- **Mapa de justificativas**: célula com menos de 5 casos aparece como "< 5 (suprimido)" — privacidade
  por construção; o texto livre (inclusive relatos de periculosidade) **nunca** chega a esta tela.
- Se o Windows estiver em modo escuro, a tela também está — tema escuro projetado, não invertido.

### 3. A prova de engenharia — 2 min (terminal, ao vivo)

```powershell
pnpm test              # 332 testes, ~10 s — portal, api, worker, dashboard, contratos
```

```powershell
pnpm -F @creche/worker run bench:broadcast
```
Broadcast simulado dos **70.000 responsáveis** em décimos de segundo, memória estável (Δ ~24 MB).
Frisar o que o motor garante: consentimento por destinatário, **dry-run obrigatório** com comprovante,
idempotência (reprocessar não reenvia), backoff com jitter no 429, **parada de emergência testada**.

```powershell
pnpm test -t pii       # só os testes de privacidade (8) — telefone, CEP, nome, token: nunca em log
```

### 4. A integração com as outras trilhas — 1 min

Abrir `packages/contracts/src/eventos.ts` e mostrar: **tudo que cruza a fronteira C↔D é um evento
tipado do contrato**. C consome `candidato.admitido` e `matricula.efetivada` (fakes hoje, outbox de D
amanhã) e emite `contato.registrado`, `vaga.recusada`, `desistencia.registrada` — já validados pelo
schema na emissão. Conectar a trilha D = plugar produtor/consumidor; nenhuma regra de C muda.

---

## Mapa do que existe (para perguntas)

| Parte | Onde | Prova |
|---|---|---|
| Token opaco (C-01) | `apps/api/src/acompanhamento/token.ts` | `pnpm -F @creche/api test token` |
| Página de acompanhamento (C-02) | `apps/portal/src/acompanhamento/painel.ts` + `render.ts` | `pnpm -F @creche/portal test` |
| Registro imutável da estimativa (C-03) | `apps/api/src/acompanhamento/registroEstimativa.ts` (com DDL) | `pnpm -F @creche/api test registro-estimativa` |
| Textos em fonte única (C-04) | `docs/conteudo-responsavel.md` (gerado por script) | teste de sincronia falha se dessincronizar |
| Adaptador WhatsApp (C-05) | `packages/notificacao/src/{provedor,metaCloudApi,provedorFake}.ts` | `pnpm -F @creche/notificacao test provedor` |
| Templates Meta (C-06) | `packages/notificacao/src/templates.ts` + `docs/templates-whatsapp.md` | `pnpm -F @creche/notificacao test templates` |
| Broadcast 70k (C-07) | `apps/worker/src/notificacao/broadcast.ts` | `pnpm -F @creche/worker test broadcast` + bench |
| Webhook + fila humana (C-08) | `apps/api/src/acompanhamento/webhookWhatsapp.ts` | `pnpm -F @creche/api test webhook` |
| Cadência pós-admissão (C-09) | `apps/worker/src/notificacao/cadencia.ts` | `pnpm -F @creche/worker test cadencia` |
| Aceite/recusa/desistência (C-10) | `apps/portal/src/acompanhamento/convocacao.ts` (máquina de estados) | dentro de `pnpm -F @creche/portal test` |
| Dashboard (C-11) | `apps/dashboard/src/agregacoes.ts` | `pnpm -F @creche/dashboard test` |
| Máscara de PII (C-12) | `packages/notificacao/src/pii.ts` + `docs/privacidade/ripd.md` | `pnpm test -t pii` |
| Runbook (C-13) | `docs/runbook.md` | parada de emergência testada em `broadcast.test.ts` |
| Autoatendimento (C-14) | `apps/api/src/acompanhamento/contato.ts` + `limitadorTaxa.ts` | `pnpm -F @creche/api test atualizacao-contato` |

## Se perguntarem "o que falta?"

1. **Submissão real dos templates à Meta** — depende da Prefeitura ter número/BSP (🟡 C-1). Código pronto;
   o relógio de ~1 semana da aprovação começa no dia do contrato.
2. **Trilhas A, B e D** — C roda contra fakes que implementam os contratos delas; a integração é trocar
   o fake pelo real.
3. **Casca React e gráficos ricos** — as telas de demo são HTML gerado do mesmo modelo puro que o React
   consumirá; as regras (e todos os testes) não mudam.

## Problemas comuns

- Prévia desatualizada → rode `pnpm demo` de novo; os HTML são gerados, não editados.
- Aviso amarelo `Unsupported engine` no pnpm → inofensivo se o Node local não for exatamente 22
  (o repositório fixa `>=22 <23`; o CI usa 22). Tudo funciona em 22 ou 24.
- `pnpm demo` não abre o navegador → o `start` do script é do Windows. Em macOS/Linux, gere com
  `pnpm demo:portal && pnpm demo:dashboard` e abra `apps/portal/dist/preview.html` e
  `apps/dashboard/dist/preview.html` manualmente (ou `open`/`xdg-open`).
