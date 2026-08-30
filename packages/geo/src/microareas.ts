import { normalizarNomeBairro } from "./centroideBairro.js";

// `(cre, cod_territ)` não é chave única no shapefile: 233 polígonos, 232
// pares distintos — a microárea `7.28` aparece 2 vezes, como dois polígonos
// de tamanhos muito diferentes (FATOS-DOS-DADOS.md §5.5). Juntar unidades
// por `cod_territ` sem dissolver antes duplica as unidades daquela
// microárea. Estas funções são puras — quem lê o shapefile de verdade é o
// `@creche/etl` (este pacote não pode, regra invíolável #7).

export interface FeatureMicroarea {
  readonly cre: number;
  readonly codTerrit: string;
}

export function chaveMicroarea(f: FeatureMicroarea): string {
  return `${f.cre}|${f.codTerrit}`;
}

/** 233 → 232: colapsa os pares `(cre, codTerrit)` repetidos num só registro. */
export function dissolverMicroareas(features: readonly FeatureMicroarea[]): Map<string, FeatureMicroarea> {
  const dissolvidas = new Map<string, FeatureMicroarea>();
  for (const feature of features) {
    dissolvidas.set(chaveMicroarea(feature), feature);
  }
  return dissolvidas;
}

/** Pares que aparecem em mais de um polígono — no dado real, só `7.28`. */
export function paresDuplicados(features: readonly FeatureMicroarea[]): string[] {
  const contagem = new Map<string, number>();
  for (const feature of features) {
    const chave = chaveMicroarea(feature);
    contagem.set(chave, (contagem.get(chave) ?? 0) + 1);
  }
  return [...contagem.entries()].filter(([, n]) => n > 1).map(([chave]) => chave);
}

export interface ComTerritorio {
  readonly microarea: string | null;
  readonly cre: number | null;
}

/**
 * Agrupa itens pela chave de microárea (a coluna `microárea` do arquivo de
 * geo, ex. `"1.1"`) contra o conjunto JÁ dissolvido de microáreas válidas —
 * nunca contra as 233 features cruas do shapefile. Cada item só pode cair
 * num grupo (é uma chave de string simples), então dois polígonos para a
 * mesma microárea não fazem um item aparecer duas vezes.
 */
export function agregarPorMicroarea<T extends ComTerritorio>(
  itens: readonly T[],
  microareasValidas: ReadonlySet<string>,
): { porMicroarea: Map<string, T[]>; semMicroarea: T[] } {
  const porMicroarea = new Map<string, T[]>();
  const semMicroarea: T[] = [];
  for (const item of itens) {
    if (item.microarea === null || !microareasValidas.has(item.microarea)) {
      semMicroarea.push(item);
      continue;
    }
    const grupo = porMicroarea.get(item.microarea) ?? [];
    grupo.push(item);
    porMicroarea.set(item.microarea, grupo);
  }
  return { porMicroarea, semMicroarea };
}

export function agregarPorCre<T extends { cre: number | null }>(
  itens: readonly T[],
): { porCre: Map<number, T[]>; semCre: T[] } {
  const porCre = new Map<number, T[]>();
  const semCre: T[] = [];
  for (const item of itens) {
    if (item.cre === null) {
      semCre.push(item);
      continue;
    }
    const grupo = porCre.get(item.cre) ?? [];
    grupo.push(item);
    porCre.set(item.cre, grupo);
  }
  return { porCre, semCre };
}

export interface AgregacaoTerritorial<T> {
  readonly porMicroarea: ReadonlyMap<string, T[]>;
  /** As unidades sem microárea (§5.6: 51 das 1.941), agregadas por CRE em vez disso. */
  readonly porCreFallback: ReadonlyMap<number, T[]>;
  /** Defensivo: item sem microárea E sem CRE. Não deveria existir no dado real. */
  readonly semTerritorioNenhum: readonly T[];
}

/** Agregação territorial com fallback: microárea quando existe, CRE quando não (B-14). */
export function agregarTerritorialComFallback<T extends ComTerritorio>(
  itens: readonly T[],
  microareasValidas: ReadonlySet<string>,
): AgregacaoTerritorial<T> {
  const { porMicroarea, semMicroarea } = agregarPorMicroarea(itens, microareasValidas);
  const { porCre, semCre } = agregarPorCre(semMicroarea);
  return { porMicroarea, porCreFallback: porCre, semTerritorioNenhum: semCre };
}

export interface LinhaNascidosVivosPorBairro {
  readonly bairroNome: string;
  readonly total: number;
}

export interface CoberturaBairro {
  readonly contagem: number;
  readonly nascidosVivos: number | null;
}

/** Cruza uma contagem por bairro (unidades, vagas, o que for) com nascidos vivos — o denominador de demanda potencial. */
export function coberturaPorBairro(
  contagemPorBairro: ReadonlyMap<string, number>,
  nascidosVivos: readonly LinhaNascidosVivosPorBairro[],
): Map<string, CoberturaBairro> {
  const nascidosPorBairroNormalizado = new Map(
    nascidosVivos.map((linha) => [normalizarNomeBairro(linha.bairroNome), linha.total]),
  );
  return new Map(
    [...contagemPorBairro.entries()].map(([bairro, contagem]) => [
      bairro,
      { contagem, nascidosVivos: nascidosPorBairroNormalizado.get(normalizarNomeBairro(bairro)) ?? null },
    ]),
  );
}
