// Paleta da página do responsável, com o contraste verificável em teste.
//
// "Contraste AA" costuma virar promessa não testada. Aqui a razão de contraste
// é calculada pela fórmula da WCAG 2.1 e o teste de C-02 exige ≥ 4.5:1 em todo
// par usado. Se alguém trocar uma cor por uma mais bonita e mais fraca, o teste
// fecha antes do deploy.

export interface ParDeCores {
  readonly frente: string;
  readonly fundo: string;
  readonly onde: string;
}

export const CORES = {
  texto: "#1f2933",
  fundo: "#ffffff",
  destaqueFrente: "#ffffff",
  destaqueFundo: "#0b4f6c",
  avisoFrente: "#3d3000",
  avisoFundo: "#fff8e1",
  bordaSuave: "#c7ccd1",
} as const;

/** Todos os pares frente/fundo que a página realmente usa. O teste varre esta lista. */
export const PARES_USADOS: readonly ParDeCores[] = [
  { frente: CORES.texto, fundo: CORES.fundo, onde: "corpo da página" },
  { frente: CORES.destaqueFrente, fundo: CORES.destaqueFundo, onde: "faixa de prazo" },
  { frente: CORES.avisoFrente, fundo: CORES.avisoFundo, onde: "aviso de dados anonimizados" },
];

function canalLinear(valor255: number): number {
  const c = valor255 / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function luminanciaRelativa(hex: string): number {
  const limpo = hex.replace("#", "");
  if (!/^[0-9a-f]{6}$/i.test(limpo)) throw new Error(`cor inválida: ${hex}`);
  const r = canalLinear(Number.parseInt(limpo.slice(0, 2), 16));
  const g = canalLinear(Number.parseInt(limpo.slice(2, 4), 16));
  const b = canalLinear(Number.parseInt(limpo.slice(4, 6), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Razão de contraste WCAG 2.1, de 1:1 (idênticas) a 21:1 (preto no branco). */
export function razaoDeContraste(frente: string, fundo: string): number {
  const a = luminanciaRelativa(frente);
  const b = luminanciaRelativa(fundo);
  const claro = Math.max(a, b);
  const escuro = Math.min(a, b);
  return (claro + 0.05) / (escuro + 0.05);
}
