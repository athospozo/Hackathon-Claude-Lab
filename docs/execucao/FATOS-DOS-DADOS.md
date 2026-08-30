# FATOS DOS DADOS — base verificada

> **Para o agente executor:** tudo neste arquivo foi medido diretamente sobre os arquivos do repositório.
> **Não recalcule, não questione, não "corrija" estes valores.** Use-os como constantes de teste.
> Se uma medição sua divergir do que está aqui, **pare e reporte** — provavelmente seu parser está errado
> (foi o que aconteceu na primeira medição do arquivo de geolocalização, §5).
>
> Última verificação: 2026-08-30.

---

## 1. Inventário de arquivos

| Caminho | Formato | Tamanho | Grão |
|---|---|---|---|
| `Bases IC_ ClassificadoseFila/01_QueryA_InscricoesPorAno.csv.gz` | CSV `;` UTF-8-BOM, gzip | 837.179 linhas | uma opção de creche escolhida |
| `Bases IC_ ClassificadoseFila/02_QueryB_RespostasSocioEconomicas.csv.gz` | idem | 4.357.119 linhas | uma pergunta respondida |
| `Bases IC_ ClassificadoseFila/03_QueryC_PerguntasComDescricao.csv` | CSV `;` UTF-8-BOM | 65 linhas | uma pergunta por processo/ano |
| `Bases IC_ ClassificadoseFila/04_UnidadesEscolaresComEndereco.csv` | CSV `;` **sem cabeçalho** | 2.188 linhas | uma unidade escolar |
| `OferecimentosEvagas/Unidades_Unificadas_com_Localizacao.xlsx` | XLSX, 2 abas | 1.941 unidades | unidade com lat/long |
| `Microáreas_SME_revisãoIPP/Microareas_SME_revisao.shp` | Shapefile | 233 polígonos | microárea territorial |
| `NascidosvivosRJ.xlsx` | XLSX | ~170 bairros | nascidos vivos por bairro/ano |
| `OferecimentosEvagas/Parceiras20XX.xlsx` | XLSX | 2021–2025 | monitoramento mensal de conveniadas |
| `OferecimentosEvagas/totalalunoscreche20XX.xlsx` | XLSX | 2021–2025 | alunos por grupamento, unidades públicas |

**Processos cobertos:** 179 (2021), 181 (2022), 184 (2023), 194 (2024), 195 (2025). 2026 fora.

---

## 2. Cabeçalhos exatos

`01_QueryA` (17 colunas):
```
ano;prm_id;plm_id;ipl_id;opcao;unidade;nome_unidade;grupamento;horario;data_criacao;aluno_anon;sexo_crianca;nascimento_aluno_anomes;responsavel_anon;CEP;bairro;situacao
```

`02_QueryB` (10 colunas):
```
ano;prm_id;plm_id;ipl_id;ich_perg_id;pergunta_texto;pergunta_legenda;pergunta_ordem;resposta;confirmado
```

`03_QueryC` (9 colunas):
```
ano;prm_id;ich_perg_id;perg_id;pergunta_texto;pergunta_legenda;perg_ordemVisualizacao;perg_pontuacao;perg_criterio
```

`04_UnidadesEscolares` — **sem cabeçalho**, 9 posições:
`seq;esc_codigo;nome;tipo;logradouro;numero;complemento;bairro;cep`

`Unidades_Unificadas_com_Localizacao.xlsx`, aba 1 (9 colunas):
```
DESIGNACAO | CRE | microárea | DENOMINACAO | RUA | BAIRRO | LATITUDE | LONGITUDE | Tipo
```

Shapefile `.dbf` (233 registros): `objectid`(N) · `cre`(N) · `cod_territ`(C, ex. `"7.28"`) · `globalid`(C) · `st_area_sh`(F) · `st_length_`(F)

---

## 3. Régua de pontuação (`03_QueryC`) — fonte da prioridade

**Invariantes que viram teste:**

- 13 perguntas por ano, 65 linhas, 24 `perg_id` distintos nos 5 anos.
- **A soma de 2024 é exatamente 100. A soma de 2025 é exatamente 100.**
- **A soma de 2021, 2022 e 2023 é 465 cada.** Não é bug. Não normalize retroativamente.
- `perg_criterio = 'Sim'` ⟺ `perg_pontuacao = 0`. Vale para as 65 linhas (10 delas são critério).
- `pergunta_legenda` é `NULL` nas 65 linhas.
- Das 13 perguntas de 2023, apenas **3** sobrevivem em 2024.
- `perg_id = 2` ("A criança tem alguma deficiência?") vale **100** em 2021–2023 e **25** em 2024.

