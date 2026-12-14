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
  const { cv, px, w, h, tinhaTransparencia, fundo } = await limpar(arquivo, tirarFundo, tolerancia, 768);
  const caixa = recorte(px, w, 0, w - 1, h);
  if (!caixa) throw new Error("A imagem ficou vazia. Diminua a tolerância ou desligue \"tirar fundo\".");
  const blob = await encaixar(cv, caixa, escalaQueCabe(caixa));
  return { blob, url: URL.createObjectURL(blob), tinhaTransparencia, fundo };
}

/** Lado do quadrado da imagem de item (arma, poção...). */
export const LADO_ITEM = 256;

/** Imagem de item: tira o fundo, recorta e centraliza num quadrado (sem esticar). */
export async function converterItem(arquivo: File, tirarFundo: boolean, tolerancia = 32): Promise<Conversao> {
  const { cv, px, w, h, tinhaTransparencia, fundo } = await limpar(arquivo, tirarFundo, tolerancia, 768);
  const c = recorte(px, w, 0, w - 1, h);
  if (!c) throw new Error("A imagem ficou vazia. Diminua a tolerância ou desligue \"tirar fundo\".");
  const cw = c.x1 - c.x0 + 1, ch = c.y1 - c.y0 + 1;
  const k = Math.min((LADO_ITEM - 16) / cw, (LADO_ITEM - 16) / ch);
  const out = document.createElement("canvas");
  out.width = out.height = LADO_ITEM;
  const o = out.getContext("2d")!;
  o.imageSmoothingQuality = "high";
  o.drawImage(cv, c.x0, c.y0, cw, ch, (LADO_ITEM - cw * k) / 2, (LADO_ITEM - ch * k) / 2, cw * k, ch * k);
  const blob = await new Promise<Blob>((ok, erro) => out.toBlob((b) => (b ? ok(b) : erro(new Error("Falha ao converter."))), "image/png"));
  return { blob, url: URL.createObjectURL(blob), tinhaTransparencia, fundo };
}

export interface Poses {
  idle: Conversao; golpe: Conversao; cast: Conversao;
  /** Pose "caído" (null = a imagem só tinha 3 poses, no formato antigo). */
  caido: Conversao | null;
  /** Quantas figuras separadas achou (4 = tudo certo; 3 = formato antigo; 0 = cortou em partes iguais). */
  achou: number;
}

/**
 * Uma imagem com as poses lado a lado (parado, golpe, conjurando e caído) vira 4 bonequinhos.
 * Separa pelas faixas vazias de fundo entre elas; as poses em pé ficam na mesma escala e com os pés na mesma
 * linha, para o boneco não "pular" de tamanho quando troca de pose. Imagens antigas, com 3 poses, também servem.
 */
export async function converterPoses(arquivo: File, tirarFundo: boolean, tolerancia = 32): Promise<Poses> {
  const { cv, px, w, h, tinhaTransparencia, fundo } = await limpar(arquivo, tirarFundo, tolerancia, 2048);
  // colunas com alguma coisa desenhada
  const cheia = new Uint8Array(w);
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) if (px[(y * w + x) * 4 + 3] > 24) { cheia[x] = 1; break; }
  let blocos: [number, number][] = [];
  for (let x = 0; x < w; x++) {
    if (!cheia[x]) continue;
    const ini = x;
    while (x + 1 < w && cheia[x + 1]) x++;
    blocos.push([ini, x]);
  }
  blocos = blocos.filter(([a, b]) => b - a >= w * 0.012); // farelos do fundo
  // pedaços demais (espada solta, faísca): junta os vizinhos com o menor vão até sobrarem 4
  while (blocos.length > 4) {
    let i = 0;
    for (let j = 1; j < blocos.length - 1; j++) if (blocos[j + 1][0] - blocos[j][1] < blocos[i + 1][0] - blocos[i][1]) i = j;
    blocos.splice(i, 2, [blocos[i][0], blocos[i + 1][1]]);
  }
  const achou = blocos.length === 4 || blocos.length === 3 ? blocos.length : 0;
  // não deu para separar: corta em quatro partes iguais
  if (!achou) blocos = [0, 1, 2, 3].map((i) => [Math.round((w * i) / 4), Math.round((w * (i + 1)) / 4) - 1]);
  let caixas = blocos.map(([a, b]) => recorte(px, w, a, b, h));
  if (caixas.some((c) => !c)) throw new Error("Alguma pose ficou vazia. Diminua a tolerância ou confira se as poses estão lado a lado.");
  // a pose caída é a mais deitada (mais larga que alta); ela vai para o fim
  let caidaIdx = -1;
  if (caixas.length === 4) {
    const deitada = (c: Caixa) => (c.x1 - c.x0 + 1) / (c.y1 - c.y0 + 1);
    caidaIdx = 3;
    for (let i = 0; i < 4; i++) if (deitada(caixas[i]!) > deitada(caixas[caidaIdx]!) && deitada(caixas[i]!) > 1) caidaIdx = i;
    if (caidaIdx !== 3) caixas = [...caixas.filter((_, i) => i !== caidaIdx), caixas[caidaIdx]];
  }
  const empe = caixas.slice(0, 3) as Caixa[];
  const k = Math.min(...empe.map(escalaQueCabe));
  const blobs = await Promise.all(empe.map((c) => encaixar(cv, c, k)));
  const caida = caixas.length === 4 ? await encaixar(cv, caixas[3]!, Math.min(k, escalaQueCabe(caixas[3]!))) : null;
  const conv = (blob: Blob): Conversao => ({ blob, url: URL.createObjectURL(blob), tinhaTransparencia, fundo });
  return { idle: conv(blobs[0]), golpe: conv(blobs[1]), cast: conv(blobs[2]), caido: caida ? conv(caida) : null, achou };
}

