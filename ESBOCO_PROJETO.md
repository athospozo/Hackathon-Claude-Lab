# 🍼 Esboço de Projeto — Inscrição Creche Certeira

> **Status:** esboço de trabalho. Serve como plano executável, mas as seções marcadas com 🟡 são decisões
> ainda em aberto que precisam de validação com a SME antes de virar código.

> ### 🤖 Este documento é o *porquê*. O *como executar* está em [`docs/execucao/`](docs/execucao/)
>
> Os planos operacionais foram escritos para serem seguidos por um agente de IA — tarefas atômicas com
> dependências declaradas, arquivos nomeados e critérios de aceite verificáveis por comando.
>
> | Documento | Para quem |
> |---|---|
> | [`docs/execucao/README.md`](docs/execucao/README.md) | **Protocolo do agente** — loop de execução, regras invioláveis, formato de relatório. Ler primeiro |
> | [`docs/execucao/FATOS-DOS-DADOS.md`](docs/execucao/FATOS-DOS-DADOS.md) | Constantes medidas sobre as bases. O agente não recalcula, usa |
> | [`docs/execucao/S0-contratos.md`](docs/execucao/S0-contratos.md) | Semana 0 — bloqueia as quatro trilhas |
> | [`docs/execucao/trilha-A.md`](docs/execucao/trilha-A.md) | Agente A — Inscrição e Classificação (A-01…A-15) |
> | [`docs/execucao/trilha-B.md`](docs/execucao/trilha-B.md) | Agente B — Probabilidade e Território (B-01…B-14) |
> | [`docs/execucao/trilha-C.md`](docs/execucao/trilha-C.md) | Agente C — Comunicação com a família e dashboard macro (C-01…C-14) |
> | [`docs/execucao/trilha-D.md`](docs/execucao/trilha-D.md) | Agente D — Seleção, Matrícula e Remanejamento (D-01…D-16) |
> | [`docs/execucao/INT-integracao.md`](docs/execucao/INT-integracao.md) | Integração final das quatro trilhas (INT-01…INT-05) |
>
> **Ordem:** `S0` (sequencial) → `A ‖ B ‖ C ‖ D` (paralelo) → `INT` (integração).

## 1. Problema e objetivo

Hoje o processo de inscrição em creche do município produz, ao mesmo tempo, **filas longas** e **vagas ociosas**.
A família escolhe até 5 opções às cegas — não sabe se tem chance real em nenhuma delas — e a rede descobre tarde
demais que uma vaga não foi ocupada.

**O número que resume o problema:** das 311.386 opções que chegaram a receber oferta de vaga nos 5 processos,
**118.816 — 38,2 % — morreram na confirmação.** A vaga existia, a família havia sido escolhida, e nada
aconteceu. Não é falta de demanda: havia fila do lado de fora.

O objetivo é atacar os dois lados com a mesma intervenção:

| Dor | Intervenção |
|---|---|
| Família escolhe sem saber a chance | Probabilidade de vaga por creche, exibida **na hora da inscrição** |
| Escolhas distantes/inviáveis geram desistência | Ranking prioriza unidades próximas a **qualquer endereço declarado** — casa, trabalho, referência |
| A rede não sabe *por que* a família escolheu | **Justificativa por opção** (residência, trabalho, periculosidade), que informa alocação e planejamento |
| Vaga liberada demora a ser reocupada | Fila com probabilidade + **alocação em lote simulável** e reciclagem automática |
| Responsável some entre convocação e matrícula | WhatsApp com link de acompanhamento, **contato adicional de emergência** e **janela declarada para ligar** |
| Responsável trocou de telefone e a rede não sabe | **Autoatendimento** de contato pelo portal + contato de reserva que sobrevive à troca de número |
| A escola recebe um nome numa lista e não sabe como agir | **Raio-X do candidato** com contatos, status e **histórico de contato** |
| Ninguém sabe o que já foi tentado com aquela família | Histórico unificado de contato — automático (WhatsApp) e manual (ligação, presencial) |
| Gestor regional não consegue corrigir desequilíbrio | **Painel do SRE/CRE** com panorama de vagas e **remanejamento simulável** |
| Vaga ociosa aqui, fila lá, e ninguém liga os dois | **Score de casamento** que drena ociosidade sem furar a prioridade |
| Profissional não enxerga o gargalo | **Status do Processo** com as 6 estatísticas, idêntico na unidade, na CRE e na SME |

---

## 2. Premissas e avisos

- **Os dados do repositório são anonimizados.** Os indicadores calculados sobre eles *não representam a
  realidade*. Servem para calibrar e validar o método, não para gerar número oficial. Toda tela do protótipo
  precisa carimbar isso.
- **A régua de prioridade não é nossa.** Ela é a que está em `03_QueryC_PerguntasComDescricao.csv` (o "tópico 4"
  do briefing) e muda a cada processo seletivo. O sistema **lê** a régua, não a define.
