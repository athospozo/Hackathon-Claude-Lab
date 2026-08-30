# Trilha D — Seleção, Matrícula e Remanejamento

> **Agente D.** Executar após o portão de saída da S0. Roda em paralelo com A, B e C, sem esperá-las.
> **Ler antes da primeira tarefa:** [`README.md`](README.md) e [`FATOS-DOS-DADOS.md`](FATOS-DOS-DADOS.md) — em
> especial §4 (a perda de 38,2 % entre alocação e matrícula, que é a razão desta trilha existir) e §6 (as 11 CREs).

**Objetivo:** o sistema unificado que recebe a inscrição classificada e leva até a matrícula — com **dois
níveis de acesso** (regional e unidade), score formalizado de alocação e realocação, e o histórico de contato
que hoje não existe em lugar nenhum.

> ### 📌 Nomenclatura: SRE = CRE
> O pedido fala em **SRE** (Secretaria/Superintendência Regional de Ensino); os dados deste repositório
> chamam o mesmo nível de **CRE** (Coordenadoria Regional de Educação), coluna `CRE` no arquivo geo e campo
> `cre` no shapefile, com **11 valores** (§6). São o mesmo escopo administrativo. O código usa **`CRE`**
> (é o que está no dado); a interface usa o rótulo que a SME preferir, configurável em um só lugar.
> Registrar em `docs/glossario.md`.

### Por que esta trilha é separada de A

A fronteira é uma frase: **A decide quem tem direito; D decide quem fica com qual vaga.**

| Trilha A é dona de | Trilha D é dona de |
|---|---|
| inscrição, respostas, régua, pontuação | oferta de vagas por ciclo |
| ordenação da fila e desempate | alocação: qual vaga vai para quem |
| `calcularPrazo` (função pura) | matrícula, recusa, desistência, remanejamento |
| auditoria da fila | métricas do Status do Processo |
| eventos `pontuacao.calculada`, `fila.reordenada`, `prazo.expirado` | painéis SRE e unidade, histórico de contato |

**A única dependência de código entre A e D** é `calcularPrazo`, importado de `@creche/core-inscricao`. É
função pura, sem I/O. Fora dela, D **não lê o banco de A** e A **não lê o banco de D** — a comunicação é por
evento e por read model, ambos declarados em `@creche/contracts`. Se você se pegar escrevendo um `JOIN` entre
os dois contextos, pare: o contrato está faltando.

### Propriedade de arquivos (só o agente D edita)
```
packages/core-alocacao/**   packages/core-metricas/**   packages/autorizacao/**
apps/api/src/selecao/**     apps/api/src/matricula/**   apps/api/src/painel/**
apps/worker/src/alocacao/**
apps/painel/**
docs/score-alocacao.md      docs/papeis-e-acessos.md    docs/adr/*-alocacao-*.md
```
Mudança em `packages/contracts/**` → commit separado `CONTRACT:` + aviso às outras três trilhas no relatório.

### Níveis
| Nível | Tarefas | Entrega |
|---|---|---|
| **D0 — Estado, oferta e integração** | D-01 … D-05 | Máquina de estados correta e as 6 estatísticas com invariante |
| **D1 — Score e alocação** | D-06 … D-08 | Alocação em lote, simulável, com score auditável |
| **D2 — Acesso e painéis** | D-09 … D-13 | Dois níveis de acesso, raio-X, histórico de contato, painéis |
| **D3 — Remanejamento e garantias** | D-14 … D-16 | Remanejamento com simulação, auditoria de leitura, carga |

---

## D0 — Estado, oferta e integração

### D-01 — Máquina de estados da vaga e da inscrição 🟡 D-5
**Depende de:** S0-02 · **Bloqueia:** D-04, D-05, D-07

O erro que estraga todo painel de gestão é confundir **recusa** com **desistência**. São grãos diferentes:

- **Recusa** é da **vaga**: a família disse não para *aquela* unidade. Ela continua na fila das outras opções.
- **Desistência** é do **processo**: a família saiu. Todas as opções dela morrem juntas.

Contar recusa como desistência infla a evasão e faz a rede achar que não há demanda. Contar desistência como
recusa deixa fantasma na fila e gera convocação para quem não existe mais.

**Criar:** `packages/core-alocacao/src/estado/maquina.ts` — transições como dado, não como `switch`.

Estado por **opção** (`EstadoOpcao`):
```
CLASSIFICADA → ALOCADA_AGUARDANDO_RESPONSAVEL → MATRICULADA
                          │                   ├→ RECUSADA_PELO_RESPONSAVEL
                          │                   └→ PRAZO_EXPIRADO → CLASSIFICADA (volta à fila)
                          └→ REMANEJADA (para outra opção/unidade)
CLASSIFICADA → PRETERIDA (outra opção da mesma inscrição virou matrícula)
CLASSIFICADA → ENCERRADA_SEM_VAGA (fim do ciclo)
```
Estado por **inscrição** (`EstadoInscricao`): `ATIVA` → `MATRICULADA` | `DESISTENCIA` | `ENCERRADA_SEM_VAGA`.

> 🟡 **PARE E PERGUNTE (D-5):** a semântica oficial dos 8 valores de `situacao` do histórico. O mapeamento
> proposto está em `FATOS-DOS-DADOS.md` §4 e é **proxy não validado**. Implemente a tabela de mapeamento como
> **dado** (`mapeamento-situacao.json`), nunca como código, e carimbe "interpretação não validada" em toda
> tela que a use. Trocar o mapeamento não pode exigir deploy.