type Caixa = { x0: number; y0: number; x1: number; y1: number };

function recorte(px: Uint8ClampedArray, w: number, xa: number, xb: number, h: number): Caixa | null {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = xa; x <= xb; x++)
      if (px[(y * w + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : { x0, y0, x1, y1 };
}

const escalaQueCabe = (c: Caixa) => Math.min((LARGURA - 8) / (c.x1 - c.x0 + 1), (ALTURA - 6) / (c.y1 - c.y0 + 1));

/** Põe o recorte no quadro 256×320, centralizado e com os pés embaixo. */
async function encaixar(cv: HTMLCanvasElement, c: Caixa, k: number): Promise<Blob> {
  const out = document.createElement("canvas");
  out.width = LARGURA; out.height = ALTURA;
  const o = out.getContext("2d")!;
  const cw = c.x1 - c.x0 + 1, ch = c.y1 - c.y0 + 1;
  const dw = cw * k, dh = ch * k;
  o.imageSmoothingQuality = "high";
  o.drawImage(cv, c.x0, c.y0, cw, ch, (LARGURA - dw) / 2, ALTURA - 2 - dh, dw, dh);
  return new Promise((ok, erro) => out.toBlob((b) => (b ? ok(b) : erro(new Error("Falha ao converter."))), "image/png"));
}

/** Abre a imagem, reduz se for enorme e apaga o fundo liso ligado às bordas. */
async function limpar(arquivo: File, tirarFundo: boolean, tolerancia: number, maximo: number) {
  const img = await carregar(arquivo);
  const escala = Math.min(1, maximo / Math.max(img.width, img.height));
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

  return { cv, px, w, h, tinhaTransparencia, fundo: hex(Math.round(fr), Math.round(fg), Math.round(fb)) };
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

/** Texto para gerar a imagem de um item no mesmo estilo de todos (vira um "card" de coleção). */
export function promptItem(item?: { nome?: string; tipo?: string; descricao?: string; raridade?: string }) {
  const sobre = item?.nome
    ? `${item.nome}${item.tipo ? ` (${item.tipo}${item.raridade ? `, ${item.raridade}` : ""})` : ""}. ${item.descricao ?? ""}`.trim()
    : "[descreva aqui: o que é, material, cores e algum detalhe marcante]";
  return `Crie a imagem de UM item de RPG de fantasia, no estilo de ilustração de item de jogo pintada à mão.

Configurações da imagem (siga à risca):
- Formato quadrado, 1024 x 1024 pixels, PNG.
- Fundo inteiro de uma cor só, chapada: verde puro #00FF00. Sem degradê, sem textura, sem cenário, sem mesa, sem sombra projetada, sem moldura e sem texto.
- Um único objeto, inteiro, centralizado, ocupando uns 80% da imagem, visto de três quartos (levemente de cima e de lado). Nada cortado nas bordas.
- Sem mão segurando, sem personagem, sem outros objetos em volta.
- Contorno nítido entre o objeto e o fundo, sem brilho, fumaça ou partículas soltas em volta (um brilho mágico leve só em cima do próprio objeto pode).
- Iluminação suave vindo de cima e da esquerda, cores ricas, materiais bem definidos (metal, couro, madeira, vidro).
- Não use a cor verde #00FF00 no objeto. Se ele precisar de muito verde, use fundo magenta puro #FF00FF no lugar.

Item: ${sobre}`;
}

/** Texto para pedir as 3 poses numa imagem só (parado, golpe, conjurando). */
export function promptPoses(personagem?: { nome?: string; classe?: string; historia?: string }) {
  const sobre = personagem?.nome
    ? `${personagem.nome}, ${personagem.classe ?? "aventureiro"}. ${personagem.historia ?? ""}`.trim()
    : "[descreva aqui: raça, classe, roupa, arma, cores e algum detalhe marcante]";
  return `Crie UMA imagem com o MESMO personagem de RPG de fantasia desenhado 4 vezes, lado a lado, no estilo de uma miniatura de jogo de tabuleiro pintada à mão.

Configurações da imagem (siga à risca):
- Formato horizontal, tamanho 2048 x 640 pixels (quatro quadros de 512 x 640 encostados), PNG.
- Fundo inteiro de uma cor só, chapada: verde puro #00FF00. Sem degradê, sem cenário, sem chão, sem sombra projetada, sem base, sem moldura, sem linhas separando e sem texto.
- As quatro figuras bem separadas, com um vão largo de fundo verde entre elas. Nada de uma encostando na outra.
- O mesmo personagem nas quatro: mesma roupa, mesmas cores, mesmo tamanho, mesma arma. Corpo inteiro, visto de frente e levemente de cima (uns 15 graus). Nas três primeiras, os pés na mesma altura.
- Da esquerda para a direita:
  1. Parado, em pé, relaxado, segurando a arma.
  2. Golpeando: no meio de um ataque com a arma, inclinado para a frente.
  3. Conjurando: braço erguido ou mão à frente lançando uma magia, com um leve brilho só na mão.
  4. Caído: deitado de lado no chão, desacordado, olhos fechados, a arma largada ao lado do corpo. Sem sangue.
- Contorno nítido entre o personagem e o fundo, sem fumaça ou partículas soltas no fundo.
- Não use a cor verde #00FF00 no personagem. Se ele precisar de muito verde, use fundo magenta puro #FF00FF no lugar.

Personagem: ${sobre}`;
}