- **CEP → coordenada não existe nas bases.** Precisa de serviço externo ou base de CEP própria (ver 🟡 D-3).
- **WhatsApp exige template aprovado pela Meta e opt-in registrado.** Disparo em massa sem isso é bloqueado pela
  própria plataforma, além de problema legal. Ver Trilha C, N0.
- **SRE e CRE são o mesmo nível.** O pedido fala em SRE; os dados chamam de **CRE** (Coordenadoria Regional de
  Educação), com **11 unidades** no município. O código usa `CRE` porque é o que está no dado; o rótulo da
  interface é configurável em um lugar só.
- **Os itens da régua de pontuação são dado pessoal sensível.** Eles incluem violência doméstica, uso abusivo
  de drogas, familiar presidiário, refúgio e deficiência — LGPD art. 11, não "campo de formulário". A escola
  precisa da pontuação e da posição; não precisa do motivo. O mesmo vale para o texto livre da justificativa
  `PERICULOSIDADE`, que pode narrar ameaça. Isso vira controle de acesso por perfil (🟡 D-4), não convenção.
- **As bases anonimizadas não têm telefone nem endereço completo** — só bairro e CEP. Os campos novos de
  contato e endereço não podem ser validados contra dado real; as fixtures deles são sintéticas, marcadas
  como tal, e nunca entram em indicador.
- Stack fixada pelo pedido: **TypeScript + Node.js**. Sugestão de base: Fastify, PostgreSQL + PostGIS,
  Drizzle ORM, Zod, BullMQ (filas/jobs), Vitest (testes). Painéis e portal em React/Vite consumindo a mesma API.

---

## 3. O que os dados já mostram (e por que o projeto faz sentido)

Números apurados diretamente sobre `01_QueryA` e `03_QueryC` deste repositório:

**A ordem da opção domina o desfecho.** Uma inscrição confirmada quase sempre foi na primeira escolha:

| Opção | Linhas | Confirmadas | Taxa |
|---:|---:|---:|---:|
| 1ª | 343.308 | 131.613 | **38,3 %** |
| 2ª | 210.410 | 33.797 | 16,1 % |
| 3ª | 142.266 | 15.845 | 11,1 % |
| 4ª | 85.558 | 7.152 | 8,4 % |
| 5ª | 55.626 | 4.163 | 7,5 % |

→ *Se a 1ª opção for mal escolhida, a família praticamente perdeu o ciclo.* É exatamente aí que a probabilidade
exibida antes do envio muda o jogo.

**A chance varia enormemente entre unidades.** Em 2025, entre as 811 unidades com ≥30 opções recebidas:

| mín | p25 | mediana | p75 | máx |
|---:|---:|---:|---:|---:|
| 0,0 % | 23,5 % | 34,8 % | 49,0 % | 98,2 % |

→ Uma diferença de 0 % a 98 % é informação acionável que hoje a família não tem.

**A maior perda do processo não está na fila, está depois dela.** Entre quem *recebeu oferta de vaga*:

| Desfecho | Linhas | % |
|---|---:|---:|
| `Confirmado` — virou matrícula | 192.570 | 61,8 % |
| `Cancelado na confirmacao` — a vaga voltou vazia | 118.816 | **38,2 %** |

→ Este é o número que justifica a Trilha D. Cada uma dessas 118.816 linhas é uma vaga que ficou ociosa
**enquanto havia fila**, porque ninguém conseguiu fechar o último metro do processo: falar com a família,
confirmar a documentação, registrar a matrícula. Probabilidade e ranking não resolvem isso — quem resolve é
painel da unidade, histórico de contato, reciclagem rápida e remanejamento.

> ⚠️ A semântica exata de `Cancelado na confirmacao` é interpretação nossa e precisa de confirmação escrita da
> SME (🟡 D-5). Todo painel que use este mapeamento carimba "interpretação não validada" até lá.

**A taxa de confirmação por inscrição vem subindo, mas ainda deixa 1/3 de fora:**

| Ano | Inscrições | Com ≥1 confirmada | Taxa |
|---|---:|---:|---:|
| 2021 | 73.283 | 29.166 | 39,8 % |
| 2022 | 64.055 | 34.893 | 54,5 % |
| 2023 | 51.331 | 28.329 | 55,2 % |
| 2024 | 82.690 | 51.494 | 62,3 % |
| 2025 | 71.949 | 48.688 | **67,7 %** |

**A régua de 2024 e 2025 já é normalizada em 100 pontos** (somei: ambas fecham exatamente 100), enquanto
2021–2023 somavam 465 com três perguntas valendo 100 cada. Régua 2025:

| Pontos | Critério (`perg_id`) |
|---:|---|
| 51 | Família inscrita no CadÚnico (28) |
| 25 | Criança público-alvo da educação especial (31) |
| 4 | Vítima de violência doméstica (17) · Família monoparental (20) |
| 3 | Responsável com deficiência (25) · Doença crônica grave (18) |
| 2 | Bolsa Família/Cartão Carioca (6) · Uso abusivo de drogas (16) · Ex-presidiário (12) · Refugiado (23) · Esperou na fila no ano anterior (27) |
| 0 (desempate) | Irmão matriculado na rede (29) · Responsável menor de 18 anos (30) |

