# Templates de WhatsApp — registro de submissão (C-06)

> Fonte canônica dos corpos: `packages/notificacao/src/templates.ts`. O teste `templates.test.ts`
> falha se este documento dessincronizar do código. Mudar uma vírgula no corpo exige **nova
> submissão à Meta** e nova espera de aprovação (~1 semana) — o relógio externo corre a partir
> da data de submissão registrada abaixo.

**Idioma:** `pt_BR` · **Categoria:** `UTILITY` (todas) · **Parâmetros:** posicionais (`{{1}}`, `{{2}}`, …)

> ⚠️ **Status geral: NÃO SUBMETIDO.** A submissão depende da 🟡 C-1 — a Prefeitura precisa ter
> número e conta WhatsApp Business (Cloud API direta ou BSP). No momento em que a conta existir,
> submeter os 4 templates abaixo **no mesmo dia** e preencher as datas.

## status_inscricao

| | |
|---|---|
| **Uso** | Broadcast de status do ciclo (C-07) |
| **Variáveis (ordem posicional)** | 1. `nome_unidade` · 2. `posicao` · 3. `link_acompanhamento` |
| **Status de aprovação** | NÃO SUBMETIDO (🟡 C-1) |
| **Data de submissão** | — |

**Corpo:**

Olá! Aqui é a Secretaria Municipal de Educação. Atualização da inscrição na creche: a posição na fila da {{1}} hoje é {{2}}. Para ver os detalhes e manter seu telefone atualizado, acesse: {{3}}

## admissao_documentos

| | |
|---|---|
| **Uso** | Disparo 1:1 no evento `candidato.admitido` (C-09) |
| **Variáveis (ordem posicional)** | 1. `nome_unidade` · 2. `prazo` · 3. `documentos` · 4. `link_acompanhamento` |
| **Status de aprovação** | NÃO SUBMETIDO (🟡 C-1) |
| **Data de submissão** | — |

**Corpo:**

Boa notícia! Há uma vaga disponível para a criança na {{1}}. Para confirmar a matrícula, leve estes documentos até {{2}}: {{3}}. Se não puder ir, procure a creche ou a CRE. Detalhes: {{4}}

## lembrete_prazo_d1

| | |
|---|---|
| **Uso** | Cadência pós-admissão, dia seguinte (C-09) |
| **Variáveis (ordem posicional)** | 1. `nome_unidade` · 2. `prazo` · 3. `link_acompanhamento` |
| **Status de aprovação** | NÃO SUBMETIDO (🟡 C-1) |
| **Data de submissão** | — |

**Corpo:**

Lembrete: o prazo para levar os documentos à {{1}} termina em {{2}}. Sem os documentos, a matrícula não é confirmada. Detalhes: {{3}}

## ultimo_aviso_d2

| | |
|---|---|
| **Uso** | Cadência pós-admissão, manhã do último dia (C-09) |
| **Variáveis (ordem posicional)** | 1. `nome_unidade` · 2. `prazo` · 3. `link_acompanhamento` |
| **Status de aprovação** | NÃO SUBMETIDO (🟡 C-1) |
| **Data de submissão** | — |

**Corpo:**

Último aviso: {{2}} é o último dia para levar os documentos à {{1}}. Se você não puder ir, procure a creche hoje para não perder o lugar na fila. Detalhes: {{3}}

## Checklist de submissão (quando a 🟡 C-1 destravar)

1. Criar os 4 templates no WhatsApp Manager com os corpos **exatamente** como acima.
2. Categoria UTILITY, idioma pt_BR, exemplo de valor para cada variável.
3. Preencher **Data de submissão** aqui, no mesmo commit.
4. Acompanhar aprovação (~1 semana); atualizar **Status de aprovação** por template.
5. Rejeição → ver runbook (`docs/runbook.md`, cenário "template rejeitado pela Meta").
