import { z } from "zod";
import { Grupamento, Horario, UnidadeId } from "./dominio.js";
import { EnderecoReferencia } from "./inscricao.js";

export const PedidoProbabilidade = z.object({
  ano: z.number().int(),
  unidadeId: UnidadeId,
  grupamento: Grupamento,
  horario: Horario,
  pontuacaoTotal: z.number().int(),
  somaMaximaDaRegua: z.number().int(),
  ordemOpcao: z.number().int().min(1).max(6),
  enderecos: z.array(EnderecoReferencia), // lista, não CEP único — A-08/B-06
});
export type PedidoProbabilidade = z.infer<typeof PedidoProbabilidade>;

export const Probabilidade = z.object({
  p: z.number().min(0).max(1),
  ic80: z.tuple([z.number(), z.number()]),
  faixa: z.enum(["ALTA", "MEDIA", "BAIXA", "INSUFICIENTE"]),
  amostra: z.number().int().min(0),
  baseadoEm: z.enum(["HISTORICO", "MISTO", "CICLO_ATUAL", "SEM_BASE"]),
  distanciaKm: z.number().nullable(), // null nas 20 unidades sem geo
  enderecoMaisProximoId: z.string().nullable(), // de qual endereço declarado — B-10
  explicacao: z.string(), // texto para o cidadão, obrigatório
  calculadoEm: z.string().datetime(),
});
export type Probabilidade = z.infer<typeof Probabilidade>;
