# Trilha C — Comunicação e Dashboard

> **Agente C.** Executar após o portão de saída da S0. Roda em paralelo com A e B, sem esperá-las.
> **Ler antes da primeira tarefa:** [`README.md`](README.md) e [`FATOS-DOS-DADOS.md`](FATOS-DOS-DADOS.md).

**Objetivo:** o responsável sabe onde está sem ligar para a CRE, e o profissional enxerga o gargalo.

### Propriedade de arquivos (só o agente C edita)
```
apps/portal/**   apps/dashboard/**
apps/worker/src/notificacao/**   apps/api/src/acompanhamento/**
packages/notificacao/**
docs/templates-whatsapp.md   docs/runbook.md   docs/privacidade/**   docs/conteudo-responsavel.md
```

> **Fronteira com a Trilha D.** C é dona da **comunicação com a família** e do **dashboard macro da SME**
> (visão de município e território). Os painéis **operacionais** — unidade (D-12) e SRE/CRE (D-13) — são da
> Trilha D. C **não** define métrica de vaga: as 6 estatísticas do Status do Processo têm definição canônica
> única em `packages/core-metricas` (D-04) e C-11 as consome. Duas definições de "vaga ociosa" no mesmo
> sistema produzem dois números na mesma reunião.

### Níveis
| Nível | Tarefas | Entrega |
|---|---|---|
| **C0 — Portal** | C-01 … C-04, C-14 | Link de acompanhamento seguro, funcionando sem WhatsApp |
| **C1 — Broadcast** | C-05 … C-08 | Disparo em massa com opt-in, idempotência e dry-run |
| **C2 — 1:1 e dashboard** | C-09 … C-13 | Mensagem pós-admissão + dashboard macro da SME |

> **Ordem obrigatória:** C-01 antes de tudo. Não existe "mandar link" antes de o link existir e ser seguro.
> E **C-05 tem prazo externo**: a aprovação de template na Meta leva cerca de uma semana. Submeta em C-06
> logo, mesmo com o código incompleto.

---

## C0 — Portal de acompanhamento

### C-01 — Token de acesso opaco
**Depende de:** S0-02 · **Bloqueia:** C-02, C-07

O portal não tem login — exigir senha de pai que não tem e-mail é o que mata o canal. A segurança vem
inteira do token. Então o token precisa estar certo.

```ts
export function gerarTokenAcompanhamento(inscricaoId: string, agora: Date): TokenAcompanhamento;
```
≥ 128 bits de entropia, opaco, com expiração e revogável. Armazenar **hash** do token, nunca o valor.

**Aceite:**
```bash
pnpm -F @creche/api test token
```
- [x] Teste: o token **não contém** o `inscricaoId` nem nada derivado dele de forma reversível
- [x] Teste: 10.000 tokens gerados são todos distintos
- [x] Teste: token expirado → **404 genérico**, idêntico ao de token inexistente (sem oráculo de enumeração)
- [x] Teste: revogação é imediata e irreversível
- [x] Teste: o banco guarda hash — `SELECT` na tabela não revela nenhum token válido
- [x] Teste: comparação em tempo constante

**Proibido:** `/acompanhar/:inscricaoId`, JWT com dado pessoal no payload, `Math.random()`.

---

### C-02 — Página `/acompanhar/:token`
**Depende de:** C-01

Mostra: opções escolhidas, posição na fila por opção, probabilidade (via API de B), próximos passos, prazo se
houver convocação. Usa o fake de A-02/B se as trilhas ainda não estiverem prontas.

**Aceite:**
```bash
pnpm -F @creche/portal test
```
- [x] Teste: renderiza com dados de fixture, sem A nem B implementadas
- [x] Teste: exibe o **aviso de que os dados são anonimizados** e não representam a realidade (§ premissa do projeto)
- [x] Teste: probabilidade aparece **sempre** com faixa e explicação — nunca o número seco
- [x] Teste: `amostra = 0` mostra "sem base suficiente", não "0 %"
- [x] Teste: acessível — navegação por teclado, contraste AA, `lang="pt-BR"`
- [x] Teste: legível em tela de 360 px (a maioria dos responsáveis acessa por celular)