**Aceite:**
```bash
pnpm -F @creche/core-alocacao test maquina
```
- [ ] Teste: transição inválida (ex.: `MATRICULADA → ALOCADA_AGUARDANDO_RESPONSAVEL`) é rejeitada com erro tipado
- [ ] Teste: `RECUSADA_PELO_RESPONSAVEL` em uma opção **mantém** as outras opções da inscrição em `CLASSIFICADA`
- [ ] Teste: `DESISTENCIA` na inscrição encerra **todas** as opções, em uma única transação
- [ ] Teste: `MATRICULADA` em uma opção move as demais para `PRETERIDA`, não para `RECUSADA`
- [ ] Teste: `PRAZO_EXPIRADO` devolve a opção para `CLASSIFICADA` com a **posição original** na fila preservada
- [ ] Teste: toda transição registra autor, timestamp e motivo — sem exceção, verificado por property
- [ ] Property: a partir de qualquer estado, aplicar transições válidas nunca chega a estado fora do enum
- [ ] Teste: o mapeamento de `situacao` histórica vem de arquivo de dados; trocar o arquivo muda o resultado sem recompilar

**Proibido:** um único campo `status: string`. Estado de opção e estado de inscrição são dois campos, com
invariante entre eles verificado no banco.

---

### D-02 — Integração com a inscrição: eventos e fakes
**Depende de:** S0-02 · **Bloqueia:** D-06, D-07, D-11, D-12 · **Faça esta primeiro**

Sem isto, D espera A e C ficarem prontas. Com isto, D é autossuficiente — é o análogo de A-02.

**Criar:** `packages/core-alocacao/src/portas/`
```ts
export interface PortaFilaClassificada {          // vem de A
  filaDe(unidadeId: UnidadeId, g: Grupamento, h: Horario, ciclo: string): Promise<ItemFila[]>;
}
export interface PortaProximidade {               // vem de B
  distancias(origens: EnderecoReferencia[], unidades: UnidadeId[]): Promise<Map<UnidadeId, number | null>>;
}
export interface PortaContato {                   // vem de C
  solicitarContato(pedido: PedidoContato): Promise<void>;
}
export interface PortaEventos {
  publicar(evento: EventoDominio): Promise<void>;
}
```
Fakes em `test/fakes/`, todos determinísticos. `FilaFake` lê `fixtures/fila-classificada.json`.

Consumo de eventos de A (`pontuacao.calculada`, `fila.reordenada`, `prazo.expirado`) via outbox/BullMQ, com
**idempotência por `(tipo, agregadoId, seq)`** e tolerância a reentrega e a chegada fora de ordem.

**Aceite:**
```bash
pnpm -F @creche/core-alocacao test portas
pnpm -F @creche/worker test consumo-eventos
```
- [ ] Teste: todo fake devolve o mesmo valor para a mesma entrada, sempre
- [ ] Teste: saída dos fakes valida contra os schemas de `@creche/contracts`
- [ ] Teste: evento reentregue 3× produz **um** efeito (idempotência por `seq`)
- [ ] Teste: `fila.reordenada` com `seq` menor que o já processado é **ignorado**, não aplicado
- [ ] Teste: nenhum arquivo de `core-alocacao` importa `core-inscricao` além de `calcularPrazo`
- [ ] Teste: nenhum arquivo de D acessa tabela de A (verificado por lint de import + revisão do schema)

**Proibido:** `Math.random()` em fake. `SELECT` em tabela da Trilha A.

---

### D-03 — Oferta de vagas por ciclo
**Depende de:** S0-03 · **Bloqueia:** D-04, D-07

Não existe "vaga ociosa" sem saber quantas vagas existem. O denominador vem de `OferecimentosEvagas/`
(`totalalunoscreche20XX.xlsx` para públicas, `Parceiras20XX.xlsx` para conveniadas).

Tabela `oferta_vaga (ciclo, unidadeId, grupamento, horario, vagasTotais, vagasReservadas, fonte, atualizadoEm)`.

`vagasReservadas` é a reserva administrativa (laudo, determinação judicial, continuidade) que **não** entra no
pool de alocação automática. Sem esse campo, o painel promete vaga que não existe.

**Aceite:**
```bash
pnpm -F @creche/api test oferta
```
- [ ] Teste: oferta carregada dos XLSX de 2021–2025, com `unidadeId` normalizado (B-01)
- [ ] Teste: unidade com oferta e **sem** inscrição aparece com fila zero — é o caso mais interessante para o gestor
- [ ] Teste: unidade com inscrição e **sem** oferta cadastrada é listada como pendência, não tratada como 0 vagas
- [ ] Teste: `vagasTotais` negativo ou não inteiro → rejeitado na carga
- [ ] Teste: duas cargas do mesmo ciclo são idempotentes (upsert por chave, sem duplicar)
- [ ] Teste: alteração de `vagasTotais` no meio do ciclo gera evento `oferta.alterada` e fica na auditoria

**Proibido:** inferir `vagasTotais` a partir do número de matrículas. Vaga ociosa é justamente a diferença;
inferir o total das matrículas faz a ociosidade valer zero por construção.

---

### D-04 — As 6 estatísticas do Status do Processo (definição canônica)
**Depende de:** D-01, D-03 · **Bloqueia:** D-11, D-12, C-11

