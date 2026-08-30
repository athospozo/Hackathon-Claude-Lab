import { z } from "zod";

// Enums e tipos primitivos canônicos internos. O ETL traduz os valores crus
// das bases ("Maternal II " com aspas e espaço, "Cancelado na confirmacao"
// sem acento) para estas formas — ver FATOS-DOS-DADOS.md §5.2 e §4.

export const Grupamento = z.enum(["BERCARIO", "MATERNAL_I", "MATERNAL_II"]);
export type Grupamento = z.infer<typeof Grupamento>;

export const Horario = z.enum(["INTEGRAL", "PARCIAL"]);
export type Horario = z.infer<typeof Horario>;

export const Situacao = z.enum([
  "ATIVO",
  "SELECIONADO",
  "SELECIONADO_DA_LISTA",
  "LISTA_DE_ESPERA",
  "CONFIRMADO",
  "CANCELADO",
  "CANCELADO_PELO_SISTEMA",
  "CANCELADO_NA_CONFIRMACAO",
]);
export type Situacao = z.infer<typeof Situacao>;

// Sem zeros à esquerda — normalizado (FATOS-DOS-DADOS.md §5.1).
export const UnidadeId = z.string().regex(/^[1-9]\d{3,6}$/);
export type UnidadeId = z.infer<typeof UnidadeId>;

export const Cep = z.string().regex(/^\d{8}$/);
export type Cep = z.infer<typeof Cep>;

export const TelefoneE164 = z.string().regex(/^\+55\d{10,11}$/);
export type TelefoneE164 = z.infer<typeof TelefoneE164>;
