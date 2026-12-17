import type { Graphics } from "pixi.js";
import type { Pos } from "../tipos";
import { T } from "./medidas";

/** Trilha pontilhada andando até a casa do mouse, no modo mover (no plano do chão, em pixels do mundo). */
export function desenharTrilha(g: Graphics, caminho: Pos[] | null | undefined, t: number, agora: number, calmo: boolean) {
  g.clear();
  if (!caminho || caminho.length < 2) return;
  const pts = caminho.map((c) => ({ x: (c.x + t / 2) * T, y: (c.y + t / 2) * T }));
  const passo = T * 0.22, fase = calmo ? 0 : (agora / 600) % 1;
  // pontos igualmente espaçados ao longo do caminho, andando para a frente
  let sobra = passo * (1 - fase);
  for (let i = 1; i < pts.length; i++) {
    const a0 = pts[i - 1], a1 = pts[i];
    const L = Math.hypot(a1.x - a0.x, a1.y - a0.y);
    let d = sobra;
    while (d < L) {
      const f = d / L;
      g.circle(a0.x + (a1.x - a0.x) * f, a0.y + (a1.y - a0.y) * f, T * 0.045).fill({ color: 0xfff1c2, alpha: 0.85 });
      d += passo;
    }
    sobra = d - L;
  }
  const fim = pts[pts.length - 1];
  g.circle(fim.x, fim.y, T * 0.16 * t).stroke({ color: 0xfff1c2, width: T * 0.04, alpha: 0.9 });
}
