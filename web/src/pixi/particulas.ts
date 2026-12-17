import { Container, Graphics } from "pixi.js";
import type { Particula } from "./clima";

/** Projeção da casa (x, y) do chão para a tela, e o lado de uma casa na tela. */
export type Proj = (x: number, y: number) => { X: number; Y: number };

/**
 * Faíscas, poeira e o que vive no ar. Cada partícula anda em "casas" e é projetada a cada quadro,
 * então acompanha o zoom e o giro da câmera.
 */
export class Particulas {
  lista: Particula[] = [];
  /** Camada do Pixi onde elas são desenhadas (fica pronta quando o Pixi sobe). */
  fx: Container | null = null;

  /** Solta partículas a partir do peito de quem está na casa (cx, cy). */
  soltar(cx: number, cy: number, n: number, cores: number[], o: { vel: number; grav: number; raio: number; altura: number; vida?: number }) {
    const fx = this.fx;
    if (!fx || this.lista.length > 300) return;
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2, v = o.vel * (0.4 + Math.random() * 0.8);
      const g = new Graphics().circle(0, 0, 10).fill(cores[i % cores.length]);
      g.blendMode = "add";
      fx.addChild(g);
      const total = (o.vida ?? 0.55) * (0.7 + Math.random() * 0.6);
      this.lista.push({ g, cx, cy, ox: (Math.random() - 0.5) * 0.2, oy: o.altura + (Math.random() - 0.5) * 0.2,
        vx: Math.cos(ang) * v * (o.grav < 0 ? 0.25 : 1), vy: o.grav < 0 ? -Math.abs(v) * 0.6 : Math.sin(ang) * v - 1.2,
        grav: o.grav, vida: total, total, raio: o.raio * (0.6 + Math.random() * 0.8), cresce: 0 });
    }
  }
  poeira(cx: number, cy: number) {
    const fx = this.fx;
    if (!fx) return;
    for (let i = 0; i < 9; i++) {
      const g = new Graphics().circle(0, 0, 10).fill({ color: 0xb8a58a, alpha: 0.55 });
      fx.addChild(g);
      const ang = (i / 9) * Math.PI * 2;
      this.lista.push({ g, cx, cy, ox: Math.cos(ang) * 0.12, oy: Math.sin(ang) * 0.06, vx: Math.cos(ang) * 0.7, vy: Math.sin(ang) * 0.3 - 0.15,
        grav: 0, vida: 0.7, total: 0.7, raio: 0.06, cresce: 0.22 });
    }
  }

  nova(p: Omit<Particula, "g">, cor: number, aditivo: boolean, forma: "bola" | "folha" = "bola") {
    const fx = this.fx;
    if (!fx || this.lista.length > 400) return;
    const g = new Graphics();
    if (forma === "folha") g.ellipse(0, 0, 10, 5).fill(cor); else g.circle(0, 0, 10).fill(cor);
    if (aditivo) g.blendMode = "add";
    fx.addChild(g);
    this.lista.push({ g, ...p });
  }

  /** Some com todas (o giro deixaria cada uma na casa errada). */
  limpar() {
    for (const pt of this.lista) pt.g.destroy();
    this.lista = [];
  }

  /** Um quadro: anda, cai, apaga e projeta na tela. */
  mover(agora: number, dt: number, proj: Proj, cp: number) {
    const vivas: Particula[] = [];
    for (const pt of this.lista) {
      pt.vida -= dt;
      if (pt.vida <= 0) { pt.g.destroy(); continue; }
      pt.vy += pt.grav * dt; pt.ox += pt.vx * dt; pt.oy += pt.vy * dt; pt.raio += pt.cresce * dt;
      let balX = 0, alfa = Math.min(1, (pt.vida / pt.total) * 1.6);
      const nasceu = Math.min(1, (pt.total - pt.vida) / 0.4); // entra suave
      if (pt.jeito === "folha") { balX = Math.sin(agora / 420 + (pt.fase ?? 0)) * 0.25; pt.g.rotation = Math.sin(agora / 300 + (pt.fase ?? 0)) * 0.9; }
      if (pt.jeito === "vaga") { alfa *= 0.35 + 0.65 * Math.max(0, Math.sin(agora / 380 + (pt.fase ?? 0))); pt.vx += (Math.random() - 0.5) * dt * 0.8; pt.vy += (Math.random() - 0.5) * dt * 0.6; }
      if (pt.ambiente) alfa *= nasceu;
      const c = proj(pt.cx, pt.cy);
      pt.g.position.set(c.X + (pt.ox + balX) * cp, c.Y + pt.oy * cp);
      pt.g.scale.set((pt.raio * cp) / 10);
      pt.g.alpha = alfa;
      vivas.push(pt);
    }
    this.lista = vivas;
  }
}
