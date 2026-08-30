// Fronteira com @creche/contracts (S0-02) e @creche/geo (S0).
//
// O formulário guarda os campos no formato de DIGITAÇÃO (CPF com pontos,
// telefone com parênteses, CEP com hífen) porque é o que a família lê e
// corrige. Os contratos compartilhados exigem o formato CANÔNICO (E.164,
// 8 dígitos, sem zero à esquerda). Este módulo é a única fronteira onde um
// formato vira o outro — nenhum outro arquivo do painel deve fazer essa
// conversão por conta própria, exatamente para não divergir de A-07/B/D
// quando essas trilhas passarem a consumir o mesmo pacote.
//
// Fecha o aceite explícito de A-02: "Saída do fake valida contra o schema
// Probabilidade de @creche/contracts".

import {
  Cep as CepContrato,
  TelefoneE164 as TelefoneContrato,
  UnidadeId as UnidadeIdContrato,
  Horario as HorarioContrato,
  Grupamento as GrupamentoContrato,
  EnderecoReferencia as EnderecoReferenciaContrato,
  JustificativaOpcao as JustificativaOpcaoContrato,
  ContatoResponsavel as ContatoResponsavelContrato,
  JanelaContato as JanelaContatoContrato,
  PedidoProbabilidade as PedidoProbabilidadeContrato,
  Probabilidade as ProbabilidadeContrato,
  type Cep,
  type TelefoneE164,
  type UnidadeId,
  type Horario as HorarioCanonico,
  type Grupamento as GrupamentoCanonico,
  type EnderecoReferencia as EnderecoReferenciaCanonico,
  type JustificativaOpcao as JustificativaOpcaoCanonico,
  type ContatoResponsavel as ContatoResponsavelCanonico,
  type JanelaContato as JanelaContatoCanonico,
  type PedidoProbabilidade,
  type Probabilidade as ProbabilidadeCanonica,
} from "@creche/contracts";
import { normalizarCodigoUnidade } from "@creche/geo";
import type {
  ContatoResponsavel,
  DadosInscricao,
  EnderecoReferencia,
  Grupamento,
  Horario,
  JanelaContato,
  OpcaoCreche,
} from "./tipos";
import { somenteDigitos } from "./validacao";
import { estimarProbabilidade, type PedidoProbabilidade as PedidoInterno } from "./probabilidade";

/** CEP de digitação ("20931-004") → canônico (8 dígitos, `Cep`). Lança se inválido. */
export function paraCepCanonico(cepComMascara: string): Cep {
  return CepContrato.parse(somenteDigitos(cepComMascara));
}

/** Telefone de digitação ("(21) 98877-6655") → E.164 (`+5521988776655`). */
export function paraTelefoneCanonico(telefoneComMascara: string): TelefoneE164 {
  return TelefoneContrato.parse(`+55${somenteDigitos(telefoneComMascara)}`);
}

/** Id de unidade → canônico, sem zeros à esquerda (bug real dos 150/872 joins). */
export function paraUnidadeIdCanonico(id: string): UnidadeId {
  return UnidadeIdContrato.parse(normalizarCodigoUnidade(id));
}

const MAPA_HORARIO: Record<Horario, HorarioCanonico> = {
  Integral: "INTEGRAL",
  Parcial: "PARCIAL",
};

export function paraHorarioCanonico(horario: Horario): HorarioCanonico {
  return HorarioContrato.parse(MAPA_HORARIO[horario]);
}

// O catálogo oficial (03_QueryC, todos os anos 2021-2025) só distingue
// BERCARIO/MATERNAL_I/MATERNAL_II — um único grupamento de berçário. A
// Res. SME 542/2026 (Art. 3º) introduz Berçário I (Lactário) e Berçário II
// só para a oferta da Rede Privada Parceira; o processo 2026 ainda não está
// no catálogo (README.md: "O processo vigente não está incluído"), então
// não existe pergId/grupamento oficial para a subdivisão ainda. Até o
// catálogo 2026 chegar, o painel distingue os dois só para a indicação de
// idade (grupamento.ts) e colapsa em BERCARIO na fronteira com o contrato.
const MAPA_GRUPAMENTO: Record<Grupamento, GrupamentoCanonico> = {
  "Berçário I (Lactário)": "BERCARIO",
  "Berçário II": "BERCARIO",
  "Maternal I": "MATERNAL_I",
  "Maternal II": "MATERNAL_II",
};

