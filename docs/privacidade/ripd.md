# RIPD — Relatório de Impacto à Proteção de Dados Pessoais

**Sistema:** acompanhamento de inscrição em creche (portal do responsável, notificação por WhatsApp,
dashboard macro da SME) · **Base:** LGPD (Lei 13.709/2018), art. 5º XVII e art. 38
**Estado:** protótipo de demonstração sobre **dados anonimizados** — nenhum dado pessoal real é tratado
nesta fase. Este RIPD descreve o desenho para a fase com dados reais e o que já está implementado e testado.

## 1. Contexto e finalidade

Tratamento de dados de responsáveis e crianças inscritas no processo de matrícula em creches municipais,
com três finalidades: (a) informar a família sobre sua própria inscrição; (b) comunicar convocação e
prazos; (c) planejamento de rede pela SME em nível **agregado**.

Crianças são titulares com proteção reforçada (LGPD art. 14): todo tratamento aqui descrito atende ao
melhor interesse da criança, e a comunicação é sempre com o responsável.

## 2. Dados tratados

| Categoria | Campos | Sensibilidade |
|---|---|---|
| Identificação da inscrição | `inscricaoId` anônimo, opções de creche, situação na fila | baixa |
| Contato do responsável | telefone, e-mail, janelas e canal preferido (C-14) | média |
| **Contato adicional/emergência** (novo, A-09) | nome, parentesco, telefone de terceiro | média — dado de terceiro |
| **Endereços de referência** (novo, A-08) | CEP, bairro, rótulo | média — localização |
| **Justificativa da opção** (novo, A-08) | motivo (enum) + **texto livre** | **alta quando `PERICULOSIDADE`** — pode descrever ameaça à família |
| Histórico de contato (D-11) | tentativas, desfechos, **observação livre** | média/alta |
| Estimativa exibida (C-03) | probabilidade mostrada, quando, a quem | baixa, mas juridicamente relevante |

## 3. Bases legais

- Execução de políticas públicas (art. 7º III / art. 23) — inscrição, fila, convocação.
- **Consentimento** (art. 7º I) — exclusivamente para o canal WhatsApp (A-10): broadcast e cadência
  verificam consentimento por destinatário e a revogação bloqueia envio (testado em C-07 e C-09).
- Comunicação sem consentimento de canal **não silencia a família**: degrada para tarefa de ligação
  humana (C-08, C-09) — a política pública continua, só o canal muda.

## 4. Medidas implementadas (cada uma com teste verde)

| Risco | Mitigação implementada | Onde |
|---|---|---|
| Enumeração de inscrições pelo link | token opaco ≥128 bits, hash no banco, comparação em tempo constante, 404 único para todo caso negativo | C-01 |
| Sequestro de sessão por log | URL sanitizada (`/acompanhar/[token]`), token mascarado por padrão | C-12 `sanitizarUrlParaLog` |
| PII em log | `criarLogSeguro` mascara por nome de campo E por padrão, nos dois níveis, sem modo de desligar | C-12 `pii.ts` |
| Vazamento do texto de `PERICULOSIDADE` | campo `texto` some inteiro em qualquer log; no dashboard, só o **enum** atravessa a fronteira — teste prova com a fixture real | C-12, C-11 |
| Observação livre do histórico | mascarada em log; nunca entra em exportação agregada | C-12 |
| Reidentificação por agregado pequeno | supressão de célula < 5 em todo mapa/tabela pública | C-11 (`MINIMO_CELULA`) |
| Troca maliciosa de contato | alteração notifica o contato **anterior e o novo**; histórico de versões é append-only | C-14 |
| Fraude na fila pelo portal | lista fechada de campos editáveis; opção/régua/pontuação → 403 sempre | C-14 |
| Abuso do link (spam/enumeração) | rate limit por token, cota gasta mesmo com verificador errado | C-14 |
| Mensagem indevida em massa | dry-run obrigatório com comprovante; idempotência por (inscrição, template, ciclo); parada de emergência | C-07 |
| Falsificação de status de entrega | assinatura HMAC do webhook validada em tempo constante | C-08 |
| Disputa sobre estimativa mostrada | registro imutável (append-only + REVOKE/trigger no banco) do que cada família viu e quando | C-03 |

## 5. Minimização

- O evento `contato.registrado` **não carrega telefone** — só a referência da inscrição (testado, C-08).
- A amostra do dry-run de broadcast carrega só `inscricaoId`, nunca telefone (testado, C-07).
- Erro de provedor carrega tipo e código — nem credencial, nem destino (testado, C-05).
- Minimização é do **servidor**: campo que um perfil não pode ver não entra no payload (princípio D-09;
  a aplicação de perfis é da trilha D).

## 6. Auditoria de leitura (D-15) — dependência declarada

O acesso de servidores (unidade/SRE/SME) a dados individuais deve gerar trilha de auditoria de leitura.
Isso é escopo da trilha D (D-15). Compromissos da trilha C com essa auditoria:

- O portal do responsável só expõe dados da própria inscrição, mediante token — não há tela de C que
  liste crianças ou famílias.
- O dashboard macro **não tem** modo de drill-down individual; a menor granularidade é a célula
  agregada com supressão < 5.
- Os campos novos (contato de emergência, endereços, justificativa) ficam atrás da minimização de
  servidor e, quando D-15 existir, toda leitura individual deles deve ser auditada.

## 7. Retenção e descarte

- Token de acompanhamento: expira em 180 dias (padrão configurável) e é revogável; hash apenas.
- Histórico de contato e registro de estimativa: retenção pelo prazo de contestação administrativa do
  ciclo (a definir com o jurídico da SME) — o registro de estimativa é imutável durante a retenção.
- Fixtures e dados de demonstração: sintéticos e marcados `sintetico: true`; nunca alimentam indicador.

## 8. Direitos do titular

- Acesso e retificação de **contato**: autoatendimento pelo próprio portal (C-14), sem burocracia.
- Retificação de dados que afetam classificação: só no período de inscrição, na CRE — com registro.
- Revogação do consentimento de WhatsApp: bloqueia envio imediatamente (testado em C-07/C-09).
- Informação: `docs/conteudo-responsavel.md` reúne todo texto exibido; nenhum promete vaga.

## 9. Pendências para a fase com dados reais

1. 🟡 C-1 — contrato com BSP/Meta define o operador de dados do canal WhatsApp; exigir DPA.
2. 🟡 D-4 — decisão jurídica sobre visibilidade dos itens de pontuação e do texto de periculosidade
   por perfil de unidade; **bloqueia** o payload das telas operacionais.
3. D-15 — implementação da auditoria de leitura.
4. Nomear encarregado (DPO) e canal do titular antes de qualquer dado real.
