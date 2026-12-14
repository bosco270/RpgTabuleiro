// =============================================================
//  Texturas dos fundos prontos, desenhadas na hora (sem baixar imagem).
//  Cada uma é um ladrilho de 256 px que emenda sem costura e cobre 4×4 casas.
//  Usa sempre a mesma semente: o mapa fica igual para todo mundo.
// =============================================================

const L = 256;
/** Casas que um ladrilho cobre (de lado). */
export const CASAS_POR_LADRILHO = 4;

function rng(semente: number) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Ruído suave que emenda nas bordas (grade periódica de `p` pontos). */
function ruido(p: number, r: () => number) {
  const g = Array.from({ length: p * p }, () => r());
  const v = (i: number, j: number) => g[((j + p) % p) * p + ((i + p) % p)];
  const s = (t: number) => t * t * (3 - 2 * t);
  return (x: number, y: number) => {
    const fx = (x / L) * p, fy = (y / L) * p;
    const i = Math.floor(fx), j = Math.floor(fy), tx = s(fx - i), ty = s(fy - j);
    const a = v(i, j) + (v(i + 1, j) - v(i, j)) * tx;
    const b = v(i, j + 1) + (v(i + 1, j + 1) - v(i, j + 1)) * tx;
    return a + (b - a) * ty;
  };
}

/** Soma de várias escalas de ruído (0..1). */
function fbm(r: () => number, escalas = [4, 8, 16, 32, 64]) {
  const camadas = escalas.map((p) => ruido(p, r));
  return (x: number, y: number) => {
    let soma = 0, peso = 0, w = 1;
    for (const c of camadas) { soma += c(x, y) * w; peso += w; w *= 0.55; }
    return soma / peso;
  };
}

type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mistura = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Pinta cada pixel a partir de uma função de cor. */
function pixels(ctx: CanvasRenderingContext2D, cor: (x: number, y: number) => RGB) {
  const img = ctx.createImageData(L, L);
  for (let y = 0; y < L; y++)
    for (let x = 0; x < L; x++) {
      const [r, g, b] = cor(x, y);
      const i = (y * L + x) * 4;
      img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
}

/** Desenha algo que pode passar da borda: repete do outro lado para emendar. */
function emendado(x: number, y: number, raio: number, desenhar: (x: number, y: number) => void) {
  for (const dx of [-L, 0, L])
    for (const dy of [-L, 0, L]) {
      const px = x + dx, py = y + dy;
      if (px + raio < 0 || py + raio < 0 || px - raio > L || py - raio > L) continue;
      desenhar(px, py);
    }
}

/** Grão fino por cima de tudo, para não parecer plástico. */
function grao(ctx: CanvasRenderingContext2D, r: () => number, forca: number) {
  const img = ctx.getImageData(0, 0, L, L);
  for (let i = 0; i < img.data.length; i += 4) {
    const d = (r() - 0.5) * forca;
    img.data[i] += d; img.data[i + 1] += d; img.data[i + 2] += d;
  }
  ctx.putImageData(img, 0, 0);
}

// ------------------------------------------------------------ cada fundo

function grama(ctx: CanvasRenderingContext2D, r: () => number, escuro: RGB, claro: RGB, laminas: [string, string, string], extras: (ctx: CanvasRenderingContext2D) => void) {
  const n = fbm(r), manchas = ruido(4, r);
  pixels(ctx, (x, y) => {
    const t = Math.min(1, Math.max(0, n(x, y) * 1.25 - 0.12 + (manchas(x, y) - 0.5) * 0.35));
    return mistura(escuro, claro, t);
  });
  // lâminas de grama: traços curtos, quase em pé
  ctx.lineCap = "round";
  for (let i = 0; i < 2600; i++) {
    const x = r() * L, y = r() * L, comp = 3 + r() * 6, ang = -Math.PI / 2 + (r() - 0.5) * 0.9;
    ctx.strokeStyle = laminas[Math.floor(r() * 3)];
    ctx.globalAlpha = 0.35 + r() * 0.4;
    ctx.lineWidth = 0.8 + r() * 0.7;
    emendado(x, y, comp, (px, py) => {
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(ang) * comp, py + Math.sin(ang) * comp); ctx.stroke();
    });
  }
  ctx.globalAlpha = 1;
  extras(ctx);
}

