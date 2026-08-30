// Fonte de dados do painel do gestor — Trilha D, protótipo sem backend.
//
// Tudo que EXISTE nas fixtures da S0-04 vem de lá (real/sintético gerado
// por script com seed fixa): a fila classificada (read model ItemFila da
// A-15), as unidades com geo, a oferta de vagas 2025 e os campos novos.
// O que NÃO existe em fixture — o desfecho de cada convocação — é derivado
// DETERMINISTICAMENTE por hash (regra dos fakes da D-02: mesma entrada,
// mesmo resultado, zero Math.random()).

import filaRaw from "@creche/fixtures/data/fila-classificada.json";
import unidadesRaw from "@creche/fixtures/data/unidades-com-geo.json";
import ofertaRaw from "@creche/fixtures/data/oferta-vagas.json";
import camposNovosRaw from "@creche/fixtures/data/campos-novos.json";
import { normalizarCodigoUnidade } from "@creche/geo";
import type { EstadoInscricao, EstadoOpcao } from "@creche/contracts";
import type { FatosDoCiclo, InfoUnidade } from "@creche/core-metricas";

export const CICLO = "2026";

// FNV-1a — mesmo hash estável usado nos fakes da Trilha A.
export function hashEstavel(texto: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    hash ^= texto.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

// ---------- Unidades ----------

export interface UnidadePainel {
  unidadeId: string;
  nome: string;
  bairro: string;
  cre: number;
  microarea: string;
  tipo: string;
}

interface LinhaUnidadeGeo {
  unidadeId: string;
  cre: number;
  microarea: string;
  denominacao: string;
  bairro: string;
  tipo: string;
}

export const UNIDADES: readonly UnidadePainel[] = (unidadesRaw as LinhaUnidadeGeo[]).map((u) => ({
  unidadeId: u.unidadeId,
  nome: u.denominacao,
  bairro: u.bairro,
  cre: u.cre,
  microarea: u.microarea,
  tipo: u.tipo,
}));

export function buscarUnidade(unidadeId: string): UnidadePainel | undefined {
  const alvo = normalizarCodigoUnidade(unidadeId);
  return UNIDADES.find((u) => normalizarCodigoUnidade(u.unidadeId) === alvo);
}

export const CRES: readonly number[] = [...new Set(UNIDADES.map((u) => u.cre))].sort(
  (a, b) => a - b,
);

// ---------- Oferta de vagas (real, 2025) ----------

interface LinhaOferta {
  ano: number;
  unidadeId: string;
  grupamento: string;
  horario: string;
  metrica: string;
  valor: number;
}

const OFERTA_2025 = new Map<string, number>();
for (const linha of ofertaRaw as LinhaOferta[]) {
  if (linha.ano !== 2025 || linha.metrica !== "ALUNOS") continue;
  const chave = `${normalizarCodigoUnidade(linha.unidadeId)}|${linha.grupamento}|${linha.horario}`;
  OFERTA_2025.set(chave, (OFERTA_2025.get(chave) ?? 0) + linha.valor);
}

/**
 * Vagas do ciclo por (unidade, grupamento, horário): a oferta REAL de 2025
 * quando existe na fixture; senão, 6–13 vagas derivadas por hash (marcadas
 * como estimativa pelo chamador via `ofertaReal`).
 */
export function vagasDoCiclo(
  unidadeId: string,
  grupamento: string,
  horario: string,
): { vagas: number; ofertaReal: boolean } {
  const chave = `${normalizarCodigoUnidade(unidadeId)}|${grupamento}|${horario}`;
  const real = OFERTA_2025.get(chave);
  if (real !== undefined && real > 0) return { vagas: real, ofertaReal: true };
  const h = hashEstavel(chave);
  return { vagas: 6 + (h % 8), ofertaReal: false };
}

// ---------- Fila classificada (fixture da A-15) + estados derivados ----------

interface LinhaFila {
  inscricaoId: string;
  unidadeId: string;
  grupamento: "BERCARIO" | "MATERNAL_I" | "MATERNAL_II";
  horario: "INTEGRAL" | "PARCIAL";
  posicao: number;
  pontuacaoTotal: number;
  somaMaximaDaRegua: number;
  dataInscricao: string;
}

export interface OpcaoDerivada extends LinhaFila {
  estado: EstadoOpcao;
  prazoVigente: boolean;
  prazoMatriculaAte: string | null; // só quando ALOCADA_AGUARDANDO_RESPONSAVEL
  estadoInscricao: EstadoInscricao;
}

export const FILA: readonly LinhaFila[] = filaRaw as LinhaFila[];

/**
 * Deriva o desfecho de cada item da fila, deterministicamente:
 * — dentro das vagas: maioria MATRICULADA, parte ALOCADA_AGUARDANDO
 *   (com prazo vigente ou vencido), parte RECUSADA (o buraco dos 38,2%);
 * — fora das vagas: CLASSIFICADA (lista de espera), com desistências raras.
 * Ver docs/execucao/FATOS-DOS-DADOS.md §4 para as proporções que inspiram
 * os cortes (61,8% confirmam ÷ 38,2% morrem na confirmação).
 */
export function derivarOpcao(item: LinhaFila): OpcaoDerivada {
  const h = hashEstavel(`estado|${item.inscricaoId}`);
  const { vagas } = vagasDoCiclo(item.unidadeId, item.grupamento, item.horario);

  if (item.posicao <= vagas) {
    const sorte = h % 20;
    if (sorte < 12) {
      return { ...item, estado: "MATRICULADA", prazoVigente: false, prazoMatriculaAte: null, estadoInscricao: "MATRICULADA" };
    }
    if (sorte < 17) {
      const prazoVigente = h % 2 === 0;
      // Prazo de 3 dias (calcularPrazo da A-11 em produção); datas fixas do
      // calendário de convocação para o protótipo ser estável.
      const prazoMatriculaAte = prazoVigente
        ? "2026-02-05T23:59:59.000-03:00"
        : "2026-01-28T23:59:59.000-03:00";
      return { ...item, estado: "ALOCADA_AGUARDANDO_RESPONSAVEL", prazoVigente, prazoMatriculaAte, estadoInscricao: "ATIVA" };
    }
    return { ...item, estado: "RECUSADA_PELO_RESPONSAVEL", prazoVigente: false, prazoMatriculaAte: null, estadoInscricao: h % 3 === 0 ? "DESISTENCIA" : "ATIVA" };
  }

  const desistiu = h % 23 === 0;
  return {
    ...item,
    estado: desistiu ? "ENCERRADA_SEM_VAGA" : "CLASSIFICADA",
    prazoVigente: false,
    prazoMatriculaAte: null,
    estadoInscricao: desistiu ? "DESISTENCIA" : "ATIVA",
  };
}

export const OPCOES_DERIVADAS: readonly OpcaoDerivada[] = FILA.map(derivarOpcao);

export function opcoesDaUnidade(unidadeId: string): OpcaoDerivada[] {
  const alvo = normalizarCodigoUnidade(unidadeId);
  return OPCOES_DERIVADAS.filter((o) => normalizarCodigoUnidade(o.unidadeId) === alvo).sort(
    (a, b) => a.posicao - b.posicao,
  );
}

// ---------- Fatos para o statusDoProcesso (D-04) ----------

export function fatosDoCiclo(): FatosDoCiclo {
  const unidades: InfoUnidade[] = UNIDADES.map((u) => ({
    unidadeId: u.unidadeId,
    cre: u.cre,
    microarea: u.microarea,
  }));

  // Oferta agregada por unidade: soma das combinações (grupamento, horário)
  // que aparecem na fila daquela unidade — o denominador do ciclo.
  const combosPorUnidade = new Map<string, Set<string>>();
  for (const item of FILA) {
    const conjunto = combosPorUnidade.get(item.unidadeId) ?? new Set<string>();
    conjunto.add(`${item.grupamento}|${item.horario}`);
    combosPorUnidade.set(item.unidadeId, conjunto);
  }
  const ofertas = [...combosPorUnidade.entries()].map(([unidadeId, combos]) => {
    let vagasTotais = 0;
    for (const combo of combos) {
      const partes = combo.split("|");
      vagasTotais += vagasDoCiclo(unidadeId, partes[0] ?? "", partes[1] ?? "").vagas;
    }
    // Reserva administrativa (laudo/judicial): derivada por hash, 0–2 vagas.
    const vagasReservadas = hashEstavel(`reserva|${unidadeId}`) % 3;
    return { unidadeId, vagasTotais, vagasReservadas };
  });

  const inscricoesVistas = new Map<string, EstadoInscricao>();
  for (const opcao of OPCOES_DERIVADAS) {
    const atual = inscricoesVistas.get(opcao.inscricaoId);
    // MATRICULADA e DESISTENCIA dominam ATIVA no estado da inscrição.
    if (atual === undefined || atual === "ATIVA") {
      inscricoesVistas.set(opcao.inscricaoId, opcao.estadoInscricao);
    }
  }

  return {
    ciclo: CICLO,
    unidades,
    ofertas,
    opcoes: OPCOES_DERIVADAS.map((o) => ({
      inscricaoId: o.inscricaoId,
      unidadeId: o.unidadeId,
      estado: o.estado,
      prazoVigente: o.prazoVigente,
    })),
    inscricoes: [...inscricoesVistas.entries()].map(([inscricaoId, estado]) => ({
      inscricaoId,
      estado,
    })),
  };
}

// ---------- Campos novos (A-08/A-09, fixture sintética) ----------

export interface CamposNovosInscricao {
  inscricaoId: string;
  enderecos: Array<{ tipo: string; bairro: string | null; rotulo: string | null }>;
  justificativas: Array<{ ordemOpcao: number; motivo: string }>;
  contatoEmergencia: {
    nome: string | null;
    parentesco: string | null;
    telefone: string;
    aceitaWhatsapp: boolean;
    verificadoEm: string | null;
  };
  janelasContato: Array<{ diaSemana: number; horaInicio: string; horaFim: string }>;
}

const CAMPOS_NOVOS = camposNovosRaw as CamposNovosInscricao[];

/**
 * Campos novos de uma inscrição da fila: a fixture campos-novos.json usa
 * ids reais da QueryA, e a fila usa ids sintéticos próprios — o protótipo
 * associa por hash, deterministicamente, e a tela carimba "sintético".
 */
export function camposNovosDe(inscricaoId: string): CamposNovosInscricao {
  const indice = hashEstavel(`campos|${inscricaoId}`) % CAMPOS_NOVOS.length;
  const encontrado = CAMPOS_NOVOS[indice];
  if (!encontrado) throw new Error("fixture campos-novos.json vazia");
  return encontrado;
}
