import { Graphics } from "pixi.js";
import { T } from "./medidas";
import { desgirarPos, girarPos, type Giro } from "../jogo/girar";

/** Marca que fica no chão até o combate acabar (x, y em casas, no centro de onde aconteceu). */
export type Marca = { x: number; y: number; tipo: string; ang: number; seed: number; tam: number; centro?: boolean };

/** Guardada em casas do jogo (não da tela): girar o mapa leva as marcas junto. */
export type MarcaJogo = Marca & { ax: number; ay: number };

/** Elemento do golpe → marca que deixa no chão (os outros não deixam nada). */
export const MARCA_DO_ELEMENTO: Record<string, string> = { fogo: "queimado", raio: "raio", gelo: "gelo", veneno: "veneno", sombra: "sombra", maldicao: "sombra", acido: "veneno" };

/** Sorteio repetível: a mesma marca sai igual sempre que o chão é redesenhado. */
export function sorteio(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Desenha uma marca no plano do chão (pixels do mundo: T por casa). */
export function desenharMarca(g: Graphics, mc: Marca) {
  const r = sorteio(mc.seed);
  const cx = (mc.x + 0.5) * T, cy = (mc.y + 0.5) * T, k = T * mc.tam * (mc.centro ? 1.15 : 0.85);
  const manchas = (n: number, cor: number, alfa: number, raio: number, espalha: number) => {
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = r() * espalha * k;
      g.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, raio * k * (0.5 + r() * 0.7), raio * k * (0.35 + r() * 0.5)).fill({ color: cor, alpha: alfa });
    }
  };
  switch (mc.tipo) {
    case "queimado":
      // maior que a base do boneco: o chamuscado aparece em volta de quem está em cima
      manchas(8, 0x1b130d, 0.3, 0.26, 0.34);
      manchas(4, 0x3a1d0c, 0.26, 0.13, 0.4);
      break;
    case "raio":
      manchas(3, 0x16131a, 0.3, 0.14, 0.1);
      for (let i = 0; i < 6; i++) {
        const a = mc.ang + i * Math.PI / 3 + (r() - 0.5) * 0.5, l = k * (0.22 + r() * 0.18);
        g.moveTo(cx, cy).lineTo(cx + Math.cos(a) * l * 0.5 + (r() - 0.5) * k * 0.06, cy + Math.sin(a) * l * 0.5).lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l)
          .stroke({ color: 0x1a1720, width: Math.max(1, k * 0.025), alpha: 0.45 });
      }
      break;
    case "gelo":
      manchas(4, 0xdff4ff, 0.22, 0.2, 0.18);
      for (let i = 0; i < 5; i++) {
        const a = mc.ang + i * 1.26, l = k * (0.12 + r() * 0.16);
        g.moveTo(cx, cy).lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l).stroke({ color: 0xffffff, width: Math.max(1, k * 0.02), alpha: 0.5 });
      }
      break;
    case "veneno": manchas(5, 0x5f8f2a, 0.22, 0.18, 0.2); break;
    case "sombra": manchas(5, 0x24132e, 0.3, 0.18, 0.2); break;
    case "sangue":
      manchas(1, 0x5a0c0c, 0.5, 0.3, 0);
      manchas(3, 0x6e1010, 0.42, 0.13, 0.32);
      manchas(5, 0x6e1010, 0.45, 0.04, 0.45);
      break;
    case "pegada": {
      // dois pés, um pouco de lado, virados para onde ele andou
      const lado = { x: -Math.sin(mc.ang), y: Math.cos(mc.ang) }, frente = { x: Math.cos(mc.ang), y: Math.sin(mc.ang) };
      for (const s of [-1, 1]) {
        const px = cx + lado.x * s * T * 0.07 + frente.x * s * T * 0.08, py = cy + lado.y * s * T * 0.07 + frente.y * s * T * 0.08;
        // pé = calcanhar + ponta, em linha com a direção
        g.circle(px - frente.x * T * 0.03, py - frente.y * T * 0.03, T * 0.026).fill({ color: 0x34333a, alpha: 0.42 });
        g.circle(px + frente.x * T * 0.035, py + frente.y * T * 0.035, T * 0.032).fill({ color: 0x34333a, alpha: 0.42 });
      }
      break;
    }
  }
}

/**
 * Marcas da luta no chão (queimado, gelo, sangue, pegadas). Cada uma guarda a casa do JOGO, porque o giro
 * do mapa é de cada pessoa: ao desenhar, volta para a casa da tela com o giro de agora.
 */
export class MarcasChao {
  lista: MarcaJogo[] = [];
  /** Camada do Pixi no plano do chão (fica pronta quando o Pixi sobe). */
  g: Graphics | null = null;
  /** Giro da tela e tamanho do mapa no jogo; atualizados a cada desenho do tabuleiro. */
  giro: Giro = 0;
  larg = 0;
  alt = 0;
  calmo = false;

  marcar(mc: Omit<Marca, "seed" | "ang"> & { ang?: number }) {
    if (this.calmo) return;
    const ang = mc.ang ?? Math.random() * Math.PI * 2;
    // casa da tela → casa do jogo (e um ponto à frente, para a direção da pegada)
    const p = desgirarPos({ x: mc.x, y: mc.y }, this.giro, this.larg, this.alt);
    const a = desgirarPos({ x: mc.x + Math.cos(ang), y: mc.y + Math.sin(ang) }, this.giro, this.larg, this.alt);
    this.lista.push({ ...mc, x: p.x, y: p.y, ax: a.x, ay: a.y, ang, seed: Math.floor(Math.random() * 1e9) });
    if (this.lista.length > 160) this.lista.splice(0, this.lista.length - 160);
    this.desenhar();
  }

  desenhar() {
    const g = this.g;
    if (!g) return;
    g.clear();
    for (const mc of this.lista) {
      const p = girarPos({ x: mc.x, y: mc.y }, this.giro, this.larg, this.alt), a = girarPos({ x: mc.ax, y: mc.ay }, this.giro, this.larg, this.alt);
      desenharMarca(g, { ...mc, x: p.x, y: p.y, ang: Math.atan2(a.y - p.y, a.x - p.x) });
    }
  }

  /** Fim do combate ou mapa novo: o chão fica limpo de novo. */
  limpar() {
    this.lista = [];
    this.desenhar();
  }
}
