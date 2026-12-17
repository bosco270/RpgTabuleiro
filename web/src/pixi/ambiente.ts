import type { Graphics } from "pixi.js";
import { chave } from "../jogo/grade";
import { T } from "./medidas";
import { AMBIENTE } from "./clima";
import type { Particulas } from "./particulas";

/** O que o ambiente precisa saber do mapa a cada quadro. */
export type QuadroAmbiente = {
  agua: Graphics;
  casasAgua: { x: number; y: number; gelo: boolean }[];
  casasFogo: { x: number; y: number; tipo: string }[];
  /** Casas que os heróis enxergam agora (jogador); null para o mestre, que vê tudo. */
  reveladas: Set<string> | null;
  nevoa: boolean; preset: string; clima: string; largura: number; altura: number;
  parts: Particulas;
};

/** Um quadro do ambiente: brilho da água, fogo e veneno no chão, e o que vive no ar conforme o fundo. */
export function ambienteQuadro(o: QuadroAmbiente, agora: number, dt: number) {
  const { casasAgua, casasFogo, reveladas: reveladasAmb, nevoa, preset: presetAmbiente, clima, largura, altura, parts } = o;
  // água: reflexos que brilham e andam devagar (no plano do chão, em pixels do mundo)
  const ag = o.agua;
  ag.clear();
  for (const c of casasAgua) {
    const f = (c.x * 1.7 + c.y * 2.9);
    for (let i = 0; i < (c.gelo ? 1 : 3); i++) {
      const t = agora / (c.gelo ? 1600 : 900) + f + i * 2.1;
      const a = Math.max(0, Math.sin(t)) * (c.gelo ? 0.35 : 0.22);
      if (a < 0.02) continue;
      const px = (c.x + 0.25 + ((i * 0.31 + f * 0.13) % 0.5) + Math.sin(t * 0.5) * 0.06) * T;
      const py = (c.y + 0.3 + ((i * 0.23 + f * 0.07) % 0.45)) * T;
      ag.ellipse(px, py, T * (c.gelo ? 0.08 : 0.16), T * 0.025).fill({ color: c.gelo ? 0xffffff : 0xcfefff, alpha: a });
    }
  }
  if (parts.lista.length > 260) return;
  // fogo: labaredas e brasas; veneno: bolhas
  for (const q of casasFogo) {
    if (reveladasAmb && !reveladasAmb.has(chave(q.x, q.y)) && nevoa) continue;
    const fogo = q.tipo === "fogo";
    if (Math.random() > dt * (fogo ? 9 : 2.2)) continue;
    const cx = q.x + 0.15 + Math.random() * 0.7, cy = q.y + 0.15 + Math.random() * 0.7;
    const vida = fogo ? 0.45 + Math.random() * 0.35 : 1 + Math.random() * 0.6;
    parts.nova({ cx, cy, ox: 0, oy: 0, vx: (Math.random() - 0.5) * 0.15, vy: fogo ? -0.9 - Math.random() * 0.6 : -0.25,
      grav: 0, vida, total: vida, raio: fogo ? 0.05 + Math.random() * 0.05 : 0.03 + Math.random() * 0.02, cresce: fogo ? -0.06 : 0.01 },
      fogo ? [0xffb347, 0xff7a1a, 0xffe08a][Math.floor(Math.random() * 3)] : 0x8be36b, fogo);
    if (fogo && Math.random() < 0.15)
      parts.nova({ cx, cy, ox: 0, oy: -0.1, vx: (Math.random() - 0.5) * 0.4, vy: -1.6, grav: 0.3, vida: 0.9, total: 0.9, raio: 0.015, cresce: 0 }, 0xffd27a, true);
  }
  // o que vive no ar, conforme o fundo
  const tipo = AMBIENTE[presetAmbiente];
  if (!tipo || (clima && clima !== "nenhum")) return;
  const quantos = parts.lista.filter((p) => p.ambiente).length;
  const alvo = Math.min(36, Math.round((largura * altura) / (tipo === "vaga" ? 22 : 14)));
  if (quantos >= alvo || Math.random() > dt * 6) return;
  const cx = Math.random() * largura, cy = Math.random() * altura;
  if (reveladasAmb && nevoa && !reveladasAmb.has(chave(Math.floor(cx), Math.floor(cy)))) return;
  const fase = Math.random() * 6.28;
  if (tipo === "folha")
    parts.nova({ cx, cy, ox: 0, oy: -2.2, vx: 0.12, vy: 0.35, grav: 0, vida: 6, total: 6, raio: 0.045, cresce: 0, jeito: "folha", fase, ambiente: true },
      [0x8fb85a, 0xc9a646, 0xa8c46a][Math.floor(Math.random() * 3)], false, "folha");
  else if (tipo === "vaga")
    parts.nova({ cx, cy, ox: 0, oy: -0.6 - Math.random() * 0.8, vx: 0, vy: 0, grav: 0, vida: 7, total: 7, raio: 0.03, cresce: 0, jeito: "vaga", fase, ambiente: true }, 0xd8ff7a, true);
  else if (tipo === "poeira")
    parts.nova({ cx, cy, ox: 0, oy: -0.4 - Math.random() * 1.2, vx: (Math.random() - 0.5) * 0.08, vy: -0.03, grav: 0, vida: 8, total: 8, raio: 0.018, cresce: 0, jeito: "poeira", fase, ambiente: true }, 0xe8dcc0, true);
  else
    parts.nova({ cx, cy, ox: -0.5, oy: -0.15 - Math.random() * 0.3, vx: 0.9 + Math.random() * 0.6, vy: 0, grav: 0, vida: 2.2, total: 2.2, raio: 0.012, cresce: 0, ambiente: true }, 0xf2d79a, false);
}