> ⚠️ **Não dá para comparar pontuação entre anos sem normalizar.** Das 13 perguntas de 2023, só 3 sobrevivem em
> 2024. `perg_id = 2` (deficiência) valia 100 em 2021–2023 e 25 em 2024. O motor precisa versionar a régua.

### Armadilhas técnicas já encontradas nos arquivos

Estas custam dias se descobertas em produção — todas viram teste unitário (§8):

1. **Código de unidade não casa entre as bases.** `01_QueryA` usa 872 códigos, sendo 522 com 7 dígitos
   (públicas, `0101601`) e 350 com 5 dígitos (parceiras, `01004`). O arquivo com latitude/longitude
   (`Unidades_Unificadas_com_Localizacao.xlsx`) traz os mesmos códigos **sem os zeros à esquerda** (`101601`),
   porque passaram por célula numérica do Excel.
   - Join direto: **150 / 872** (17 %).
   - Join após remover zeros à esquerda: **852 / 872** (97,7 %).
   - Sobram **20 unidades sem geolocalização** → precisam de fallback por bairro.
2. **`04_UnidadesEscolaresComEndereco.csv` não tem cabeçalho** e grava ausência como a *string* `NULL`. Ler com
   `header=None` / `na_values=["NULL"]`. As primeiras linhas têm `esc_codigo = NULL`.
3. **`situacao` grava `Cancelado na confirmacao`**, sem cedilha e sem til. Filtro com acento devolve zero linhas.
4. **`pergunta_legenda` é 100 % nula** nas duas bases onde aparece. Usar `pergunta_texto`.
5. **`02_QueryB` tem 4.357.119 linhas** — acima do teto do Excel (1.048.576) e exige GB de RAM. Ler em blocos
   ou via DuckDB.
6. **Junção A↔B é quase perfeita:** só 221 respostas órfãs, mas **8.162 inscrições (2,4 %) sem nenhuma resposta**
   registrada — o motor de pontuação precisa tratar "sem resposta" ≠ "respondeu Não".
7. **`(cre, cod_territ)` não é chave única no shapefile.** São 233 polígonos e só **232 pares distintos**: a
   microárea `7.28` aparece duas vezes, como dois polígonos de 26 km² e 0,2 km². Juntar unidades por microárea
   sem dissolver antes duplica silenciosamente as unidades daquela microárea — e o sintoma é só um total
   municipal levemente maior que a soma real, que é o tipo de erro que sobrevive meses num painel.

### Ativos disponíveis para o território

- `Unidades_Unificadas_com_Localizacao.xlsx` — 1.941 unidades com **latitude, longitude, CRE e microárea**,
  nenhuma com coordenada faltando.
- `Microareas_SME_revisao.shp` — **233 polígonos** de microárea, campos `cre` e `cod_territ` (ex.: `7.28`),
  que casam com a coluna `microárea` do arquivo acima. É a lógica territorial que a SME já usa.
- **11 CREs**, de tamanhos muito diferentes: a CRE 7 tem 31 microáreas, a CRE 11 tem 6. O painel do gestor
  regional precisa funcionar nos dois extremos — é o escopo de acesso do perfil SRE.
- `OferecimentosEvagas/` — oferta de vagas por ano, públicas e conveniadas. É o **denominador sem o qual
  "vaga ociosa" não existe**: ociosidade é a diferença entre oferta e ocupação, e ninguém pode inferir a
  oferta a partir das matrículas sem zerar a métrica por construção.
- `NascidosvivosRJ.xlsx` — nascidos vivos por bairro, 2016–2026. **Denominador de demanda potencial** para o
  dashboard (ex.: cobertura de creche por bairro).
- Grupamentos ofertados: Berçário, Maternal I, Maternal II. Horário: 94 % Integral, 6 % Parcial.

---

## 4. Arquitetura em três trilhas paralelas