> **Esta tarefa é a definição única e canônica das métricas.** Trilha C (C-11) e os painéis de D-12/D-13
> **consomem** daqui, não recalculam. Duas definições de "vaga ociosa" no mesmo sistema = dois números
> diferentes na mesma reunião = o painel perde a confiança e ninguém mais usa.

**Criar:** `packages/core-metricas/src/status-processo.ts` — função **pura**, sem I/O:
```ts
export function statusDoProcesso(escopo: EscopoMetrica, fatos: FatosDoCiclo): StatusDoProcesso;
```

| Métrica | Definição exata | Grão |
|---|---|---|
| `vagasTotais` | `oferta_vaga.vagasTotais` do ciclo | unidade × grupamento × horário |
| `matriculados` | opções em `MATRICULADA` | idem |
| `alocadosAguardandoResponsavel` | opções em `ALOCADA_AGUARDANDO_RESPONSAVEL` com prazo **vigente** | idem |
| `vagasOciosas` | `vagasTotais − vagasReservadas − matriculados − alocadosAguardandoResponsavel` | idem |
| `recusas` | opções em `RECUSADA_PELO_RESPONSAVEL` — **da vaga em questão** | idem |
| `desistencias` | inscrições em `DESISTENCIA` que tinham ao menos uma opção nesta unidade | idem, atribuída à unidade |

Três armadilhas que **têm** teste:

1. **Ociosa desconta reserva viva.** `vagasOciosas = totais − matriculados` está errado: ignora quem está com
   a vaga reservada e prazo correndo. Erra para cima e provoca alocação dupla da mesma vaga.
2. **Ociosa pode dar negativo** se houver overbooking (`fatorConvocacao > 1`, 🟡 A-3). Não esconda com
   `Math.max(0, …)`: exponha `sobrealocacao: number` e `vagasOciosas: 0`. Gestor precisa **ver** a
   sobrealocação, não descobrir depois.
3. **Desistência não é somável entre unidades.** A mesma família desistente aparece nas 5 unidades que
   escolheu. Somar as unidades conta 5 desistências onde há 1. Toda agregação acima de unidade
   (microárea, CRE, município) usa **contagem distinta de inscrição**, e o contrato marca a métrica como
   `naoSomavel: true`.

**Aceite:**
```bash
pnpm -F @creche/core-metricas test status-processo
```
- [ ] Invariante: `matriculados + alocadosAguardando + vagasOciosas + sobrealocacao_ajustada === vagasTotais − vagasReservadas`, para toda fixture
- [ ] Property (fast-check): a invariante acima vale para qualquer combinação de fatos válidos
- [ ] Teste: reserva viva **reduz** `vagasOciosas`; prazo expirado **devolve** a vaga a `vagasOciosas`
- [ ] Teste: overbooking produz `vagasOciosas: 0` e `sobrealocacao > 0` — nunca ociosas negativas
- [ ] Teste: desistência de uma família com 5 opções conta **1** no total de CRE e **1** em cada unidade, com `naoSomavel: true`
- [ ] Teste: recusa em uma unidade **não** aparece como recusa nas outras opções da mesma inscrição
- [ ] Teste: cada métrica bate com contagem direta (`COUNT` ingênuo) sobre a fixture — teste cruzado obrigatório
- [ ] Teste: agregar unidade → microárea → CRE → município dá o mesmo total, sem dupla contagem (atenção à microárea `7.28` duplicada, §5.5)

**Proibido:** métrica calculada em SQL de dashboard. A definição mora na função pura; o SQL só alimenta os fatos.

---

### D-05 — Registro de recusa e de desistência 🟡 D-6
**Depende de:** D-01

A pergunta que separa os dois casos precisa ser feita explicitamente, no momento da recusa:
**"você quer continuar na fila das suas outras opções?"** Sim → recusa. Não → desistência. Não existe inferir.

> 🟡 **PARE E PERGUNTE (D-6):** a desistência total pode ser registrada **pela unidade/SRE**, ou é ato
> exclusivo do responsável (pelo portal de C-02 ou por termo)? Desistência registrada por terceiro sem
> evidência é o tipo de ato que volta como processo judicial. Padrão provisório: unidade **pode** registrar,
> mas o registro exige `evidencia` (canal + quem informou + observação) e o responsável recebe notificação da
> baixa, com prazo para contestar. Não afrouxe isso sozinho.

**Aceite:**
```bash
pnpm -F @creche/api test recusa-desistencia
```
- [ ] Teste: recusa sem a resposta da pergunta discriminadora → 400, não assume nada
- [ ] Teste: recusa registrada mantém a inscrição `ATIVA` e libera a vaga (evento `vaga.liberada`)
- [ ] Teste: desistência encerra todas as opções e **não** libera vaga duas vezes se já havia recusa
- [ ] Teste: desistência registrada por perfil de unidade exige `evidencia` preenchida → sem ela, 400
- [ ] Teste: toda desistência dispara notificação ao responsável (evento para C), com prazo de contestação
- [ ] Teste: desistência é **reversível** por perfil SRE, com justificativa, e a reversão fica na auditoria
- [ ] Teste: recusa e desistência aparecem corretamente separadas em `statusDoProcesso` (D-04)

---

## D1 — Score e alocação

### D-06 — Score de alocação e realocação 🟡 D-1
**Depende de:** D-02, D-04 · **Bloqueia:** D-07, D-14

