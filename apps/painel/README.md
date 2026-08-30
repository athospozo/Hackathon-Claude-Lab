# 🗂️ Painel do Gestor — Trilha D (`@creche/painel`)

Painel operacional da **seleção e matrícula** em creche, com dois níveis de
acesso (unidade e SRE/CRE), conforme `docs/execucao/trilha-D.md`. Este é o
diretório que a Trilha D possui por plano (`apps/painel/**`); o formulário de
inscrição da família (Trilha A) vive em `apps/inscricao`.

## O que está implementado

| Tarefa | Entrega | Onde |
|---|---|---|
| **D-01** | Máquina de estados da vaga/inscrição (transições como dado; recusa ≠ desistência; PRETERIDA ≠ RECUSADA; prazo expirado preserva posição) | `packages/core-alocacao` |
| **🟡 D-5** | Mapeamento de `situacao` histórica como **dado** (`mapeamento-situacao.json`), carimbado "interpretação não validada" | `packages/core-alocacao` |
| **D-04** | As 6 estatísticas do Status do Processo — função pura, invariante testada com fast-check, desistência com contagem distinta (`naoSomavel`), sobrealocação exposta (nunca ociosas negativas) | `packages/core-metricas` |
| **D-09** | Papéis × campos × ações: unidade nunca vê itens da pontuação nem texto de periculosidade; SRE_TECNICO simula e não aplica; escopo territorial; `minimizarPayload` remove o campo do objeto (nunca filtro no front) | `packages/autorizacao` |
| **D-10** | Raio-X do candidato: contatos (mascarados), emergência com "possivelmente desatualizado", **"está na janela AGORA"** (relógio injetado), justificativa da opção, classificação sem itens, nenhum campo vazio sem explicação | este app |
| **D-11** | Histórico de contato: timeline automática+manual, registrar em **2 cliques sem texto obrigatório**, badges `nunca contatado` / `3+ tentativas → escalada SRE` | este app |
| **D-12** | Painel da unidade: 6 KPIs de D-04 (clicáveis → lista), "quem ligar hoje" por prazo, fila com justificativa | este app |
| **D-13** | Painel do SRE/CRE: panorama, ranking ociosidade × fila, escaladas, SME municipal; métricas idênticas às da unidade (teste cruzado) | este app |

**Não implementado** (explicitamente fora do protótipo): D-06/D-07 score e
alocação em lote, D-14 remanejamento (botão presente, desabilitado, com a
regra descrita), D-15 auditoria (avisos indicam onde ela entraria), D-02
consumo de eventos, D-03 carga de oferta via ETL.

## Dados: o que é real, o que é derivado

- **Reais (fixtures S0-04, `@creche/fixtures`)**: as 30 unidades com geo, a
  fila classificada de 300 itens (`fila-classificada.json`, read model da
  A-15), a oferta de vagas 2025 (`oferta-vagas.json`) e os campos novos
  sintéticos (`campos-novos.json`, marcados `sintetico: true`).
- **Derivados deterministicamente** (hash, zero `Math.random()` — regra dos
  fakes de D-02): o desfecho de cada convocação (matriculada/aguardando/
  recusada), o histórico de contato e as reservas administrativas.

## Como testar

```bash
pnpm install
pnpm -F @creche/painel dev   # http://localhost:3001 (a inscrição usa a 3000)
```

Percurso sugerido:

1. **Início** — escolha "Secretaria da unidade" + Creche Municipal Casa
   Branca → o painel abre com os 6 KPIs e a fila de trabalho do dia;
2. Clique em **raio-X** de alguém "aguardando responsável" → veja contatos
   mascarados, "está na janela AGORA", e registre um contato em 2 cliques;
3. Volte ao início e entre como **Gestor regional CRE 2** → panorama, ranking
   de desequilíbrio (ociosas × fila) e escaladas de contato;
4. Note que os números da unidade são **idênticos** nas duas visões — é a
   mesma função `statusDoProcesso` (D-04).

**🐞 Modo debug**: `http://localhost:3001/debug` — links diretos para todas
as visualizações com perfil/escopo pré-selecionados, incluindo os estados de
erro (acesso fora do escopo → 404 genérico).

## Testes automatizados

```bash
pnpm -F @creche/core-alocacao test   # máquina de estados (12)
pnpm -F @creche/core-metricas test   # 6 métricas + property fast-check (10)
pnpm -F @creche/autorizacao test     # minimização e escopo (11)
pnpm -F @creche/painel test          # dados/raio-X/contato (23)
pnpm -F @creche/painel build         # build de produção
```

Garantias cobertas: transição inválida rejeitada; recusa mantém as outras
opções vivas; desistência encerra tudo numa transação; matrícula → PRETERIDA
(nunca RECUSADA); invariante `matriculados + aguardando + ociosas −
sobrealocação = totais − reservadas` (property); desistência não somável;
payload de unidade sem `itensPontuacao` **no JSON serializado**; SRE_TECNICO
não aplica remanejamento; timeline determinística sem PII (telefones sempre
mascarados); "sem janela declarada" → sem preferência, nunca janela
inventada.

## Limitações

- Sem backend: perfil/escopo vêm da URL (em produção, do vínculo no banco —
  D-09) e o registro de contato vive só na memória da tela.
- Estados das convocações são derivação determinística, não dado real — a
  base anonimizada não tem o desfecho por candidato do ciclo 2026.
- Dados anonimizados/sintéticos: nenhum número representa a realidade
  (aviso carimbado em todas as telas), e a interpretação da `situacao`
  histórica segue não validada (🟡 D-5).