```
                    ┌───────────────── CONTRATOS COMPARTILHADOS ─────────────────┐
                    │  @creche/contracts  ·  tipos Zod + OpenAPI + eventos       │
                    └─────┬──────────────────┬───────────────────┬───────────────┘
                          │                  │                   │
              ╔═══════════▼═══════╗  ╔═══════▼════════╗  ╔═══════▼══════════════╗
              ║  TRILHA A         ║  ║  TRILHA B      ║  ║  TRILHA C            ║
              ║  Inscrição &      ║  ║  Probabilidade ║  ║  Comunicação &       ║
              ║  Classificação    ║  ║  & Território  ║  ║  Dashboard           ║
              ╠═══════════════════╣  ╠════════════════╣  ╠══════════════════════╣
              ║ • cadastro        ║  ║ • ETL histórico║  ║ • portal do          ║
              ║ • régua versionada║  ║ • CEP → geo    ║  ║   responsável        ║
              ║ • pontuação+desem-║  ║ • p(vaga) por  ║  ║ • WhatsApp broadcast ║
              ║   pate            ║  ║   unidade      ║  ║ • WhatsApp 1:1 pós-  ║
              ║ • fila ordenada   ║  ║ • ranking por  ║  ║   admissão (3 dias)  ║
              ║ • novos campos    ║  ║   proximidade  ║  ║ • dashboard SME      ║
              ║   (motivo/tels)   ║  ║ • recálculo    ║  ║ • métricas ociosidade║
              ╚═══════════════════╝  ╚════════════════╝  ╚══════════════════════╝
                          └──────────────────┴───────────────────┘
                                             │
                                  ┌──────────▼──────────┐
                                  │  MARCO DE INTEGRAÇÃO │
                                  │  (§9) — e2e completo │
                                  └─────────────────────┘
```

**Como as trilhas ficam realmente independentes:** o pacote `@creche/contracts` é escrito e congelado **na
Semana 0, por todos juntos**. Depois disso cada trilha desenvolve contra *fixtures* e *fakes* das outras duas.
Ninguém espera ninguém. Se um contrato precisar mudar, é PR no pacote compartilhado com aviso às três trilhas —
essa é a única forma de acoplamento permitida.

### Contratos a congelar na Semana 0

```ts
// @creche/contracts — esboço
export const Inscricao = z.object({ /* ... */ });
export const OpcaoCreche = z.object({ unidadeId, ordem, grupamento, horario });
export const Pontuacao   = z.object({ total, versaoRegua, itens: z.array(ItemPontuado) });

// A → B  (B precisa disto para estimar)
export const PedidoProbabilidade = z.object({
  ano, unidadeId, grupamento, horario, pontuacao, ordemOpcao, cepResponsavel
});
// B → A  (o que A exibe na tela)
export const Probabilidade = z.object({
  p: z.number().min(0).max(1),
  faixa: z.enum(['alta','media','baixa']),
  ic80: z.tuple([z.number(), z.number()]),   // intervalo de confiança
  distanciaKm: z.number().nullable(),
  baseadoEm: z.enum(['historico','misto','ciclo_atual']),
  amostra: z.number().int(),                  // n de casos que sustentam a estimativa
  calculadoEm: z.string().datetime()
});
// A → C  (eventos de domínio, fila BullMQ / outbox)
export type EventoDominio =
  | { tipo: 'inscricao.criada';    payload: {...} }
  | { tipo: 'fila.reordenada';     payload: {...} }
  | { tipo: 'candidato.admitido';  payload: { prazoMatriculaAte: string, ... } }
  | { tipo: 'matricula.efetivada'; payload: {...} }
  | { tipo: 'prazo.expirado';      payload: {...} };
```

---

## 5. Trilha A — Inscrição e Classificação

**Entrega:** a inscrição funciona ponta a ponta e a fila sai ordenada corretamente, mesmo sem B e C prontos.

### Nível A0 — Esqueleto correto (bloqueia todo mundo, faça primeiro)

- Modelo de domínio: `Processo`, `Inscricao`, `OpcaoCreche`, `Unidade`, `Responsavel`, `Crianca`.
- **Régua versionada como dado, não como código.** Tabela `regua_pontuacao (ano, perg_id, pontos, is_desempate,
  texto, ordem)`, carregada de `03_QueryC`. Trocar de ano = trocar linha, nunca deploy.
- Motor de pontuação puro: `(respostas, versaoRegua) => Pontuacao`. Função sem I/O, 100 % testável.
- Desempate explícito e ordenado (🟡 A-1: confirmar a ordem oficial com a SME). Proposta inicial:
  `pontos DESC → irmão matriculado → responsável < 18 anos → data_criacao ASC → hash estável do id`.
  O hash final garante ordenação determinística e sem viés em empate absoluto.
- Endpoint `GET /fila?unidade&grupamento&horario` devolvendo posição e pontuação.

### Nível A1 — Os campos novos pedidos

Extensão do cadastro do responsável:

| Campo | Tipo | Observação |
|---|---|---|
| `cepPreferencia` | `string(8)` | CEP da região onde quer a vaga — **pode diferir do CEP de residência** |
| `motivoPreferencia` | enum + texto livre | 🟡 A-2: definir o enum. Proposta: `trabalho`, `residencia_futura`, `apoio_familiar`, `transporte`, `irmao_na_unidade`, `saude`, `outro` |
| `telefoneContato` | E.164 | |
| `janelasContato` | `Array<{dia, horaInicio, horaFim}>` | Horários bons para ligar |
| `telefoneEmergencia` | E.164 + `nomeContato` + `parentesco` | |
| `consentimentoWhatsapp` | `{ concedidoEm, canal, versaoTermo }` | Base legal do disparo (§7) |

