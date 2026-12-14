// Mesmas contas do server/Dominio/Grade.cs, para a prévia na tela.
// Quem decide de verdade é o servidor; isto aqui só desenha.
import type { Mapa, Pos, Skill } from "../tipos";

export const chave = (x: number, y: number) => `${x},${y}`;

export function distancia(a: Pos, b: Pos) {
  const dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y);
  return Math.max(dx, dy) + Math.floor(Math.min(dx, dy) / 2);
}

export function dentro(m: Mapa, x: number, y: number) {
  return x >= 0 && y >= 0 && x < m.largura && y < m.altura;
}

// ---------------------- corpos maiores que uma casa (igual ao Grade.cs) ----------------------
/** Tamanho do corpo em casas de lado (1 a 4). */
export const tamanhoDe = (p: { tamanho?: number }) => Math.min(4, Math.max(1, p.tamanho ?? 1));
/** As casas de um corpo t×t com a ponta (cima, esquerda) em a. */
export function corpo(a: Pos, t: number): Pos[] {
  const r: Pos[] = [];
  for (let dx = 0; dx < t; dx++) for (let dy = 0; dy < t; dy++) r.push({ x: a.x + dx, y: a.y + dy });
  return r;
}
/** Distância entre dois corpos: da casa mais perto de um até a do outro. */
export function distanciaCorpos(a: Pos, ta: number, b: Pos, tb: number) {
  const dx = Math.max(0, a.x - (b.x + tb - 1), b.x - (a.x + ta - 1));
  const dy = Math.max(0, a.y - (b.y + tb - 1), b.y - (a.y + ta - 1));
  return Math.max(dx, dy) + Math.floor(Math.min(dx, dy) / 2);
}
/** A casa do corpo mais perto de um ponto (de onde sai o golpe ou a magia). */
export const maisPerto = (a: Pos, ta: number, alvo: Pos): Pos =>
  ({ x: Math.min(a.x + ta - 1, Math.max(a.x, alvo.x)), y: Math.min(a.y + ta - 1, Math.max(a.y, alvo.y)) });
/** Melhor par de casas entre dois corpos: o mais perto com linha de visão. */
export function melhorPar(m: Mapa, a: Pos, ta: number, b: Pos, tb: number) {
  type Par = { de: Pos; ate: Pos; dist: number; visao: boolean };
  let semVisao: Par | null = null;
  let comVisao: Par | null = null;
  for (const x of corpo(a, ta))
    for (const y of corpo(b, tb)) {
      const d = distancia(x, y);
      if (!semVisao || d < semVisao.dist) semVisao = { de: x, ate: y, dist: d, visao: false };
      if ((!comVisao || d < comVisao.dist) && linhaDeVisao(m, x, y)) comVisao = { de: x, ate: y, dist: d, visao: true };
    }
  return comVisao ?? semVisao!;
}

// O que cada objeto bloqueia (igual a ObjetosMapa em server/Dominio/Modelos.cs).
const PASSA = new Set(["arbusto"]);                       // dá para andar
const VE = new Set(["barril", "cerca", "buraco", "agua"]); // dá para ver/mirar por cima

/** Casas onde ninguém anda. */
export function obstaculos(m: Mapa) {
  return new Set(m.obstaculos.filter((o) => !PASSA.has(o.tipo ?? "pedra")).map((o) => chave(o.x, o.y)));
}
/** Casas que tapam a visão. */
export function tapaVisao(m: Mapa) {
  return new Set(m.obstaculos.filter((o) => !VE.has(o.tipo ?? "pedra")).map((o) => chave(o.x, o.y)));
}
/** Sólidos: bloqueiam passo e visão (áreas de skill não entram). */
export function solidos(m: Mapa) {
  return new Set(m.obstaculos.filter((o) => !PASSA.has(o.tipo ?? "pedra") && !VE.has(o.tipo ?? "pedra")).map((o) => chave(o.x, o.y)));
}

/** Uma das 8 direções (reto ou diagonal) mais perto da mira. */
export function direcao8(origem: Pos, alvo: Pos) {
  const passo = Math.round(Math.atan2(alvo.y - origem.y, alvo.x - origem.x) / (Math.PI / 4)) * (Math.PI / 4);
  return { dx: Math.round(Math.cos(passo)), dy: Math.round(Math.sin(passo)) };
}

/** Superfícies que são terreno difícil (cada casa custa o dobro). */
export const TERRENO_DIFICIL = new Set(["lama"]);

