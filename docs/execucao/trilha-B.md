# Trilha B — Probabilidade e Território

> **Agente B.** Executar após o portão de saída da S0. Roda em paralelo com A e C, sem esperá-las.
> **Ler antes da primeira tarefa:** [`README.md`](README.md) e [`FATOS-DOS-DADOS.md`](FATOS-DOS-DADOS.md) — em
> especial §4 (taxas medidas) e §5.1 (o bug do zero à esquerda).

**Objetivo:** dado `(unidade, grupamento, horário, pontuação, ordem da opção, **endereços de referência**)`,
devolver a chance de vaga com incerteza e explicação, e um ranking de unidades próximas — ordenado e
explicável, para a família decidir.

> **Mudança em relação à versão anterior deste plano:** a inscrição declara **uma lista** de endereços
> (residência, trabalho, outros — A-08), não um CEP único. B trabalha com lista em B-06, B-10 e B-11.
> B também passa a servir a Trilha D pela `PortaProximidade` (D-02).

### Propriedade de arquivos (só o agente B edita)
```
packages/core-probabilidade/**   packages/geo/**
apps/api/src/probabilidade/**    apps/worker/src/recalculo/**
docs/model-card.md               docs/adr/*-probabilidade-*.md
```

### Níveis
| Nível | Tarefas | Entrega |
|---|---|---|
| **B0 — Baseline** | B-01 … B-05 | Probabilidade histórica útil, sem modelo |
| **B1 — Condicionada** | B-06 … B-09 | Chance por candidato, não por creche |
| **B2 — Viva e territorial** | B-10 … B-14 | Atualização durante o ciclo + ranking por proximidade |

> **Regra que atravessa a trilha inteira:** o baseline de B-03 é o que vai a produção. Um modelo mais
> sofisticado só o substitui se **vencer no teste B-09**. Ver `docs/adr/0003`.

---

## B0 — Baseline histórico

### B-01 — Normalização de código de unidade
**Depende de:** S0-04 · **Bloqueia:** B-02, B-10 · **Faça esta primeiro**

Esta é a tarefa mais barata e mais valiosa da trilha: sem ela, 83 % das unidades não têm geolocalização.

**Criar:** `packages/geo/src/codigo-unidade.ts`
```ts
export function normalizarCodigoUnidade(bruto: string): UnidadeId;
```
Remove zeros à esquerda e valida. Ver `FATOS-DOS-DADOS.md` §5.1.

**Aceite:**
```bash
pnpm -F @creche/geo test codigo-unidade
```
- [ ] Teste: `'0101601' → '101601'`, `'01004' → '1004'`, `'101601' → '101601'` (idempotente)
- [ ] Teste com fixtures reais: join direto dá **150/872**; join normalizado dá **852/872**
- [ ] Teste: normalização **não cria nenhuma colisão** nos 872 códigos da QueryA nem nas 1.941 do geo
- [ ] Teste: as **20 unidades sem geo** são exatamente a lista de §5.1 — nem uma a mais, nem a menos
- [ ] Teste: código de 5 dígitos (parceira) e de 7 (pública) normalizam sem se confundir
- [ ] Property: `normalizar(normalizar(x)) === normalizar(x)`

**Proibido:** `parseInt`. Perde informação e volta como número. A saída é `string`.

---

### B-02 — Agregação histórica por unidade
**Depende de:** B-01

Materializar, do histórico 2021–2025, por `(ano, unidadeId, grupamento, horario)`:
`opcoesRecebidas`, `confirmadas`, `taxaBruta`, `notaDeCorte` (menor pontuação entre as admitidas).

**Aceite:**
```bash
pnpm -F @creche/core-probabilidade test agregacao
```
- [ ] Teste: taxa global por ordem de opção reproduz **38,3 % / 16,1 % / 11,1 % / 8,4 % / 7,5 %** (tolerância 0,1 pp)
- [ ] Teste: 2025 tem **836 unidades**, das quais **811 com ≥ 30 opções**
- [ ] Teste: percentis de 2025 batem — p25 **23,5 %**, mediana **34,8 %**, p75 **49,0 %** (tolerância 0,5 pp)
- [ ] Teste: taxa por ano reproduz a tabela de §4 (39,8 % → 67,7 %)
- [ ] Teste: `situacao` é comparada com `CANCELADO_NA_CONFIRMACAO` (enum), nunca com string acentuada