O `motivoPreferencia` não é só formulário: **é sinal analítico**. Se metade das famílias de um bairro pede vaga
perto do trabalho e não de casa, o mapa de demanda da SME está medindo a coisa errada. Isso vira gráfico na
Trilha C.

### Nível A2 — Fila viva e antiociosidade

- Convocação em lote com **prazo de 3 dias** materializado como `prazoMatriculaAte` (timestamptz).
- Job de expiração: prazo vencido → vaga volta ao pool → próximo da fila é convocado automaticamente.
- **Regra antiociosidade:** ao convocar, considerar a probabilidade de aceite (vinda de B) e convocar
  `n_vagas × fator_overbooking`. 🟡 A-3: o fator é decisão de política pública, não de engenharia — precisa de
  teto e de aprovação. Sugestão de partida: `1.0` (sem overbooking) até haver dado do ciclo corrente.
- Auditoria imutável: toda mudança de posição na fila grava quem/quando/por quê. Fila de creche é objeto de
  contestação judicial — sem trilha de auditoria o sistema é indefensável.

---

## 6. Trilha B — Probabilidade e Território

**Entrega:** dado `(unidade, grupamento, horário, pontuação, ordem da opção, CEP)`, devolver a chance de vaga e
um ranking de unidades próximas.

### Nível B0 — Baseline histórico (funciona no dia 1)

Estimador por frequência, sem modelo. Para cada `(unidade, grupamento, horario)` no ano anterior:

```
p = confirmados / opções_recebidas
```

Com **suavização de Laplace** para unidade com pouca amostra, encolhendo para a média da microárea:

```
p̂ = (confirmados + α·p_microarea) / (opções + α),   α ≈ 20
```

Isso já é útil: a dispersão real medida (p25 = 23,5 %, p75 = 49,0 %) mostra que só a taxa bruta por unidade
separa bem as creches. **Não comece por machine learning.** O baseline é o que vai a produção; o modelo só
entra se bater o baseline em Brier score numa validação temporal honesta (treina em 2024, testa em 2025).

### Nível B1 — Condicionar à pontuação e à ordem

A chance não é uma propriedade da creche, é do par (candidato, creche). Duas variáveis mudam tudo:

- **Ordem da opção** — 38,3 % na 1ª vs 7,5 % na 5ª (medido).
- **Pontuação relativa** — o que importa é o percentil do candidato dentro da fila daquela unidade, não o
  valor absoluto (que nem é comparável entre anos).

Estimador: `p(vaga | unidade, grupamento, percentil_pontuação, ordem)`. Implementação sugerida: regressão
logística por unidade com pooling hierárquico para microárea, ou tabela de corte histórico
(`nota de corte por unidade/ano`) — a segunda é mais explicável para o cidadão, o que aqui pesa.

**Explicabilidade é requisito, não enfeite.** A tela precisa dizer *"em 2025, 40 vagas, a última admitida tinha
53 pontos; você tem 51"* — não só "32 %".

### Nível B2 — Atualização durante o ciclo e proximidade

**Atualização progressiva.** Começa 100 % histórico e migra para o ciclo corrente conforme entram inscrições:

```
p = w · p_ciclo_atual + (1 − w) · p_historico,    w = n_atual / (n_atual + k)
```

O campo `baseadoEm` do contrato expõe em qual regime a estimativa está. 🟡 B-1: definir `k` e a frequência de
recálculo (proposta: job a cada 15 min + invalidação de cache por unidade).

**Proximidade ao CEP de preferência:**

1. Normalizar código de unidade — `stripLeadingZeros`, o bug dos 150/872 (§3). Função única, compartilhada,
   com teste.
2. CEP → coordenada. 🟡 B-2: **decisão bloqueante**. Opções: (a) base dos Correios/DNE licenciada;
   (b) ViaCEP + geocoder próprio; (c) Nominatim self-hosted; (d) fallback por centroide de bairro.
   Recomendo (c) + (d) para o protótipo — sem custo, sem dependência externa em runtime, precisão suficiente
   para ordenar creches num raio de poucos km.
3. Distância. Comece com Haversine; **não** invista em tempo de deslocamento por transporte público antes de
   validar que Haversine ordena mal. Para 20 unidades sem geo, cair para o centroide do bairro e marcar
   `distanciaKm: null` — nunca inventar coordenada.
4. Ranking: `score = f(p, distância, aderência ao grupamento)`. 🟡 B-3: o peso relativo entre "perto" e
   "provável" é decisão de produto. Deixar configurável e A/B-testável.
5. Usar as **233 microáreas** do shapefile como unidade de agregação — é a divisão que a SME já usa, então
   qualquer número sai comparável com o que eles têm hoje.

---

## 7. Trilha C — Comunicação e Dashboard

**Entrega:** o responsável sabe onde está sem ligar para a CRE, e o profissional enxerga o gargalo.

### Nível C0 — Portal de acompanhamento (pré-requisito do WhatsApp)

Antes de mandar qualquer mensagem, o link precisa existir e ser seguro.

