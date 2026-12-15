// Visual próprio das skills: a cor que o mestre escolheu pinta o efeito do elemento
// (a forma, o brilho e o som continuam os do elemento). Bola de Fogo Negra = fogo + preto.
import type { CSSProperties } from "react";

/** O que pode voar até o alvo (vazio = o que o elemento já usa). */
export const FORMAS_VISUAL: [string, string][] = [
  ["", "Do elemento"], ["bola", "Bola"], ["dardo", "Dardo (para vários projéteis)"], ["flecha", "Flecha"], ["raio", "Raio (risco)"],
  ["feixe", "Feixe (linha que acende)"], ["meteoro", "Cai do céu"], ["onda", "Onda (sai de quem usa)"], ["nenhum", "Nada voa"],
];

function hsl(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s, l };
}

/**
 * Filtro CSS que leva qualquer efeito para a cor escolhida: tira a cor original (cinza → sépia, que tem matiz ~38°)
 * e gira até o matiz pedido. Escuro e claro mexem no brilho; cinza tira a saturação.
 */
export function filtroDaCor(cor?: string | null): string | undefined {
  if (!cor || !/^#[0-9a-f]{6}$/i.test(cor)) return undefined;
  const { h, s, l } = hsl(cor);
  const brilho = l < 0.12 ? 0.32 : l > 0.88 ? 1.6 : 0.55 + l * 0.95;
  const sat = s < 0.08 ? 0 : 0.8 + s * 4.5;
  return `grayscale(1) sepia(1) hue-rotate(${Math.round(h - 38)}deg) saturate(${sat.toFixed(2)}) brightness(${brilho.toFixed(2)})`;
}

export const estiloDaCor = (cor?: string | null): CSSProperties => {
  const f = filtroDaCor(cor);
  return f ? { filter: f } : {};
};

/** Desenho do projétil: o escolhido na skill ou o do elemento. */
export const formaDoProjetil = (elemento: string, forma?: string | null) =>
  forma && forma !== "nenhum" ? forma : elemento === "flecha" ? "flecha" : elemento === "raio" ? "raio" : "bola";
