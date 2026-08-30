# 🎒 Painel de Inscrição — Creche 2026 (`@creche/painel`)

Protótipo do formulário de inscrição do **matricula.rio** para a Educação
Infantil (modalidade Creche), construído em **TypeScript + Node.js** com
Next.js/React, conforme a stack fixada no [`ESBOCO_PROJETO.md`](../../ESBOCO_PROJETO.md)
e os requisitos da **Trilha A** ([`docs/execucao/trilha-A.md`](../../docs/execucao/trilha-A.md)).

## O que está implementado

**Requisitos pré-existentes** (Resolução SME nº 542, de 18/11/2025 —
`requisitos_inscricao_diario_oficial.pdf`):

- Dados cadastrais do Art. 6º, §1º: nome e CPF da criança, filiação (nome,
  CPF, nascimento), e-mail, telefone, rede de origem, NIS e gemelaridade (§6º);
- Grupamento **indicado pelo sistema** a partir da data de nascimento, com
  data-base 31/03/2026 (Art. 5º e Art. 6º, §2º);
- Questionário socioeconômico 2026 com os 12 critérios pontuados (a–l, somando
  100 pontos: CadÚnico 51, Educação Especial 15, …) e os 2 critérios de
  desempate do §8º (irmão matriculado; responsável menor de 18 anos);
- Até **5 opções** de creche por ordem de preferência (§1º, X).

**Campos novos** (Trilha A — A-08, A-09, A-10):

- **Justificativa por opção** de creche (motivo + endereço de referência +
  texto obrigatório em `OUTRO`/`PERICULOSIDADE`, com aviso de dado sensível);
- **Contato de emergência** obrigatório, com telefone diferente do principal;
- **Melhor dia e horário para contato** (janelas por dia da semana) + canal
  preferido + consentimento de WhatsApp;
- **Endereços de referência em lista** (residência obrigatória; trabalho e
  outros opcionais) com `usarNoRanking`.

**Probabilidade ao lado de cada creche**: estimativa determinística (fake da
`PortaProbabilidade`, regra da A-02 — sem `Math.random()`), calibrada nas
estatísticas reais do repositório (dispersão por unidade; 38,3% de confirmação
na 1ª opção vs 7,5% na 5ª; pontuação desloca a chance). Cada cartão mostra o
percentual, a faixa (alta/média/baixa) e a explicação no formato exigido pela
Trilha B: *"2025: ~N vagas; última convocada tinha X pts — você tem Y"*.

**Microrregião e distância**: as creches exibidas são **apenas as da
microrregião do CEP informado** (fallback por centroide de bairro, 🟡 B-2 do
esboço), ordenadas pela **distância média em km** (Haversine pelo centro do
bairro — o protótipo não geocodifica o endereço exato, e distância
desconhecida aparece como "indisponível", nunca como 0). Cobertura da
amostra: bairros da CRE 1 — Portuária/Caju, Centro, São Cristóvão e Rio
Comprido/Santa Teresa.

## Abas do site

| Rota | Aba | O que mostra |
|---|---|---|
| `/` | **Inscrição** | O formulário em 6 passos |
| `/escolas` | **Escolas por Região** | Digite um CEP → unidades da microrregião com distância em km |
| `/consulta` | **Consulta Inscrição** | Protocolo + CPF → pontuação, situação e posição por opção |
| `/resultado` | **Resultado Creche** | Lista de convocação por unidade/grupamento/turno (códigos anonimizados, vagas e nota de corte) |

As abas Consulta e Resultado usam dados **fictícios determinísticos** (sem
backend), espelhando os endpoints `GET /inscricoes/:id` e `GET /fila` da A-07.

## 🐞 Modo debug (temporário — teste e apresentação)

Acrescente **`?debug=1`** a qualquer URL. Exemplos:

- `http://localhost:3000/?debug=1` — formulário com a **barra de debug**
  flutuante: pula para qualquer passo com dados de exemplo válidos, gera o
  comprovante e limpa o formulário;
- `http://localhost:3000/?debug=1&passo=5` — entra direto no passo 5
  (escolha das creches) já preenchido;
- `http://localhost:3000/?debug=1&comprovante=1` — tela do comprovante;
- **`http://localhost:3000/debug`** — índice com links para **todas as
  visualizações** (cada passo, comprovante, cada aba pré-preenchida e os
  estados de erro), pronto para roteiro de apresentação.

O modo não desliga nenhuma validação — só pré-preenche dados
([exemplo.ts](src/dominio/exemplo.ts), CPFs de teste públicos). Remover antes
de qualquer piloto.

