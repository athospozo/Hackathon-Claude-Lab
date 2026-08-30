# ADR 0008 — Geocodificação via Nominatim self-hosted, com fallback por centroide de bairro

## Contexto

B-06 (`docs/execucao/trilha-B.md`) precisa converter os endereços de referência de uma família (residência,
trabalho, outros — A-08) em coordenada, para o ranking de proximidade. Essa decisão foi marcada 🟡 no plano:
"decisão bloqueante de custo e arquitetura", porque não existe base de CEP → coordenada nos dados do
repositório (`ESBOCO_PROJETO.md` §2).

Opções avaliadas:

- **(a) Base DNE dos Correios, licenciada.** Mais precisa e sem dependência de rede em runtime, mas tem custo
  de licenciamento e prazo de aquisição — incompatível com o ritmo de protótipo.
- **(b) ViaCEP + geocoder externo.** Simples de integrar, mas cria dependência de serviço externo em runtime
  (disponibilidade, rate limit, custo potencial) e dificulta testar sem mock cuidadoso.
- **(c) Nominatim self-hosted.** Sem custo recorrente, sem dependência externa em runtime, precisão
  suficiente para ordenar creches num raio de poucos km — a granularidade que o produto precisa (a família
  decide entre unidades a 1–10 km, não entre pontos a 10 m de distância).
- **(d) Centroide de bairro.** Zero infraestrutura, mas perde toda a precisão dentro do bairro — o caso comum
  citado no esboço (creche a 800 m do trabalho e 12 km de casa) ficaria indistinguível de uma unidade a alguns
  km, justamente o cenário que a Trilha B existe para resolver.

## Decisão

**(c) Nominatim self-hosted como geocodificador principal, com (d) centroide de bairro como fallback.**
Confirmado com o usuário em 2026-08-30.

- `GeocodificadorCep` é a porta comum às duas implementações (`packages/geo/src/geocodificadorCep.ts`) —
  trocar de provedor não deve custar refatoração, só troca quem implementa a interface.
- `criarGeocodificadorNominatim` (`packages/geo/src/nominatimGeocodificador.ts`) fala com a instância
  self-hosted por HTTP, atrás de um `ClienteHttpJson` injetável — nunca lança; CEP malformado, sem resultado
  ou falha de rede devolvem `null`.
- `calcularCentroidesBairro` + `criarGeocodificadorPorBairro`
  (`packages/geo/src/centroideBairro.ts`) cobrem o fallback: bairro desconhecido ou nulo também devolve
  `null` — nunca chuta o centro da cidade.
- `geocodificar` (`packages/geo/src/geocodificar.ts`) orquestra as duas, deduplica por CEP repetido no lote e
  entre chamadas (cache persistente injetável), e isola falha de um endereço dos demais do lote.
- A implantação real do servidor Nominatim (import do extrato OSM, PostGIS) é infraestrutura, não código de
  domínio — fica para o runbook de deploy, fora do escopo desta tarefa. O código já está pronto para falar
  com qualquer instância compatível, local ou não.

## Alternativas descartadas

- **(a) e (b)**, pelos motivos de custo/dependência externa listados no contexto.
- **Confiar só no fallback por bairro (d)**, sem geocodificador principal: descartado porque perde a
  granularidade que justifica a Trilha B — ver o exemplo do endereço de trabalho acima.

## Consequências

- Nenhum teste da suíte (`pnpm test`) faz chamada de rede: `ClienteHttpJson` é sempre mockado nos testes de
  `nominatimGeocodificador.test.ts` e `geocodificar.test.ts` (regra invíolável #7).
- Subir uma instância Nominatim real (Docker + extrato do Brasil/Rio da OSM) é pré-requisito de infraestrutura
  antes do piloto — a `baseUrl` é parâmetro, com padrão `http://localhost:8080` para desenvolvimento local.
- B-10 (distância multiorigem) e B-11 (ranking combinado) consomem `Coordenada | null` desta camada e devem
  tratar `null` como "sem geolocalização", nunca como `(0,0)`.
