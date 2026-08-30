import { z } from "zod";
import { Grupamento, Horario, UnidadeId } from "./dominio.js";
import { RegistroContato } from "./selecao.js";

// `seq` monotônico por agregado é o que permite ao consumidor descartar
// reentrega e chegada fora de ordem (A-15, D-02).
const Envelope = {
  agregadoId: z.string(),
  seq: z.number().int().min(0),
  em: z.string().datetime(),
};

// Os payloads abaixo são a forma mínima que os testes de S0 exigem. Cada
// trilha dona do evento (A ou D, ver docs/execucao/README.md) pode estendê-los
// via commit `CONTRACT:` quando a tarefa que o emite for implementada —
// nunca com uma segunda definição do mesmo evento em outro lugar.
export const EventoDominio = z.discriminatedUnion("tipo", [
  // A → D, C
  z.object({
    ...Envelope,
    tipo: z.literal("inscricao.criada"),
    payload: z.object({ inscricaoId: z.string(), ano: z.number().int() }),
  }),
  z.object({
    ...Envelope,
    tipo: z.literal("pontuacao.calculada"),
    payload: z.object({ inscricaoId: z.string(), total: z.number().int(), versaoRegua: z.string() }),
  }),
  z.object({
    ...Envelope,
    tipo: z.literal("fila.reordenada"), // agregado por unidade, não por candidato
    payload: z.object({ unidadeId: UnidadeId, grupamento: Grupamento, horario: Horario }),
  }),
  z.object({
    ...Envelope,
    tipo: z.literal("prazo.expirado"),
    payload: z.object({ inscricaoId: z.string(), unidadeId: UnidadeId }),
  }),
  // D → C, A
  z.object({
    ...Envelope,
    tipo: z.literal("candidato.admitido"),
    payload: z.object({
      inscricaoId: z.string(),
      unidadeId: UnidadeId,
      planoId: z.string(),
      prazoMatriculaAte: z.string().datetime(),
      documentosExigidos: z.array(z.string()),
    }),
  }),
  z.object({
    ...Envelope,
    tipo: z.literal("matricula.efetivada"),
    payload: z.object({ inscricaoId: z.string(), unidadeId: UnidadeId }),
  }),
  z.object({
    ...Envelope,
    tipo: z.literal("vaga.recusada"), // da vaga
    payload: z.object({ inscricaoId: z.string(), unidadeId: UnidadeId }),
  }),
  z.object({
    ...Envelope,
    tipo: z.literal("desistencia.registrada"), // do processo
    payload: z.object({ inscricaoId: z.string(), motivo: z.string().nullable() }),
  }),
  z.object({
    ...Envelope,
    tipo: z.literal("vaga.liberada"),
    payload: z.object({
      unidadeId: UnidadeId,
      grupamento: Grupamento,
      horario: Horario,
      motivo: z.enum(["PRAZO_EXPIRADO", "DESISTENCIA", "RECUSA"]),
    }),
  }),
  z.object({
    ...Envelope,
    tipo: z.literal("oferta.alterada"),
    payload: z.object({
      unidadeId: UnidadeId,
      grupamento: Grupamento,
      horario: Horario,
      vagasTotais: z.number().int().min(0),
    }),
  }),
  z.object({
    ...Envelope,
    tipo: z.literal("remanejamento.aplicado"),
    payload: z.object({
      inscricaoId: z.string(),
      unidadeOrigemId: UnidadeId,
      unidadeDestinoId: UnidadeId,
    }),
  }),
  z.object({
    ...Envelope,
    tipo: z.literal("oferta.fora.das.opcoes"), // 🟡 D-2: convite, não alocação
    payload: z.object({ inscricaoId: z.string(), unidadeId: UnidadeId }),
  }),
  // C → D
  z.object({
    ...Envelope,
    tipo: z.literal("contato.registrado"),
    payload: RegistroContato,
  }),
]);
export type EventoDominio = z.infer<typeof EventoDominio>;
