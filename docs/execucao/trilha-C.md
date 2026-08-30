# Trilha C — Comunicação e Dashboard

> **Agente C.** Executar após o portão de saída da S0. Roda em paralelo com A e B, sem esperá-las.
> **Ler antes da primeira tarefa:** [`README.md`](README.md) e [`FATOS-DOS-DADOS.md`](FATOS-DOS-DADOS.md).

**Objetivo:** o responsável sabe onde está sem ligar para a CRE, e o profissional enxerga o gargalo.

### Propriedade de arquivos (só o agente C edita)
```
apps/portal/**   apps/dashboard/**
apps/worker/src/notificacao/**   apps/api/src/acompanhamento/**
packages/notificacao/**
docs/templates-whatsapp.md   docs/runbook.md   docs/privacidade/**
```

### Níveis
| Nível | Tarefas | Entrega |
|---|---|---|
| **C0 — Portal** | C-01 … C-04 | Link de acompanhamento seguro, funcionando sem WhatsApp |
| **C1 — Broadcast** | C-05 … C-08 | Disparo em massa com opt-in, idempotência e dry-run |
| **C2 — 1:1 e dashboard** | C-09 … C-13 | Mensagem pós-admissão + painel do profissional |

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
- [ ] Teste: o token **não contém** o `inscricaoId` nem nada derivado dele de forma reversível
- [ ] Teste: 10.000 tokens gerados são todos distintos
- [ ] Teste: token expirado → **404 genérico**, idêntico ao de token inexistente (sem oráculo de enumeração)
- [ ] Teste: revogação é imediata e irreversível
- [ ] Teste: o banco guarda hash — `SELECT` na tabela não revela nenhum token válido
- [ ] Teste: comparação em tempo constante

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
- [ ] Teste: renderiza com dados de fixture, sem A nem B implementadas
- [ ] Teste: exibe o **aviso de que os dados são anonimizados** e não representam a realidade (§ premissa do projeto)
- [ ] Teste: probabilidade aparece **sempre** com faixa e explicação — nunca o número seco
- [ ] Teste: `amostra = 0` mostra "sem base suficiente", não "0 %"
- [ ] Teste: acessível — navegação por teclado, contraste AA, `lang="pt-BR"`
- [ ] Teste: legível em tela de 360 px (a maioria dos responsáveis acessa por celular)

---

### C-03 — Registro da estimativa exibida
**Depende de:** C-02

Se o sistema mostrou "70 %" e a vaga não veio, precisamos saber exatamente o que foi mostrado e quando.
Isto é defesa jurídica, não telemetria.

**Aceite:**
```bash
pnpm -F @creche/api test registro-estimativa
```
- [ ] Teste: toda exibição de probabilidade grava valor, IC, versão do estimador e timestamp
- [ ] Teste: o registro é imutável (`UPDATE`/`DELETE` negados pelo banco)
- [ ] Teste: é possível responder "o que esta família viu no dia X?"

---

### C-04 — Trilha de acessibilidade e conteúdo
**Depende de:** C-02

**Aceite:**
- [ ] Todo texto ao responsável revisado para leitura simples (evitar "deferimento", "classificação prévia")
- [ ] Nenhum texto promete vaga
- [ ] `docs/conteudo-responsavel.md` com todos os textos em um só lugar, versionados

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
- [ ] Teste: o mesmo conjunto de testes roda contra o fake e contra o real mockado
- [ ] Teste: **nenhum teste faz chamada de rede**
- [ ] Teste: erro do provedor vira erro tipado, não exceção genérica
- [ ] Teste: credencial nunca aparece em log nem em mensagem de erro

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
- [ ] Teste: variáveis renderizam **na ordem exata** exigida pela Meta
- [ ] Teste: template com variável faltando **falha em tempo de teste**, não em runtime
- [ ] Teste: nenhum template contém PII fora das variáveis declaradas
- [ ] `docs/templates-whatsapp.md` com texto, status de aprovação, variáveis e data de submissão
- [ ] Submissão registrada com data (o relógio externo começa a correr aqui)

---

### C-07 — Broadcast com opt-in, idempotência e rate limit
**Depende de:** C-06, A-10

70 mil destinatários. Um bug aqui manda a mesma mensagem duas vezes para todo mundo.

