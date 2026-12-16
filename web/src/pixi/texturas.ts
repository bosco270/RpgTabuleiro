import { Texture } from "pixi.js";

let avisarTextura: (() => void) | null = null;
/** O tabuleiro na tela pede para ser avisado quando uma textura termina de carregar (e redesenha). */
export function aoCarregarTextura(f: (() => void) | null) { avisarTextura = f; }

// ---------------------------------------------------------------- texturas a partir dos desenhos SVG do jogo
export const texturas = new Map<string, Texture | "carregando">();

export function texturaSvg(chaveTex: string, fazerSvg: () => string | Promise<string>): Texture | null {
  const t = texturas.get(chaveTex);
  if (t && t !== "carregando") return t;
  if (!t) {
    texturas.set(chaveTex, "carregando");
    Promise.resolve(fazerSvg()).then((svg) => {
      const img = new Image();
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      return img.decode().then(() => {
        texturas.set(chaveTex, Texture.from(img));
        avisarTextura?.();
      });
    }).catch(() => texturas.delete(chaveTex));
  }
  return null;
}

/**
 * Um SVG virado imagem não pode buscar nada de fora (regra do navegador), então a foto do boneco
 * entra dentro dele já como data URL.
 */
export const fotos = new Map<string, Promise<string>>();

export function fotoEmbutida(url: string): Promise<string> {
  if (url.startsWith("data:")) return Promise.resolve(url);
  if (!fotos.has(url)) {
    fotos.set(url, fetch(url).then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.blob();
    }).then((b) => new Promise<string>((ok, erro) => {
      const fr = new FileReader();
      fr.onload = () => ok(String(fr.result));
      fr.onerror = () => erro(fr.error);
      fr.readAsDataURL(b);
    })).catch((e) => { fotos.delete(url); throw e; }));
  }
  return fotos.get(url)!;
}

/** Mancha macia (sombra no chão). */
export const texSombra = (() => {
  let t: Texture | null = null;
  return () => {
    if (t) return t;
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const ctx = c.getContext("2d")!;
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(0,0,0,.75)"); g.addColorStop(0.55, "rgba(0,0,0,.4)"); g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
    t = Texture.from(c);
    return t;
  };
})();

/** Nuvem macia para a neblina (manchas brancas sobrepostas, bordas sumindo). */
export const texNuvem = (() => {
  let t: Texture | null = null;
  return () => {
    if (t) return t;
    const c = document.createElement("canvas");
    c.width = 256; c.height = 128;
    const ctx = c.getContext("2d")!;
    for (let i = 0; i < 46; i++) {
      const x = 40 + Math.random() * 176, y = 30 + Math.random() * 68, r = 18 + Math.random() * 34;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, "rgba(235,238,242,.22)"); g.addColorStop(1, "rgba(235,238,242,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    t = Texture.from(c);
    return t;
  };
})();
