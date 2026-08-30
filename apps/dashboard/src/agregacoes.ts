// C-11 — Agregações do dashboard macro. Funções puras; número errado em
// painel público é grave, então cada agregação tem teste que bate com a
// contagem direta sobre a entrada.

import type {
  DesistenciaRegistrada,
  EfetividadeWhatsappEntrada,
  ItemFilaResumo,
  JustificativaTerritorial,
  LinhaStatus,
  NascidosVivosBairro,
  PoligonoMicroarea,
  RemanejamentoPeriodo,
  UnidadeTerritorio,
} from "./entradas.js";

export const AVISO_ANONIMIZACAO =
  "Dados anonimizados de teste — os números não representam a situação real de nenhuma criança.";

/** Célula com menos de 5 casos é suprimida (C-12): agregado não pode reidentificar. */
export const MINIMO_CELULA = 5;

/** 🟡 D-5: números que dependem do mapeamento não validado de `situacao` levam este carimbo. */
export const CARIMBO_PROXY_NAO_VALIDADO =
  "interpretação de 'situacao' ainda não validada pela SME (🟡 D-5) — leia como aproximação";

export interface Filtros {
  readonly cre?: number;
  readonly microarea?: string;
  readonly ano?: string;
}

function territorioDe(unidades: readonly UnidadeTerritorio[]): Map<string, UnidadeTerritorio> {
  return new Map(unidades.map((u) => [u.unidadeId, u]));
}

/**
 * Filtro único para todas as visões. Cada linha de status é (unidade, ciclo),
 * chave natural única — filtrar é INTERSEÇÃO de predicados sobre a mesma
 * linha, nunca uma segunda passada que possa contar a linha duas vezes.
 */
export function filtrarStatus(
  linhas: readonly LinhaStatus[],
  unidades: readonly UnidadeTerritorio[],
  filtros: Filtros,
): readonly LinhaStatus[] {
  const territorio = territorioDe(unidades);
  return linhas.filter((linha) => {
    if (filtros.ano !== undefined && linha.ciclo !== filtros.ano) return false;
    const unidade = territorio.get(linha.escopo.id);
    if (filtros.cre !== undefined && unidade?.cre !== filtros.cre) return false;
    if (filtros.microarea !== undefined && unidade?.microarea !== filtros.microarea) return false;
    return true;
  });
}

// ── 1. Vagas ociosas × fila por microárea ────────────────────────────────────

export interface LinhaOciosasFila {
  readonly territorio: string;
  readonly semMicroarea: boolean;
  readonly vagasOciosas: number;
  readonly naFila: number;
  readonly proxyNaoValidado: boolean;
}

export function ociosasVersusFila(
  linhas: readonly LinhaStatus[],
  unidades: readonly UnidadeTerritorio[],
  fila: readonly ItemFilaResumo[],
): readonly LinhaOciosasFila[] {
  const territorio = territorioDe(unidades);
  const porChave = new Map<string, { semMicroarea: boolean; ociosas: number; fila: number; proxy: boolean }>();

  const chaveDe = (unidadeId: string): { chave: string; semMicroarea: boolean } => {
    const unidade = territorio.get(unidadeId);
    if (unidade?.microarea != null) return { chave: unidade.microarea, semMicroarea: false };
    // unidade sem microárea NÃO some: agrega por CRE, marcada
    return { chave: `CRE ${unidade?.cre ?? "?"} (sem microárea)`, semMicroarea: true };
  };

  for (const linha of linhas) {
    const { chave, semMicroarea } = chaveDe(linha.escopo.id);
    const atual = porChave.get(chave) ?? { semMicroarea, ociosas: 0, fila: 0, proxy: false };
    atual.ociosas += linha.vagasOciosas; // ecoado de D-04, nunca recalculado
    atual.proxy = atual.proxy || !linha.interpretacaoValidada;
    porChave.set(chave, atual);
  }
  for (const item of fila) {
    const { chave, semMicroarea } = chaveDe(item.unidadeId);
    const atual = porChave.get(chave) ?? { semMicroarea, ociosas: 0, fila: 0, proxy: false };
    atual.fila += 1;
    porChave.set(chave, atual);
  }

  return [...porChave.entries()]
    .map(([chave, v]) => ({
      territorio: chave,
      semMicroarea: v.semMicroarea,
      vagasOciosas: v.ociosas,
      naFila: v.fila,
      proxyNaoValidado: v.proxy,
    }))
    .sort((a, b) => (a.territorio < b.territorio ? -1 : 1));
}