export function paraGrupamentoCanonico(grupamento: Grupamento): GrupamentoCanonico {
  return GrupamentoContrato.parse(MAPA_GRUPAMENTO[grupamento]);
}

export function paraEnderecoReferenciaCanonico(
  endereco: EnderecoReferencia,
): EnderecoReferenciaCanonico {
  return EnderecoReferenciaContrato.parse({
    id: endereco.id,
    tipo: endereco.tipo,
    cep: paraCepCanonico(endereco.cep),
    bairro: endereco.bairro.trim() || null,
    rotulo: endereco.rotulo.trim() || null,
    usarNoRanking: endereco.usarNoRanking,
  });
}

export function paraJustificativaCanonica(
  opcao: OpcaoCreche,
  ordemOpcao: number,
): JustificativaOpcaoCanonico {
  if (!opcao.justificativa.motivo) {
    throw new Error("justificativa sem motivo não pode virar contrato (valide antes)");
  }
  return JustificativaOpcaoContrato.parse({
    ordemOpcao,
    motivo: opcao.justificativa.motivo,
    enderecoReferenciaId: opcao.justificativa.enderecoReferenciaId,
    texto: opcao.justificativa.texto.trim() || null,
  });
}

export function paraContatoEmergenciaCanonico(
  contato: ContatoResponsavel,
): ContatoResponsavelCanonico {
  return ContatoResponsavelContrato.parse({
    tipo: contato.tipo,
    nome: contato.nome.trim() || null,
    parentesco: contato.parentesco.trim() || null,
    telefone: paraTelefoneCanonico(contato.telefone),
    email: contato.email.trim() || null,
    aceitaWhatsapp: contato.aceitaWhatsapp,
    verificadoEm: null, // só ganha valor depois de confirmado (D-10/C-14)
  });
}

export function paraJanelaCanonica(janela: JanelaContato): JanelaContatoCanonico {
  return JanelaContatoContrato.parse(janela);
}

/** Monta o PedidoProbabilidade canônico para uma opção da inscrição. */
export function paraPedidoProbabilidadeCanonico(
  dados: DadosInscricao,
  opcao: OpcaoCreche,
  ordemOpcao: number,
  pontuacaoTotal: number,
  somaMaximaDaRegua: number,
  grupamento: Grupamento,
): PedidoProbabilidade {
  return PedidoProbabilidadeContrato.parse({
    ano: 2026,
    unidadeId: paraUnidadeIdCanonico(opcao.unidadeId),
    grupamento: paraGrupamentoCanonico(grupamento),
    horario: paraHorarioCanonico(opcao.horario),
    pontuacaoTotal,
    somaMaximaDaRegua,
    ordemOpcao,
    enderecos: dados.enderecos.map(paraEnderecoReferenciaCanonico),
  });
}

/**
 * Estima a probabilidade com o fake interno (A-02) e devolve o shape
 * CANÔNICO completo, validado contra `Probabilidade` de @creche/contracts.
 * `distanciaKm` e `enderecoMaisProximoId` vêm de fora porque só quem chama
 * (PassoOpcoes) sabe a geografia; aqui não se inventa geolocalização.
 */
export function estimarProbabilidadeContrato(
  pedido: PedidoInterno,
  contexto: { distanciaKm: number | null; enderecoMaisProximoId: string | null },
): ProbabilidadeCanonica {
  const interna = estimarProbabilidade(pedido);
  const faixa = interna.faixa.toUpperCase() as "ALTA" | "MEDIA" | "BAIXA";
  // Margem simétrica de incerteza — placeholder até B2 calcular IC real por
  // regressão/histórico; nunca deixamos o intervalo colabar num ponto só.
  const margem = 0.08;
  const ic80: [number, number] = [
    Math.max(0, interna.p - margem),
    Math.min(1, interna.p + margem),
  ];
  return ProbabilidadeContrato.parse({
    p: interna.p,
    ic80,
    faixa,
    amostra: interna.amostra,
    baseadoEm: "HISTORICO",
    distanciaKm: contexto.distanciaKm,
    enderecoMaisProximoId: contexto.enderecoMaisProximoId,
    explicacao: `Em 2025, ~${interna.vagasEstimadas} vagas nesta unidade; a última convocada tinha ${interna.notaDeCorteEstimada} pontos — você tem ${pedido.pontuacao}.`,
    calculadoEm: new Date().toISOString(),
  });
}
