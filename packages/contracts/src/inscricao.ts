import { z } from "zod";
import { Cep, TelefoneE164 } from "./dominio.js";

// Três decisões de forma que valem mais que qualquer implementação depois:
// justificativa é por opção, endereço é lista, contato é lista com tipo.
// Cardinalidade errada aqui vira migração de dado de produção com criança
// na fila. Ver a nota de modelagem em docs/execucao/trilha-A.md A-01.

export const TipoEndereco = z.enum(["RESIDENCIA", "TRABALHO", "OUTRO"]);
export type TipoEndereco = z.infer<typeof TipoEndereco>;

export const EnderecoReferencia = z.object({
  id: z.string(),
  tipo: TipoEndereco,
  cep: Cep,
  bairro: z.string().nullable(),
  rotulo: z.string().max(60).nullable(), // "trabalho da mãe"
  usarNoRanking: z.boolean(), // a família escolhe o que pesa na ordenação
});
export type EnderecoReferencia = z.infer<typeof EnderecoReferencia>;

export const MotivoJustificativa = z.enum([
  "RESIDENCIA",
  "TRABALHO",
  "PERICULOSIDADE", // confirmados pelo pedido
  "APOIO_FAMILIAR",
  "TRANSPORTE",
  "IRMAO_NA_UNIDADE",
  "SAUDE",
  "OUTRO", // 🟡 A-2: proposta, precisa validação da SME
]);
export type MotivoJustificativa = z.infer<typeof MotivoJustificativa>;

// UMA JUSTIFICATIVA POR OPÇÃO, não por inscrição.
export const JustificativaOpcao = z
  .object({
    ordemOpcao: z.number().int().min(1).max(6),
    motivo: MotivoJustificativa,
    enderecoReferenciaId: z.string().nullable(),
    texto: z.string().max(500).nullable(), // sensível quando motivo = PERICULOSIDADE
  })
  .refine(
    (j) => (j.motivo === "OUTRO" || j.motivo === "PERICULOSIDADE" ? j.texto !== null : true),
    { message: "texto é obrigatório para os motivos OUTRO e PERICULOSIDADE", path: ["texto"] },
  );
export type JustificativaOpcao = z.infer<typeof JustificativaOpcao>;

export const ContatoResponsavel = z.object({
  tipo: z.enum(["PRINCIPAL", "ADICIONAL", "EMERGENCIA"]),
  nome: z.string().nullable(), // obrigatório em ADICIONAL e EMERGENCIA
  parentesco: z.string().nullable(), // idem
  telefone: TelefoneE164,
  email: z.string().email().nullable(),
  aceitaWhatsapp: z.boolean(),
  verificadoEm: z.string().datetime().nullable(),
});
export type ContatoResponsavel = z.infer<typeof ContatoResponsavel>;

const HoraHHMM = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

export const JanelaContato = z.object({
  diaSemana: z.number().int().min(0).max(6), // 0 = domingo
  horaInicio: HoraHHMM,
  horaFim: HoraHHMM,
});
export type JanelaContato = z.infer<typeof JanelaContato>;

export const CanalContato = z.enum(["WHATSAPP", "LIGACAO", "PRESENCIAL", "EMAIL", "SMS"]);
export type CanalContato = z.infer<typeof CanalContato>;
