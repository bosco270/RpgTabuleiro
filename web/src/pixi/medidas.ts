import type { Pos } from "../tipos";

/** Pixels de uma casa no "mundo" (antes do zoom). */
export const T = 64;

/** Achatamento da vista inclinada (o mesmo do tabuleiro de sempre). */
export const K = 0.56;

export const R2 = Math.SQRT2;

export const ZOOM_MIN = 0.6;

export const ZOOM_MAX = 3.5;

/** Resolução das texturas feitas a partir de SVG (2× para continuar nítido com zoom). */
export const RES = 2.5;

export type Camera = { zoom: number; panX: number; panY: number };

export type Retangulo = { id: number; x: number; y: number; w: number; h: number; z: number; casa: Pos };