function campo(ctx: CanvasRenderingContext2D, r: () => number) {
  grama(ctx, r, hex("#3b5925"), hex("#6a8f40"), ["#2f4a1d", "#7aa34a", "#8fb85a"], (c) => {
    // flores e pedrinhas, poucas
    for (let i = 0; i < 16; i++) {
      const x = r() * L, y = r() * L, cor = ["#f4e27a", "#f2f0e6", "#d98fb7"][Math.floor(r() * 3)];
      emendado(x, y, 3, (px, py) => { c.fillStyle = cor; c.beginPath(); c.arc(px, py, 1.4 + r() * 0.8, 0, Math.PI * 2); c.fill(); });
    }
    for (let i = 0; i < 9; i++) {
      const x = r() * L, y = r() * L, rr = 1.5 + r() * 2.5;
      emendado(x, y, rr, (px, py) => {
        c.fillStyle = "#6d6a5e"; c.beginPath(); c.ellipse(px, py, rr, rr * 0.7, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = "rgba(255,255,255,.25)"; c.beginPath(); c.ellipse(px - rr * 0.3, py - rr * 0.3, rr * 0.4, rr * 0.25, 0, 0, Math.PI * 2); c.fill();
      });
    }
  });
  grao(ctx, r, 10);
}

function floresta(ctx: CanvasRenderingContext2D, r: () => number) {
  grama(ctx, r, hex("#1f3519"), hex("#3f6130"), ["#172a12", "#4d7a36", "#5f8a3e"], (c) => {
    // folhas caídas e gravetos
    for (let i = 0; i < 170; i++) {
      const x = r() * L, y = r() * L, a = r() * Math.PI, tam = 2 + r() * 2.5;
      const cor = ["#7a5a2a", "#9a6b2c", "#5c6b2a", "#8a3f22"][Math.floor(r() * 4)];
      c.globalAlpha = 0.55 + r() * 0.35;
      emendado(x, y, tam * 2, (px, py) => { c.fillStyle = cor; c.beginPath(); c.ellipse(px, py, tam * 1.6, tam * 0.8, a, 0, Math.PI * 2); c.fill(); });
    }
    c.globalAlpha = 0.7;
    c.strokeStyle = "#4a3520";
    for (let i = 0; i < 18; i++) {
      const x = r() * L, y = r() * L, a = r() * Math.PI, comp = 6 + r() * 10;
      c.lineWidth = 1 + r();
      emendado(x, y, comp, (px, py) => { c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(a) * comp, py + Math.sin(a) * comp); c.stroke(); });
    }
    c.globalAlpha = 1;
  });
  grao(ctx, r, 12);
}

function deserto(ctx: CanvasRenderingContext2D, r: () => number) {
  const n = fbm(r), torce = ruido(4, r);
  const escuro = hex("#c08a45"), claro = hex("#ecc985");
  pixels(ctx, (x, y) => {
    // dunas: ondas que emendam (períodos inteiros no ladrilho)
    const onda = Math.sin((2 * Math.PI * y) / L * 9 + Math.sin((2 * Math.PI * x) / L * 2) * 2.2 + torce(x, y) * 5);
    const t = Math.min(1, Math.max(0, n(x, y) * 1.1 - 0.05 + onda * 0.09 - (onda > 0.82 ? 0.12 : 0)));
    return mistura(escuro, claro, t);
  });
  for (let i = 0; i < 14; i++) {
    const x = r() * L, y = r() * L, rr = 1 + r() * 2;
    emendado(x, y, rr, (px, py) => { ctx.fillStyle = "rgba(120,80,40,.55)"; ctx.beginPath(); ctx.ellipse(px, py, rr, rr * 0.7, 0, 0, Math.PI * 2); ctx.fill(); });
  }
  grao(ctx, r, 14);
}

