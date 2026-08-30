// PRNG determinístico (mulberry32) — mesma seed, mesma sequência, sempre.
// `gerar` rodado duas vezes tem que produzir bytes idênticos (S0-04).
export function criarRng(seed: number): () => number {
  let estado = seed >>> 0;
  return () => {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const SEED_FIXA = 20260830;

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Escolha determinística de N itens de uma lista, sem depender da ordem de
// iteração da fonte (que streams não garantem) — ordena por hash(seed+item).
export function amostrarDeterministico<T>(itens: readonly T[], n: number, chave: (item: T) => string): T[] {
  return [...itens]
    .sort((a, b) => hashString(`${SEED_FIXA}:${chave(a)}`) - hashString(`${SEED_FIXA}:${chave(b)}`))
    .slice(0, n)
    .sort((a, b) => (chave(a) < chave(b) ? -1 : chave(a) > chave(b) ? 1 : 0));
}