**Régua 2025 (`prm_id = 195`) — soma 100:**

| Pontos | `perg_id` | Pergunta |
|---:|---:|---|
| 51 | 28 | Família inscrita no CadÚnico |
| 25 | 31 | Criança público-alvo da educação especial |
| 4 | 17 | Vítima de violência doméstica |
| 4 | 20 | Família monoparental |
| 3 | 25 | Responsável com deficiência |
| 3 | 18 | Doença crônica grave |
| 2 | 6 | Bolsa Família ou Cartão Carioca |
| 2 | 16 | Uso abusivo de drogas/álcool |
| 2 | 12 | Membro presidiário/ex-presidiário (5 anos) |
| 2 | 23 | Candidato refugiado |
| 2 | 27 | Esperou na fila no ano anterior sem ser atendido |
| 0 | 29 | Irmão matriculado na rede *(desempate)* |
| 0 | 30 | Responsável menor de 18 anos *(desempate)* |

**Régua 2024 (`prm_id = 194`) — soma 100:** 25(perg 2) · 25(28) · 15(6) · 10(17) · 10(16) · 5(23) · 3(18) · 2(10) · 2(25) · 2(20) · 1(27) · 0(29) · 0(30)

**Régua 2021–2023 — soma 465:** 100(perg 2) · 100(11) · 100(3) · 100(21) · 10(7) · 10(8) · 10(9) · 10(23) · 10(24) · 10(25) · 5(12 ou 10) · 0(26) · 0(1)

> Chave de junção: `ich_perg_id` liga QueryC↔QueryB. `perg_id` compara a mesma pergunta entre anos.
> **Nunca junte por `pergunta_texto`** — a redação muda entre anos.

---

## 4. Desfechos e taxas medidas

**Distribuição de `situacao` nas 837.179 linhas:**

| `situacao` | Linhas | % |
|---|---:|---:|
| `Cancelado pelo sistema` | 326.316 | 39,0 % |
| `Confirmado` | 192.570 | 23,0 % |
| `Lista de espera` | 178.731 | 21,3 % |
| `Cancelado na confirmacao` | 118.816 | 14,2 % |
| `Cancelado` | 18.722 | 2,2 % |
| `Selecionado da lista` | 1.191 | 0,1 % |
| `Ativo` | 606 | 0,1 % |
| `Selecionado` | 227 | 0,0 % |

⚠️ O valor é `Cancelado na confirmacao` — **sem cedilha, sem til**. Filtro acentuado devolve zero linhas.

**Taxa de confirmação por ordem da opção** (linha confirmada ÷ linhas):

| Opção | Linhas | Confirmadas | Taxa |
|---:|---:|---:|---:|
| 1 | 343.308 | 131.613 | 38,3 % |
| 2 | 210.410 | 33.797 | 16,1 % |
| 3 | 142.266 | 15.845 | 11,1 % |
| 4 | 85.558 | 7.152 | 8,4 % |
| 5 | 55.626 | 4.163 | 7,5 % |
| 6 | 11 | 0 | 0,0 % |

**Inscrições distintas por ano** (chave `prm_id, plm_id, ipl_id`):

| Ano | Inscrições | Com ≥1 opção confirmada | Taxa |
|---|---:|---:|---:|
| 2021 | 73.283 | 29.166 | 39,8 % |
| 2022 | 64.055 | 34.893 | 54,5 % |
| 2023 | 51.331 | 28.329 | 55,2 % |
| 2024 | 82.690 | 51.494 | 62,3 % |
| 2025 | 71.949 | 48.688 | 67,7 % |

Total: 343.308 inscrições distintas.

**Dispersão da taxa por unidade em 2025** (836 unidades no ano; 811 com ≥30 opções recebidas):

| mín | p25 | mediana | p75 | máx |
|---:|---:|---:|---:|---:|
| 0,0 % | 23,5 % | 34,8 % | 49,0 % | 98,2 % |