// ── 2. Cobertura vs. nascidos vivos por bairro ──────────────────────────────

export interface LinhaCobertura {
  readonly bairro: string;
  readonly matriculados: number;
  readonly nascidos: number;
  /** null quando não há denominador — nunca divisão por zero disfarçada. */
  readonly coberturaPorCem: number | null;
}

export function coberturaPorBairro(
  linhas: readonly LinhaStatus[],
  unidades: readonly UnidadeTerritorio[],
  nascidos: readonly NascidosVivosBairro[],
  ano: number,
): readonly LinhaCobertura[] {
  const territorio = territorioDe(unidades);
  const matriculadosPorBairro = new Map<string, number>();
  for (const linha of linhas) {
    const bairro = territorio.get(linha.escopo.id)?.bairro;
    if (bairro == null) continue;
    matriculadosPorBairro.set(bairro, (matriculadosPorBairro.get(bairro) ?? 0) + linha.matriculados);
  }
  const nascidosPorBairro = new Map<string, number>();
  for (const n of nascidos) {
    if (n.ano === ano) nascidosPorBairro.set(n.bairro, (nascidosPorBairro.get(n.bairro) ?? 0) + n.nascidos);
  }

  const bairros = new Set([...matriculadosPorBairro.keys(), ...nascidosPorBairro.keys()]);
  return [...bairros]
    .map((bairro) => {
      const matriculados = matriculadosPorBairro.get(bairro) ?? 0;
      const totalNascidos = nascidosPorBairro.get(bairro) ?? 0;
      return {
        bairro,
        matriculados,
        nascidos: totalNascidos,
        coberturaPorCem: totalNascidos === 0 ? null : Math.round((matriculados / totalNascidos) * 100),
      };
    })
    .sort((a, b) => (a.bairro < b.bairro ? -1 : 1));
}

// ── 3. Funil do município ────────────────────────────────────────────────────

export interface FunilMunicipio {
  readonly naFila: number;
  readonly alocadosAguardando: number;
  readonly matriculados: number;
  readonly recusasDeVaga: number;
  /** Contagem DISTINTA de inscrições — desistência é do processo (naoSomavel). */
  readonly desistenciasDistintas: number;
  readonly proxyNaoValidado: boolean;
}

export function funilMunicipio(
  linhas: readonly LinhaStatus[],
  fila: readonly ItemFilaResumo[],
  desistencias: readonly DesistenciaRegistrada[],
): FunilMunicipio {
  let alocados = 0;
  let matriculados = 0;
  let recusas = 0;
  let proxy = false;
  for (const linha of linhas) {
    alocados += linha.alocadosAguardandoResponsavel;
    matriculados += linha.matriculados;
    recusas += linha.recusas;
    proxy = proxy || !linha.interpretacaoValidada;
  }
  return {
    naFila: fila.length,
    alocadosAguardando: alocados,
    matriculados,
    recusasDeVaga: recusas,
    desistenciasDistintas: new Set(desistencias.map((d) => d.inscricaoId)).size,
    proxyNaoValidado: proxy,
  };
}

// ── 4. Perda na confirmação por CRE (§4: 38,2 % histórico) ──────────────────

export interface LinhaPerdaCre {
  readonly cre: number;
  readonly alocados: number;
  readonly matriculados: number;
  readonly perdaPorCem: number | null;
  readonly proxyNaoValidado: boolean;
}

export function perdaNaConfirmacaoPorCre(
  linhas: readonly LinhaStatus[],
  unidades: readonly UnidadeTerritorio[],
): readonly LinhaPerdaCre[] {
  const territorio = territorioDe(unidades);
  const porCre = new Map<number, { alocados: number; matriculados: number; proxy: boolean }>();
  for (const linha of linhas) {
    const cre = territorio.get(linha.escopo.id)?.cre;
    if (cre === undefined) continue;
    const atual = porCre.get(cre) ?? { alocados: 0, matriculados: 0, proxy: false };
    atual.alocados += linha.alocadosAguardandoResponsavel + linha.matriculados + linha.recusas;
    atual.matriculados += linha.matriculados;
    atual.proxy = atual.proxy || !linha.interpretacaoValidada;
    porCre.set(cre, atual);
  }
  return [...porCre.entries()]
    .map(([cre, v]) => ({
      cre,
      alocados: v.alocados,
      matriculados: v.matriculados,
      perdaPorCem: v.alocados === 0 ? null : Math.round(((v.alocados - v.matriculados) / v.alocados) * 100),
      proxyNaoValidado: v.proxy,
    }))
    .sort((a, b) => a.cre - b.cre);
}

