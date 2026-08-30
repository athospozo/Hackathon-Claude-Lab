// Tipos do painel de inscrição — espelham os contratos da Trilha A
// (A-01, A-08, A-09, A-10) e os campos exigidos pela Resolução SME nº 542/2025.

export type Grupamento =
  | "Berçário I (Lactário)"
  | "Berçário II"
  | "Maternal I"
  | "Maternal II";

export type Horario = "Integral" | "Parcial";

export type TipoEndereco = "RESIDENCIA" | "TRABALHO" | "OUTRO";

export interface EnderecoReferencia {
  id: string;
  tipo: TipoEndereco;
  cep: string;
  bairro: string;
  rotulo: string; // ex.: "trabalho da mãe"
  usarNoRanking: boolean;
}

// A-08 — RESIDENCIA, TRABALHO e PERICULOSIDADE confirmadas pelo pedido;
// os demais valores são proposta pendente de validação da SME.
export type MotivoJustificativa =
  | "RESIDENCIA"
  | "TRABALHO"
  | "PERICULOSIDADE"
  | "APOIO_FAMILIAR"
  | "TRANSPORTE"
  | "IRMAO_NA_UNIDADE"
  | "SAUDE"
  | "OUTRO";

export interface JustificativaOpcao {
  motivo: MotivoJustificativa | "";
  enderecoReferenciaId: string | null;
  texto: string; // obrigatório em OUTRO e PERICULOSIDADE
}

export interface OpcaoCreche {
  unidadeId: string;
  horario: Horario;
  justificativa: JustificativaOpcao;
}

export type TipoContato = "PRINCIPAL" | "ADICIONAL" | "EMERGENCIA";

export interface ContatoResponsavel {
  tipo: TipoContato;
  nome: string;
  parentesco: string;
  telefone: string;
  email: string;
  aceitaWhatsapp: boolean;
}

export interface JanelaContato {
  diaSemana: number; // 0 = domingo
  horaInicio: string; // "HH:MM"
  horaFim: string; // "HH:MM"
}

export type CanalPreferido = "WHATSAPP" | "LIGACAO" | "EMAIL" | "SMS";

export interface Unidade {
  id: string; // esc_codigo cru — normalize com @creche/geo antes de comparar
  nome: string;
  bairro: string;
  cre: number; // Coordenadoria Regional de Educação (1 a 11)
  microarea: string; // código do polígono do shapefile, ex. "2.15"
  lat: number | null; // null = unidade sem geo (fixture unidades-sem-geo.json)
  lng: number | null;
  tipoGestao: "Pública" | "Parceira";
  grupamentos: Grupamento[];
  /** true quando grupamentos/vagas vêm de oferta-vagas.json (dado real de 2025); false = estimativa do protótipo. */
  ofertaReal: boolean;
}

export interface Probabilidade {
  p: number; // [0, 1]
  faixa: "alta" | "media" | "baixa";
  notaDeCorteEstimada: number;
  vagasEstimadas: number;
  amostra: number;
  baseadoEm: "historico";
}

export interface DadosInscricao {
  // Criança (Res. 542, Art. 6º §1º)
  nomeCrianca: string;
  cpfCrianca: string;
  nascimentoCrianca: string; // yyyy-mm-dd
  redeOrigem: "" | "NUNCA_ESTUDOU" | "PUBLICA" | "PARCEIRA" | "PRIVADA";
  gemelar: boolean;
  inscricaoGemelar: string;
  // Responsável
  nomeResponsavel: string;
  cpfResponsavel: string;
  nascimentoResponsavel: string;
  email: string;
  telefone: string;
  nis: string;
  aceitaWhatsappPrincipal: boolean;
  consentimentoWhatsapp: boolean;
  // Novos campos (Trilha A — A-09)
  contatoEmergencia: ContatoResponsavel;
  janelas: JanelaContato[];
  canalPreferido: CanalPreferido;
  // Novos campos (Trilha A — A-08)
  enderecos: EnderecoReferencia[];
  // Questionário socioeconômico (respostas por id do critério)
  respostas: Record<string, boolean | null>;
  // Até 6 opções, cada uma com justificativa obrigatória
  opcoes: OpcaoCreche[];
}