---

### B-03 — Estimador baseline com suavização
**Depende de:** B-02 · **Bloqueia:** B-07, B-09

```ts
export function estimarBaseline(
  agregado: AgregadoUnidade, contexto: ContextoMicroarea, alpha = 20,
): Probabilidade;   // puro
```
Suavização de Laplace encolhendo para a média da microárea:
`p̂ = (confirmadas + α·p_microarea) / (opcoes + α)`

**Aceite:**
```bash
pnpm -F @creche/core-probabilidade test baseline
```
- [ ] Teste: unidade com amostra grande ≈ taxa bruta (diferença < 1 pp)
- [ ] Teste: unidade com **zero** histórico devolve `p` da microárea, `amostra: 0`, `baseadoEm: 'SEM_BASE'`, `faixa: 'INSUFICIENTE'`
- [ ] Teste: unidade com 1 opção e 1 confirmação **não** devolve `p = 1.0`
- [ ] Teste: unidade com 1 opção e 0 confirmação **não** devolve `p = 0.0`
- [ ] Property (fast-check): `p ∈ [0,1]` e `ic80[0] ≤ p ≤ ic80[1]` para qualquer entrada válida
- [ ] Property: aumentar `alpha` aproxima `p` da média da microárea, monotonicamente
- [ ] Teste: microárea ausente (**51 das 1.941 unidades**, §5.6) cai para a média da CRE

---

### B-04 — Explicação legível para o cidadão
**Depende de:** B-03

O campo `explicacao` do contrato é obrigatório. "32 %" sozinho não ajuda ninguém e convida a processo judicial.

Formato alvo: *"Em 2025 esta creche recebeu 180 pedidos de Berçário integral e admitiu 47. A última criança
admitida tinha 53 pontos; você tem 51."*

**Aceite:**
```bash
pnpm -F @creche/core-probabilidade test explicacao
```
- [ ] Teste: toda `Probabilidade` retornada tem `explicacao` não vazia
- [ ] Teste: com `amostra = 0`, o texto diz que **não há base suficiente** — não inventa número
- [ ] Teste: o texto nunca contém as palavras "garantido", "certo" ou "vaga assegurada"
- [ ] Teste: nenhum dado pessoal aparece no texto
- [ ] Teste: números do texto são consistentes com os campos numéricos do objeto

---

### B-05 — API de probabilidade
**Depende de:** B-03, B-04

`POST /probabilidade` (lote, até 6 opções por chamada) implementando `PortaProbabilidade` de A-02.

**Aceite:**
```bash
pnpm -F @creche/api test probabilidade
```
- [ ] Teste: contrato idêntico ao `ProbabilidadeFake` de A-02 — o mesmo teste roda contra os dois
- [ ] Teste: lote de 6 opções em uma chamada; sem N+1
- [ ] Teste: `p95 < 150 ms` com cache quente
- [ ] Teste: cache invalidado por `(unidadeId, grupamento, horario)`, não global

---

## B1 — Probabilidade condicionada ao candidato

### B-06 — CEP → coordenada, para **vários** endereços 🟡 B-2
**Depende de:** B-01 · **Bloqueia:** B-10

> 🟡 **PARE E PERGUNTE. Decisão bloqueante de custo e arquitetura.** Opções: (a) base DNE dos Correios
> licenciada; (b) ViaCEP + geocoder; (c) Nominatim self-hosted; (d) centroide de bairro.
> Recomendação para o protótipo: **(c) + (d) como fallback** — sem custo recorrente, sem dependência externa
> em runtime, precisão suficiente para ordenar creches num raio de poucos km.

Implemente atrás de `interface GeocodificadorCep` com **duas** implementações desde o início: a escolhida e o
fallback por bairro. Trocar de provedor não pode custar refatoração.