- Página pública por token: `/acompanhar/:token`. Token **opaco, de alta entropia, com expiração e revogável** —
  jamais o id da inscrição na URL. Enumerar ids expõe dados de crianças.
- Mostra: opções escolhidas, posição na fila por opção, probabilidade (vinda de B), próximos passos, prazo se
  houver convocação.
- Sem login. Exigir senha de pai que não tem e-mail é o que faz o canal morrer. Segurança vem do token, não de
  credencial.

### Nível C1 — WhatsApp em massa (broadcast de status)

- **Provedor:** WhatsApp Cloud API (Meta) via um wrapper TS próprio. 🟡 C-1: validar se a Prefeitura já tem
  número/BSP contratado — se tiver, isso muda o adaptador.
- **Template aprovado obrigatório.** Mensagem iniciada pelo negócio fora da janela de 24 h só sai como template
  pré-aprovado. Prever ~1 semana de aprovação da Meta no cronograma.
- **Opt-in registrado** com data, canal e versão do termo (campo criado em A1). Sem isso não dispara.
- Fila BullMQ com *rate limit* respeitando a tier de mensagens do número, *backoff* exponencial e
  **idempotência por `(inscricaoId, tipoMensagem, ciclo)`** — reprocessar job não pode mandar a mesma mensagem
  duas vezes para 70 mil famílias.
- Webhook de status (`sent`/`delivered`/`read`/`failed`) gravado. Número inválido vira tarefa para a CRE ligar,
  usando as `janelasContato` cadastradas em A1.
- Todo disparo em massa passa por **dry-run obrigatório** que devolve contagem e amostra antes de enviar.

### Nível C2 — Mensagem individual pós-admissão + Dashboard

**Pós-admissão (1:1):** disparada pelo evento `candidato.admitido`.
- Lista de documentos exigidos + prazo de **3 dias**.
- 🟡 C-2: 3 dias **corridos ou úteis**? Muda o cálculo e a expectativa do responsável. Implementar com
  `America/Sao_Paulo` e calendário de feriados municipais configurável — a data-limite precisa bater com a que
  o servidor da creche diz no balcão.
- Cadência: envio imediato → lembrete em D+1 → último aviso em D+2 pela manhã. Cancelar a cadência inteira
  assim que `matricula.efetivada` chegar. Mandar lembrete para quem já matriculou destrói a confiança no canal.

**Dashboard (para o profissional):**

| Visão | Pergunta que responde |
|---|---|
| Vagas ociosas por unidade/grupamento | Onde tem vaga sobrando *agora* |
| Fila por microárea × oferta | Onde falta creche de verdade |
| Cobertura vs. nascidos vivos | Qual bairro está mais descoberto (usa `NascidosvivosRJ.xlsx`) |
| Funil convocado → matriculado | Onde a família desiste |
| Prazos vencendo em 24 h | Quem precisa de ligação hoje |
| Mapa de `motivoPreferencia` | A demanda segue moradia ou trabalho? |
| Efetividade do WhatsApp | Entregue/lido vs. matrícula efetivada |

Filtros por CRE, microárea, grupamento, horário. Mapa usando os polígonos do shapefile.

> 📊 Ao construir os gráficos, seguir a skill `dataviz` do projeto para paleta e escolha de forma.

---

## 8. Plano de testes unitários

Regra geral: **toda regra de negócio mora em função pura, testada sem banco e sem rede.** I/O fica em adapters
finos, cobertos por teste de integração. Ferramenta: Vitest. Meta: ≥ 90 % de cobertura no núcleo de pontuação e
no motor de probabilidade; o resto conforme risco.

### Trilha A — Classificação

| Caso | Por quê |
|---|---|
| Pontuação de cada ano (2021–2025) via tabela, com fixtures reais do CSV | Régua muda todo ano; teste table-driven pega regressão |
| Soma da régua 2024 e 2025 = 100 pontos | Invariante já verificado nos dados |
| Régua 2021–2023 soma 465 e **não** é comparável com 2024+ | Impede alguém "consertar" a normalização por engano |
| Pergunta com `perg_criterio = Sim` vale 0 ponto e só desempata | 10 das 65 linhas |
| Inscrição **sem nenhuma resposta** (2,4 % dos casos) não crasha e não é tratada como "tudo Não" | Achado real na junção A↔B |
| Empate total → ordem determinística e estável entre execuções | Fila judicializável |
| Ordem de desempate respeitada em cascata (pontos → irmão → idade → data) | Regra oficial |
| Prazo de 3 dias em virada de mês, ano, feriado e horário de verão | Bug clássico de `Date` |
| Prazo expirado libera vaga exatamente uma vez (idempotência) | Job pode rodar duas vezes |
| Validação: CEP 8 dígitos, telefone E.164, janela de contato com `inicio < fim` | Entrada de formulário público |

### Trilha B — Probabilidade e território

