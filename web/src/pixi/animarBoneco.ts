import { interp, filtroCaido } from "./clima";
import { NoBoneco } from "./NoBoneco";
import type { Particulas, Proj } from "./particulas";
import type { MarcasChao } from "./marcas";

export type QuadroBoneco = { agora: number; dt: number; proj: Proj; cp: number; calmo: boolean; parts: Particulas; marcas: MarcasChao };

/**
 * Um quadro de um boneco: desliza até a casa, bote ou conjurar, reação ao golpe, tombo,
 * condições no corpo (cor, brilho, teia, estrelinhas) e o anel da vez pulsando.
 */
export function animarBoneco(no: NoBoneco, o: QuadroBoneco) {
  const { agora, dt, proj, cp, calmo, parts, marcas } = o;
  // desliza até a casa (andar pelo caminho já vem casa a casa da crônica)
  if (!no.pos || no.andando || calmo) no.pos = { ...no.alvo };
  else {
    const f = 1 - Math.exp(-dt / 0.09);
    no.pos = { x: no.pos.x + (no.alvo.x - no.pos.x) * f, y: no.pos.y + (no.alvo.y - no.pos.y) * f };
  }
  const c = proj(no.pos.x, no.pos.y);
  let ox = 0, oy = 0, esc = 1, rot = 0, sx = 1, sy = 1, brilho = 0, corBrilho = 0xffffff;
  no.fantasma.alpha = 0;

  // bote (golpe) ou conjurar
  if (no.bote) {
    const e = agora - no.bote.t0;
    if (no.bote.pose === "cast") {
      const d = 750, f = e / d;
      if (f >= 1) no.bote = null;
      else {
        const sobe = f < 0.35 ? f / 0.35 : f < 0.7 ? 1 : 1 - (f - 0.7) / 0.3;
        oy = -no.lh * 0.09 * sobe; esc = 1 + 0.05 * sobe; brilho = 0.55 * sobe; corBrilho = 0xb9a6ff;
      }
    } else {
      const d = 550, f = e / d;
      if (f >= 1) no.bote = null;
      else {
        const a = proj(no.pos.x + no.bote.dx, no.pos.y + no.bote.dy);
        const bx = (a.X - c.X) * 0.38, by = (a.Y - c.Y) * 0.38;
        const k = f < 0.3 ? -0.25 * (f / 0.3) : f < 0.55 ? -0.25 + 1.25 * ((f - 0.3) / 0.25) : 1 - (f - 0.55) / 0.45;
        ox = bx * k; oy = by * k; esc = 1 + 0.06 * Math.max(0, k);
        // rastro: um fantasma meio transparente um pouco atrás
        if (k > 0.2) {
          no.fantasma.texture = no.sprite.texture;
          no.fantasma.position.set(ox * 0.55, oy * 0.55);
          no.fantasma.alpha = 0.28 * k;
        }
      }
    }
  }
  // reação de quem levou
  if (no.golpe) {
    const e = agora - no.golpe.t0;
    if (no.golpe.tipo === "dano") {
      const f = e / 450;
      if (f >= 1) no.golpe = null;
      else {
        const tremida = [[0, 0], [0.15, -0.07], [0.35, 0.06], [0.55, -0.04], [0.75, 0.02], [1, 0]];
        ox += interp(tremida, f) * no.lw;
        brilho = Math.max(brilho, 0.9 * (1 - f)); corBrilho = 0xff3a2a;
      }
    } else if (no.golpe.tipo === "cura") {
      const f = e / 800;
      if (f >= 1) no.golpe = null;
      else { brilho = Math.max(brilho, 0.7 * (f < 0.4 ? f / 0.4 : 1 - (f - 0.4) / 0.6)); corBrilho = 0x6dff9c; }
    } else {
      const f = e / 600;
      if (f >= 1) no.golpe = null;
      else {
        ox += interp([[0, 0], [0.15, 0], [0.45, 0.16], [0.72, 0.11], [0.88, 0.05], [1, 0]], f) * no.lw;
        oy += interp([[0, 0], [0.15, 0], [0.45, -0.24], [0.72, 0], [1, 0]], f) * no.lh * 0.8;
        rot += interp([[0, 0], [0.45, 7], [0.72, 0], [1, 0]], f) * Math.PI / 180;
        sx = interp([[0, 1], [0.15, 1.07], [0.45, 0.97], [0.72, 1.06], [0.88, 1], [1, 1]], f);
        sy = interp([[0, 1], [0.15, 0.9], [0.45, 1.05], [0.72, 0.93], [0.88, 1], [1, 1]], f);
      }
    }
  }
  // tombo: a miniatura tomba para o lado em cima da base, levanta poeira e fica deitada
  if (no.tombo) {
    const e = agora - no.tombo.t0;
    if (e >= 0) {
      const f = Math.min(1, e / 520);
      const q = f * f; // cai acelerando
      rot += -q * 1.43;
      if (f >= 1) {
        if (no.tombo.depois) no.sprite.texture = no.tombo.depois;
        no.corpo.filters = [filtroCaido];
        parts.poeira(no.pos.x, no.pos.y);
        marcas.marcar({ x: no.pos.x, y: no.pos.y, tipo: "sangue", tam: Math.max(1, no.lw / Math.max(1, cp * 1.3)) });
        no.tombo = null;
      }
    }
  }
  // condições no corpo (o emoji continua em cima da cabeça; isto é o que dá para ver de relance)
  let tint = 0xffffff;
  no.estrelas.clear();
  if (no.conds.length && no.vivo && !no.tombo) {
    const tem = (c: string) => no.conds.includes(c);
    const h = no.lh / cp, larg = no.lw / cp;
    if (tem("derrubado")) { rot += -1.25; oy += no.lh * 0.04; }
    // cor no corpo + um brilho fraco por cima (o tint sozinho some em roupa escura)
    let auraCond = 0, corCond = 0xffffff;
    if (tem("congelado")) { tint = 0x8cc8ff; auraCond = 0.4; corCond = 0x6cc4ff; }
    else if (tem("queimando")) { tint = 0xffd2b0; auraCond = 0.16 + (calmo ? 0 : 0.1 * Math.sin(agora / 70)); corCond = 0xff7a2a; }
    else if (tem("envenenado")) { tint = 0xc4f0b0; auraCond = 0.16; corCond = 0x6fd63e; }
    else if (tem("lento") || tem("atrasado")) tint = 0xc9d2dc;
    else if (tem("cego")) tint = 0x9a9aa6;
    else if (tem("amaldicoado")) { tint = 0xc8b0d8; auraCond = 0.14; corCond = 0x5a2a7a; }
    else if (tem("abencoado")) { auraCond = 0.14 + (calmo ? 0 : 0.06 * Math.sin(agora / 300)); corCond = 0xffe08a; }
    else if (tem("provocado")) { auraCond = 0.06 + (calmo ? 0 : 0.08 * (0.5 + 0.5 * Math.sin(agora / 160))); corCond = 0xff4a3a; }
    // medo: treme de leve no lugar
    if (tem("amedrontado") && !calmo) ox += Math.sin(agora / 23) * cp * 0.015;
    if (auraCond > brilho) { brilho = auraCond; corBrilho = corCond; }
    if (!calmo) {
      const vez = (c: string, ms: number) => {
        if ((no.proxFx[c] ?? 0) > agora) return false;
        no.proxFx[c] = agora + ms * (0.7 + Math.random() * 0.6);
        return true;
      };
      const lado = () => (Math.random() - 0.5) * larg * 0.45;
      const P = no.pos;
      if (tem("queimando") && vez("queimando", 70))
        parts.nova({ cx: P.x, cy: P.y, ox: lado(), oy: -h * (0.1 + Math.random() * 0.5), vx: 0, vy: -0.9, grav: 0, vida: 0.45, total: 0.45, raio: 0.07, cresce: -0.1 },
          [0xff9a2a, 0xffd04a, 0xff5a1a][Math.floor(Math.random() * 3)], true);
      if (tem("envenenado") && vez("envenenado", 260))
        parts.nova({ cx: P.x, cy: P.y, ox: lado(), oy: -h * (0.2 + Math.random() * 0.4), vx: 0, vy: -0.35, grav: 0, vida: 1.1, total: 1.1, raio: 0.04, cresce: 0.03 }, 0x7ddc4a, false);
      if (tem("sangrando") && vez("sangrando", 480))
        parts.nova({ cx: P.x, cy: P.y, ox: lado() * 0.6, oy: -h * (0.3 + Math.random() * 0.25), vx: 0, vy: 0.1, grav: 2.4, vida: 0.5, total: 0.5, raio: 0.03, cresce: 0 }, 0x9c1010, false);
      if (tem("regenerando") && vez("regenerando", 380))
        parts.nova({ cx: P.x, cy: P.y, ox: lado(), oy: -h * (0.05 + Math.random() * 0.3), vx: 0, vy: -0.45, grav: 0, vida: 1, total: 1, raio: 0.03, cresce: 0 }, 0x8dff9a, true);
      if (tem("congelado") && vez("congelado", 550))
        parts.nova({ cx: P.x, cy: P.y, ox: lado(), oy: -h * Math.random() * 0.8, vx: 0, vy: 0, grav: 0, vida: 0.6, total: 0.6, raio: 0.025, cresce: 0 }, 0xffffff, true);
      if (tem("abencoado") && vez("abencoado", 420))
        parts.nova({ cx: P.x, cy: P.y, ox: lado(), oy: -h * (0.4 + Math.random() * 0.5), vx: 0, vy: -0.3, grav: 0, vida: 0.9, total: 0.9, raio: 0.022, cresce: 0 }, 0xffe08a, true);
      if (tem("amaldicoado") && vez("amaldicoado", 380))
        parts.nova({ cx: P.x, cy: P.y, ox: lado(), oy: -h * (0.1 + Math.random() * 0.4), vx: 0, vy: -0.25, grav: 0, vida: 1.1, total: 1.1, raio: 0.04, cresce: 0.04 }, 0x3a1a4e, false);
      if (tem("acelerado") && vez("acelerado", 160))
        parts.nova({ cx: P.x, cy: P.y, ox: lado() * 1.4, oy: -h * (0.1 + Math.random() * 0.6), vx: (Math.random() < 0.5 ? -1 : 1) * 0.9, vy: 0, grav: 0, vida: 0.3, total: 0.3, raio: 0.018, cresce: 0 }, 0x8fd8ff, true);
      if (tem("lento") && vez("lento", 900))
        parts.nova({ cx: P.x, cy: P.y, ox: lado(), oy: -h * 0.05, vx: 0, vy: -0.05, grav: 0, vida: 1.2, total: 1.2, raio: 0.03, cresce: 0.05 }, 0x8a96a3, false);
    }
    if (tem("preso")) {
      // teia em volta dos pés
      const ry = no.lw * 0.1, rx = no.lw * 0.3;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        no.estrelas.moveTo(0, -no.lh * 0.04).lineTo(Math.cos(a) * rx, -no.lh * 0.04 + Math.sin(a) * ry);
      }
      no.estrelas.ellipse(0, -no.lh * 0.04, rx * 0.6, ry * 0.6).ellipse(0, -no.lh * 0.04, rx, ry)
        .stroke({ color: 0xe8e4d8, width: Math.max(1, no.lw * 0.012), alpha: 0.75 });
    }
    if (tem("atordoado")) {
      // três estrelinhas rodando em volta da cabeça
      const giro = calmo ? 0 : agora / 420, ry = no.lw * 0.07, rx = no.lw * 0.24, topoY = -no.lh * 0.86;
      for (let i = 0; i < 3; i++) {
        const a = giro + (i * Math.PI * 2) / 3, frente = Math.sin(a) > 0;
        no.estrelas.star(Math.cos(a) * rx, topoY + Math.sin(a) * ry, 5, no.lw * (frente ? 0.055 : 0.04), no.lw * (frente ? 0.025 : 0.018))
          .fill({ color: 0xffe066, alpha: frente ? 1 : 0.55 });
      }
    }
  }
  no.sprite.tint = tint;
  const invisivel = no.vivo && no.conds.includes("invisivel");
  no.corpo.alpha = invisivel ? 0.3 + (calmo ? 0 : 0.08 * Math.sin(agora / 140)) : 1;
  no.raiz.position.set(c.X + ox, c.Y + no.descida * cp + oy);
  no.corpo.rotation = rot;
  no.corpo.scale.set(esc * sx, esc * sy);
  no.brilho.texture = no.sprite.texture;
  no.brilho.tint = corBrilho;
  no.brilho.alpha = brilho;
  // a vez: anel dourado pulsando na base
  no.aura.clear();
  if (no.ativo) {
    const pulso = 0.5 + 0.5 * Math.sin(agora / 230);
    no.aura.ellipse(0, -no.lh * 0.02, no.lw * (0.34 + 0.04 * pulso), no.lh * (0.085 + 0.01 * pulso))
      .stroke({ color: 0xffe08a, width: Math.max(1.5, cp * 0.05), alpha: 0.35 + 0.5 * pulso });
  }
}