**A inscrição passou a declarar uma lista de endereços de referência** — residência, trabalho e outros
(A-08). Então a assinatura desta trilha trabalha com **lista, não com CEP único**, do primeiro dia:

```ts
export function geocodificar(enderecos: ReadonlyArray<EnderecoReferencia>): Promise<Map<string, Coordenada | null>>;
```

Isso não é detalhe de API: uma família com creche a 800 m do trabalho e 12 km de casa é o caso comum, e um
único CEP transformaria a melhor opção dela em "opção distante".

**Aceite:**
```bash
pnpm -F @creche/geo test geocode
```
- [ ] Teste: CEP conhecido do Rio geocodifica dentro de 500 m do esperado
- [ ] Teste: CEP inexistente devolve `null`, **não** lança e **não** chuta o centro da cidade
- [ ] Teste: os **23.617 CEPs nulos** (a string `NULL`, §5.3) caem no fallback por bairro
- [ ] Teste: bairro também nulo (23.725 casos) → `distanciaKm: null`
- [ ] Teste: lista com 3 endereços faz **3** geocodificações; lista com 3 endereços repetidos faz **1**
- [ ] Teste: um endereço que falha **não** invalida os outros da mesma lista
- [ ] Teste: lista vazia devolve mapa vazio, sem lançar
- [ ] Teste: cache persistente — o mesmo CEP não é geocodificado duas vezes
- [ ] Teste: o provedor externo é mockado; **nenhum teste faz chamada de rede**

---

### B-07 — Percentil de pontuação e nota de corte
**Depende de:** B-02, B-03

O que decide não é a pontuação absoluta (que nem é comparável entre anos — 100 vs 465, §3), e sim a posição
relativa do candidato na fila daquela unidade.

```ts
export function percentilNaFila(pontos: number, somaMaximaDaRegua: number, distribuicao: Distribuicao): number;
```

**Aceite:**
```bash
pnpm -F @creche/core-probabilidade test percentil
```
- [ ] Teste: 51 pontos em 2025 (máx 100) e 237 pontos em 2021 (máx 465) mapeiam para percentis comparáveis
- [ ] Teste: comparar pontuação **crua** entre 2023 e 2024 é rejeitado em tempo de tipo ou lança erro explícito
- [ ] Teste: `notaDeCorte` por unidade/ano é reproduzível a partir da fixture
- [ ] Property: percentil é monotônico não decrescente em `pontos`

---

### B-08 — Estimador condicionado
**Depende de:** B-07

`p(vaga | unidade, grupamento, horario, percentil, ordemOpcao)`.

A ordem da opção é o fator mais forte já medido (38,3 % → 7,5 %) — precisa ser variável de primeira classe.

**Aceite:**
```bash
pnpm -F @creche/core-probabilidade test condicionado
```
- [ ] Teste: mantendo tudo constante, `ordemOpcao = 1` dá `p` maior que `ordemOpcao = 5`
- [ ] Property: `p` é **monotônico não decrescente** em `percentil` — mais pontos nunca reduz a chance
- [ ] Property: `p` é **monotônico não crescente** em `ordemOpcao`
- [ ] Teste: candidato acima da nota de corte histórica recebe `faixa: 'ALTA'`
- [ ] Teste: unidade com histórico insuficiente cai para o baseline de B-03, sem quebrar

---

### B-09 — Teste de guarda: baseline vs. modelo
**Depende de:** B-03, B-08 · **Este teste é o portão do nível B1**

Validação **temporal honesta**: treina em 2024, testa em 2025. Nunca validação aleatória — vazaria o futuro.

**Aceite:**
```bash
pnpm -F @creche/core-probabilidade run avaliar
```
- [ ] Brier score e log loss reportados para baseline (B-03) e condicionado (B-08)
- [ ] Curva de calibração em 10 faixas: das opções às quais o sistema deu ~30 %, ~30 % foram confirmadas
- [ ] **O teste falha se o estimador mais complexo não vencer o baseline** em Brier score
- [ ] Métrica registrada em `docs/model-card.md` com data e versão
- [ ] Nenhum dado de 2025 entra no treino — teste explícito de vazamento temporal