| Caso | Por quê |
|---|---|
| `stripLeadingZeros('0101601') === '101601'` e o join sobe de 150 → 852 unidades | **O bug mais caro já identificado** |
| Unidade parceira (5 díg.) e pública (7 díg.) normalizam sem colidir entre si | 350 + 522 códigos |
| As 20 unidades sem geo retornam `distanciaKm: null`, nunca `0` nem coordenada inventada | Silêncio é melhor que número falso |
| Unidade com 0 histórico devolve probabilidade encolhida para a microárea, com `amostra` baixa | Evita 0 % ou 100 % espúrio |
| `p` sempre em `[0,1]`; IC contém `p`; `ic80[0] <= ic80[1]` | Property-based (fast-check) |
| Mistura histórico↔ciclo: `w=0` no início e → 1 conforme `n_atual` cresce, monotônico | Regra de atualização progressiva |
| Baseline bate Brier score do modelo em validação temporal 2024→2025 | **Teste de guarda: se o ML não vencer o baseline, o baseline fica** |
| Haversine contra distâncias conhecidas do Rio (tolerância 1 %) | |
| Ranking é estável: mesmo input → mesma ordem | Família não pode ver ordem diferente a cada F5 |
| Monotonicidade: mais pontos nunca reduz `p`, tudo mais constante | Property-based; pega inversão de sinal |

### Trilha C — Comunicação e dashboard

| Caso | Por quê |
|---|---|
| Sem `consentimentoWhatsapp` → envio **rejeitado** com erro tipado | Barreira legal, não pode ser configurável |
| Idempotência: mesmo `(inscricaoId, tipo, ciclo)` duas vezes → um envio | 70 mil destinatários |
| Template renderiza variáveis na ordem exata da Meta; falta de variável = erro em tempo de teste | Template rejeitado em runtime é disparo perdido |
| Token de acompanhamento: alta entropia, expira, revogável, e id de inscrição **não** aparece na URL | Dados de criança |
| Token inválido/expirado → 404 genérico, sem vazar existência | Enumeração |
| Cadência D+0/D+1/D+2 cancela ao receber `matricula.efetivada` | Não incomodar quem já resolveu |
| Rate limiter respeita a tier e faz backoff em 429 | |
| Dry-run não envia nada e devolve contagem + amostra | Rede de segurança do broadcast |
| Agregações do dashboard batem com contagem direta sobre fixture | Número errado em dashboard público é grave |
| Máscara de PII nos logs (telefone, CEP, nome) | LGPD |

### Fixtures

Um pacote `@creche/fixtures` com **amostra determinística** extraída das bases reais (ex.: 500 inscrições de
2025 + a régua completa + 30 unidades com geo + as 20 sem geo). Versionado no git, gerado por script
reproduzível. Nenhum teste lê os `.csv.gz` de 154/436 MB — suíte tem que rodar em segundos.

---

## 9. Marco de integração

Nada de "big bang" no fim. O ponto de encontro é um **teste e2e único** que roda desde a Semana 1 (vermelho, e
vai ficando verde por partes):

> Uma família se inscreve com CEP de preferência e motivo → vê a probabilidade de cada uma das 5 opções, com as
> mais próximas priorizadas → entra na fila com a pontuação da régua vigente → recebe WhatsApp com link de
> acompanhamento → é convocada → recebe a mensagem individual com documentos e prazo de 3 dias → efetiva a
> matrícula → o dashboard reflete a vaga preenchida e a fila reordenada.

**Ordem de convergência sugerida:** A0 → (A1 ‖ B0 ‖ C0) → (A2 ‖ B1 ‖ C1) → (B2 ‖ C2) → e2e verde.

Checklist do marco:
- [ ] Contratos sem `any` e sem divergência entre as trilhas
- [ ] e2e verde em CI
- [ ] Carga: 70 mil inscrições e 350 mil opções (volume real de um ciclo) sem degradar a consulta de fila
- [ ] Broadcast simulado para 70 mil destinos com provedor *fake*, medindo throughput
- [ ] Revisão de segurança e privacidade (§10)

---

## 10. Documentação — o que manter e quando atualizar

Documento sem dono e sem gatilho de atualização apodrece. Cada linha abaixo tem os dois.