## Como testar (simples)

Pré-requisitos: **Node.js 22** e **pnpm** (`corepack enable`).

```bash
# na raiz do repositório
pnpm install

# subir o painel
pnpm -F @creche/painel dev
```

Abra **http://localhost:3000** e percorra o fluxo:

1. **Criança** — digite uma data de nascimento (ex.: `2024-06-10`) e veja o
   sistema indicar o grupamento (`Maternal I`). Datas fora da faixa de creche
   são bloqueadas com a mensagem do Art. 5º. Use um CPF válido
   (ex.: `529.982.247-25`).
2. **Responsável e contatos** — preencha o responsável; note que o **contato
   de emergência** é obrigatório e rejeita o mesmo telefone do principal.
   Adicione **janelas de dia/horário** (início ≥ fim é rejeitado) e marque o
   consentimento de WhatsApp.
3. **Endereços** — digite o CEP `20931-004` e veja o **bairro (Caju) e a
   microrregião preenchidos sozinhos**; adicione um **endereço de trabalho**
   com CEP `20910-062` (São Cristóvão) e veja o efeito no passo 5. Um CEP de
   fora (ex.: `22041-001`, Copacabana) mostra o aviso de cobertura.
4. **Questionário** — responda Sim/Não e acompanhe o **placar de pontuação**
   (CadÚnico + Educação Especial = 66 pts). Pergunta sem resposta não pontua e
   **não** vira "Não".
5. **Escolha das creches** — só aparecem as unidades (reais, da base
   `04_UnidadesEscolaresComEndereco.csv`) das **microrregiões dos seus CEPs**,
   ordenadas pela **distância em km** (média pelo bairro) e com a
   **probabilidade ao lado de cada uma**. Repare que: a chance cai conforme a
   posição da opção (1ª → 5ª); mudar respostas do questionário muda os
   percentuais; cada opção exige **justificativa**, e
   `PERICULOSIDADE`/`OUTRO` exigem texto (com aviso de dado sensível).
6. **Revisão** — confira o resumo (telefones mascarados, LGPD) e **envie**:
   o comprovante `CRE-2026-XXXXXX` é gerado deterministicamente.

## Testes automatizados

```bash
pnpm -F @creche/painel test        # vitest — régua 2026 e estimador
pnpm -F @creche/painel typecheck   # tsc --noEmit
pnpm -F @creche/painel build       # build de produção do Next.js
```

Suítes de teste (`src/dominio/*.test.ts`):

- **regua/probabilidade** — soma da régua 2026 = 100; `ehDesempate ⟺ pontos
  = 0`; inscrição sem resposta → total 0 sem exceção; determinismo do
  estimador; `p ∈ [0,1]`; monotonicidade (mais pontos nunca reduz a chance;
  opção mais abaixo nunca aumenta);
- **validacao** — CPF (dígito verificador, sequências repetidas), CEP,
  telefone com DDD, e-mail, janelas (início < fim), máscara de telefone
  (LGPD);
- **grupamento** — bordas etárias na data-base 31/03/2026 (6 meses exatos,
  3 anos e 11 meses, 4 anos → Pré-Escola), entrada inválida sem exceção;
- **validarInscricao** — a inscrição de exemplo é 100% válida; máximo de 5
  opções; justificativa obrigatória por opção; `OUTRO`/`PERICULOSIDADE`
  exigem texto; motivo `TRABALHO` sem endereço de trabalho → erro; contato
  de emergência com telefone repetido → erro; unidade duplicada → erro;
- **geo** — Haversine (1° de latitude ≈ 111 km), CEP → bairro/microrregião,
  CEP fora da cobertura → `null` (nunca coordenada inventada), distância
  determinística e mínima entre endereços, lista vazia → `null` (nunca 0);
- **abas** — protocolo `CRE-2026-NNNNNN` determinístico; consulta coerente e
  determinística; fila ordenada por pontuação decrescente, posições
  sequenciais, sem PII (só `aluno_NNNNNNN`).

## Limitações do protótipo

- Sem backend: os dados ficam apenas na memória do navegador; o envio não
  persiste nada (a API real é a `POST /inscricoes` da tarefa A-07).
- A probabilidade é o **fake determinístico** da A-02 — o estimador real vem
  da Trilha B (B-10/B-11), incluindo distância geográfica de verdade.
- A lista de unidades é uma amostra (17 unidades da CRE 1) para demonstração.
- Todos os dados do repositório são **anonimizados**: nenhum número exibido
  representa a realidade (aviso carimbado em todas as telas).
