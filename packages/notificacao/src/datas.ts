// Datas no fuso da cidade — canônico para TODO texto que a família lê.
//
// O portal (C-02/C-10) e o WhatsApp (C-09) importam DAQUI. É assim que "a data
// no portal e a do WhatsApp são a mesma" vira garantia estrutural: uma fonte,
// um formato, impossível divergir.
//
// O Brasil aboliu o horário de verão em 2019; São Paulo é UTC-3 fixo. Se o
// horário de verão voltar, este é o único arquivo a mudar.

export const FUSO_SP = "America/Sao_Paulo";
const OFFSET_SP = "-03:00";

/** dd/mm/aaaa no fuso de São Paulo — o formato de toda data mostrada à família. */
export function formatarDataCurtaSaoPaulo(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: FUSO_SP,
  }).format(new Date(iso));
}

/** Dia civil YYYY-MM-DD em São Paulo — o dia que a família viveu, não o UTC. */
export function diaCivilSaoPaulo(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: FUSO_SP,
  }).format(new Date(iso));
}

/** Soma dias a um dia civil (YYYY-MM-DD), sem fuso envolvido. */
export function somarDias(diaCivil: string, dias: number): string {
  const [ano, mes, dia] = diaCivil.split("-").map(Number);
  const data = new Date(Date.UTC(ano ?? 1970, (mes ?? 1) - 1, (dia ?? 1) + dias));
  return data.toISOString().slice(0, 10);
}

/** Instante ISO (UTC) do horário de parede `HH:mm` de São Paulo no dia civil dado. */
export function instanteEmSaoPaulo(diaCivil: string, horaMinuto: string): string {
  return new Date(`${diaCivil}T${horaMinuto}:00${OFFSET_SP}`).toISOString();
}