→ Estas duas tabelas são a justificativa quantitativa do produto. São também os *baselines* contra os
quais o motor de probabilidade (Trilha B) é validado.

**A perda entre alocação e matrícula é o maior buraco do processo.** Das 311.386 linhas que chegaram a ter
vaga oferecida (`Confirmado` + `Cancelado na confirmacao`), **118.816 — 38,2 % — morreram na confirmação.**

| Desfecho de quem recebeu oferta de vaga | Linhas | % |
|---|---:|---:|
| `Confirmado` (virou matrícula) | 192.570 | 61,8 % |
| `Cancelado na confirmacao` (a vaga voltou vazia) | 118.816 | **38,2 %** |

→ É exatamente o estado que a Trilha D chama de **`ALOCADO_AGUARDANDO_RESPONSAVEL` que expirou**: a vaga
existia, a família foi escolhida, e nada aconteceu. Cada uma dessas linhas é uma vaga que ficou ociosa
enquanto havia fila. É a justificativa quantitativa do painel da unidade, do histórico de contato e do
remanejamento.

> 🟡 **Este mapeamento é um proxy a validar com a SME.** `Cancelado na confirmacao` *provavelmente* significa
> "selecionado que não confirmou", e `Cancelado pelo sistema` (39,0 %) *provavelmente* significa "não
> selecionado porque outra opção foi atendida ou a fila não chegou nele". A semântica oficial de cada um dos
> 8 valores precisa de confirmação escrita antes de qualquer número ir para tela de gestor — ver decisão
> **D-5** em `docs/decisoes-abertas.md`. Enquanto não houver resposta, todo painel que usa este mapeamento
> carimba "interpretação não validada".

---

## 5. ⚠️ Armadilhas confirmadas — cada uma vira teste

### 5.1 Código de unidade não casa entre arquivos (o bug mais caro)

- `01_QueryA` tem **872 códigos distintos**: 522 com 7 dígitos (públicas, ex. `0101601`) e 350 com 5 dígitos (parceiras, ex. `01004`).
- `Unidades_Unificadas_com_Localizacao.xlsx` traz os mesmos códigos **sem zeros à esquerda** (`101601`, `1004`) — passaram por célula numérica do Excel. Distribuição: 1.330 com 6 díg., 292 com 4, 239 com 7, 80 com 5.
- **Join direto: 150 / 872 (17,2 %).**
- **Join após remover zeros à esquerda: 852 / 872 (97,7 %).**
- **Nenhuma colisão** é criada pela normalização, em nenhum dos dois lados. Verificado.
- **20 unidades da QueryA ficam sem geolocalização.** Lista exata:
  ```
  10046 10051 10052 10072 10079 11010 2020 2062 208806 5002
  5009 6018 625613 7046 8015 8017 8022 8024 8026 9038
  ```
  (já normalizadas). Para estas: `distanciaKm = null`, fallback por centroide de bairro. **Nunca inventar coordenada.**

### 5.2 `grupamento` vem com aspas e espaço à direita

Valores crus na QueryA, exatamente como estão no arquivo:

| Valor cru | Linhas |
|---|---:|
| `Berçário` | 335.731 |
| `Maternal I` | 295.552 |
| `"Maternal II "` | 205.896 |

`Maternal II` está entre aspas **e com espaço final**. Sempre `.trim()` após o parser de CSV.

### 5.3 Nulos gravados como a string `NULL`

- `CEP` na QueryA: 813.562 valores com 8 caracteres + **23.617 com 4 caracteres — que são a string `NULL`** (2,8 %).
- `bairro`: 23.725 nulos (2,8 %).
- `04_UnidadesEscolares`: ausências como `NULL`, inclusive `esc_codigo` nas primeiras linhas.
- `pergunta_legenda`: `NULL` em 100 % das linhas de QueryB e QueryC.

Configurar o parser com `NULL` como valor nulo em **todos** os arquivos.

### 5.4 Junção QueryA ↔ QueryB é boa, mas não total

- 221 respostas (de 4.357.119) sem inscrição correspondente.
- **8.162 inscrições (2,4 % de 343.308) sem nenhuma resposta registrada.**
- → "sem resposta" **não é** "respondeu Não". Modelar como estado distinto.

### 5.5 `(cre, cod_territ)` **não** é chave única no shapefile

