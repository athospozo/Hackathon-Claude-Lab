import { z } from "zod";

export const ItemPontuado = z.object({
  pergId: z.number().int(),
  pontos: z.number().int().min(0),
  respondido: z.boolean(), // false = sem resposta registrada (2,4% dos casos)
  resposta: z.enum(["SIM", "NAO"]).nullable(),
  ehDesempate: z.boolean(),
});
export type ItemPontuado = z.infer<typeof ItemPontuado>;

export const Pontuacao = z.object({
  total: z.number().int().min(0),
  versaoRegua: z.string(), // ex.: "2025" / prm_id 195
  somaMaximaDaRegua: z.number().int(), // 100 em 2024-25, 465 em 2021-23
  itens: z.array(ItemPontuado),
  chavesDesempate: z.array(z.union([z.boolean(), z.number(), z.string()])),
});
export type Pontuacao = z.infer<typeof Pontuacao>;
