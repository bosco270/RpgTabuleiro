import { Container, Graphics, Sprite } from "pixi.js";
import { T } from "./medidas";
import { texNuvem } from "./texturas";
import { NoBoneco } from "./NoBoneco";
import type { Floco, Gota, Respingo } from "./clima";
import type { Proj } from "./particulas";

/** O que o clima guarda de um quadro para o outro. */
export type EstadoTempo = { tipo: string; gotas: Gota[]; flocos: Floco[]; nuvens: Sprite[]; respingos: Respingo[]; proximoRaio: number; raio: number };
export const novoTempo = (): EstadoTempo => ({ tipo: "", gotas: [], flocos: [], nuvens: [], respingos: [], proximoRaio: 0, raio: 0 });

export type QuadroClima = {
  chuva: Graphics; respingos: Graphics; nevoeiro: Container;
  /** Canvas que multiplica a cor e a luz por cima de tudo, e o clarão do relâmpago. */
  luz: HTMLCanvasElement | null; clarao: HTMLDivElement | null;
  w: number; h: number; proj: Proj; cp: number;
  nos: Iterable<NoBoneco | Sprite>; fogos: { x: number; y: number }[];
  clima: string; calmo: boolean; largura: number; altura: number;
};

/** Um quadro do clima: noite, entardecer, chuva com relâmpago, neblina e neve. */
export function climaQuadro(est: EstadoTempo, o: QuadroClima, agora: number, dt: number) {
  const { clima: climaAtual, calmo, proj, cp, fogos, largura, altura, w, h } = o;
  const cv = o.luz;

  // trocou o clima: limpa o que era do anterior
  if (est.tipo !== climaAtual) {
    est.tipo = climaAtual;
    est.gotas = []; est.flocos = []; est.respingos = [];
    for (const n of est.nuvens) n.destroy();
    est.nuvens = [];
    o.chuva.clear(); o.respingos.clear();
    if (climaAtual === "neblina") {
      // bancos de neblina deitados no chão (giram e dão zoom junto com o mapa)
      for (let i = 0; i < 10; i++) {
        const n = new Sprite(texNuvem());
        n.anchor.set(0.5);
        n.width = T * (5 + Math.random() * 6); n.height = n.width * (0.5 + Math.random() * 0.3);
        n.position.set(Math.random() * largura * T, Math.random() * altura * T);
        n.alpha = 0.55 + Math.random() * 0.35;
        o.nevoeiro.addChild(n);
        est.nuvens.push(n);
      }
    }
    est.proximoRaio = agora + 6000 + Math.random() * 8000;
  }

  // ---- cor e luz: um canvas por cima de tudo, multiplicando (o chão e os bonecos escurecem juntos)
  const ctx = cv?.getContext("2d");
  if (cv && ctx) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const tinta: Record<string, string> = { noite: "#2b3660", chuva: "#a9b4c4", neblina: "#d9dde2", neve: "#e3ebf5" };
    if (climaAtual === "crepusculo") {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      // céu de fim de tarde: dourado em cima, rosado no meio, lilás embaixo (claro o bastante para não virar noite)
      g.addColorStop(0, "#ffd29a"); g.addColorStop(0.55, "#f6b9a2"); g.addColorStop(1, "#c79ab8");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    } else if (tinta[climaAtual]) { ctx.fillStyle = tinta[climaAtual]; ctx.fillRect(0, 0, w, h); }
    // de noite (e, mais fraco, no fim de tarde) cada herói leva uma luz quente; o fogo no chão também ilumina
    if (climaAtual === "noite" || climaAtual === "crepusculo") {
      const forte = climaAtual === "noite" ? 1 : 0.5;
      const tremer = (f: number) => 1 + (calmo ? 0 : Math.sin(agora / 90 + f) * 0.03 + Math.sin(agora / 37 + f * 3) * 0.02);
      const acender = (x: number, y: number, raio: number, r: number, g: number, b: number) => {
        const gr = ctx.createRadialGradient(x, y, 0, x, y, raio);
        gr.addColorStop(0, `rgba(${r},${g},${b},${forte})`);
        gr.addColorStop(0.45, `rgba(${r},${g},${b},${0.55 * forte})`);
        gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, raio, 0, Math.PI * 2); ctx.fill();
      };
      for (const no of o.nos) {
        if (!(no instanceof NoBoneco) || !no.heroi) continue;
        acender(no.raiz.x, no.raiz.y - no.lh * 0.35, cp * 3.2 * tremer(no.raiz.x), 255, 236, 200);
      }
      for (const q of fogos) {
        const c = proj(q.x + 0.5, q.y + 0.5);
        acender(c.X, c.Y, cp * 2.2 * tremer(q.x * 7 + q.y), 255, 196, 130);
      }
      // cantos mais escuros
      const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
      v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, `rgba(10,10,30,${0.45 * forte})`);
      ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
    }
  }

  // ---- relâmpago na chuva: dois clarões seguidos, de tempos em tempos
  const cl = o.clarao;
  if (cl) {
    if (climaAtual === "chuva" && !calmo && agora > est.proximoRaio) {
      est.raio = agora; est.proximoRaio = agora + 7000 + Math.random() * 12000;
    }
    const e = agora - est.raio;
    const brilho = e > 700 ? 0 : e < 80 ? 0.55 : e < 160 ? 0.1 : e < 260 ? 0.4 : 0.4 * (1 - (e - 260) / 440);
    cl.style.opacity = String(Math.max(0, brilho));
  }

  // ---- chuva: riscos inclinados pelo vento e respingos no chão
  const ch = o.chuva;
  ch.clear();
  if (climaAtual === "chuva" && !calmo) {
    const alvo = Math.round((w * h) / 4200);
    while (est.gotas.length < alvo) est.gotas.push({ x: Math.random() * w, y: Math.random() * h, v: 900 + Math.random() * 500, l: 14 + Math.random() * 14 });
    const vento = 0.22;
    for (const g of est.gotas) {
      g.y += g.v * dt; g.x += g.v * vento * dt;
      if (g.y > h || g.x > w + 20) {
        if (Math.random() < 0.35) est.respingos.push({ x: Math.random() * largura * T, y: Math.random() * altura * T, t: 0 });
        g.y = -g.l - Math.random() * 40; g.x = Math.random() * (w + 200) - 200;
      }
      ch.moveTo(g.x, g.y).lineTo(g.x - g.l * vento, g.y - g.l);
    }
    if (est.gotas.length) ch.stroke({ color: 0xc8d6f0, alpha: 0.42, width: 1.2 });
  }
  const rs = o.respingos;
  rs.clear();
  if (est.respingos.length) {
    est.respingos = est.respingos.filter((q) => (q.t += dt) < 0.35);
    for (const q of est.respingos) {
      const f = q.t / 0.35;
      rs.ellipse(q.x, q.y, T * (0.04 + 0.12 * f), T * (0.04 + 0.12 * f)).stroke({ color: 0xdfe8ff, alpha: 0.6 * (1 - f), width: 1.5 });
    }
  }

  // ---- neve: flocos em três profundidades, balançando
  if (climaAtual === "neve" && !calmo) {
    const alvo = Math.round((w * h) / 5200);
    while (est.flocos.length < alvo) est.flocos.push({ x: Math.random() * w, y: Math.random() * h, z: Math.random(), fase: Math.random() * 6.28 });
    for (const f of est.flocos) {
      f.y += (25 + f.z * 55) * dt;
      f.x += (Math.sin(agora / 900 + f.fase) * (10 + f.z * 18) + 8) * dt;
      if (f.y > h + 5) { f.y = -5; f.x = Math.random() * w; }
      if (f.x > w + 5) f.x = -5;
      ch.circle(f.x, f.y, 0.8 + f.z * 2.2).fill({ color: 0xffffff, alpha: 0.45 + f.z * 0.5 });
    }
  }

  // ---- neblina: os bancos andam devagar e dão a volta no mapa
  for (const n of est.nuvens) {
    if (!calmo) n.x += T * 0.35 * dt;
    if (n.x - n.width / 2 > largura * T) n.x = -n.width / 2;
  }
}
