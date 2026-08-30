import { z } from "zod";
import { UnidadeId } from "./dominio.js";

export const EstadoOpcao = z.enum([
  "CLASSIFICADA",
  "ALOCADA_AGUARDANDO_RESPONSAVEL",
  "MATRICULADA",
  "RECUSADA_PELO_RESPONSAVEL",
  "PRAZO_EXPIRADO",
  "REMANEJADA",
  "PRETERIDA",
  "ENCERRADA_SEM_VAGA",
]);
export type EstadoOpcao = z.infer<typeof EstadoOpcao>;

export const EstadoInscricao = z.enum(["ATIVA", "MATRICULADA", "DESISTENCIA", "ENCERRADA_SEM_VAGA"]);
export type EstadoInscricao = z.infer<typeof EstadoInscricao>;

// As 6 estatísticas pedidas — definição canônica computada em
// packages/core-metricas (D-04). Este schema só descreve a forma.
export const StatusDoProcesso = z.object({
  escopo: z.object({ tipo: z.enum(["UNIDADE", "MICROAREA", "CRE", "MUNICIPIO"]), id: z.string() }),
  ciclo: z.string(),
  vagasTotais: z.number().int().min(0),
  vagasReservadas: z.number().int().min(0),
  matriculados: z.number().int().min(0),
  alocadosAguardandoResponsavel: z.number().int().min(0),
  vagasOciosas: z.number().int().min(0), // nunca negativo — ver sobrealocacao
  sobrealocacao: z.number().int().min(0),
  recusas: z.number().int().min(0), // da vaga em questão
  desistencias: z.number().int().min(0), // do processo inteiro
  naoSomavel: z.array(z.string()), // métricas que não podem ser somadas entre escopos
  interpretacaoValidada: z.boolean(), // 🟡 D-5: carimbo de "proxy não validado"
  calculadoEm: z.string().datetime(),
});
export type StatusDoProcesso = z.infer<typeof StatusDoProcesso>;

export const ScoreCasamento = z.object({
  total: z.number(),
  componentes: z.object({
    ordem: z.number(),
    proximidade: z.number(),
    justificativa: z.number(),
    ociosidade: z.number(),
  }),
  pesosUsados: z.record(z.string(), z.number()),
  versaoScore: z.string(),
});
export type ScoreCasamento = z.infer<typeof ScoreCasamento>;

export const Perfil = z.enum(["SME_ADMIN", "SRE_GESTOR", "SRE_TECNICO", "UNIDADE_GESTOR", "UNIDADE_SECRETARIA"]);
export type Perfil = z.infer<typeof Perfil>;

export const Escopo = z.discriminatedUnion("tipo", [
  z.object({ tipo: z.literal("MUNICIPIO") }),
  z.object({ tipo: z.literal("CRE"), cre: z.number().int().min(1).max(11) }), // 11 CREs, §6
  z.object({ tipo: z.literal("UNIDADE"), unidadeId: UnidadeId }),
]);
export type Escopo = z.infer<typeof Escopo>;

export const DesfechoContato = z.enum([
  "FALOU_COM_RESPONSAVEL",
  "FALOU_COM_TERCEIRO",
  "NAO_ATENDEU",
  "NUMERO_INVALIDO",
  "MENSAGEM_ENTREGUE",
  "MENSAGEM_LIDA",
  "COMPARECEU",
  "PROMETEU_COMPARECER",
  "SEM_SUCESSO_OUTRO",
  "CONTATO_ATUALIZADO", // família alterou o próprio contato pelo portal — C-14
  "ACAO_PELO_PORTAL", // família respondeu convocação, convite ou contestação pelo portal — C-10
]);
export type DesfechoContato = z.infer<typeof DesfechoContato>;

export const RegistroContato = z.object({
  inscricaoId: z.string(),
  unidadeId: UnidadeId.nullable(),
  quando: z.string().datetime(),
  canal: z.enum(["WHATSAPP", "LIGACAO", "PRESENCIAL", "EMAIL", "SMS"]),
  direcao: z.enum(["SAIDA", "ENTRADA"]),
  autor: z.object({ tipo: z.enum(["SISTEMA", "UNIDADE", "SRE"]), id: z.string() }),
  desfecho: DesfechoContato,
  observacao: z.string().max(500).nullable(), // OPCIONAL — obrigatório mata o histórico (D-11)
  proximoPasso: z.string().max(200).nullable(),
  proximaTentativaEm: z.string().datetime().nullable(),
});
export type RegistroContato = z.infer<typeof RegistroContato>;
