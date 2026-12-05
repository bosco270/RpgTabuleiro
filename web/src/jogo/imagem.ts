// =============================================================
//  Conversão da imagem do bonequinho, feita no navegador:
//   1. tira o fundo liso (a cor das bordas), se a imagem não
//      já vier transparente;
//   2. recorta o que sobrou;
//   3. encaixa num quadro padrão 256×320, com os pés embaixo.
//  Assim qualquer imagem gerada por IA vira uma miniatura que
//  fica em pé direitinho na base do tabuleiro.
// =============================================================

export const LARGURA = 256, ALTURA = 320;

export interface Conversao {
  blob: Blob;
  url: string;          // para a prévia
  tinhaTransparencia: boolean;
  fundo: string;        // cor detectada (hex)
}

function carregar(arquivo: File): Promise<HTMLImageElement> {
  return new Promise((ok, erro) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => erro(new Error("Não consegui abrir essa imagem. Use PNG, JPG ou WEBP."));
    img.src = URL.createObjectURL(arquivo);
  });
}

const hex = (r: number, g: number, b: number) => "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");

/**
 * @param tolerancia 0–100: quanto uma cor pode se afastar do fundo e ainda ser apagada.
 * @param tirarFundo false = mantém a imagem como veio (só recorta e encaixa).
 */
export async function converter(arquivo: File, tirarFundo: boolean, tolerancia = 32): Promise<Conversao> {
  const img = await carregar(arquivo);
  const escala = Math.min(1, 768 / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * escala)), h = Math.max(1, Math.round(img.height * escala));
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const c = cv.getContext("2d", { willReadFrequently: true })!;
  c.drawImage(img, 0, 0, w, h);
  URL.revokeObjectURL(img.src);
  const dados = c.getImageData(0, 0, w, h);
  const px = dados.data;

  // a imagem já tem transparência nas bordas?
  let transp = 0, borda = 0;
  const bordas: number[] = [];
  for (let x = 0; x < w; x++) { bordas.push(x, (h - 1) * w + x); }
  for (let y = 0; y < h; y++) { bordas.push(y * w, y * w + w - 1); }
  for (const i of bordas) { borda++; if (px[i * 4 + 3] < 200) transp++; }
  const tinhaTransparencia = transp / borda > 0.3;

  // cor do fundo = a mais comum nas bordas (agrupada de 16 em 16)
  const contagem = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (const i of bordas) {
    const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2];
    const k = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const e = contagem.get(k) ?? { n: 0, r: 0, g: 0, b: 0 };
    e.n++; e.r += r; e.g += g; e.b += b;
    contagem.set(k, e);
  }
  const top = [...contagem.values()].sort((a, b) => b.n - a.n)[0];
  const fr = top.r / top.n, fg = top.g / top.n, fb = top.b / top.n;

  if (tirarFundo && !tinhaTransparencia) {
    // "balde de tinta" a partir das bordas: apaga só o fundo ligado à borda,
    // então uma roupa da mesma cor no meio do personagem não some.
    const limite = (tolerancia / 100) * 441; // 441 = distância máxima no RGB
    const dist = (i: number) => Math.hypot(px[i * 4] - fr, px[i * 4 + 1] - fg, px[i * 4 + 2] - fb);
    const visto = new Uint8Array(w * h);
    const fila: number[] = [];
    for (const i of bordas) if (!visto[i] && dist(i) <= limite) { visto[i] = 1; fila.push(i); }
    while (fila.length) {
      const i = fila.pop()!;
      px[i * 4 + 3] = 0;
      const x = i % w, y = (i / w) | 0;
      const viz = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1];
      for (const v of viz) if (v >= 0 && !visto[v] && dist(v) <= limite) { visto[v] = 1; fila.push(v); }
    }
    // suaviza a borda do recorte: quem encosta no fundo e é parecido fica meio transparente
    for (let i = 0; i < w * h; i++) {
      if (px[i * 4 + 3] === 0) continue;
      const x = i % w, y = (i / w) | 0;
      const encosta = (x > 0 && px[(i - 1) * 4 + 3] === 0) || (x < w - 1 && px[(i + 1) * 4 + 3] === 0) ||
        (y > 0 && px[(i - w) * 4 + 3] === 0) || (y < h - 1 && px[(i + w) * 4 + 3] === 0);
      if (encosta) {
        const d = dist(i);
        if (d < limite * 2) px[i * 4 + 3] = Math.round(255 * Math.min(1, (d - limite) / limite + 0.35));
      }
    }
    c.putImageData(dados, 0, 0);
  }

  // recorta o que não é transparente
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (px[(y * w + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) throw new Error("A imagem ficou vazia. Diminua a tolerância ou desligue \"tirar fundo\".");

  // encaixa em 256×320 com os pés no chão
  const out = document.createElement("canvas");
  out.width = LARGURA; out.height = ALTURA;
  const o = out.getContext("2d")!;
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
  const k = Math.min((LARGURA - 8) / cw, (ALTURA - 6) / ch);
  const dw = cw * k, dh = ch * k;
  o.imageSmoothingQuality = "high";
  o.drawImage(cv, x0, y0, cw, ch, (LARGURA - dw) / 2, ALTURA - 2 - dh, dw, dh);

  const blob: Blob = await new Promise((ok, erro) => out.toBlob((b) => (b ? ok(b) : erro(new Error("Falha ao converter."))), "image/png"));
  return { blob, url: URL.createObjectURL(blob), tinhaTransparencia, fundo: hex(Math.round(fr), Math.round(fg), Math.round(fb)) };
}

// ------------------------------------------------------------ prompt

/** Texto para colar numa IA de imagem (ChatGPT, Gemini, Copilot...). */
export function promptBonequinho(personagem?: { nome?: string; classe?: string; historia?: string }) {
  const sobre = personagem?.nome
    ? `${personagem.nome}, ${personagem.classe ?? "aventureiro"}. ${personagem.historia ?? ""}`.trim()
    : "[descreva aqui: raça, classe, roupa, arma, cores e algum detalhe marcante]";
  return `Crie a imagem de UM personagem de RPG de fantasia no estilo de uma miniatura de jogo de tabuleiro pintada à mão.

Configurações da imagem (siga à risca):
- Formato vertical, proporção 4:5, tamanho 1024 x 1280 pixels, PNG.
- Fundo inteiro de uma cor só, chapada: verde puro #00FF00. Sem degradê, sem textura, sem cenário, sem chão, sem sombra projetada, sem base ou pedestal, sem moldura e sem texto.
- Um único personagem, corpo inteiro, de pé, de frente e visto levemente de cima (uns 15 graus).
- O personagem centralizado, ocupando cerca de 85% da altura: a cabeça (e chapéu ou arma erguida) a uns 5% da borda de cima e os pés a uns 3% da borda de baixo. Nada cortado nas bordas.
- Contorno nítido e bem definido entre o personagem e o fundo, sem brilho, fumaça ou partículas em volta.
- Iluminação suave vindo de cima e da esquerda, cores vivas, aparência de miniatura pintada.
- Não use a cor verde #00FF00 no personagem. Se ele precisar de muito verde, use fundo magenta puro #FF00FF no lugar.

Personagem: ${sobre}`;
}
