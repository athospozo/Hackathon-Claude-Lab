# INT — Integração final (as quatro trilhas juntas)

> Executar só quando A, B, C e D passarem seus portões de saída. Um agente conduz; os quatro acompanham.
> **Ler antes:** [`README.md`](README.md) e o portão de saída de cada trilha.

---

### INT-01 — Substituir os fakes pelas implementações reais

| Porta | Fake | Real |
|---|---|---|
| `PortaProbabilidade` (A-02) | `ProbabilidadeFake` | API de B-05 |
| `PortaNotificacao` (A-02) | `NotificacaoFake` | worker de C-07 |
| `PortaFilaClassificada` (D-02) | `FilaFake` | API de fila de A-07 |
| `PortaProximidade` (D-02) | `ProximidadeFake` | ranking de B-11 |
| `PortaContato` (D-02) | `ContatoFake` | worker de C-07/C-08 |

- [ ] Cada suíte de contrato do fake continua verde contra a implementação real — **o mesmo arquivo de teste**, dois alvos
- [ ] Nenhuma mudança em `packages/contracts` foi necessária. Se foi, registre em ADR **por que o contrato falhou** — é a lição mais valiosa do projeto para o próximo ciclo
- [ ] `docs/score-alocacao.md` e `docs/model-card.md` refletem os pesos e o estimador que realmente foram para produção

---

### INT-02 — Teste e2e do fluxo completo

Escrever este teste **na Semana 1**, vermelho, e ir esverdeando por partes.

> **Cenário principal.** Uma família se inscreve informando **endereço de residência e de trabalho**, uma
> **justificativa por opção** (residência / trabalho / periculosidade), **contato adicional de emergência** e
> **dia e horário preferenciais de contato** → vê a probabilidade das opções, com as creches **mais próximas
> de qualquer um dos endereços declarados** priorizadas e ordenadas → entra na fila com a pontuação da régua
> vigente → recebe WhatsApp com link de acompanhamento → a SRE simula e aplica a alocação em lote → a família
> é alocada e recebe a mensagem individual com documentos e prazo de 3 dias → a unidade vê o **raio-X** com os
> dois contatos, a janela de contato e o **Status do Processo**, registra uma **ligação sem sucesso** e depois
> uma bem-sucedida no histórico → a família efetiva a matrícula → o Status do Processo da unidade e o
> panorama da CRE refletem a vaga preenchida e a fila reordenada, com os mesmos números nas duas telas.

Variantes obrigatórias:

- [ ] **Recusa da vaga:** a família recusa e responde que **quer continuar na fila** → a vaga é reciclada, o
      próximo é alocado, a inscrição segue `ATIVA` nas outras opções, `recusas` sobe e `desistencias` **não**
- [ ] **Desistência total:** a família sai do processo → todas as opções encerram, `desistencias` conta **1**
      na CRE mesmo tendo 5 opções, e nenhuma nova alocação é gerada para ela
- [ ] **Prazo expirado:** a família não matricula no prazo → vaga volta ao pool → próximo alocado → painéis atualizam
- [ ] **Remanejamento:** a SRE simula remanejamento para drenar uma unidade com ociosidade alta, revisa os
      afetados indiretos, aplica → ociosidade agregada da CRE cai, **nenhuma prioridade é violada**, a família
      é notificada e o remanejamento entra no histórico de contato
- [ ] **Contato inalcançável:** telefone inválido → webhook `failed` → tarefa de ligação na janela declarada →
      3 tentativas sem sucesso → escalada visível no painel da SRE → o **contato de emergência** é usado
- [ ] e2e verde em CI, **sem rede externa**

---

### INT-03 — Carga integrada
- [ ] 82.690 inscrições e ~350.000 opções (pico real de 2024), 836 unidades, 11 CREs
- [ ] Broadcast de 70.000 mensagens **durante** consulta de fila e uso de painel, sem degradar o p95 de nenhum dos três
- [ ] Simulação de alocação do ciclo completo concorrente com leitura de painel, sem servir estado parcial
- [ ] Read models reconstruídos do zero a partir dos eventos, com os mesmos números do estado corrente

---

### INT-04 — Coerência de números entre telas (o teste que salva a credibilidade)

Um painel que discorda de outro painel do mesmo sistema é pior do que painel nenhum.

- [ ] O Status do Processo de uma unidade é **idêntico** no painel da unidade (D-12), no painel da SRE (D-13) e no dashboard da SME (C-11) — mesma fonte, `packages/core-metricas`
- [ ] A soma das unidades = microárea = CRE = município, sem dupla contagem (microárea `7.28` duplicada, §5.5)
- [ ] O prazo mostrado no portal (C-10), no WhatsApp (C-09) e no raio-X (D-10) é o mesmo timestamp
- [ ] Exportações em CSV de todas as telas batem com as telas
- [ ] Nenhuma métrica é calculada em dois lugares — varredura de código como parte do aceite

---

### INT-05 — Revisão final
- [ ] **Segurança:** token de acompanhamento, PII em log, enumeração de id, injeção, escopo de perfil (D-09)
- [ ] **Privacidade:** RIPD assinado antes de qualquer piloto, cobrindo os campos novos (justificativa por opção, endereços múltiplos, contato de emergência, histórico de contato) e a auditoria de leitura (D-15)
- [ ] **Minimização verificada:** nenhum payload de perfil de unidade contém item de pontuação ou texto de periculosidade
- [ ] `docs/decisoes-abertas.md` zerado ou com pendências explicitamente aceitas e assinadas
- [ ] Model card com a ressalva de dados anonimizados; `docs/score-alocacao.md` com os pesos vigentes
- [ ] `CHANGELOG.md` da v1
