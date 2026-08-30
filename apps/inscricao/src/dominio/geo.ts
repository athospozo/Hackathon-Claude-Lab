// Território do protótipo: CRE (Coordenadoria Regional de Educação), CEP →
// bairro e distância.
//
// As bases do repositório não trazem CEP → coordenada (🟡 B-2, decisões
// abertas). O esboço (§6, Trilha B) manda usar fallback por CENTROIDE DE
// BAIRRO — é o que este módulo faz para o lado da FAMÍLIA. Do lado da
// ESCOLA usamos a coordenada REAL de `@creche/fixtures`
// (unidades-com-geo.json, gerada de Unidades_Unificadas_com_Localizacao.xlsx
// pelo ETL de S0) — nunca jitter nem coordenada inventada por hash.
//
// Agrupamento por CRE (Coordenadoria Regional de Educação, 11 no município)
// em vez de uma "microrregião" própria do painel: é a divisão territorial
// oficial que o resto do projeto usa (§6 do esboço) e a que já vem nos
// dados de `@creche/fixtures`. O painel continua chamando isso de
// "microrregião" na interface — é a palavra que a família entende — mas o
// valor exibido é sempre `CRE N`, nunca um agrupamento inventado.
//
// Cobertura do protótipo: os bairros com unidade de creche/EDI real na
// amostra de 30 unidades de `unidades-com-geo.json` (S0-04) — CREs 2, 3, 7,
// 8, 9 e 10.

import type { EnderecoReferencia, Unidade } from "./tipos";
import { somenteDigitos } from "./validacao";

/** Rótulo de agrupamento territorial — sempre `CRE N` (11 CREs no município). */
export type Microrregiao = `CRE ${number}`;

export function rotuloCre(cre: number): Microrregiao {
  return `CRE ${cre}`;
}

export interface Coordenada {
  lat: number;
  lng: number;
}

interface InfoBairro extends Coordenada {
  cre: number;
}

// Centroides por bairro, calculados a partir das coordenadas REAIS das
// unidades de `unidades-com-geo.json` daquele bairro (média simples) — não
// são um valor externo digitado à mão, é o dado da fixture agregado.
const BAIRROS: Record<string, InfoBairro> = {
  Tijuca: { cre: 2, lat: -22.93787, lng: -43.24281 },
  "Engenho Novo": { cre: 3, lat: -22.9044, lng: -43.26914 },
  Piedade: { cre: 3, lat: -22.89044, lng: -43.30507 },
  Inhaúma: { cre: 3, lat: -22.86332, lng: -43.28574 },
  "Campo Grande": { cre: 9, lat: -22.88272, lng: -43.56714 },
  Cosmos: { cre: 9, lat: -22.90469, lng: -43.60909 },
  Inhoaíba: { cre: 9, lat: -22.91587, lng: -43.60349 },
  Paciência: { cre: 10, lat: -22.91341, lng: -43.65608 },
  "Cidade de Deus": { cre: 7, lat: -22.94926, lng: -43.36459 },
  Jacarepaguá: { cre: 7, lat: -22.94965, lng: -43.35664 },
  Realengo: { cre: 8, lat: -22.86011, lng: -43.44525 },
};

// Prefixos de CEP (5 primeiros dígitos) → bairro. Cruzados contra os CEPs
// reais de `04_UnidadesEscolaresComEndereco.csv` filtrando por bairro (não
// digitados à mão) — ver apps/inscricao/CONFORMIDADE-S0.md para o método.
const PREFIXO_CEP_BAIRRO: Record<string, string> = {
  "20251": "Tijuca",
  "20260": "Tijuca",
  "20261": "Tijuca",
  "20270": "Tijuca",
  "20715": "Engenho Novo",
  "20740": "Piedade",
  "20760": "Inhaúma",
  "20765": "Inhaúma",
  "23013": "Campo Grande",
  "23058": "Cosmos",
  "23055": "Inhoaíba",
  "23056": "Inhoaíba",
  "23065": "Paciência",
  "22763": "Cidade de Deus",
  "22713": "Jacarepaguá",
  "21710": "Realengo",
};

export interface LocalCep {
  bairro: string;
  microrregiao: Microrregiao;
  lat: number;
  lng: number;
}

/** Resolve um CEP para bairro/CRE/centroide, ou null se fora da cobertura. */
export function cepParaLocal(cep: string): LocalCep | null {
  const digitos = somenteDigitos(cep);
  if (digitos.length !== 8) return null;
  const bairro = PREFIXO_CEP_BAIRRO[digitos.slice(0, 5)];
  if (!bairro) return null;
  const info = BAIRROS[bairro];
  if (!info) return null;
  return { bairro, microrregiao: rotuloCre(info.cre), lat: info.lat, lng: info.lng };
}

export function microrregiaoDoBairro(bairro: string): Microrregiao | null {
  const info = BAIRROS[bairro];
  return info ? rotuloCre(info.cre) : null;
}

export const MICRORREGIOES: readonly Microrregiao[] = [
  ...new Set(Object.values(BAIRROS).map((info) => rotuloCre(info.cre))),
].sort();

export function bairrosDaMicrorregiao(microrregiao: Microrregiao): string[] {
  return Object.entries(BAIRROS)
    .filter(([, info]) => rotuloCre(info.cre) === microrregiao)
    .map(([bairro]) => bairro);
}

/** CEPs de exemplo (um por CRE coberta) para dicas de interface. */
export const CEPS_EXEMPLO: ReadonlyArray<{ cep: string; bairro: string }> = [
  { cep: "20251-210", bairro: "Tijuca" },
  { cep: "23013-290", bairro: "Campo Grande" },
  { cep: "22763-011", bairro: "Cidade de Deus" },
  { cep: "21710-030", bairro: "Realengo" },
];

const RAIO_TERRA_KM = 6371;

export function haversineKm(a: Coordenada, b: Coordenada): number {
  const rad = (graus: number) => (graus * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * RAIO_TERRA_KM * Math.asin(Math.sqrt(h));
}

/**
 * Menor distância (km) da unidade a qualquer local informado; `null` se a
 * unidade não tem geolocalização (fixture `unidades-sem-geo.json`) ou se a
 * família não informou nenhum local reconhecido — nunca 0 km inventado.
 */
export function distanciaKmUnidade(
  unidade: Pick<Unidade, "lat" | "lng">,
  locais: ReadonlyArray<Coordenada>,
): number | null {
  if (unidade.lat === null || unidade.lng === null || locais.length === 0) return null;
  const coordUnidade = { lat: unidade.lat, lng: unidade.lng };
  let menor = Infinity;
  for (const local of locais) {
    const d = haversineKm(local, coordUnidade);
    if (d < menor) menor = d;
  }
  return menor;
}

/**
 * Endereços que valem para o ranking: os marcados com `usarNoRanking`;
 * se nenhum estiver marcado, cai para a residência (regra da A-08).
 */
export function enderecosDeRanking(
  enderecos: ReadonlyArray<EnderecoReferencia>,
): EnderecoReferencia[] {
  const marcados = enderecos.filter((e) => e.usarNoRanking);
  if (marcados.length > 0) return marcados;
  return enderecos.filter((e) => e.tipo === "RESIDENCIA");
}

export function formatarKm(km: number): string {
  return `${km.toFixed(1).replace(".", ",")} km`;
}