**Aceite:**
```bash
pnpm -F @creche/worker test broadcast
```
- [ ] Teste: responsável **sem** `consentimentoWhatsapp` (A-10) → envio **rejeitado** com erro tipado
- [ ] Teste: consentimento revogado → rejeitado
- [ ] Teste: idempotência por `(inscricaoId, tipoMensagem, ciclo)` — enfileirar 3× envia **1×**
- [ ] Teste: reprocessar job após falha parcial não reenvia quem já recebeu
- [ ] Teste: rate limiter respeita a tier do número; `429` gera backoff exponencial com jitter
- [ ] Teste de carga: 70.000 destinos com `ProvedorFake`, medindo throughput e memória estável
- [ ] Teste: **dry-run** devolve contagem e amostra e **não envia nada** — verificado pelo fake
- [ ] Teste: broadcast sem dry-run prévio é recusado

**Proibido:** `Promise.all` sobre a lista inteira de destinatários.

---

### C-08 — Webhook de status e fila de contato humano
**Depende de:** C-07

Número inválido vira tarefa para a CRE ligar — usando as `janelasContato` de A-09.

**Aceite:**
```bash
pnpm -F @creche/api test webhook
```
- [ ] Teste: `sent`/`delivered`/`read`/`failed` são persistidos
- [ ] Teste: assinatura do webhook é validada; payload não assinado é rejeitado
- [ ] Teste: webhook duplicado (a Meta reenvia) é idempotente
- [ ] Teste: `failed` gera tarefa de ligação respeitando a janela de contato do responsável
- [ ] Teste: webhook fora de ordem (`read` antes de `sent`) não corrompe o estado

---

## C2 — Mensagem individual e dashboard

### C-09 — Cadência pós-admissão 🟡 C-2
**Depende de:** C-06, A-11

Disparada pelo evento `candidato.admitido`. Conteúdo: documentos exigidos + prazo de 3 dias.

> 🟡 **PARE E PERGUNTE: 3 dias corridos ou úteis?** A data-limite que a mensagem informa **precisa bater**
> com a que o servidor da creche diz no balcão. Use `calcularPrazo` de A-11 — não reimplemente.

Cadência: imediato → lembrete em D+1 → último aviso em D+2 de manhã.

**Aceite:**
```bash
pnpm -F @creche/worker test cadencia
```
- [ ] Teste: `matricula.efetivada` **cancela a cadência inteira** — quem já matriculou não recebe lembrete
- [ ] Teste: cancelamento funciona mesmo se o evento chegar entre D+1 e D+2
- [ ] Teste: a data no texto é idêntica à `prazoMatriculaAte` do evento — teste de igualdade, não de formato
- [ ] Teste: fuso `America/Sao_Paulo`, inclusive para admissão às 23h
- [ ] Teste: lista de documentos vem do evento, não hardcoded na mensagem
- [ ] Teste: sem consentimento, cai para tarefa de ligação (não some em silêncio)

---

### C-10 — Portal reflete a convocação
**Depende de:** C-02, C-09

**Aceite:**
- [ ] Teste: convocado vê prazo, contagem regressiva e lista de documentos
- [ ] Teste: prazo expirado mostra o que aconteceu e o que fazer agora
- [ ] Teste: a data no portal e a do WhatsApp são a mesma (teste cruzado)

---

### C-11 — Dashboard do profissional
**Depende de:** S0-04 (funciona com fixture; enriquece quando A e B entregam)

| Visão | Pergunta que responde | Fonte |
|---|---|---|
| Vagas ociosas por unidade/grupamento | Onde tem vaga sobrando agora | A-12 |
| Fila por microárea × oferta | Onde falta creche de verdade | B-14 |
| Cobertura vs. nascidos vivos | Qual bairro está mais descoberto | `NascidosvivosRJ.xlsx` |
| Funil convocado → matriculado | Onde a família desiste | A-11 |
| Prazos vencendo em 24 h | Quem precisa de ligação hoje | A-11 |
| Mapa de `motivoPreferencia` | A demanda segue moradia ou trabalho? | A-08 |
| Efetividade do WhatsApp | Entregue/lido vs. matrícula efetivada | C-08 |

Filtros: CRE, microárea, grupamento, horário, ano. Mapa com os 233 polígonos.