O shapefile tem 233 polígonos, mas só **232 pares `(cre, cod_territ)` distintos**. A microárea **`7.28`
aparece duas vezes**, como dois polígonos separados:

| `objectid` | `cre` | `cod_territ` | `st_area_sh` |
|---:|---:|---|---:|
| 950 | 7 | `7.28` | 2,6096 × 10⁷ |
| 876 | 7 | `7.28` | 2,0159 × 10⁵ |

São áreas de ordens de grandeza diferentes (26 km² e 0,2 km²) — provavelmente um enclave ou ilha da mesma
microárea. **Consequência:** qualquer agregação que junte unidades por `cod_territ` contra o shapefile
duplica as unidades da microárea 7.28. Dissolver os polígonos por `(cre, cod_territ)` antes de juntar, ou
juntar por chave agregada. O teste "soma das partes = total do município" (B-14) é o que pega isso.

`cod_territ` é sempre `<cre>.<n>` — o prefixo casa com `cre` nos **233** registros, sem exceção.

### 5.6 Outras

- `04_UnidadesEscolares` **não tem cabeçalho**. Ler com `header: false`.
- `02_QueryB` tem 4.357.119 linhas: acima do teto do Excel (1.048.576) e exige GB de RAM. Ler em stream/blocos.
- `Unidades_Unificadas`: **51 das 1.941 linhas não têm `microárea`** preenchida. Agregação por microárea precisa de fallback.
- `Unidades_Unificadas`: **descoberta em B-14** (medido com `pnpm -F @creche/core-probabilidade run
  medir-territorio`, 2026-08-30) — além das 51 acima, **4 linhas têm `microárea = "0"`**, um valor-sentinela
  que não existe no shapefile (`cod_territ` real é sempre `"cre.n"`, nunca `"0"`). Tratar como equivalente a
  "sem microárea" (fallback por CRE), igual às 51 — total de **55** unidades sem microárea válida.
- `opcao` chega a 6 em 11 linhas, embora o formulário fale em 5.
- `sexo_crianca`: só `M` (439.690) e `F` (397.489), sem nulos.

---

## 6. Ativos territoriais

- **1.941 unidades com latitude e longitude — nenhuma faltando.** Verificado com parser que respeita
  referência de célula (`r="A2"`); parser ingênuo que ignora célula vazia desloca colunas e mente.
- Tipos de unidade no arquivo geo: Escola 930 · Creche Parceira 372 · EDI 286 · Creche 247 · CIEP 101 · CEJA 2 · CDEI 1 · Núcleo 1 · Clube 1.
- **233 microáreas** no shapefile, chaveadas por `cre` + `cod_territ` (ex. `7.28`), que casam com a coluna
  `microárea` do arquivo geo (ex. `1.1`, `1.11`). ⚠️ A chave não é única — ver §5.5.
- **11 CREs** (Coordenadorias Regionais de Educação), numeradas de 1 a 11. É o nível regional de gestão —
  o escopo de acesso do perfil SRE/CRE no painel de seleção e matrícula (Trilha D). Microáreas por CRE:

  | CRE | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
  |---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
  | microáreas | 12 | 18 | 24 | 26 | 18 | 19 | 31 | 27 | 23 | 29 | 6 |

  → A CRE 7 (31 microáreas) tem 5× o território da CRE 11 (6). O painel do gestor regional precisa
  funcionar bem nos dois extremos: paginação e agregação não podem assumir CRE de tamanho médio.
- `NascidosvivosRJ.xlsx`: nascidos vivos por bairro, colunas 2016–2026 + Total. Cabeçalho na linha 5;
  bairros no formato `001 SAUDE`, `004 CAJU` (código + nome). Denominador de demanda potencial.
- Grupamentos ofertados: Berçário, Maternal I, Maternal II. Horário 2025: 147.056 Integral (91,9 %) e 12.923 Parcial.

---

## 7. Ambiente

- O Python deste ambiente **não tem `pandas` nem `openpyxl`**. Não escreva ETL em Python contando com eles.
- **Todo ETL é TypeScript/Node**, conforme a stack do projeto. Para XLSX use uma lib que respeite célula vazia
  por referência (`exceljs` ou `xlsx`); para `.csv.gz`, `zlib.createGunzip()` + `csv-parse` em stream.
- Para exploração ad-hoc, DuckDB lê `.csv.gz` direto sem carregar tudo na memória.