> **A regra mais importante da trilha, e a mais fácil de errar:** ociosidade **nunca** reordena prioridade.

O sistema tem **duas** decisões distintas, e a confusão entre elas é o que gera injustiça e ação judicial:

| Decisão | Quem responde | Como se decide |
|---|---|---|
| **Quem é atendido primeiro** | Trilha A (`ordemDeAtendimento`) | Lexicográfico: `pontuação normalizada DESC → desempates da régua → dataInscricao ASC → hash estável`. **D não altera.** |
| **Qual vaga é oferecida a quem já está na vez** | Trilha D (`scoreCasamento`) | Soma ponderada, configurável |

```ts
// puro, sem I/O
export function scoreCasamento(c: Candidato, v: VagaDisponivel, pesos: PesosCasamento): ScoreCasamento;

// score = w_ord · f_ordem(ordemOpcao)          // 1ª opção vale mais — 38,3 % vs 7,5 % medido (§4)
//       + w_prox · f_prox(distanciaKm)          // menor distância a QUALQUER endereço declarado (A-08)
//       + w_just · f_just(justificativa)        // aderência à justificativa daquela opção
//       + w_ocio · f_ocio(ociosidadeRelativa)   // desempata a favor de esvaziar vaga ociosa
```

`f_ocio` é o que atende ao pedido de considerar vagas ociosas — e ele só entra **depois** de definido *quem*
é atendido: entre as vagas viáveis para *este* candidato, prefere a unidade com maior ociosidade relativa.
Resultado: a ociosidade é drenada sem que ninguém passe na frente de quem tem mais pontos.

O retorno é auditável: `{ total, componentes: {ordem, proximidade, justificativa, ociosidade}, pesosUsados,
versaoScore }`. Sem os componentes, ninguém consegue explicar uma alocação seis meses depois.

> 🟡 **PARE E PERGUNTE (D-1)** os pesos. Padrão provisório documentado:
> `w_ord = 0.45 · w_prox = 0.30 · w_just = 0.15 · w_ocio = 0.10`. Vêm de configuração versionada em banco,
> nunca de constante no código, e a versão usada fica gravada em cada alocação.

**Aceite:**
```bash
pnpm -F @creche/core-alocacao test score
```
- [ ] **Property (a garantia central):** para quaisquer pesos válidos e qualquer estado de ociosidade, se
      `pontuacaoNormalizada(i) > pontuacaoNormalizada(j)`, então `i` é atendido antes de `j`. Gerar pesos e
      ociosidades aleatórios com fast-check e não achar contraexemplo
- [ ] Teste: aumentar a ociosidade de uma unidade **não muda** a ordem de atendimento de ninguém
- [ ] Teste: com `w_ocio = 0`, a alocação ignora ociosidade por completo
- [ ] Teste: com `w_prox = 0`, unidade a 30 km empata com a da esquina
- [ ] Teste: `ordemOpcao = 1` pontua mais que `= 5`, mantido o resto
- [ ] Teste: justificativa `PERICULOSIDADE` na opção não é ignorada por `f_just` (peso > 0 configurado)
- [ ] Teste: pontuação de 2021 (máx 465) e de 2025 (máx 100) só entram normalizadas — pontuação crua causa erro explícito (B-07)
- [ ] Teste: o score devolve todos os componentes e a `versaoScore`; nenhum componente ausente
- [ ] Teste: mesmo input → mesmo score, bit a bit (determinismo, sem `Date.now()` interno)
- [ ] `docs/score-alocacao.md` escrito: fórmula, pesos vigentes, o que o score **não** faz

**Proibido:** somar pontuação da régua dentro do `scoreCasamento`. A prioridade é lexicográfica e vem de A;
misturar as duas coisas em um número só é exatamente o erro que esta tarefa existe para evitar.

---

### D-07 — Alocação em lote com simulação obrigatória 🟡 A-3, 🟡 D-2
**Depende de:** D-03, D-06 · **Bloqueia:** D-08, D-14

Alocar em lote é irreversível na prática: manda mensagem para milhares de famílias. Então **simular primeiro
é obrigatório**, no mesmo espírito do dry-run de C-07.

```ts
export function simularAlocacao(estado: EstadoDoCiclo, pesos: PesosCasamento): PlanoDeAlocacao;
export async function aplicarPlano(plano: PlanoDeAlocacao, autor: Autor): Promise<ResultadoAplicacao>;
```

`PlanoDeAlocacao` traz, por candidato: vaga proposta, score com componentes, alternativas descartadas e o
motivo. O gestor aprova o plano; a aplicação é atômica e referencia o `planoId`.

Algoritmo: guloso sequencial pela `ordemDeAtendimento`, escolhendo a vaga de maior `scoreCasamento` entre as
viáveis. Guloso, e não *matching* ótimo, por uma razão específica: **é explicável** — "chegou a sua vez e,
das vagas disponíveis para você, esta foi a melhor". Um algoritmo de emparelhamento estável (Gale-Shapley)
produziria resultado global melhor e é a alternativa registrada em `docs/adr/`, mas explicar estabilidade em
audiência é caro. Se algum dia trocar, é por ADR nova, não por refatoração silenciosa.