---

### C-14 — Autoatendimento de contato do responsável
**Depende de:** C-02, A-09 · **Bloqueia:** — · **Posição baixa, ID alto:** execute logo após C-02

O problema real: **responsável troca de telefone e de e-mail com frequência**, e hoje a rede descobre isso
quando a ligação não completa — quando já é tarde. Duas defesas, e as duas moram aqui:

1. **A família atualiza o próprio contato**, pelo mesmo link de acompanhamento, sem ir à CRE e sem senha.
2. **O contato adicional/de emergência** (A-09) é o canal que sobrevive à troca de número — é para isso que
   ele existe, não para enfeite de cadastro.

Editável pelo portal: telefone principal, e-mail, contato adicional, janela e canal preferenciais de contato.
**Não** editável: opções de creche, respostas da régua, endereços que afetam pontuação ou classificação —
alterar isso fora do prazo de inscrição é fraude na fila. Endereço de referência (A-08) só com registro de
alteração e sem reclassificar retroativamente.

Cada alteração grava `verificadoEm` — é o carimbo que D-10 usa para marcar contato possivelmente desatualizado.

**Aceite:**
```bash
pnpm -F @creche/portal test autoatendimento
pnpm -F @creche/api test atualizacao-contato
```
- [x] Teste: atualizar telefone pelo token funciona e grava `verificadoEm` = agora
- [x] Teste: tentar alterar opção de creche, resposta da régua ou pontuação pelo portal → **403**, com registro
- [x] Teste: histórico de contatos anteriores é preservado — atualização **não** apaga o número antigo (auditoria)
- [x] Teste: alteração de contato entra no histórico de contato (D-11) como evento `ENTRADA`
- [x] Teste: telefone novo em formato inválido → erro legível, em linguagem simples, não `"E.164 validation failed"`
- [x] Teste: rate limit por token — token não vira ferramenta de enumeração nem de spam
- [x] Teste: token revogado não atualiza nada
- [x] Teste: confirmação da alteração é enviada ao **contato anterior e ao novo** (defesa contra troca maliciosa)
- [x] Teste: acessível e legível em 360 px

**Proibido:** exigir login. Permitir edição de qualquer campo que influencie a classificação.

---

### C-03 — Registro da estimativa exibida
**Depende de:** C-02

Se o sistema mostrou "70 %" e a vaga não veio, precisamos saber exatamente o que foi mostrado e quando.
Isto é defesa jurídica, não telemetria.

**Aceite:**
```bash
pnpm -F @creche/api test registro-estimativa
```
- [x] Teste: toda exibição de probabilidade grava valor, IC, versão do estimador e timestamp
- [x] Teste: o registro é imutável (`UPDATE`/`DELETE` negados pelo banco)
- [x] Teste: é possível responder "o que esta família viu no dia X?"

---

### C-04 — Trilha de acessibilidade e conteúdo
**Depende de:** C-02

**Aceite:**
- [x] Todo texto ao responsável revisado para leitura simples (evitar "deferimento", "classificação prévia")
- [x] Nenhum texto promete vaga
- [x] `docs/conteudo-responsavel.md` com todos os textos em um só lugar, versionados

---

## C1 — WhatsApp em massa

### C-05 — Adaptador de WhatsApp 🟡 C-1
**Depende de:** C-01, A-10

> 🟡 **PARE E PERGUNTE** se a Prefeitura já tem número e BSP contratado. Isso muda o adaptador e tem prazo
> longo. **Enquanto não houver resposta, implemente a interface + o adaptador fake e siga** — C-06, C-07 e
> C-08 não dependem do provedor real.

```ts
export interface ProvedorWhatsapp {
  enviarTemplate(destino: TelefoneE164, template: TemplateId, vars: Record<string,string>): Promise<EnvioId>;
}
```
Implementações: `MetaCloudApi` e `ProvedorFake` (grava em memória, inspecionável).