> Se o condicionado perder, o baseline fica em produção e isso é um resultado válido. Reporte e siga.

---

## B2 — Atualização viva e território

### B-10 — Distância multiorigem e ranking por proximidade
**Depende de:** B-01, B-06 · **Bloqueia:** D-02 (`PortaProximidade`)

**Criar:** `packages/geo/src/distancia.ts` — Haversine. Não implemente tempo de deslocamento por transporte
público antes de comprovar que Haversine ordena mal.

A distância de uma unidade a uma família passa a ser **a menor distância a qualquer endereço declarado** com
`usarNoRanking` (A-08), e o retorno diz **de qual endereço** ela é:

```ts
export function distanciaMultiorigem(
  origens: ReadonlyArray<{ id: string; coord: Coordenada }>, unidade: Coordenada | null,
): { distanciaKm: number | null; enderecoMaisProximoId: string | null };
```

`enderecoMaisProximoId` não é enfeite: é o que permite à tela dizer *"a 800 m do seu trabalho"* em vez de um
número sem referência — e é o que a unidade lê no raio-X (D-10) para entender a escolha da família.

**Aceite:**
```bash
pnpm -F @creche/geo test distancia
```
- [ ] Teste: distâncias conhecidas do Rio com tolerância de 1 %
- [ ] Teste: com 3 origens, devolve o **mínimo** e identifica corretamente qual origem venceu
- [ ] Teste: origem única se comporta exatamente como o caso antigo (nenhuma regressão)
- [ ] Teste: nenhuma origem geocodificada → `distanciaKm: null`, `enderecoMaisProximoId: null`
- [ ] Teste: as **20 unidades sem geo** devolvem `distanciaKm: null` — nunca `0`, nunca coordenada inventada
- [ ] Teste: unidade sem geo aparece no ranking, no fim, marcada — não é silenciosamente omitida
- [ ] Teste: ranking é estável — mesma entrada, mesma ordem, sempre (o responsável não pode ver ordem diferente a cada F5)
- [ ] Teste: empate exato de distância desempata de forma determinística (não pela ordem do `Map`)
- [ ] Property: distância é simétrica e satisfaz a desigualdade triangular
- [ ] Property: acrescentar uma origem **nunca aumenta** a distância resultante (é um mínimo)

---

### B-11 — Ranking combinado 🟡 B-3
**Depende de:** B-08, B-10

> 🟡 **PARE E PERGUNTE** o peso entre proximidade e probabilidade. Implemente
> `score = w_p · p + w_d · f(distancia)` com pesos **configuráveis em runtime** e padrão documentado.
> Esta é decisão de produto: privilegiar "perto" ou "provável" muda quem consegue vaga.

Este ranking é o que a família vê **na hora de escolher** — a lista de creches próximas, ordenada e
explicada. Não confundir com o `scoreCasamento` de D-06, que é o que o sistema usa **na hora de alocar**.
São dois rankings, com propósitos diferentes: um informa a escolha, o outro executa a alocação. Nomes
distintos, pacotes distintos, testes distintos.

**Aceite:**
```bash
pnpm -F @creche/core-probabilidade test ranking
```
- [ ] Teste: com `w_d = 0`, o ranking ordena puramente por `p`
- [ ] Teste: com `w_p = 0`, ordena puramente por distância
- [ ] Teste: unidade que não oferece o grupamento pedido **não** aparece no ranking
- [ ] Teste: pesos vêm de configuração, não de constante no código
- [ ] Teste: a resposta expõe **por que** cada unidade está naquela posição (auditável)
- [ ] Teste: cada item traz `enderecoMaisProximoId` (B-10), para a tela dizer "perto do seu trabalho"
- [ ] Teste: unidades com `distanciaKm: null` vão para o fim, marcadas, e não contaminam a ordenação
- [ ] Teste: este ranking **não** é importado por `packages/core-alocacao` — a alocação usa D-06

---

### B-12 — Mistura histórico ↔ ciclo corrente 🟡 B-1
**Depende de:** B-08