> 🟡 **PARE E PERGUNTE (D-2):** o sistema pode alocar em unidade que a família **não escolheu**? É o único
> jeito de casar uma vaga ociosa distante com uma família da fila. Padrão provisório: **não aloca** — gera
> uma **oferta** que a família aceita ou recusa pelo portal (C-02/C-10), e só o aceite vira alocação.
> Recusar oferta fora das opções declaradas **não** conta como recusa nem como desistência.
>
> 🟡 **A-3 (overbooking):** `fatorConvocacao` com padrão **`1.0`** (sem overbooking) e teto rígido. Convocar
> mais gente do que há vaga é política pública, não engenharia.

**Aceite:**
```bash
pnpm -F @creche/core-alocacao test alocacao
pnpm -F @creche/worker test lote-alocacao
```
- [ ] Teste: `aplicarPlano` sem simulação prévia → recusado com erro tipado
- [ ] Teste: plano aplicado duas vezes → efeito **uma** vez (idempotência por `planoId`)
- [ ] Teste: a mesma vaga nunca é alocada a dois candidatos, nem sob concorrência (teste com transação paralela)
- [ ] Teste: `fatorConvocacao = 1.0` aloca exatamente `vagasOciosas`; `> 1.0` respeita teto rígido
- [ ] Teste: candidato já `MATRICULADA` em outra opção não entra no plano
- [ ] Teste: unidade que não oferece o grupamento/horário pedido nunca aparece como vaga viável
- [ ] Teste: aplicação falha no meio → **nada** foi aplicado (atomicidade), estado anterior íntegro
- [ ] Teste: cada alocação emite `candidato.admitido` com `prazoMatriculaAte` de `calcularPrazo` (A-11)
- [ ] Teste: plano é reproduzível — mesmo estado e mesmos pesos produzem plano idêntico
- [ ] Teste de carga: simular 71.949 inscrições × ~5 opções contra 836 unidades em < 60 s

**Proibido:** `Promise.all` sobre o lote inteiro. Aplicar plano sem `planoId` gravado.

---

### D-08 — Reciclagem de vaga e antiociosidade
**Depende de:** D-05, D-07

O ciclo que fecha o buraco de 38,2 % (§4): vaga não confirmada volta ao pool **rápido**, e o próximo da fila
é alocado sem intervenção manual.

Gatilhos: `prazo.expirado` (evento de A-12) · recusa (D-05) · desistência (D-05) · `oferta.alterada` (D-03).

**Aceite:**
```bash
pnpm -F @creche/worker test reciclagem
```
- [ ] Teste: prazo expirado libera a vaga **exatamente uma vez** — rodar o job 3× produz 1 liberação
- [ ] Teste: matrícula efetivada no último segundo do prazo **não** é reciclada (teste de borda no segundo)
- [ ] Teste: vaga liberada é alocada ao próximo pela `ordemDeAtendimento` de A, não por ordem de chegada
- [ ] Teste: recusa libera a vaga e o candidato **continua** na fila das outras opções
- [ ] Teste: redução de `vagasTotais` no meio do ciclo **não** desmatricula ninguém — gera pendência para o SRE
- [ ] Teste: rodada de reciclagem em unidade sem fila não gera evento nem mensagem
- [ ] Teste: tempo entre `prazo.expirado` e nova alocação é medido e exposto como métrica (`latencia_reciclagem`)

---

## D2 — Acesso e painéis

### D-09 — Papéis, escopo territorial e minimização de dados 🟡 D-4
**Depende de:** S0-02 · **Bloqueia:** D-10, D-11, D-12, D-13

Os dois níveis de acesso pedidos, mais os perfis que eles implicam:

| Perfil | Escopo | Vê |
|---|---|---|
| `SME_ADMIN` | município | agregado; individual só com auditoria |
| `SRE_GESTOR` | uma CRE (1 de 11) | todas as unidades da CRE, panorama, classificação, remanejamento |
| `SRE_TECNICO` | uma CRE | igual ao gestor, **sem** aplicar remanejamento (só simular) |
| `UNIDADE_GESTOR` | uma unidade | candidatos que escolheram ou foram alocados **na própria unidade** |
| `UNIDADE_SECRETARIA` | uma unidade | igual, **sem** registrar desistência total |

**Minimização é a parte séria.** Os itens da régua de pontuação incluem violência doméstica (`perg_id 17`),
uso abusivo de drogas (16), familiar presidiário (12), refúgio (23) e deficiência (25/31) — isso é **dado
pessoal sensível** (LGPD art. 11), não "campo do formulário". A unidade precisa saber *a pontuação e a
posição*; não precisa saber *por quê*.

> 🟡 **PARE E PERGUNTE (D-4):** a unidade pode ver os **itens** da pontuação, ou só o total?
> Padrão provisório, deliberadamente restritivo: unidade vê `pontuacaoTotal`, posição e faixa; **não** vê os
> itens. SRE vê os itens **com justificativa registrada e acesso auditado** (D-15). Idem para o texto livre
> de justificativa `PERICULOSIDADE`, que pode narrar violência: a unidade vê a **categoria**, o texto fica no
> nível SRE. Afrouxar isso é decisão da SME com o jurídico, nunca do agente.

