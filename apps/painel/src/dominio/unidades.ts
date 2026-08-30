// Amostra de unidades reais extraída de 04_UnidadesEscolaresComEndereco.csv
// (apenas creches/EDIs/parceiras com bairro preenchido). Em produção esta
// lista vem de GET /unidades-proximas (Trilha A, A-07).

import type { Unidade } from "./tipos";

const TODOS: Unidade["grupamentos"] = [
  "Berçário I (Lactário)",
  "Berçário II",
  "Maternal I",
  "Maternal II",
];

const SEM_BERCARIO_I: Unidade["grupamentos"] = [
  "Berçário II",
  "Maternal I",
  "Maternal II",
];

export const UNIDADES: readonly Unidade[] = [
  { id: "0101601", nome: "CM Ladeira dos Funcionários", bairro: "Caju", cep: "20931-004", tipoGestao: "Pública", grupamentos: TODOS },
  { id: "0101602", nome: "CM Virgínia Lemos", bairro: "São Cristóvão", cep: "20920-460", tipoGestao: "Pública", grupamentos: TODOS },
  { id: "0101603", nome: "CM Senninha", bairro: "Caju", cep: "20931-002", tipoGestao: "Pública", grupamentos: SEM_BERCARIO_I },
  { id: "0101604", nome: "CM Sempre Vida P. Conquista", bairro: "Caju", cep: "20931-001", tipoGestao: "Pública", grupamentos: TODOS },
  { id: "0101605", nome: "CM Clemente Ferreira", bairro: "Caju", cep: "20931-002", tipoGestao: "Pública", grupamentos: SEM_BERCARIO_I },
  { id: "0101606", nome: "CM Quinta do Caju", bairro: "Caju", cep: "20931-060", tipoGestao: "Pública", grupamentos: TODOS },
  { id: "0101607", nome: "CM Tia Dora", bairro: "Santo Cristo", cep: "20220-690", tipoGestao: "Pública", grupamentos: TODOS },
  { id: "0101801", nome: "EDI Parque da Alegria", bairro: "São Cristóvão", cep: "20931-000", tipoGestao: "Pública", grupamentos: TODOS },
  { id: "0101802", nome: "EDI Machado de Assis", bairro: "Santo Cristo", cep: "20220-590", tipoGestao: "Pública", grupamentos: SEM_BERCARIO_I },
  { id: "0101803", nome: "EDI Antônio Raposo Tavares", bairro: "Gamboa", cep: "20220-530", tipoGestao: "Pública", grupamentos: TODOS },
  { id: "01004", nome: "CP Creche Cantinho Feliz de Santa Teresa", bairro: "Santa Teresa", cep: "20241-263", tipoGestao: "Parceira", grupamentos: TODOS },
  { id: "01005", nome: "CP Casa Maternal Coração de Mãe", bairro: "Rio Comprido", cep: "20261-004", tipoGestao: "Parceira", grupamentos: SEM_BERCARIO_I },
  { id: "01006", nome: "CP Creche do Tuiuti", bairro: "São Cristóvão", cep: "20910-062", tipoGestao: "Parceira", grupamentos: TODOS },
  { id: "01007", nome: "CP Educandário Nossa Senhora de Nazaré", bairro: "Catumbi", cep: "20251-080", tipoGestao: "Parceira", grupamentos: SEM_BERCARIO_I },
  { id: "01009", nome: "CP Creche Comunitária Anita Way", bairro: "Santo Cristo", cep: "20220-590", tipoGestao: "Parceira", grupamentos: TODOS },
  { id: "01010", nome: "CP Centro Cultural Montessori — São Cristóvão", bairro: "São Cristóvão", cep: "20910-064", tipoGestao: "Parceira", grupamentos: TODOS },
  { id: "01011", nome: "CP CREMED", bairro: "Praça da Bandeira", cep: "20206-010", tipoGestao: "Parceira", grupamentos: SEM_BERCARIO_I },
];

// Normalização do código de unidade (bug real dos 150/872 joins — §3 do esboço).
export function normalizarCodigoUnidade(codigo: string): string {
  return codigo.replace(/^0+/, "");
}

export function buscarUnidade(id: string): Unidade | undefined {
  return UNIDADES.find(
    (u) => normalizarCodigoUnidade(u.id) === normalizarCodigoUnidade(id),
  );
}
