// Inscrição de exemplo, 100% válida, usada pelo MODO DEBUG (?debug=1) e
// pelos testes unitários. Dados fictícios; os CPFs são números de teste
// públicos que passam no dígito verificador.

import type { DadosInscricao } from "./tipos";

export const DADOS_EXEMPLO: DadosInscricao = {
  nomeCrianca: "Maria da Silva Santos",
  cpfCrianca: "529.982.247-25",
  nascimentoCrianca: "2024-06-10", // Berçário II em 31/03/2026
  redeOrigem: "NUNCA_ESTUDOU",
  gemelar: false,
  inscricaoGemelar: "",
  nomeResponsavel: "Ana da Silva Santos",
  cpfResponsavel: "111.444.777-35",
  nascimentoResponsavel: "1996-03-14",
  email: "ana.santos@example.com",
  telefone: "(21) 98877-6655",
  nis: "12345678901",
  aceitaWhatsappPrincipal: true,
  consentimentoWhatsapp: true,
  contatoEmergencia: {
    tipo: "EMERGENCIA",
    nome: "José da Silva",
    parentesco: "avô",
    telefone: "(21) 97766-5544",
    email: "",
    aceitaWhatsapp: true,
  },
  janelas: [
    { diaSemana: 2, horaInicio: "09:00", horaFim: "12:00" },
    { diaSemana: 4, horaInicio: "14:00", horaFim: "17:00" },
  ],
  canalPreferido: "WHATSAPP",
  enderecos: [
    {
      id: "end-residencia",
      tipo: "RESIDENCIA",
      cep: "20931-004",
      bairro: "Caju",
      rotulo: "",
      usarNoRanking: true,
    },
    {
      id: "end-2-trabalho",
      tipo: "TRABALHO",
      cep: "20910-062",
      bairro: "São Cristóvão",
      rotulo: "trabalho da mãe",
      usarNoRanking: true,
    },
  ],
  respostas: {
    cadunico: true,
    educacao_especial: false,
    bolsa_familia: false,
    pequenos_cariocas: false,
    violencia_domestica: false,
    monoparental: true,
    responsavel_deficiencia: false,
    doenca_cronica: false,
    uso_drogas: false,
    presidiario: false,
    refugiada: false,
    fila_2025: false,
    irmao_matriculado: true,
    responsavel_menor_18: false,
  }, // total: 51 + 5 = 56 pontos + 1 chave de desempate
  opcoes: [
    {
      unidadeId: "0101601", // CM Ladeira dos Funcionários — Caju
      horario: "Integral",
      justificativa: {
        motivo: "RESIDENCIA",
        enderecoReferenciaId: "end-residencia",
        texto: "",
      },
    },
    {
      unidadeId: "01006", // CP Creche do Tuiuti — São Cristóvão
      horario: "Integral",
      justificativa: {
        motivo: "TRABALHO",
        enderecoReferenciaId: "end-2-trabalho",
        texto: "",
      },
    },
    {
      unidadeId: "0101602", // CM Virgínia Lemos — São Cristóvão
      horario: "Parcial",
      justificativa: {
        motivo: "APOIO_FAMILIAR",
        enderecoReferenciaId: null,
        texto: "",
      },
    },
  ],
};

/** Cópia profunda do exemplo, segura para mutação em formulário e testes. */
export function clonarExemplo(): DadosInscricao {
  return structuredClone(DADOS_EXEMPLO);
}