**Aceite:**
```bash
pnpm -F @creche/autorizacao test papeis
```
- [ ] Teste: `UNIDADE_*` acessando candidato de outra unidade → **404 genérico** (não 403 — 403 confirma que o registro existe)
- [ ] Teste: `SRE_*` de CRE 3 acessando unidade da CRE 7 → 404 genérico
- [ ] Teste: itens da pontuação **ausentes do payload** para perfil de unidade — verificado no JSON serializado, não só no tipo
- [ ] Teste: texto livre de `PERICULOSIDADE` ausente do payload de unidade
- [ ] Teste: `SRE_TECNICO` consegue simular remanejamento e **falha** ao aplicar
- [ ] Teste: `UNIDADE_SECRETARIA` falha ao registrar desistência total
- [ ] Property: para todo endpoint e todo perfil, o payload nunca contém campo fora da lista permitida daquele perfil (varredura automática de todas as rotas — teste que cresce sozinho quando alguém adiciona rota)
- [ ] Teste: escopo vem do vínculo do usuário no banco, nunca de parâmetro da requisição
- [ ] `docs/papeis-e-acessos.md` com a matriz perfil × campo × operação

**Proibido:** filtrar campo sensível no front-end. Se chegou no navegador, vazou.

---

### D-10 — Raio-X do candidato (o que a unidade vê)
**Depende de:** D-01, D-09

A tela que hoje não existe: a unidade recebe um nome numa lista e não sabe como falar com a família.

| Bloco | Conteúdo | Origem |
|---|---|---|
| Identificação | criança, nascimento (ano-mês), grupamento e horário pretendidos | A |
| Contatos | telefone padrão + **contato adicional/emergência** (nome, parentesco, telefone), com `verificadoEm` | A-09 |
| Melhor hora de ligar | janela declarada + canal preferido, com **destaque se agora está na janela** | A-09 |
| Justificativa da opção | categoria da justificativa **desta** unidade (residência/trabalho/periculosidade/…) | A-08 |
| Classificação | `pontuacaoTotal`, posição na fila, faixa — **sem os itens** (D-09) | A |
| Status do processo | estado da opção e da inscrição, prazo se houver, contagem regressiva | D-01 |
| Histórico de contato | timeline completa | D-11 |

Regra de conteúdo: **nenhum campo aparece vazio sem explicação.** "Sem telefone cadastrado" é informação
acionável; um espaço em branco é bug aos olhos de quem usa.

**Aceite:**
```bash
pnpm -F @creche/painel test raio-x
```
- [ ] Teste: renderiza completo a partir de fixture, sem A, B ou C implementadas
- [ ] Teste: candidato sem contato adicional mostra "não informado" e um caminho para solicitar à família
- [ ] Teste: contato com `verificadoEm` antigo (> 12 meses) aparece marcado como **possivelmente desatualizado**
- [ ] Teste: "está na janela de contato agora" calculado em `America/Sao_Paulo`, com relógio injetado
- [ ] Teste: itens da pontuação e texto de periculosidade não aparecem no DOM para perfil de unidade
- [ ] Teste: acessível — teclado, contraste AA, `lang="pt-BR"`; legível em 360 px
- [ ] Teste: aviso de dados anonimizados presente
- [ ] Teste: abrir o raio-X gera registro de auditoria de leitura (D-15)

---

### D-11 — Histórico de contato
**Depende de:** D-02, D-09 · **Bloqueia:** D-12

O pedido do responsável que muda de telefone e de e-mail toda hora só é resolvível se o sistema souber
**o que já foi tentado, por qual canal, e o que aconteceu**. Hoje isso mora na cabeça de quem atende.

Modelo `contato (inscricaoId, unidadeId?, quando, canal, direcao, autor, desfecho, observacao?, proximoPasso?, proximaTentativaEm?)`.

- `canal`: `WHATSAPP` · `LIGACAO` · `PRESENCIAL` · `EMAIL` · `SMS`
- `direcao`: `SAIDA` · `ENTRADA` (a família também procura a escola — e isso é o sinal mais valioso)
- `desfecho`: `FALOU_COM_RESPONSAVEL` · `FALOU_COM_TERCEIRO` · `NAO_ATENDEU` · `NUMERO_INVALIDO` ·
  `MENSAGEM_ENTREGUE` · `MENSAGEM_LIDA` · `COMPARECEU` · `PROMETEU_COMPARECER` · `SEM_SUCESSO_OUTRO`
- Fontes: automática de C-07/C-08 (envio e webhook do WhatsApp) e manual da unidade/SRE.

**A exigência de UX é um requisito de aceite, não um detalhe:** registrar um contato tem que custar
**≤ 2 interações** e **não pode exigir texto livre**. Um formulário com campo obrigatório de observação
garante histórico vazio em três semanas — a unidade simplesmente para de registrar, e o painel passa a mentir.

Derivados que aparecem na lista: `tentativasSemSucesso`, `diasSemContato`, badge `NUNCA_CONTATADO`, badge
`3+ TENTATIVAS SEM SUCESSO` (gatilho de escalada para a SRE).

**Aceite:**
```bash
pnpm -F @creche/api test historico-contato
pnpm -F @creche/painel test timeline
```
- [ ] Teste: envio de WhatsApp de C-07 e webhook de C-08 entram na timeline **sem** digitação manual
- [ ] Teste: timeline ordenada por `quando` desc, com canal, autor e desfecho visíveis sem clique
- [ ] Teste: registrar contato em 2 interações — botões de desfecho pré-definidos, observação **opcional**
- [ ] Teste: `tentativasSemSucesso` zera ao primeiro `FALOU_COM_RESPONSAVEL`
- [ ] Teste: 3 tentativas sem sucesso geram pendência visível para o SRE (escalada)
- [ ] Teste: contato registrado por unidade A não é visível para unidade B (D-09), mas é para a SRE das duas
- [ ] Teste: telefone aparece mascarado na timeline e **nunca** em log (C-12)
- [ ] Teste: `proximaTentativaEm` respeita a janela de contato declarada (A-09)
- [ ] Teste: 500 contatos na mesma inscrição paginam sem travar a tela

