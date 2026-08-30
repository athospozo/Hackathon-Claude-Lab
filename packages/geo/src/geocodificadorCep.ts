import type { Coordenada } from "./coordenada.js";

/**
 * Porta comum às duas implementações de geocodificação (B-06 🟡): a
 * escolhida (Nominatim self-hosted) e o fallback por centroide de bairro.
 * Trocar de provedor não pode custar refatoração — só troca quem implementa
 * esta interface. `cepBruto` é `string`, não `Cep` do contrato: precisa
 * aceitar entrada malformada (a string literal "NULL", §5.3) sem lançar,
 * porque quem chama pode estar migrando dado histórico, não só o formulário
 * novo (que já valida `Cep` antes de chegar aqui).
 */
export interface GeocodificadorCep {
  geocodificar(cepBruto: string): Promise<Coordenada | null>;
}