function neve(ctx: CanvasRenderingContext2D, r: () => number) {
  const n = fbm(r);
  const sombra = hex("#b4c6d6"), luz = hex("#f8fbff");
  pixels(ctx, (x, y) => mistura(sombra, luz, Math.min(1, Math.max(0, n(x, y) * 1.4 - 0.15))));
  // brilhinhos do gelo
  for (let i = 0; i < 90; i++) {
    const x = r() * L, y = r() * L;
    ctx.fillStyle = `rgba(255,255,255,${0.5 + r() * 0.5})`;
    emendado(x, y, 1, (px, py) => ctx.fillRect(px, py, 1, 1));
  }
  grao(ctx, r, 6);
}

function masmorra(ctx: CanvasRenderingContext2D, r: () => number) {
  const n = fbm(r, [8, 16, 32, 64]);
  ctx.fillStyle = "#1c1a17"; // rejunte
  ctx.fillRect(0, 0, L, L);
  // lajes: fileiras com a altura de uma casa, larguras variadas, emendando na horizontal
  const linha = L / CASAS_POR_LADRILHO;
  for (let fileira = 0; fileira < CASAS_POR_LADRILHO; fileira++) {
    const larguras: number[] = [];
    let soma = 0;
    while (soma < L - 40) { const w = 40 + Math.floor(r() * 3) * 20 + (r() < 0.3 ? 24 : 0); larguras.push(w); soma += w; }
    larguras[larguras.length - 1] += L - soma; // fecha a fileira certinho
    let x = fileira % 2 ? -18 : 0;
    for (const w of larguras) {
      const y = fileira * linha, tom = 70 + r() * 28;
      emendado(x + w / 2, y + linha / 2, Math.max(w, linha), (px, py) => {
        const ex = px - w / 2 + 2, ey = py - linha / 2 + 2, ew = w - 4, eh = linha - 4;
        ctx.fillStyle = `rgb(${tom},${tom - 4},${tom - 10})`;
        ctx.beginPath(); ctx.roundRect(ex, ey, ew, eh, 4); ctx.fill();
        // borda: luz em cima à esquerda, sombra embaixo à direita
        ctx.strokeStyle = "rgba(255,255,255,.10)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(ex + 3, ey + eh - 2); ctx.lineTo(ex + 3, ey + 3); ctx.lineTo(ex + ew - 2, ey + 3); ctx.stroke();
        ctx.strokeStyle = "rgba(0,0,0,.35)";
        ctx.beginPath(); ctx.moveTo(ex + ew - 2, ey + 3); ctx.lineTo(ex + ew - 2, ey + eh - 2); ctx.lineTo(ex + 3, ey + eh - 2); ctx.stroke();
      });
      x += w;
    }
  }
  // textura da pedra por cima (multiplica)
  const img = ctx.getImageData(0, 0, L, L);
  for (let y = 0; y < L; y++)
    for (let x = 0; x < L; x++) {
      const i = (y * L + x) * 4, f = 0.72 + n(x, y) * 0.5;
      img.data[i] *= f; img.data[i + 1] *= f; img.data[i + 2] *= f;
    }
  ctx.putImageData(img, 0, 0);
  // rachaduras e musgo no rejunte
  ctx.strokeStyle = "rgba(15,13,11,.7)"; ctx.lineWidth = 1;
  for (let i = 0; i < 12; i++) {
    let x = r() * L, y = r() * L;
    const pontos: [number, number][] = [[x, y]];
    for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 18; y += (r() - 0.5) * 18; pontos.push([x, y]); }
    emendado(pontos[0][0], pontos[0][1], 40, (px, py) => {
      const dx = px - pontos[0][0], dy = py - pontos[0][1];
      ctx.beginPath(); pontos.forEach(([a, b], k) => (k ? ctx.lineTo(a + dx, b + dy) : ctx.moveTo(a + dx, b + dy))); ctx.stroke();
    });
  }
  for (let i = 0; i < 26; i++) {
    const x = r() * L, y = Math.round((r() * CASAS_POR_LADRILHO)) * linha, rr = 2 + r() * 4;
    emendado(x, y, rr, (px, py) => { ctx.fillStyle = "rgba(70,95,45,.45)"; ctx.beginPath(); ctx.ellipse(px, py, rr * 1.6, rr * 0.7, 0, 0, Math.PI * 2); ctx.fill(); });
  }
  grao(ctx, r, 14);
}

