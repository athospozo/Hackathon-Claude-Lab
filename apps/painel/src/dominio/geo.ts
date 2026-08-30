// Território do protótipo: microrregiões, CEP → bairro e distância.
//
// As bases do repositório não trazem CEP → coordenada (🟡 B-2). O esboço
// (§6, Trilha B) manda usar fallback por CENTROIDE DE BAIRRO — é o que este
// módulo faz: cada CEP conhecido resolve para o bairro e a microrregião, e a
// distância exibida é a distância média pelo centro do bairro (Haversine),
// nunca uma coordenada inventada com precisão falsa.
//
// Cobertura do protótipo: bairros da CRE 1 presentes na amostra de unidades.

import type { EnderecoReferencia, Unidade } from "./tipos";
import { hashEstavel } from "./probabilidade";
import { somenteDigitos } from "./validacao";

export type Microrregiao =
  | "Portuária e Caju"
  | "Centro"
  | "São Cristóvão"
  | "Rio Comprido e Santa Teresa";

export interface Coordenada {
  lat: number;
  lng: number;
}

interface InfoBairro extends Coordenada {
  microrregiao: Microrregiao;
}

// Centroides aproximados dos bairros (nível de bairro, como nas bases).
const BAIRROS: Record<string, InfoBairro> = {
  "Saúde": { microrregiao: "Portuária e Caju", lat: -22.8956, lng: -43.1836 },
  "Gamboa": { microrregiao: "Portuária e Caju", lat: -22.8964, lng: -43.1889 },
  "Santo Cristo": { microrregiao: "Portuária e Caju", lat: -22.8983, lng: -43.2036 },
  "Caju": { microrregiao: "Portuária e Caju", lat: -22.8792, lng: -43.2258 },
  "Centro": { microrregiao: "Centro", lat: -22.9068, lng: -43.1729 },
  "Cidade Nova": { microrregiao: "Centro", lat: -22.9089, lng: -43.1969 },
  "São Cristóvão": { microrregiao: "São Cristóvão", lat: -22.8975, lng: -43.2225 },
  "Santa Teresa": { microrregiao: "Rio Comprido e Santa Teresa", lat: -22.9214, lng: -43.1861 },
  "Rio Comprido": { microrregiao: "Rio Comprido e Santa Teresa", lat: -22.9256, lng: -43.2064 },
  "Catumbi": { microrregiao: "Rio Comprido e Santa Teresa", lat: -22.9186, lng: -43.1972 },
  "Praça da Bandeira": { microrregiao: "Rio Comprido e Santa Teresa", lat: -22.9106, lng: -43.2094 },
};

// Prefixos de CEP (5 primeiros dígitos) → bairro. Extraídos dos CEPs reais
// da base 04_UnidadesEscolaresComEndereco.csv e das faixas dos Correios.
const PREFIXO_CEP_BAIRRO: Record<string, string> = {
  "20010": "Centro",
  "20011": "Centro",
  "20020": "Centro",
  "20021": "Centro",
  "20030": "Centro",
  "20031": "Centro",
  "20040": "Centro",
  "20041": "Centro",
  "20050": "Centro",
  "20051": "Centro",
  "20060": "Centro",
  "20061": "Centro",
  "20070": "Centro",
  "20071": "Centro",
  "20080": "Centro",
  "20090": "Centro",
  "20091": "Centro",
  "20230": "Centro",
  "20240": "Centro",
  "20081": "Saúde",
  "20220": "Santo Cristo",
  "20221": "Gamboa",
  "20210": "Cidade Nova",
  "20211": "Cidade Nova",
  "20206": "Praça da Bandeira",
  "20241": "Santa Teresa",
  "20250": "Catumbi",
  "20251": "Catumbi",
  "20260": "Rio Comprido",
  "20261": "Rio Comprido",
  "20262": "Rio Comprido",
  "20910": "São Cristóvão",
  "20911": "São Cristóvão",
  "20920": "São Cristóvão",
  "20921": "São Cristóvão",
  "20940": "São Cristóvão",
  "20930": "Caju",
  "20931": "Caju",
};

export interface LocalCep {
  bairro: string;
  microrregiao: Microrregiao;
  lat: number;
  lng: number;
}

/** Resolve um CEP para bairro/microrregião/centroide, ou null se fora da cobertura. */
export function cepParaLocal(cep: string): LocalCep | null {
  const digitos = somenteDigitos(cep);
  if (digitos.length !== 8) return null;
  const bairro = PREFIXO_CEP_BAIRRO[digitos.slice(0, 5)];
  if (!bairro) return null;
  const info = BAIRROS[bairro];
  if (!info) return null;
  return { bairro, microrregiao: info.microrregiao, lat: info.lat, lng: info.lng };
}

export function microrregiaoDoBairro(bairro: string): Microrregiao | null {
  return BAIRROS[bairro]?.microrregiao ?? null;
}

export const MICRORREGIOES: readonly Microrregiao[] = [
  "Portuária e Caju",
  "Centro",
  "São Cristóvão",
  "Rio Comprido e Santa Teresa",
];

export function bairrosDaMicrorregiao(microrregiao: Microrregiao): string[] {
  return Object.entries(BAIRROS)
    .filter(([, info]) => info.microrregiao === microrregiao)
    .map(([bairro]) => bairro);
}

/** CEPs de exemplo (um por microrregião) para dicas de interface. */
export const CEPS_EXEMPLO: ReadonlyArray<{ cep: string; bairro: string }> = [
  { cep: "20931-004", bairro: "Caju" },
  { cep: "20910-062", bairro: "São Cristóvão" },
  { cep: "20010-000", bairro: "Centro" },
  { cep: "20241-263", bairro: "Santa Teresa" },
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
 * Coordenada aproximada da unidade: centroide do bairro + deslocamento
 * determinístico (~±600 m) derivado do hash do id — nunca aleatório, para a
 * ordenação ser estável entre execuções (regra da A-02/B).
 */
export function coordenadaUnidade(unidade: Pick<Unidade, "id" | "bairro">): Coordenada | null {
  const info = BAIRROS[unidade.bairro];
  if (!info) return null;
  const h = hashEstavel(unidade.id);
  const jitterLat = (((h >>> 20) % 100) - 50) / 50; // [-1, 1]
  const jitterLng = (((h >>> 12) % 100) - 50) / 50;
  return { lat: info.lat + jitterLat * 0.006, lng: info.lng + jitterLng * 0.006 };
}

/** Menor distância (km) da unidade a qualquer local informado; null sem geo. */
export function distanciaKmUnidade(
  unidade: Pick<Unidade, "id" | "bairro">,
  locais: ReadonlyArray<Coordenada>,
): number | null {
  const coord = coordenadaUnidade(unidade);
  if (!coord || locais.length === 0) return null;
  let menor = Infinity;
  for (const local of locais) {
    const d = haversineKm(local, coord);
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
