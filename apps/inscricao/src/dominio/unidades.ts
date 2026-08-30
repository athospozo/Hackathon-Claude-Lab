// Unidades escolares — fonte de verdade é `@creche/fixtures` (S0-04), não
// uma amostra inventada pelo painel. Em produção esta lista vem de
// GET /unidades-proximas (Trilha A, A-07); aqui, os mesmos 30 registros
// determinísticos que as trilhas B, C e D também usam nos testes.

import unidadesGeoRaw from "@creche/fixtures/data/unidades-com-geo.json";
import ofertaVagasRaw from "@creche/fixtures/data/oferta-vagas.json";
import { normalizarCodigoUnidade } from "@creche/geo";
import type { Grupamento, Horario, Unidade } from "./tipos";

interface LinhaUnidadeGeo {
  unidadeId: string;
  cre: number;
  microarea: string;
  denominacao: string;
  rua: string;
  bairro: string;
  latitude: number;
  longitude: number;
  tipo: string;
}

interface LinhaOfertaVagas {
  ano: number;
  fonte: "PUBLICA" | "PARCEIRA";
  unidadeId: string;
  cre: number;
  grupamento: "BERCARIO" | "MATERNAL_I" | "MATERNAL_II";
  horario: "INTEGRAL" | "PARCIAL";
  metrica: "ALUNOS" | "TURMAS";
  valor: number;
}

// Só os tipos que atendem a modalidade Creche (Escola/EM fica de fora — é
// Ensino Fundamental). Ver FATOS-DOS-DADOS.md §6 e
// packages/fixtures/src/geradores/unidades.ts.
const TIPOS_CRECHE = new Set(["Creche", "Creche Parceira", "EDI"]);

const MAPA_GRUPAMENTO_CANONICO_PARA_LOCAL: Record<
  LinhaOfertaVagas["grupamento"],
  Grupamento[]
> = {
  // O catálogo real não distingue Lactário de Berçário II (§ catálogo
  // 2021-2025); uma unidade que oferece BERCARIO serve os dois, para fins
  // de filtro do formulário.
  BERCARIO: ["Berçário I (Lactário)", "Berçário II"],
  MATERNAL_I: ["Maternal I"],
  MATERNAL_II: ["Maternal II"],
};

const MAPA_HORARIO_CANONICO_PARA_LOCAL: Record<LinhaOfertaVagas["horario"], Horario> = {
  INTEGRAL: "Integral",
  PARCIAL: "Parcial",
};

const TODOS_OS_GRUPAMENTOS: Grupamento[] = [
  "Berçário I (Lactário)",
  "Berçário II",
  "Maternal I",
  "Maternal II",
];

const ANO_OFERTA_DE_REFERENCIA = 2025;

// As unidades do tipo "Creche Parceira" trazem o bairro em CAIXA ALTA no
// arquivo de origem (Unidades_Unificadas_com_Localizacao.xlsx); as demais já
// vêm em Title Case. Normaliza só quando está tudo maiúsculo, para exibir
// de forma consistente sem reescrever nomes que já estão corretos.
function normalizarBairro(bairro: string): string {
  if (bairro !== bairro.toUpperCase()) return bairro;
  return bairro
    .toLowerCase()
    .split(" ")
    .map((palavra) => palavra.charAt(0).toUpperCase() + palavra.slice(1))
    .join(" ");
}

interface OfertaUnidade {
  grupamentos: Set<Grupamento>;
  horarios: Set<Horario>;
  vagas: number;
}

function construirOfertaPorUnidade(): Map<string, OfertaUnidade> {
  const porUnidade = new Map<string, OfertaUnidade>();
  for (const linha of ofertaVagasRaw as LinhaOfertaVagas[]) {
    if (linha.ano !== ANO_OFERTA_DE_REFERENCIA || linha.metrica !== "ALUNOS") continue;
    const chave = normalizarCodigoUnidade(linha.unidadeId);
    const entrada =
      porUnidade.get(chave) ??
      ({ grupamentos: new Set<Grupamento>(), horarios: new Set<Horario>(), vagas: 0 } satisfies OfertaUnidade);
    for (const g of MAPA_GRUPAMENTO_CANONICO_PARA_LOCAL[linha.grupamento]) entrada.grupamentos.add(g);
    entrada.horarios.add(MAPA_HORARIO_CANONICO_PARA_LOCAL[linha.horario]);
    entrada.vagas += linha.valor;
    porUnidade.set(chave, entrada);
  }
  return porUnidade;
}

const OFERTA_POR_UNIDADE = construirOfertaPorUnidade();

export const UNIDADES: readonly Unidade[] = (unidadesGeoRaw as LinhaUnidadeGeo[])
  .filter((linha) => TIPOS_CRECHE.has(linha.tipo))
  .map((linha) => {
    const oferta = OFERTA_POR_UNIDADE.get(normalizarCodigoUnidade(linha.unidadeId));
    return {
      id: linha.unidadeId,
      nome: linha.denominacao,
      bairro: normalizarBairro(linha.bairro),
      cre: linha.cre,
      microarea: linha.microarea,
      lat: linha.latitude,
      lng: linha.longitude,
      tipoGestao: linha.tipo === "Creche Parceira" ? "Parceira" : "Pública",
      grupamentos: oferta ? [...oferta.grupamentos] : [...TODOS_OS_GRUPAMENTOS],
      ofertaReal: oferta !== undefined,
    } satisfies Unidade;
  });

/** Vagas reais de 2025 (soma de ALUNOS em todos os grupamentos/turnos), se conhecidas. */
export function vagas2025(unidadeId: string): number | null {
  return OFERTA_POR_UNIDADE.get(normalizarCodigoUnidade(unidadeId))?.vagas ?? null;
}

/** Turnos realmente ofertados em 2025, se a unidade aparecer em oferta-vagas.json. */
export function horariosReais2025(unidadeId: string): Horario[] | null {
  const oferta = OFERTA_POR_UNIDADE.get(normalizarCodigoUnidade(unidadeId));
  return oferta ? [...oferta.horarios] : null;
}

export function buscarUnidade(id: string): Unidade | undefined {
  return UNIDADES.find(
    (u) => normalizarCodigoUnidade(u.id) === normalizarCodigoUnidade(id),
  );
}