function taverna(ctx: CanvasRenderingContext2D, r: () => number) {
  const tabua = L / (CASAS_POR_LADRILHO * 2); // duas tábuas por casa
  for (let fileira = 0; fileira < CASAS_POR_LADRILHO * 2; fileira++) {
    let x = Math.floor(r() * 80);
    const y = fileira * tabua;
    const inicio = x;
    while (x < inicio + L) {
      const w = 90 + Math.floor(r() * 110);
      const base = mistura(hex("#5c3a20"), hex("#8a5a32"), r());
      const fase = r() * 10, freq = 0.02 + r() * 0.02;
      emendado(x + w / 2, y + tabua / 2, w, (px, py) => {
        const ex = px - w / 2, ey = py - tabua / 2;
        ctx.save(); ctx.beginPath(); ctx.rect(ex, ey, w, tabua); ctx.clip();
        ctx.fillStyle = `rgb(${base.map(Math.round).join(",")})`; ctx.fillRect(ex, ey, w, tabua);
        // veios da madeira
        for (let k = 0; k < 7; k++) {
          ctx.strokeStyle = `rgba(40,22,10,${0.18 + (k % 3) * 0.06})`; ctx.lineWidth = 1;
          ctx.beginPath();
          for (let s = 0; s <= w; s += 4) {
            const yy = ey + 3 + k * (tabua - 6) / 6 + Math.sin(s * freq + fase + k) * 1.6;
            if (s === 0) ctx.moveTo(ex + s, yy); else ctx.lineTo(ex + s, yy);
          }
          ctx.stroke();
        }
        // nó na madeira, às vezes
        if (fase > 7) {
          const kx = ex + w * (0.3 + (fase - 7) * 0.15), ky = ey + tabua / 2;
          for (let a = 3; a >= 1; a--) { ctx.strokeStyle = "rgba(45,25,12,.5)"; ctx.beginPath(); ctx.ellipse(kx, ky, a * 2.4, a * 1.3, 0, 0, Math.PI * 2); ctx.stroke(); }
        }
        // juntas e pregos
        ctx.fillStyle = "rgba(20,10,4,.75)"; ctx.fillRect(ex, ey, 2, tabua); ctx.fillRect(ex, ey + tabua - 2, w, 2);
        ctx.fillStyle = "rgba(25,20,18,.8)";
        for (const nx of [ex + 5, ex + w - 6]) { ctx.beginPath(); ctx.arc(nx, ey + tabua / 2, 1.3, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
      });
      x += w;
    }
  }
  grao(ctx, r, 10);
}

const DESENHOS: Record<string, (ctx: CanvasRenderingContext2D, r: () => number) => void> = {
  campo, floresta, deserto, neve, masmorra, taverna,
};

const cache = new Map<string, string | null>();

/** Data URL da textura do fundo pronto (null se não der para desenhar aqui). */
export function texturaDoFundo(id: string): string | null {
  if (cache.has(id)) return cache.get(id)!;
  let url: string | null = null;
  try {
    const desenhar = DESENHOS[id];
    if (desenhar && typeof document !== "undefined") {
      const c = document.createElement("canvas");
      c.width = c.height = L;
      const ctx = c.getContext("2d");
      if (ctx) {
        desenhar(ctx, rng(0x5eed + id.length * 977 + id.charCodeAt(0)));
        url = c.toDataURL("image/jpeg", 0.9);
      }
    }
  } catch { url = null; }
  cache.set(id, url);
  return url;
}