**Aceite:**
```bash
pnpm -F @creche/notificacao test provedor
```
- [x] Teste: o mesmo conjunto de testes roda contra o fake e contra o real mockado
- [x] Teste: **nenhum teste faz chamada de rede**
- [x] Teste: erro do provedor vira erro tipado, não exceção genérica
- [x] Teste: credencial nunca aparece em log nem em mensagem de erro

---

### C-06 — Templates e submissão à Meta
**Depende de:** C-05 · **Faça cedo — prazo externo de ~1 semana**

Mensagem iniciada pelo negócio fora da janela de 24 h só sai como template pré-aprovado.

Templates: `status_inscricao` (broadcast, C-07) · `admissao_documentos` (1:1, C-09) ·
`lembrete_prazo_d1` · `ultimo_aviso_d2`.

**Aceite:**
```bash
pnpm -F @creche/notificacao test templates
```
- [x] Teste: variáveis renderizam **na ordem exata** exigida pela Meta
- [x] Teste: template com variável faltando **falha em tempo de teste**, não em runtime
- [x] Teste: nenhum template contém PII fora das variáveis declaradas
- [x] `docs/templates-whatsapp.md` com texto, status de aprovação, variáveis e data de submissão
- [ ] Submissão registrada com data (o relógio externo começa a correr aqui)

---

### C-07 — Broadcast com opt-in, idempotência e rate limit
**Depende de:** C-06, A-10

70 mil destinatários. Um bug aqui manda a mesma mensagem duas vezes para todo mundo.

**Aceite:**
```bash
pnpm -F @creche/worker test broadcast
```
- [x] Teste: responsável **sem** `consentimentoWhatsapp` (A-10) → envio **rejeitado** com erro tipado
- [x] Teste: consentimento revogado → rejeitado
- [x] Teste: idempotência por `(inscricaoId, tipoMensagem, ciclo)` — enfileirar 3× envia **1×**
- [x] Teste: reprocessar job após falha parcial não reenvia quem já recebeu
- [x] Teste: rate limiter respeita a tier do número; `429` gera backoff exponencial com jitter
- [x] Teste de carga: 70.000 destinos com `ProvedorFake`, medindo throughput e memória estável
- [x] Teste: **dry-run** devolve contagem e amostra e **não envia nada** — verificado pelo fake
- [x] Teste: broadcast sem dry-run prévio é recusado

**Proibido:** `Promise.all` sobre a lista inteira de destinatários.

---

### C-08 — Webhook de status e fila de contato humano
**Depende de:** C-07 · **Bloqueia:** D-11

Número inválido vira tarefa para a CRE ou para a unidade ligar — usando as `janelasContato` de A-09.

**Todo envio e todo status viram entrada no histórico de contato (D-11), automaticamente.** É isso que faz o
histórico ser útil sem depender de digitação: quando a secretária abre o raio-X, as tentativas automáticas já
estão na timeline. C **emite** o evento `contato.registrado`; D o consome e monta a timeline.

**Aceite:**
```bash
pnpm -F @creche/api test webhook
```
- [x] Teste: `sent`/`delivered`/`read`/`failed` são persistidos
- [x] Teste: assinatura do webhook é validada; payload não assinado é rejeitado
- [x] Teste: webhook duplicado (a Meta reenvia) é idempotente
- [x] Teste: `failed` gera tarefa de ligação respeitando a janela de contato do responsável
- [x] Teste: webhook fora de ordem (`read` antes de `sent`) não corrompe o estado
- [x] Teste: cada envio emite `contato.registrado` com `canal: WHATSAPP`, `direcao: SAIDA` e desfecho mapeado
      (`sent → MENSAGEM_ENTREGUE`, `read → MENSAGEM_LIDA`, `failed → NUMERO_INVALIDO`)
- [x] Teste: o evento **não** carrega o número de telefone em claro — só a referência da inscrição (C-12)
- [x] Teste: `failed` em número principal aciona o **contato adicional/de emergência** (A-09) como próximo passo,
      não silencia a família

---

## C2 — Mensagem individual e dashboard

### C-09 — Cadência pós-admissão 🟡 C-2
**Depende de:** C-06, A-11 (`calcularPrazo`), D-07 (emissor do evento)

