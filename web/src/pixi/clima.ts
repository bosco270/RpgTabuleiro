import { RadialBlurFilter } from "pixi-filters/radial-blur";
import { ColorMatrixFilter, Graphics } from "pixi.js";

/** Faísca, brilho ou poeira: anda em "casas" e é projetada a cada quadro (acompanha zoom e giro). */
export type Particula = {
  g: Graphics; cx: number; cy: number; ox: number; oy: number; vx: number; vy: number; grav: number; vida: number; total: number; raio: number; cresce: number;
  /** Jeito de andar: folha balança, vagalume pisca, o resto só segue a velocidade. */
  jeito?: "folha" | "vaga" | "poeira"; fase?: number; ambiente?: boolean;
};

export type Gota = { x: number; y: number; v: number; l: number };

export type Floco = { x: number; y: number; z: number; fase: number };

export type Respingo = { x: number; y: number; t: number };

/** O que vive no ar de cada fundo pronto. */
export const AMBIENTE: Record<string, "folha" | "vaga" | "poeira" | "areia" | undefined> = {
  campo: "folha", floresta: "vaga", masmorra: "poeira", taverna: "poeira", deserto: "areia",
};

/** Interpola uma linha do tempo [[instante 0..1, valor], ...]. */
export function interp(pontos: number[][], f: number) {
  for (let i = 1; i < pontos.length; i++) {
    const [t1, v1] = pontos[i], [t0, v0] = pontos[i - 1];
    if (f <= t1) return v0 + (v1 - v0) * ((f - t0) / Math.max(1e-6, t1 - t0));
  }
  return pontos[pontos.length - 1][1];
}

export const filtroGiro = new RadialBlurFilter({ angle: 0, kernelSize: 9, radius: -1 });

export const filtroCaido = (() => { const f = new ColorMatrixFilter(); f.desaturate(); return f; })();