// ── 5. Mapa de justificativa da opção ────────────────────────────────────────

export interface CelulaJustificativa {
  readonly territorio: string;
  readonly motivo: string;
  /** null = suprimida (< MINIMO_CELULA casos). O número não sai. */
  readonly casos: number | null;
}

export function mapaJustificativas(
  justificativas: readonly JustificativaTerritorial[],
): readonly CelulaJustificativa[] {
  const contagem = new Map<string, number>();
  for (const j of justificativas) {
    const territorio = j.microarea ?? `CRE ${j.cre} (sem microárea)`;
    const chave = `${territorio}|${j.motivo}`;
    contagem.set(chave, (contagem.get(chave) ?? 0) + 1);
  }
  return [...contagem.entries()]
    .map(([chave, casos]) => {
      const [territorio, motivo] = chave.split("|");
      return {
        territorio: territorio ?? "",
        motivo: motivo ?? "",
        casos: casos < MINIMO_CELULA ? null : casos,
      };
    })
    .sort((a, b) => (a.territorio + a.motivo < b.territorio + b.motivo ? -1 : 1));
}

// ── 6. Efetividade do WhatsApp ───────────────────────────────────────────────

export interface EfetividadeWhatsapp {
  readonly entreguesPorCem: number | null;
  readonly lidasPorCem: number | null;
  readonly matriculasPorCemLidas: number | null;
}

export function efetividadeWhatsapp(entrada: EfetividadeWhatsappEntrada): EfetividadeWhatsapp {
  const taxa = (parte: number, todo: number): number | null =>
    todo === 0 ? null : Math.round((parte / todo) * 100);
  return {
    entreguesPorCem: taxa(entrada.entregues, entrada.enviadas),
    lidasPorCem: taxa(entrada.lidas, entrada.enviadas),
    matriculasPorCemLidas: taxa(entrada.matriculasAposMensagem, entrada.lidas),
  };
}

// ── 7. Efeito do remanejamento no tempo ─────────────────────────────────────

export interface EfeitoRemanejamento {
  readonly periodo: string;
  readonly remanejados: number;
  readonly reducaoOciosidade: number;
}

export function efeitoRemanejamento(serie: readonly RemanejamentoPeriodo[]): readonly EfeitoRemanejamento[] {
  return serie.map((p) => ({
    periodo: p.periodo,
    remanejados: p.remanejados,
    reducaoOciosidade: p.vagasOciosasAntes - p.vagasOciosasDepois,
  }));
}

// ── Mapa: polígonos e camadas ────────────────────────────────────────────────

export interface CamadasMapa {
  /** Polígonos a desenhar — inclui os 2 de 7.28. */
  readonly totalPoligonos: number;
  /** Microáreas ÚNICAS para agregação — 7.28 conta uma vez. */
  readonly microareasUnicas: readonly string[];
  /** Unidades com geo entram no mapa. */
  readonly unidadesNoMapa: readonly string[];
  /** Unidades sem geo NÃO somem: ficam fora do mapa, dentro dos totais. */
  readonly unidadesForaDoMapa: readonly string[];
}

export function montarCamadasMapa(
  poligonos: readonly PoligonoMicroarea[],
  unidades: readonly UnidadeTerritorio[],
): CamadasMapa {
  return {
    totalPoligonos: poligonos.length,
    microareasUnicas: [...new Set(poligonos.map((p) => p.codTerrit))].sort(),
    unidadesNoMapa: unidades.filter((u) => u.temGeo).map((u) => u.unidadeId),
    unidadesForaDoMapa: unidades.filter((u) => !u.temGeo).map((u) => u.unidadeId),
  };
}

// ── Exportação CSV ───────────────────────────────────────────────────────────

/**
 * Exporta as mesmas linhas que a tela mostra — o teste compara os números do
 * CSV com os da visão. O aviso de anonimização abre todo arquivo exportável.
 */
export function exportarCsv<T extends Record<string, unknown>>(linhas: readonly T[]): string {
  if (linhas.length === 0) return `# ${AVISO_ANONIMIZACAO}\n`;
  const colunas = Object.keys(linhas[0] as Record<string, unknown>);
  const corpo = linhas
    .map((linha) => colunas.map((c) => String(linha[c] ?? "")).join(";"))
    .join("\n");
  return `# ${AVISO_ANONIMIZACAO}\n${colunas.join(";")}\n${corpo}\n`;
}