**Proibido:** campo de observação obrigatório. Timeline que exige recarregar a página para mostrar o contato
que a pessoa acabou de registrar.

---

### D-12 — Painel da unidade
**Depende de:** D-04, D-10, D-11

Uma tela: a secretária da creche abre de manhã e sabe o que fazer hoje.

| Bloco | Pergunta que responde |
|---|---|
| **Status do Processo** (as 6 métricas de D-04) | como está minha unidade agora |
| Aguardando responsável, ordenado por prazo | quem eu preciso ligar **hoje** |
| Nunca contatados / 3+ tentativas | quem está caindo no vazio |
| Matrículas do dia + pendência de documento | o que fechar antes de o dia acabar |
| Vagas ociosas por grupamento e horário | onde eu tenho vaga sobrando agora |
| Fila da unidade, com posição e justificativa | quem vem depois |
| Contatos entrantes sem resposta | quem me procurou e não teve retorno |

> 📊 Antes da primeira linha de gráfico, carregue a skill `dataviz` — paleta, forma e layout de KPI.

Regra de projeto: **o painel é uma fila de trabalho, não um relatório.** Todo número grande é clicável e leva
à lista de pessoas por trás dele. Um KPI que não abre não muda comportamento nenhum.

**Aceite:**
```bash
pnpm -F @creche/painel test painel-unidade
```
- [ ] Teste: cada métrica bate com `statusDoProcesso` de D-04 — o painel **não** recalcula nada
- [ ] Teste: todo KPI navega para a lista correspondente, e a contagem da lista é igual à do KPI
- [ ] Teste: "prazos vencendo em 24 h" usa `America/Sao_Paulo` e relógio injetado
- [ ] Teste: unidade sem oferta cadastrada mostra pendência, não zeros silenciosos
- [ ] Teste: sobrealocação aparece como alerta explícito (D-04), não como ociosas = 0
- [ ] Teste: filtros de grupamento e horário não produzem dupla contagem
- [ ] Teste: exportar CSV devolve exatamente os números da tela, com o aviso de dados anonimizados
- [ ] Teste: carrega em < 2 s com a maior unidade da fixture
- [ ] Teste: nenhum dado individual de criança fora do escopo da unidade (D-09)

---

### D-13 — Painel do SRE/CRE
**Depende de:** D-04, D-09, D-12

O gestor regional precisa ver o **panorama da região administrada** e agir sobre ele.

| Bloco | Pergunta que responde |
|---|---|
| Panorama de vagas da CRE, por unidade e microárea | onde tem vaga e onde tem fila, na minha região |
| Ranking de ociosidade × fila por microárea | qual desequilíbrio eu corrijo primeiro |
| Funil do ciclo: classificados → alocados → matriculados → perdidos | onde estou perdendo gente |
| Unidades com pior conversão de alocação em matrícula | qual unidade precisa de apoio operacional |
| Escaladas de contato (3+ tentativas) | quais famílias a rede está perdendo por não conseguir falar |
| Simulação de remanejamento (D-14) | o que acontece se eu remanejar |
| Mapa das microáreas da CRE + nascidos vivos | onde falta creche de verdade |

Escala: a CRE 7 tem 31 microáreas e a CRE 11 tem 6 (§6). Testar nos dois extremos.

**Aceite:**
```bash
pnpm -F @creche/painel test painel-sre
```
- [ ] Teste: gestor da CRE 3 vê **só** unidades da CRE 3 — nenhum vazamento no payload
- [ ] Teste: soma das unidades = total da microárea = total da CRE (sem dupla contagem; microárea `7.28`, §5.5)
- [ ] Teste: desistência agregada usa contagem distinta de inscrição (`naoSomavel`, D-04)
- [ ] Teste: as 51 unidades sem microárea aparecem agregadas por CRE, **marcadas** — não desaparecem
- [ ] Teste: as 20 unidades sem geo entram nos totais e só faltam no mapa (§5.1)
- [ ] Teste: painel funciona com CRE 11 (6 microáreas) e CRE 7 (31) sem regressão de layout ou de tempo
- [ ] Teste: o Status do Processo mostrado ao SRE é **idêntico** ao mostrado à unidade para a mesma unidade — teste cruzado entre D-12 e D-13
- [ ] Teste: carrega em < 3 s na CRE maior da fixture

---

## D3 — Remanejamento e garantias

### D-14 — Remanejamento com simulação obrigatória 🟡 D-2, 🟡 D-3
**Depende de:** D-06, D-07, D-13

Remanejar é mexer na vida de uma família que já tinha uma resposta. Então tem seis restrições rígidas, todas
com teste, e nenhuma delas é configurável:

1. **Prioridade preservada.** Nenhum remanejamento faz um candidato de menor pontuação normalizada passar à
   frente de um de maior. Verificado por property com pesos aleatórios.