/** Custo mínimo para chegar em cada casa (diagonal alternada, sem cortar quina). */
export function alcancaveis(m: Mapa, origem: Pos, inimigos: Set<string>, ocupadas: Set<string>, custoMax: number, tam = 1) {
  return buscaCaminhos(m, origem, inimigos, ocupadas, custoMax, tam).custos;
}

/**
 * As casas por onde ele passa até o destino (origem e destino inclusive), pelo caminho mais barato.
 * Null se não dá para chegar. É só para desenhar a prévia: quem decide o movimento é o servidor.
 */
export function caminhoAte(m: Mapa, origem: Pos, destino: Pos, inimigos: Set<string>, ocupadas: Set<string>, custoMax: number, tam = 1): Pos[] | null {
  const { dist, pai } = buscaCaminhos(m, origem, inimigos, ocupadas, custoMax, tam);
  let melhor: string | null = null, custo = Infinity;
  for (const p of [0, 1]) {
    const k = `${destino.x},${destino.y},${p}`;
    const c = dist.get(k);
    if (c !== undefined && c < custo) { custo = c; melhor = k; }
  }
  if (!melhor) return null;
  const r: Pos[] = [];
  for (let k: string | undefined = melhor; k; k = pai.get(k)) {
    const [x, y] = k.split(",").map(Number);
    r.push({ x, y });
    if (r.length > 200) break;
  }
  return r.reverse();
}

function buscaCaminhos(m: Mapa, origem: Pos, inimigos: Set<string>, ocupadas: Set<string>, custoMax: number, tam: number) {
  const bloq = obstaculos(m);
  // corpo grande: a ponta só passa onde o corpo inteiro cabe
  const obst = (x: number, y: number) => tam === 1 ? !dentro(m, x, y) || bloq.has(chave(x, y))
    : corpo({ x, y }, tam).some((c) => !dentro(m, c.x, c.y) || bloq.has(chave(c.x, c.y)));
  const inim = (x: number, y: number) => tam === 1 ? inimigos.has(chave(x, y)) : corpo({ x, y }, tam).some((c) => inimigos.has(chave(c.x, c.y)));
  // terreno difícil (lama): entrar custa o dobro — espelha o servidor
  const dificeis = new Set((m.superficies ?? []).filter((s) => TERRENO_DIFICIL.has(s.tipo)).map((s) => chave(s.x, s.y)));
  const dificil = (x: number, y: number) => dificeis.size > 0 && corpo({ x, y }, tam).some((c) => dificeis.has(chave(c.x, c.y)));
  const dist = new Map<string, number>();
  const pai = new Map<string, string>();
  const fila: [number, number, number, number][] = [[0, origem.x, origem.y, 0]];
  dist.set(`${origem.x},${origem.y},0`, 0);
  while (fila.length) {
    fila.sort((a, b) => a[0] - b[0]);
    const [d, x, y, p] = fila.shift()!;
    if ((dist.get(`${x},${y},${p}`) ?? Infinity) < d) continue;
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
        if (obst(nx, ny) || inim(nx, ny)) continue;
        const diag = dx !== 0 && dy !== 0;
        if (diag && (tam === 1 ? bloq.has(chave(x + dx, y)) || bloq.has(chave(x, y + dy)) : obst(x + dx, y) || obst(x, y + dy))) continue;
        const nd = d + (diag ? (p === 0 ? 1 : 2) : 1) * (dificil(nx, ny) ? 2 : 1);
        if (nd > custoMax) continue;
        const np = diag ? 1 - p : p;
        const k = `${nx},${ny},${np}`;
        if (nd < (dist.get(k) ?? Infinity)) { dist.set(k, nd); pai.set(k, `${x},${y},${p}`); fila.push([nd, nx, ny, np]); }
      }
  }
  const r = new Map<string, number>();
  for (const [k, c] of dist) {
    const [x, y] = k.split(",").map(Number);
    const ck = chave(x, y);
    if (corpo({ x, y }, tam).some((c) => ocupadas.has(chave(c.x, c.y)))) continue;
    if (c < (r.get(ck) ?? Infinity)) r.set(ck, c);
  }
  return { custos: r, dist, pai };
}

export function reta(a: Pos, b: Pos): Pos[] {
  const r: Pos[] = [];
  let x0 = a.x, y0 = a.y;
  const x1 = b.x, y1 = b.y;
  const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
  const dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    r.push({ x: x0, y: y0 });
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
  return r;
}