`p = w · p_ciclo + (1 − w) · p_historico`, com `w = n_atual / (n_atual + k)`.

> 🟡 `k` e a frequência de recálculo. Padrão sugerido: `k = 50`, recálculo a cada 15 min. Diferente das
> outras 🟡, esta pode ser decidida pelo agente **com dado**: escolha o `k` que minimiza o Brier score na
> validação de B-09 e registre o número no model card.

**Aceite:**
```bash
pnpm -F @creche/core-probabilidade test mistura
```
- [ ] Teste: `n_atual = 0` → `w = 0` e `baseadoEm: 'HISTORICO'`
- [ ] Teste: `n_atual → ∞` → `w → 1` e `baseadoEm: 'CICLO_ATUAL'`
- [ ] Property: `w` é monotônico crescente em `n_atual` e sempre em `[0,1]`
- [ ] Teste: `baseadoEm` reflete corretamente as quatro faixas do enum
- [ ] Teste: `k` escolhido está registrado em `docs/model-card.md` com a métrica que o justificou

---

### B-13 — Job de recálculo durante o ciclo
**Depende de:** B-12

**Aceite:**
```bash
pnpm -F @creche/worker test recalculo
```
- [ ] Teste: recálculo é **idempotente** — rodar 3× produz o mesmo estado
- [ ] Teste: invalida cache só das unidades afetadas, não o cache inteiro
- [ ] Teste: recálculo concorrente com leitura nunca serve estado parcial
- [ ] Teste: falha no meio deixa o estado anterior íntegro (transacional)
- [ ] Teste de carga: recálculo completo de **836 unidades** em < 60 s

---

### B-14 — Agregação territorial por microárea
**Depende de:** B-01, B-10

Usar as **233 microáreas** do shapefile — é a divisão que a SME já usa, então qualquer número sai comparável
com o que eles têm hoje. Contrato de dados para o dashboard de C-11 e para o painel da CRE (D-13).

⚠️ **`(cre, cod_territ)` não é chave única.** São 233 polígonos e só **232 pares distintos**: a microárea
`7.28` aparece duas vezes, como dois polígonos de tamanhos muito diferentes (§5.5). Juntar unidades por
`cod_territ` sem dissolver antes **duplica** as unidades daquela microárea — e o erro só aparece como um total
municipal ligeiramente maior que a soma real, que é o tipo de bug que sobrevive meses.

**Aceite:**
```bash
pnpm -F @creche/geo test microareas
```
- [ ] Teste: as 233 microáreas carregam com `cre` + `cod_territ`
- [ ] Teste: **232 pares `(cre, cod_territ)` distintos**, e `7.28` aparece com 2 polígonos — verificado explicitamente
- [ ] Teste: juntar unidades por microárea **não** duplica nenhuma unidade da microárea `7.28`
- [ ] Teste: `cod_territ` sempre tem prefixo igual a `cre`, nas 233 linhas
- [ ] Teste: `microárea` do arquivo geo (`1.1`, `1.11`) casa com `cod_territ` do shapefile
- [ ] Teste: as **51 unidades sem microárea** caem para agregação por CRE, marcadas como tal
- [ ] Teste: as **11 CREs** agregam corretamente e a soma delas = total do município
- [ ] Teste: cobertura por bairro cruza com `NascidosvivosRJ.xlsx` (nascidos vivos como denominador)
- [ ] Teste: soma das partes por microárea = total do município (sem dupla contagem)

---

## Portão de saída da Trilha B
```bash
pnpm lint && pnpm typecheck && pnpm test
pnpm -F @creche/core-probabilidade run avaliar
```
- [ ] B-01…B-14 concluídas ou bloqueadas em 🟡, com o entorno entregue
- [ ] Join de unidade em **852/872**, com as 20 exceções tratadas explicitamente
- [ ] `docs/model-card.md` completo: dados de treino, métricas, calibração, **limitações e vieses**, e a
      frase de que os dados são anonimizados e os números não representam a realidade
- [ ] Nenhum teste faz chamada de rede
- [ ] Relatório lista o que ficou pendente de B-1, B-2, B-3