Disparada pelo evento `candidato.admitido`, que é emitido pela alocação da Trilha D (D-07) usando a função
`calcularPrazo` da Trilha A. Conteúdo: documentos exigidos + prazo de 3 dias.

> 🟡 **PARE E PERGUNTE: 3 dias corridos ou úteis?** A data-limite que a mensagem informa **precisa bater**
> com a que o servidor da creche diz no balcão. Use `calcularPrazo` de A-11 — não reimplemente.

Cadência: imediato → lembrete em D+1 → último aviso em D+2 de manhã.

**Aceite:**
```bash
pnpm -F @creche/worker test cadencia
```
- [x] Teste: `matricula.efetivada` **cancela a cadência inteira** — quem já matriculou não recebe lembrete
- [x] Teste: cancelamento funciona mesmo se o evento chegar entre D+1 e D+2
- [x] Teste: a data no texto é idêntica à `prazoMatriculaAte` do evento — teste de igualdade, não de formato
- [x] Teste: fuso `America/Sao_Paulo`, inclusive para admissão às 23h
- [x] Teste: lista de documentos vem do evento, não hardcoded na mensagem
- [x] Teste: sem consentimento, cai para tarefa de ligação (não some em silêncio)

---

### C-10 — Portal reflete a convocação, e a família responde por ele
**Depende de:** C-02, C-09, D-05

O portal deixa de ser só leitura. É aqui que a família **aceita ou recusa** a vaga — e é aqui que se faz a
pergunta que separa recusa de desistência (D-01):

> "Você não quer esta vaga. **Quer continuar na fila das suas outras opções?**"
> **Sim** → recusa desta vaga. **Não** → desistência do processo.

Nunca inferir. Recusar por 5 telas separadas não é desistir, e desistir não é recusar 5 vezes.

**Aceite:**
- [x] Teste: convocado vê prazo, contagem regressiva e lista de documentos
- [x] Teste: prazo expirado mostra o que aconteceu e o que fazer agora
- [x] Teste: a data no portal e a do WhatsApp são a mesma (teste cruzado)
- [x] Teste: recusar sem responder a pergunta discriminadora é **impossível** na interface (não é validação, é fluxo)
- [x] Teste: a consequência de cada opção é explicada em linguagem simples **antes** do clique, e o clique é confirmado
- [x] Teste: desistência pelo portal exige confirmação em duas etapas e envia comprovante ao responsável
- [x] Teste: **oferta** de vaga fora das opções declaradas (🟡 D-2) aparece como convite com prazo, e recusá-la
      não conta como recusa de vaga nem como desistência
- [x] Teste: remanejamento aplicado (D-14) aparece no portal com o antes/depois e um canal para contestar
- [x] Teste: toda ação da família pelo portal entra no histórico de contato (D-11) como `ENTRADA`

---

### C-11 — Dashboard macro da SME
**Depende de:** S0-04, D-04 (funciona com fixture; enriquece quando A, B e D entregam)

> **Escopo:** visão de **município e território**, para planejamento. O operacional do dia a dia é dos painéis
> de D-12 (unidade) e D-13 (SRE/CRE). Se você está construindo "quem eu ligo hoje", está na trilha errada.

| Visão | Pergunta que responde | Fonte |
|---|---|---|
| Vagas ociosas × fila por microárea | Onde o desequilíbrio é estrutural | D-04 + B-14 |
| Cobertura vs. nascidos vivos por bairro | Qual bairro está mais descoberto | `NascidosvivosRJ.xlsx` |
| Funil do município: classificado → alocado → matriculado → perdido | Onde a rede perde gente | D-04 |
| Perda na confirmação por CRE | Qual regional precisa de apoio (§4: 38,2 % histórico) | D-04 |
| Mapa de justificativa da opção | A demanda segue moradia, trabalho ou fuga de área de risco? | A-08 |
| Efetividade do WhatsApp | Entregue/lido vs. matrícula efetivada | C-08 |
| Efeito do remanejamento no tempo | A intervenção está drenando ociosidade? | D-14 |