2. **Ninguém piora para outro melhorar** sem justificativa registrada e aceite, quando aplicável.
3. **`MATRICULADA` não se move** sem aceite explícito do responsável, registrado (🟡 D-3).
4. **Fora das opções declaradas é oferta, não alocação** (🟡 D-2) — a família aceita ou não.
5. **Simulação obrigatória** antes de aplicar; a aplicação referencia o `planoId` simulado.
6. **Lote atômico e auditado**: aplica tudo ou nada, com autor, timestamp, justificativa e o antes/depois de
   cada candidato.

```ts
export function simularRemanejamento(estado: EstadoDoCiclo, alvo: AlvoRemanejamento, pesos: PesosCasamento): PlanoRemanejamento;
```
O plano mostra, por candidato: origem, destino, `ganhoEstimado` decomposto (ociosidade drenada, distância
reduzida, aderência à justificativa) e **quem foi afetado indiretamente**. Sem essa última coluna, o gestor
aprova um efeito cascata que não viu.

> 🟡 **D-3:** remanejamento de quem já está matriculado — permitido? sob qual consentimento e prazo?
> Padrão provisório: **proibido** sem aceite formal do responsável, e nunca no meio do ano letivo.

**Aceite:**
```bash
pnpm -F @creche/core-alocacao test remanejamento
```
- [ ] **Property:** nenhum plano de remanejamento viola a ordem de prioridade, para quaisquer pesos e qualquer estado
- [ ] Teste: aplicar sem simular → recusado
- [ ] Teste: aplicar duas vezes o mesmo `planoId` → efeito uma vez
- [ ] Teste: falha no meio → nada aplicado, estado íntegro (atomicidade)
- [ ] Teste: candidato `MATRICULADA` só entra no plano com aceite registrado; sem aceite, é excluído com motivo
- [ ] Teste: destino fora das opções declaradas gera **oferta**, não alocação
- [ ] Teste: recusa de oferta de remanejamento não conta como recusa de vaga nem como desistência (D-01)
- [ ] Teste: o plano lista os afetados indiretamente, com o efeito em cada um
- [ ] Teste: remanejamento reduz ociosidade agregada da CRE na fixture — teste de eficácia, não só de correção
- [ ] Teste: `SRE_TECNICO` simula e não aplica (D-09)
- [ ] Teste: auditoria permite reconstruir a alocação de qualquer data anterior (D-15)
- [ ] Teste: cada remanejamento aplicado notifica a família (evento para C) e entra no histórico de contato

**Proibido:** remanejamento sem justificativa textual do autor. Ociosidade como razão suficiente para
rebaixar alguém.

---

### D-15 — Auditoria de escrita **e de leitura**
**Depende de:** D-07, D-10, D-14

Alocação de vaga de creche é judicializável, e raio-X de criança é dado sensível. Então aqui se audita as
duas coisas: o que foi feito **e quem olhou**.

Escrita: toda alocação, recusa, desistência, remanejamento e mudança de oferta → `quem`, `quando`,
`antes`, `depois`, `motivo`, `planoId`, `versaoScore`, `pesosUsados`.
Leitura: todo acesso a raio-X, a itens de pontuação e a texto de periculosidade → `quem`, `quando`, `qual
candidato`, `perfil`, `justificativa` quando exigida.

**Aceite:**
```bash
pnpm -F @creche/api test auditoria-alocacao
```
- [ ] Teste: `UPDATE` e `DELETE` nas tabelas de auditoria são negados **pelo banco**, não só pelo código
- [ ] Teste: é possível reconstruir a alocação completa de qualquer data passada a partir do log
- [ ] Teste: é possível responder "quem viu os dados desta criança, quando e por quê"
- [ ] Teste: acesso a item sensível sem justificativa → negado e registrado como tentativa
- [ ] Teste: mudança de pesos do score fica registrada como evento, com autor
- [ ] Teste: auditoria de leitura **não** grava o valor sensível lido, só o fato do acesso (não recriar o vazamento no log)
- [ ] Teste: volume — 350.000 alocações auditadas sem degradar a escrita (batch/append-only)

---

### D-16 — Carga e desempenho dos painéis
**Depende de:** D-12, D-13

**Aceite:**
```bash
pnpm -F @creche/api run bench:painel
```
- [ ] Volume real de um ciclo: **82.690 inscrições, ~350.000 opções, 836 unidades, 11 CREs** (pico de 2024)
- [ ] Painel da unidade p95 < 500 ms; painel da CRE p95 < 1,5 s
- [ ] `statusDoProcesso` de uma CRE inteira em < 1 s (read model materializado, invalidado por evento)
- [ ] Simulação de alocação do ciclo completo em < 60 s
- [ ] Sem N+1: número de queries independe do número de unidades da CRE
- [ ] Read model reconstruível do zero a partir dos eventos, em < 5 min

---

## Portão de saída da Trilha D
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm -F @creche/api run bench:painel
```
- [ ] D-01…D-16 concluídas ou explicitamente bloqueadas em 🟡, com o entorno entregue
- [ ] Cobertura ≥ 90 % em `packages/core-alocacao/src/{score,alocacao,remanejamento}.ts` e em `packages/core-metricas/**`
- [ ] A property de prioridade (D-06) e a invariante das 6 métricas (D-04) verdes — são as duas garantias que sustentam a trilha
- [ ] `docs/score-alocacao.md`, `docs/papeis-e-acessos.md` e `docs/privacidade/ripd.md` atualizados
- [ ] Nenhum `JOIN` entre o contexto de inscrição e o de seleção/matrícula
- [ ] Relatório lista o que ficou pendente de D-1 a D-6 e de A-3