> 📊 **Antes de escrever a primeira linha de gráfico, carregue a skill `dataviz`** — paleta, escolha de forma
> e layout de KPI seguem aquele padrão.

**Aceite:**
```bash
pnpm -F @creche/dashboard test
```
- [ ] Teste: **cada agregação bate com contagem direta sobre a fixture** — número errado em painel público é grave
- [ ] Teste: filtros combinados não produzem dupla contagem
- [ ] Teste: unidade sem microárea (51 casos) aparece agregada por CRE, marcada
- [ ] Teste: unidade sem geo (20 casos) não some do total, só não aparece no mapa
- [ ] Teste: o aviso de dados anonimizados aparece em toda tela exportável
- [ ] Teste: exportar CSV produz os mesmos números da tela

---

### C-12 — Máscara de PII e revisão de privacidade
**Depende de:** C-07, C-11

**Aceite:**
```bash
pnpm test -- --grep pii
```
- [ ] Teste: telefone, CEP, nome, token e `aluno_anon` **nunca** aparecem em log, em nenhum nível
- [ ] Teste: mensagem de erro do provedor não vaza o número de destino
- [ ] Teste: URL com token não é registrada em log de acesso
- [ ] Teste: dashboard nunca expõe dado individual de criança — só agregado, com supressão de célula < 5
- [ ] `docs/privacidade/ripd.md` completo e revisado

---

### C-13 — Runbook operacional
**Depende de:** C-07, C-08

**Criar `docs/runbook.md`** com procedimento para: broadcast travado na fila · webhook fora do ar ·
template rejeitado pela Meta · prazo calculado errado (como corrigir sem reenviar para todos) · rollback de
disparo em andamento · número bloqueado pela Meta.

**Aceite:**
- [ ] Cada cenário tem sintoma, diagnóstico, comando e critério de resolvido
- [ ] Procedimento de **parada de emergência do broadcast** testado de verdade, não só escrito

---

## Portão de saída da Trilha C
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm -F @creche/worker run bench:broadcast
```
- [ ] C-01…C-13 concluídas ou bloqueadas em 🟡, com o entorno entregue
- [ ] Broadcast simulado de 70.000 destinos com provedor fake, memória estável
- [ ] `docs/templates-whatsapp.md`, `docs/runbook.md`, `docs/privacidade/ripd.md` completos
- [ ] Nenhum teste faz chamada de rede
- [ ] Relatório lista o que ficou pendente de C-1 e C-2

---

# INT — Integração final (as três trilhas juntas)

> Executar só quando A, B e C passarem seus portões. Um agente conduz; os três acompanham.

### INT-01 — Substituir os fakes pelas implementações reais
- [ ] `PortaProbabilidade` → API real de B-05; a suíte de contrato de A-02 continua verde
- [ ] `PortaNotificacao` → worker real de C-07
- [ ] Nenhuma mudança em `packages/contracts` foi necessária (se foi, registre por que o contrato falhou)

### INT-02 — Teste e2e do fluxo completo
Escrever este teste **na Semana 1**, vermelho, e ir esverdeando por partes.

> Uma família se inscreve com CEP de preferência e motivo → vê a probabilidade das 5 opções, com as mais
> próximas priorizadas → entra na fila com a pontuação da régua vigente → recebe WhatsApp com link de
> acompanhamento → é convocada → recebe a mensagem individual com documentos e prazo de 3 dias → efetiva a
> matrícula → o dashboard reflete a vaga preenchida e a fila reordenada.

- [ ] e2e verde em CI, sem rede externa
- [ ] Variante: família **não** matricula no prazo → vaga reciclada → próximo convocado → dashboard atualiza

### INT-03 — Carga integrada
- [ ] 82.690 inscrições e ~350.000 opções (pico real de 2024)
- [ ] Broadcast de 70.000 durante consulta de fila ativa, sem degradar o p95

### INT-04 — Revisão final
- [ ] Segurança: token, PII, enumeração, injeção
- [ ] Privacidade: RIPD assinado antes de qualquer piloto
- [ ] `docs/decisoes-abertas.md` zerado ou com pendências explicitamente aceitas
- [ ] Model card com a ressalva de dados anonimizados
- [ ] `CHANGELOG.md` da v1