export function linhaDeVisao(m: Mapa, a: Pos, b: Pos) {
  const bloq = tapaVisao(m);
  const r = reta(a, b);
  for (let i = 1; i < r.length - 1; i++) if (bloq.has(chave(r[i].x, r[i].y))) return false;
  return true;
}

type FormaSkill = Pick<Skill, "formato" | "alcance" | "tamanhoArea"> & { hitbox?: Pos[] };

/** Para onde a mira aponta: 0 cima, 1 direita, 2 baixo, 3 esquerda (igual ao Grade.Direcao4). */
export function direcao4(origem: Pos, alvo: Pos) {
  const dx = alvo.x - origem.x, dy = alvo.y - origem.y;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 1 : 3;
  return dy > 0 ? 2 : 0;
}

/** Gira uma casa desenhada "olhando para cima" (passos de 90°). */
export function girar(x: number, y: number, d: number): [number, number] {
  return d === 1 ? [-y, x] : d === 2 ? [-x, -y] : d === 3 ? [y, -x] : [x, y];
}

export function area(m: Mapa, s: FormaSkill, origem: Pos, alvo: Pos): Pos[] {
  const bloq = solidos(m);
  const livre = (x: number, y: number) => dentro(m, x, y) && !bloq.has(chave(x, y));
  const r: Pos[] = [];
  if (s.formato === "Alvo") return [alvo];
  if (s.formato === "Livre") {
    if (origem.x === alvo.x && origem.y === alvo.y) return r;
    const d = direcao4(origem, alvo);
    for (const o of s.hitbox ?? []) {
      const [dx, dy] = girar(o.x, o.y, d);
      const c = { x: origem.x + dx, y: origem.y + dy };
      if ((dx === 0 && dy === 0) || !livre(c.x, c.y) || !linhaDeVisao(m, origem, c)) continue;
      if (!r.some((q) => q.x === c.x && q.y === c.y)) r.push(c);
    }
    return r;
  }

  if (s.formato === "Raio") {
    const raio = Math.max(0, s.tamanhoArea);
    for (let x = alvo.x - raio; x <= alvo.x + raio; x++)
      for (let y = alvo.y - raio; y <= alvo.y + raio; y++)
        if (livre(x, y) && distancia(alvo, { x, y }) <= raio && linhaDeVisao(m, alvo, { x, y })) r.push({ x, y });
    return r;
  }

  const dx = alvo.x - origem.x, dy = alvo.y - origem.y;
  if (!dx && !dy) return r;

  if (s.formato === "Linha") {
    // sempre reta: frente, lado ou diagonal, nunca entorta
    const comp = Math.max(1, s.alcance);
    const d = direcao8(origem, alvo);
    const visao = tapaVisao(m);
    for (let i = 1; ; i++) {
      const c = { x: origem.x + d.dx * i, y: origem.y + d.dy * i };
      if (!livre(c.x, c.y) || distancia(origem, c) > comp) break;
      if (d.dx && d.dy && bloq.has(chave(c.x - d.dx, c.y)) && bloq.has(chave(c.x, c.y - d.dy))) break;
      r.push(c);
      if (visao.has(chave(c.x, c.y))) break;
    }
    return r;
  }

  // Cone
  const ang = Math.atan2(dy, dx);
  const tam = Math.max(1, s.tamanhoArea);
  for (let x = origem.x - tam; x <= origem.x + tam; x++)
    for (let y = origem.y - tam; y <= origem.y + tam; y++) {
      if ((x === origem.x && y === origem.y) || !livre(x, y)) continue;
      if (distancia(origem, { x, y }) > tam) continue;
      const a = Math.atan2(y - origem.y, x - origem.x) - ang;
      const diff = Math.abs(a - 2 * Math.PI * Math.round(a / (2 * Math.PI)));
      if (diff <= Math.PI / 4 + 1e-9 && linhaDeVisao(m, origem, { x, y })) r.push({ x, y });
    }
  return r;
}

/** null = pode mirar aqui; texto = motivo de não poder. */
export function validarMira(m: Mapa, s: FormaSkill, origem: Pos, alvo: Pos): string | null {
  if (!dentro(m, alvo.x, alvo.y)) return "Fora do tabuleiro.";
  if (s.formato === "Linha" || s.formato === "Cone" || s.formato === "Livre") return origem.x === alvo.x && origem.y === alvo.y ? "Escolha uma direção." : null;
  const d = distancia(origem, alvo);
  if (d > s.alcance) return `Fora de alcance (${d}/${s.alcance} casas).`;
  if (!linhaDeVisao(m, origem, alvo)) return "Algo bloqueia a visão.";
  return null;
}