| Documento | Conteúdo | Dono | Atualiza quando |
|---|---|---|---|
| `README.md` | O que é, como rodar em 5 min | Todos | Muda o setup |
| `docs/dicionario-dados.md` | **Já existe** (`Bases IC_/README_dicionario_dados.md`). Estender com as tabelas novas | Trilha A | Muda qualquer schema |
| `docs/regua-pontuacao/<ano>.md` | Régua daquele processo, com fonte oficial e data de vigência | Trilha A | **A cada novo processo seletivo** — é o documento mais crítico do projeto |
| `docs/adr/NNNN-*.md` | Decisões arquiteturais (por que Fastify, por que baseline antes de ML, por que Haversine) | Quem decide | A cada decisão difícil de reverter. Nunca editar ADR antiga — cria-se uma nova que a supersede |
| `docs/api/openapi.yaml` | Contrato HTTP, **gerado** dos schemas Zod | Trilha A | Automático no CI |
| `docs/model-card.md` | Como a probabilidade é calculada, dados de treino, métricas, **limitações e vieses conhecidos**, o que ela *não* garante | Trilha B | A cada mudança de estimador ou de janela de dados |
| `docs/privacidade/ripd.md` | Relatório de Impacto à Proteção de Dados: dados de criança, base legal, retenção, minimização | Trilha C + jurídico | Antes do piloto e a cada campo novo de PII |
| `docs/templates-whatsapp.md` | Texto de cada template, status de aprovação na Meta, variáveis, data | Trilha C | A cada submissão/aprovação |
| `docs/runbook.md` | Broadcast travado, webhook fora do ar, prazo calculado errado, rollback | Trilha C | Depois de cada incidente |
| `docs/glossario.md` | CRE, microárea, grupamento, polo, `prm_id`/`plm_id`/`ipl_id`, designação | Todos | Ao aparecer termo novo |
| `CHANGELOG.md` | Mudanças por versão | Todos | A cada release |
| `docs/decisoes-abertas.md` | Os 🟡 deste esboço, com dono e prazo | PO | Semanal |

**Três regras que fazem a documentação sobreviver:**
1. **Documentação que o código gera** vence documentação escrita à mão — OpenAPI sai do Zod, dicionário de dados
   sai do schema.
2. **PR que muda regra de negócio sem tocar doc não passa** — checklist no template de PR.
3. **A régua de pontuação é dado, não texto.** O `.md` explica; a tabela no banco é a verdade. Se divergirem,
   o banco está certo e o `.md` está desatualizado.

---

## 11. Decisões em aberto (🟡)

| # | Decisão | Bloqueia | Quem decide |
|---|---|---|---|
| A-1 | Ordem oficial de desempate | A0 | SME |
| A-2 | Enum de `motivoPreferencia` | A1 | SME + produto |
| A-3 | Existe overbooking na convocação? Qual teto? | A2 | SME (política pública) |
| B-1 | Constante `k` da mistura e frequência de recálculo | B2 | Trilha B, com dado |
| B-2 | **Fonte de CEP → coordenada** | B2 (bloqueante) | Arquitetura + custo |
| B-3 | Peso entre proximidade e probabilidade no ranking | B2 | Produto |
| C-1 | Número/BSP de WhatsApp da Prefeitura já existe? | C1 (bloqueante, prazo longo) | TI da Prefeitura |
| C-2 | 3 dias corridos ou úteis? | C2 | SME |
| — | O protótipo usa dados anonimizados; qual o caminho para dados reais e sob qual base legal? | Piloto | Jurídico + SME |

---

## 12. Riscos principais

| Risco | Impacto | Mitigação |
|---|---|---|
| **Probabilidade vira promessa** | Família processa por vaga "quase certa" que não veio | Exibir faixa e IC, nunca número seco; texto explicativo obrigatório; registrar a estimativa mostrada com timestamp |
| **Efeito de retroalimentação** | Todo mundo vê "creche X tem 90 %", corre para lá e a chance desaba | Recalcular com o ciclo corrente (B2) é justamente a defesa; monitorar concentração de 1ª opção por unidade |
| Aprovação de template na Meta atrasa | C1 e C2 param | Submeter na Semana 1, antes do código estar pronto |
| Régua de 2026 muda de novo | Pontuação errada em produção | Régua como dado versionado + testes por ano (§8) |
| Vazamento de dado de criança | Gravíssimo | Token opaco, PII mascarada em log, RIPD antes do piloto, revisão de segurança no marco |
| Dado anonimizado calibra mal o modelo | Probabilidade descolada da realidade | Model card explícito; recalibrar obrigatoriamente com dado real antes do piloto |

---

## 13. Setup mínimo do repositório

```
creche/
├── packages/
│   ├── contracts/        # Zod + tipos + eventos — congelado na Semana 0
│   ├── fixtures/         # amostra determinística das bases reais
│   ├── core-inscricao/   # Trilha A — domínio puro
│   ├── core-probabilidade/ # Trilha B — estimadores puros
│   └── geo/              # normalização de código, Haversine, microáreas
├── apps/
│   ├── api/              # Fastify
│   ├── worker/           # BullMQ: broadcasts, recálculo, expiração de prazo
│   ├── portal/           # /acompanhar/:token
│   └── dashboard/        # visão do profissional
├── etl/                  # carga das bases deste repositório
└── docs/                 # §10
```

pnpm workspaces · TypeScript `strict` · ESLint + Prettier · Vitest · CI rodando `lint → typecheck → test → e2e`.

---

> **Próximo passo concreto:** rodar a Semana 0 — escrever `@creche/contracts` e `@creche/fixtures` com as três
> trilhas na mesma sala, resolver B-2 e C-1 (os dois bloqueantes de prazo longo), e abrir
> `docs/decisoes-abertas.md` com os 🟡 acima.