Filtros: CRE, microárea, grupamento, horário, ano. Mapa com os 233 polígonos.

> 📊 **Antes de escrever a primeira linha de gráfico, carregue a skill `dataviz`** — paleta, escolha de forma
> e layout de KPI seguem aquele padrão.

**Aceite:**
```bash
pnpm -F @creche/dashboard test
```
- [x] Teste: as métricas de vaga vêm de `packages/core-metricas` (D-04) — **este dashboard não define nem recalcula nenhuma**
- [x] Teste: **cada agregação bate com contagem direta sobre a fixture** — número errado em painel público é grave
- [x] Teste: filtros combinados não produzem dupla contagem
- [x] Teste: desistência agregada usa contagem distinta de inscrição (`naoSomavel`, D-04) — não soma unidades
- [x] Teste: unidade sem microárea (51 casos) aparece agregada por CRE, marcada
- [x] Teste: unidade sem geo (20 casos) não some do total, só não aparece no mapa
- [x] Teste: microárea `7.28`, que tem dois polígonos (§5.5), não é contada duas vezes
- [x] Teste: o mapa de justificativa **não** expõe texto livre nem célula com menos de 5 casos (C-12)
- [x] Teste: o aviso de dados anonimizados aparece em toda tela exportável
- [x] Teste: onde o número depende do mapeamento não validado de `situacao` (🟡 D-5), a tela carimba isso
- [x] Teste: exportar CSV produz os mesmos números da tela

---

### C-12 — Máscara de PII e revisão de privacidade
**Depende de:** C-07, C-11

**Aceite:**
```bash
pnpm test -t pii   # (o plano dizia `-- --grep`, que o vitest nao aceita; `-t` e o filtro por nome)
```
- [x] Teste: telefone, CEP, nome, token e `aluno_anon` **nunca** aparecem em log, em nenhum nível
- [x] Teste: mensagem de erro do provedor não vaza o número de destino
- [x] Teste: URL com token não é registrada em log de acesso
- [x] Teste: dashboard nunca expõe dado individual de criança — só agregado, com supressão de célula < 5
- [x] Teste: os campos novos também são mascarados — **contato de emergência** (nome, parentesco, telefone),
      **endereços de referência** (A-08) e **texto livre de justificativa**, em especial `PERICULOSIDADE`
- [x] Teste: observação livre do histórico de contato (D-11) nunca vai para log nem para exportação agregada
- [x] `docs/privacidade/ripd.md` completo e revisado, cobrindo os campos novos e a auditoria de leitura (D-15)

---

### C-13 — Runbook operacional
**Depende de:** C-07, C-08

**Criar `docs/runbook.md`** com procedimento para: broadcast travado na fila · webhook fora do ar ·
template rejeitado pela Meta · prazo calculado errado (como corrigir sem reenviar para todos) · rollback de
disparo em andamento · número bloqueado pela Meta.

**Aceite:**
- [x] Cada cenário tem sintoma, diagnóstico, comando e critério de resolvido
- [x] Procedimento de **parada de emergência do broadcast** testado de verdade, não só escrito (broadcast.test.ts: pararAgora interrompe no lote seguinte)

---

## Portão de saída da Trilha C
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm -F @creche/worker run bench:broadcast
```
- [x] C-01…C-14 concluídas ou bloqueadas em 🟡, com o entorno entregue (única pendência 🟡: submissão real dos templates à Meta, C-06/C-1)
- [x] Broadcast simulado de 70.000 destinos com provedor fake, memória estável (70.000/70.000, ~500k msg/s, heap +23,7 MB)
- [x] `docs/templates-whatsapp.md`, `docs/runbook.md`, `docs/privacidade/ripd.md` completos
- [x] Nenhum teste faz chamada de rede (stub global de fetch que lança em provedor.test.ts; nenhum outro teste toca rede)
- [x] Relatório lista o que ficou pendente de C-1 e C-2

> **Integração:** as tarefas `INT-*` saíram deste arquivo e agora vivem em
> [`INT-integracao.md`](INT-integracao.md), porque passaram a envolver quatro trilhas.
