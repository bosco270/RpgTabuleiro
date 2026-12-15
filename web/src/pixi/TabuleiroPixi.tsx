import { desgirarPos, girarPos, type Giro } from "../jogo/girar";
import { HEROIS, corDoLado, ladoDe, usaLados } from "../jogo/lados";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { RadialBlurFilter } from "pixi-filters/radial-blur";
import { Application, ColorMatrixFilter, Container, Graphics, Matrix, Sprite, Text, Texture } from "pixi.js";
import type { ObjetoMapa, Personagem, Pos } from "../tipos";
import { densidadeNevoa, type Props, useAnguloGiro, useMiolo } from "../componentes/Tabuleiro";
import { Miniatura } from "../componentes/Miniatura";
import { conteudoEmPe, DefsCenario, OBJETOS_NO_CHAO, vizinhos } from "../componentes/Cenario";
import { chave, tamanhoDe } from "../jogo/grade";
import { fundoCss, fundoProprio } from "../jogo/fundos";

// =============================================================
//  Tabuleiro em PixiJS (em teste, ligado em Ajustes).
//  O chão continua sendo o desenho de sempre (fundo, grade, superfícies,
//  névoa, prévias), só que posto no lugar pela câmera. Tudo que fica em pé
//  (bonecos, árvores, muros, saquinhos) é desenhado pelo Pixi, ordenado
//  pela profundidade. A câmera dá zoom (roda do mouse), arrasta (segurar e
//  puxar) e gira suave.
// =============================================================

/** Pixels de uma casa no "mundo" (antes do zoom). */
const T = 64;
/** Achatamento da vista inclinada (o mesmo do tabuleiro de sempre). */
const K = 0.56;
const R2 = Math.SQRT2;
const ZOOM_MIN = 0.6, ZOOM_MAX = 3.5;
/** Resolução das texturas feitas a partir de SVG (2× para continuar nítido com zoom). */
const RES = 2.5;

type Camera = { zoom: number; panX: number; panY: number };
type Retangulo = { id: number; x: number; y: number; w: number; h: number; z: number; casa: Pos };

// ---------------------------------------------------------------- texturas a partir dos desenhos SVG do jogo
const texturas = new Map<string, Texture | "carregando">();
let avisarTextura: (() => void) | null = null;

function texturaSvg(chaveTex: string, fazerSvg: () => string | Promise<string>): Texture | null {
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
const fotos = new Map<string, Promise<string>>();
function fotoEmbutida(url: string): Promise<string> {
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

async function svgBoneco(p: Personagem, cor: string, ativo: boolean, selecionado: boolean, imagemUrl: string | null | undefined, caido: boolean) {
  // sem conseguir a foto, cai no bonequinho desenhado (melhor que sumir)
  const imagem = imagemUrl ? await fotoEmbutida(imagemUrl).catch(() => null) : null;
  return renderToStaticMarkup(
    <svg xmlns="http://www.w3.org/2000/svg" width={100 * RES} height={120 * RES} viewBox="0 0 100 120" overflow="visible">
      <Miniatura classe={p.classe} cor={cor} id={`px${p.id}`} ativo={ativo} selecionado={selecionado} imagem={imagem} caido={caido} />
    </svg>);
}

/** Caixa do desenho em pé: o (0,0) é o centro da casa no chão. */
const S_OBJ = T, HW = (T * R2) / 2, HH = HW * K;
const OBJ_X0 = -HW - T * 0.15, OBJ_Y0 = -T * 1.8, OBJ_W = 2 * (HW + T * 0.15), OBJ_H = T * 1.8 + HH + T * 0.15;
function svgObjeto(o: ObjetoMapa, viz: ReturnType<typeof vizinhos>) {
  return renderToStaticMarkup(
    <svg xmlns="http://www.w3.org/2000/svg" width={OBJ_W * RES} height={OBJ_H * RES} viewBox={`${OBJ_X0} ${OBJ_Y0} ${OBJ_W} ${OBJ_H}`}>
      <DefsCenario />
      {conteudoEmPe(o.tipo ?? "pedra", viz, S_OBJ, HW, HH)}
    </svg>);
}

const SVG_SAQUE = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="110" viewBox="0 0 40 44"><ellipse cx="20" cy="41" rx="14" ry="3" fill="rgba(0,0,0,.35)"/><path d="M8 38 C3 30 6 18 15 14 L25 14 C34 18 37 30 32 38 Z" fill="#9a6a34" stroke="#3e2712" stroke-width="2"/><path d="M14 14 C12 9 15 6 20 8 C25 6 28 9 26 14 Z" fill="#b07c3f" stroke="#3e2712" stroke-width="2"/><path d="M14 14.5 Q20 17 26 14.5" stroke="#e9b949" stroke-width="2.4" fill="none"/><circle cx="20" cy="27" r="6" fill="#e9b949" stroke="#7a5a12" stroke-width="1.6"/></svg>`;

const ESTILO_NOME = { fontFamily: "Alegreya Sans, system-ui, sans-serif", fontSize: 12, fill: "#ecdfbd", fontWeight: "600" as const };

type Bote = { t0: number; pose: string; dx: number; dy: number };
type Golpe = { t0: number; tipo: "dano" | "cura" | "errou" };

/** Um boneco no Pixi: imagem, base pulsando na vez, rastro do bote, brilho, barra de vida, condições e nome. */
class NoBoneco {
  raiz = new Container();
  sombra = new Sprite();
  aura = new Graphics();
  /** Anel na cor do lado, no chão (só quando a mesa usa lados). */
  anel = new Graphics();
  fantasma = new Sprite();
  corpo = new Container();
  sprite = new Sprite();
  brilho = new Sprite();
  vida = new Graphics();
  nomeFundo = new Graphics();
  nome = new Text({ text: "", style: ESTILO_NOME, resolution: 2 });
  cond = new Text({ text: "", style: { fontSize: 14 }, resolution: 2 });
  // posição mostrada e para onde vai (em casas): o boneco desliza em vez de pular
  pos: Pos | null = null;
  alvo: Pos = { x: 0, y: 0 };
  andando = false;
  /** Quanto a base fica abaixo do centro da casa (em casas; só na vista de cima). */
  descida = 0;
  lw = 0; lh = 0;
  ativo = false;
  heroi = false;
  /** Casa da última pegada (a mesma casa não marca duas vezes seguidas). */
  ultimaPegada = "";
  vivo: boolean | null = null;
  bote: Bote | null = null;
  ultimoAtor = false;
  golpe: Golpe | null = null;
  ultimoGolpe: string | null = null;
  tombo: { t0: number; depois: Texture | null } | null = null;
  texEmPe: Texture | null = null;
  /** Condições no corpo (envenenado, queimando...) e quando sai a próxima partícula de cada uma. */
  conds: string[] = [];
  proxFx: Record<string, number> = {};
  /** Estrelinhas girando em volta da cabeça de quem está atordoado. */
  estrelas = new Graphics();
  constructor() {
    this.corpo.addChild(this.sprite, this.brilho);
    this.brilho.blendMode = "add";
    this.brilho.alpha = 0;
    this.fantasma.alpha = 0;
    this.sombra.anchor.set(0.5);
    this.raiz.addChild(this.sombra, this.anel, this.aura, this.fantasma, this.corpo, this.estrelas, this.vida, this.cond, this.nomeFundo, this.nome);
    this.nome.anchor.set(0.5, 0);
    this.cond.anchor.set(0.5, 1);
  }
}

/** Marca que fica no chão até o combate acabar (x, y em casas, no centro de onde aconteceu). */
type Marca = { x: number; y: number; tipo: string; ang: number; seed: number; tam: number; centro?: boolean };
/** Guardada em casas do jogo (não da tela): girar o mapa leva as marcas junto. */
type MarcaJogo = Marca & { ax: number; ay: number };

/** Elemento do golpe → marca que deixa no chão (os outros não deixam nada). */
const MARCA_DO_ELEMENTO: Record<string, string> = { fogo: "queimado", raio: "raio", gelo: "gelo", veneno: "veneno", sombra: "sombra", maldicao: "sombra", acido: "veneno" };

/** Sorteio repetível: a mesma marca sai igual sempre que o chão é redesenhado. */
function sorteio(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Desenha uma marca no plano do chão (pixels do mundo: T por casa). */
function desenharMarca(g: Graphics, mc: Marca) {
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

/** Faísca, brilho ou poeira: anda em "casas" e é projetada a cada quadro (acompanha zoom e giro). */
type Particula = {
  g: Graphics; cx: number; cy: number; ox: number; oy: number; vx: number; vy: number; grav: number; vida: number; total: number; raio: number; cresce: number;
  /** Jeito de andar: folha balança, vagalume pisca, o resto só segue a velocidade. */
  jeito?: "folha" | "vaga" | "poeira"; fase?: number; ambiente?: boolean;
};

/** Mancha macia (sombra no chão). */
const texSombra = (() => {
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

type Gota = { x: number; y: number; v: number; l: number };
type Floco = { x: number; y: number; z: number; fase: number };
type Respingo = { x: number; y: number; t: number };

/** Nuvem macia para a neblina (manchas brancas sobrepostas, bordas sumindo). */
const texNuvem = (() => {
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

/** O que vive no ar de cada fundo pronto. */
const AMBIENTE: Record<string, "folha" | "vaga" | "poeira" | "areia" | undefined> = {
  campo: "folha", floresta: "vaga", masmorra: "poeira", taverna: "poeira", deserto: "areia",
};

/** Interpola uma linha do tempo [[instante 0..1, valor], ...]. */
function interp(pontos: number[][], f: number) {
  for (let i = 1; i < pontos.length; i++) {
    const [t1, v1] = pontos[i], [t0, v0] = pontos[i - 1];
    if (f <= t1) return v0 + (v1 - v0) * ((f - t0) / Math.max(1e-6, t1 - t0));
  }
  return pontos[pontos.length - 1][1];
}

const filtroGiro = new RadialBlurFilter({ angle: 0, kernelSize: 9, radius: -1 });

const filtroCaido = (() => { const f = new ColorMatrixFilter(); f.desaturate(); return f; })();

export default function TabuleiroPixi(props: Props) {
  const { mesa, modo, selecionadoId, corAnel, overlay, vista, pings, giroAnim } = props;
  const angGiro = useAnguloGiro(giroAnim);
  const m = useMiolo(props, T);
  const { mapa } = m;
  const caixa = useRef<HTMLDivElement>(null);
  const hospede = useRef<HTMLDivElement>(null);
  const app = useRef<Application | null>(null);
  const camadas = useRef<{ emPe: Container; fx: Container; chaoFx: Container; agua: Graphics; nevoeiro: Container; respingos: Graphics; ceu: Container; chuva: Graphics;
    marcas: Graphics; trilha: Graphics } | null>(null);
  const quadro = useRef<() => void>(() => {});
  const nos = useRef(new Map<string, NoBoneco | Sprite>());
  const retangulos = useRef<Retangulo[]>([]);
  const [pronto, setPronto] = useState(false);
  const [, setVersaoTex] = useState(0);
  const [area, setArea] = useState({ w: 800, h: 600 });
  const [cam, setCam] = useState<Camera>({ zoom: 1, panX: 0, panY: 0 });
  const projecao = useRef<{ centroCasa: (x: number, y: number) => { X: number; Y: number }; casaPx: number }>({ centroCasa: () => ({ X: 0, Y: 0 }), casaPx: 1 });
  const particulas = useRef<Particula[]>([]);
  const balanco = useRef(new Map<string, { tipo: string; fase: number }>());
  const luz = useRef<HTMLCanvasElement>(null);
  const clarao = useRef<HTMLDivElement>(null);
  const tempo = useRef<{ tipo: string; gotas: Gota[]; flocos: Floco[]; nuvens: Sprite[]; respingos: Respingo[]; proximoRaio: number; raio: number }>(
    { tipo: "", gotas: [], flocos: [], nuvens: [], respingos: [], proximoRaio: 0, raio: 0 });
  /** Último giro visto: girar troca as casas de todo mundo de uma vez, e aí ninguém desliza (a câmera é que gira). */
  const ultimoGiro = useRef<string>("");
  const calmo = useMemo(() => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches, []);
  const plano = useRef<HTMLDivElement>(null);
  const sobre = useRef<HTMLDivElement>(null);
  /** Tranco da tela em andamento (crítico, explosão grande). */
  const tranco = useRef<{ t0: number; forca: number } | null>(null);
  const marcas = useRef<MarcaJogo[]>([]);

  // ------------------------------------------------------------ Pixi: cria uma vez
  useEffect(() => {
    let vivo = true;
    const a = new Application();
    a.init({ backgroundAlpha: 0, antialias: true, resolution: Math.min(2, window.devicePixelRatio || 1), autoDensity: true, resizeTo: hospede.current! })
      .then(async () => {
        if (!vivo) { a.destroy(true); return; }
        await document.fonts?.ready;
        hospede.current!.appendChild(a.canvas);
        const emPe = new Container();
        emPe.sortableChildren = true;
        const fx = new Container();
        // no plano do chão (mesma matriz do desenho do chão): brilho da água
        const chaoFx = new Container();
        // marcas da luta no chão (queimado, gelo, sangue, pegadas), por baixo de tudo
        const marcas = new Graphics();
        const agua = new Graphics();
        agua.blendMode = "add";
        chaoFx.addChild(marcas, agua);
        // clima: respingos e bancos de neblina deitados no chão; chuva e neve caindo por cima de tudo
        const respingos = new Graphics();
        const nevoeiro = new Container();
        // trilha do movimento (por onde ele vai passar), por cima do chão e debaixo dos bonecos
        const trilha = new Graphics();
        chaoFx.addChild(respingos, nevoeiro, trilha);
        const ceu = new Container();
        const chuva = new Graphics();
        ceu.addChild(chuva);
        a.stage.addChild(chaoFx, emPe, fx, ceu);
        app.current = a;
        camadas.current = { emPe, fx, chaoFx, agua, nevoeiro, respingos, ceu, chuva, marcas, trilha };
        a.ticker.add(() => quadro.current());
        setPronto(true);
      });
    avisarTextura = () => setVersaoTex((v) => v + 1);
    return () => {
      vivo = false;
      avisarTextura = null;
      if (app.current) { app.current.destroy(true, { children: true }); app.current = null; }
      nos.current.clear();
    };
  }, []);

  // tamanho da área
  useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const medir = () => setArea({ w: el.clientWidth, h: el.clientHeight });
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // trocar de vista ou de mapa volta a câmera ao enquadramento
  useEffect(() => { setCam({ zoom: 1, panX: 0, panY: 0 }); }, [vista, mapa.largura, mapa.altura]);

  // ------------------------------------------------------------ câmera e projeção
  const W = mapa.largura * T, H = mapa.altura * T;
  const inclinada = vista === "inclinada";
  const larguraVista = inclinada ? (W + H) / R2 : W;
  const alturaVista = inclinada ? K * (W + H) / R2 + T * 1.6 : H;
  const encaixe = Math.min((area.w - 24) / larguraVista, (area.h - 24) / alturaVista);
  const s = Math.max(0.05, encaixe * cam.zoom);
  const C = { x: area.w / 2 + cam.panX, y: area.h / 2 + cam.panY + (inclinada ? T * 0.6 * s : 0) };
  const teta = ((inclinada ? 45 : 0) + angGiro) * Math.PI / 180;
  const cs = Math.cos(teta), sn = Math.sin(teta), kk = inclinada ? K : 1;
  // M: chão (px do mundo, relativo ao centro) → tela (antes da escala)
  const M = { a: cs, c: -sn, b: kk * sn, d: kk * cs };
  const tela = (px: number, py: number) => {
    const dx = px - W / 2, dy = py - H / 2;
    return { X: C.x + s * (M.a * dx + M.c * dy), Y: C.y + s * (M.b * dx + M.d * dy) };
  };
  const centroCasa = (x: number, y: number) => tela((x + 0.5) * T, (y + 0.5) * T);
  const casaDoPonto = (X: number, Y: number): Pos | null => {
    const qx = (X - C.x) / s, qy = (Y - C.y) / s;
    const det = M.a * M.d - M.b * M.c;
    const dx = (M.d * qx - M.c * qy) / det, dy = (-M.b * qx + M.a * qy) / det;
    const x = Math.floor((dx + W / 2) / T), y = Math.floor((dy + H / 2) / T);
    return x >= 0 && y >= 0 && x < mapa.largura && y < mapa.altura ? { x, y } : null;
  };
  const casaPx = T * s; // lado de uma casa na tela (de cima)
  // borrão do giro: mais forte no meio da volta, quando gira mais rápido; zero parado
  const progressoGiro = 1 - Math.min(1, Math.abs(angGiro) / 90);
  const borrao = angGiro === 0 ? 0 : 4 * progressoGiro * (1 - progressoGiro);
  const climaAtual = mapa.clima ?? "";
  const matrizChao = (() => {
    const a = s * M.a, b = s * M.b, c = s * M.c, d = s * M.d;
    const cx = W / 2, cy = H / 2;
    return `matrix(${a},${b},${c},${d},${C.x - (a * cx + c * cy)},${C.y - (b * cx + d * cy)})`;
  })();

  projecao.current = { centroCasa, casaPx };

  /** Solta partículas a partir do peito de quem está na casa (cx, cy). */
  function soltar(cx: number, cy: number, n: number, cores: number[], o: { vel: number; grav: number; raio: number; altura: number; vida?: number }) {
    const fx = camadas.current?.fx;
    if (!fx || particulas.current.length > 300) return;
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2, v = o.vel * (0.4 + Math.random() * 0.8);
      const g = new Graphics().circle(0, 0, 10).fill(cores[i % cores.length]);
      g.blendMode = "add";
      fx.addChild(g);
      const total = (o.vida ?? 0.55) * (0.7 + Math.random() * 0.6);
      particulas.current.push({ g, cx, cy, ox: (Math.random() - 0.5) * 0.2, oy: o.altura + (Math.random() - 0.5) * 0.2,
        vx: Math.cos(ang) * v * (o.grav < 0 ? 0.25 : 1), vy: o.grav < 0 ? -Math.abs(v) * 0.6 : Math.sin(ang) * v - 1.2,
        grav: o.grav, vida: total, total, raio: o.raio * (0.6 + Math.random() * 0.8), cresce: 0 });
    }
  }
  function poeira(cx: number, cy: number) {
    const fx = camadas.current?.fx;
    if (!fx) return;
    for (let i = 0; i < 9; i++) {
      const g = new Graphics().circle(0, 0, 10).fill({ color: 0xb8a58a, alpha: 0.55 });
      fx.addChild(g);
      const ang = (i / 9) * Math.PI * 2;
      particulas.current.push({ g, cx, cy, ox: Math.cos(ang) * 0.12, oy: Math.sin(ang) * 0.06, vx: Math.cos(ang) * 0.7, vy: Math.sin(ang) * 0.3 - 0.15,
        grav: 0, vida: 0.7, total: 0.7, raio: 0.06, cresce: 0.22 });
    }
  }

  // ------------------------------------------------------------ ambiente: água, superfícies e o que vive no ar
  const casasAgua = useMemo(() => [
    ...mapa.obstaculos.filter((o) => o.tipo === "agua").map((o) => ({ x: o.x, y: o.y, gelo: false })),
    ...mapa.superficies.filter((q) => q.tipo === "agua" || q.tipo === "gelo").map((q) => ({ x: q.x, y: q.y, gelo: q.tipo === "gelo" })),
  ], [mapa]);
  const casasFogo = useMemo(() => mapa.superficies.filter((q) => q.tipo === "fogo" || q.tipo === "veneno"), [mapa]);
  const presetAmbiente = !mapa.imagemFundo ? "campo" : mapa.imagemFundo.startsWith("preset:") ? mapa.imagemFundo.slice(7) : "";
  const reveladasAmb = useMemo(() => {
    // no ar só aparece o que os heróis enxergam agora (para jogador); o mestre vê tudo
    if (props.mestre) return null;
    return new Set((mesa.visiveis ?? []).map((r) => chave(r.x, r.y)));
  }, [mesa.visiveis, props.mestre]);

  function particula(p: Omit<Particula, "g">, cor: number, aditivo: boolean, forma: "bola" | "folha" = "bola") {
    const fx = camadas.current?.fx;
    if (!fx || particulas.current.length > 400) return;
    const g = new Graphics();
    if (forma === "folha") g.ellipse(0, 0, 10, 5).fill(cor); else g.circle(0, 0, 10).fill(cor);
    if (aditivo) g.blendMode = "add";
    fx.addChild(g);
    particulas.current.push({ g, ...p });
  }

  // ------------------------------------------------------------ marcas da luta no chão (somem quando o combate acaba)
  const giroTela = (mapa.giro ?? 0) as Giro;
  const [largJogo, altJogo] = giroTela % 2 ? [mapa.altura, mapa.largura] : [mapa.largura, mapa.altura];
  function marcar(mc: Omit<Marca, "seed" | "ang"> & { ang?: number }) {
    if (calmo) return;
    const ang = mc.ang ?? Math.random() * Math.PI * 2;
    // casa da tela → casa do jogo (e um ponto à frente, para a direção da pegada)
    const p = desgirarPos({ x: mc.x, y: mc.y }, giroTela, largJogo, altJogo);
    const a = desgirarPos({ x: mc.x + Math.cos(ang), y: mc.y + Math.sin(ang) }, giroTela, largJogo, altJogo);
    marcas.current.push({ ...mc, x: p.x, y: p.y, ax: a.x, ay: a.y, ang, seed: Math.floor(Math.random() * 1e9) });
    if (marcas.current.length > 160) marcas.current.splice(0, marcas.current.length - 160);
    desenharMarcas();
  }
  function desenharMarcas() {
    const g = camadas.current?.marcas;
    if (!g) return;
    g.clear();
    for (const mc of marcas.current) {
      const p = girarPos({ x: mc.x, y: mc.y }, giroTela, largJogo, altJogo), a = girarPos({ x: mc.ax, y: mc.ay }, giroTela, largJogo, altJogo);
      desenharMarca(g, { ...mc, x: p.x, y: p.y, ang: Math.atan2(a.y - p.y, a.x - p.x) });
    }
  }
  /** Chão que guarda pegada de qualquer passo (neve, areia). */
  const chaoMarca = mapa.clima === "neve" || presetAmbiente === "neve" || presetAmbiente === "deserto";
  // golpe de fogo, gelo, raio, veneno ou sombra deixa marca onde bateu
  const marcasVistas = useRef(new Set<string>());
  useEffect(() => {
    for (const c of m.cena.casas) {
      if (marcasVistas.current.has(c.chave)) continue;
      marcasVistas.current.add(c.chave);
      const tipo = MARCA_DO_ELEMENTO[c.elemento];
      if (!tipo) continue;
      window.setTimeout(() => marcar({ x: c.pos.x, y: c.pos.y, tipo, tam: 1, centro: c.centro }), c.atraso + 120);
    }
    if (marcasVistas.current.size > 400) marcasVistas.current = new Set(m.cena.casas.map((c) => c.chave));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.cena.casas]);
  // fim do combate ou mapa novo: o chão fica limpo de novo
  const combateAtivo = !!mesa.combate?.ativo;
  useEffect(() => {
    if (combateAtivo) return;
    marcas.current = [];
    desenharMarcas();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [combateAtivo, mapa.largura, mapa.altura, mapa.imagemFundo]);
  // tranco: crítico ou explosão grande (quem desligou animações, ou o tranco nos ajustes, não sente)
  useEffect(() => {
    const tr = m.cena.tranco;
    if (!tr || calmo) return;
    try { if (localStorage.getItem("rpg-tabuleiro:tremer") === "nao") return; } catch { /* sem armazenamento: treme */ }
    tranco.current = { t0: performance.now(), forca: tr.forca };
  }, [m.cena.tranco?.chave]); // eslint-disable-line react-hooks/exhaustive-deps

  function ambienteQuadro(agora: number, dt: number) {
    const cam_ = camadas.current;
    if (!cam_) return;
    // água: reflexos que brilham e andam devagar (no plano do chão, em pixels do mundo)
    const ag = cam_.agua;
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
    if (particulas.current.length > 260) return;
    // fogo: labaredas e brasas; veneno: bolhas
    for (const q of casasFogo) {
      if (reveladasAmb && !reveladasAmb.has(chave(q.x, q.y)) && mapa.nevoa) continue;
      const fogo = q.tipo === "fogo";
      if (Math.random() > dt * (fogo ? 9 : 2.2)) continue;
      const cx = q.x + 0.15 + Math.random() * 0.7, cy = q.y + 0.15 + Math.random() * 0.7;
      const vida = fogo ? 0.45 + Math.random() * 0.35 : 1 + Math.random() * 0.6;
      particula({ cx, cy, ox: 0, oy: 0, vx: (Math.random() - 0.5) * 0.15, vy: fogo ? -0.9 - Math.random() * 0.6 : -0.25,
        grav: 0, vida, total: vida, raio: fogo ? 0.05 + Math.random() * 0.05 : 0.03 + Math.random() * 0.02, cresce: fogo ? -0.06 : 0.01 },
        fogo ? [0xffb347, 0xff7a1a, 0xffe08a][Math.floor(Math.random() * 3)] : 0x8be36b, fogo);
      if (fogo && Math.random() < 0.15)
        particula({ cx, cy, ox: 0, oy: -0.1, vx: (Math.random() - 0.5) * 0.4, vy: -1.6, grav: 0.3, vida: 0.9, total: 0.9, raio: 0.015, cresce: 0 }, 0xffd27a, true);
    }
    // o que vive no ar, conforme o fundo
    const tipo = AMBIENTE[presetAmbiente];
    if (!tipo || (mapa.clima && mapa.clima !== "nenhum")) return;
    const quantos = particulas.current.filter((p) => p.ambiente).length;
    const alvo = Math.min(36, Math.round((mapa.largura * mapa.altura) / (tipo === "vaga" ? 22 : 14)));
    if (quantos >= alvo || Math.random() > dt * 6) return;
    const cx = Math.random() * mapa.largura, cy = Math.random() * mapa.altura;
    if (reveladasAmb && mapa.nevoa && !reveladasAmb.has(chave(Math.floor(cx), Math.floor(cy)))) return;
    const fase = Math.random() * 6.28;
    if (tipo === "folha")
      particula({ cx, cy, ox: 0, oy: -2.2, vx: 0.12, vy: 0.35, grav: 0, vida: 6, total: 6, raio: 0.045, cresce: 0, jeito: "folha", fase, ambiente: true },
        [0x8fb85a, 0xc9a646, 0xa8c46a][Math.floor(Math.random() * 3)], false, "folha");
    else if (tipo === "vaga")
      particula({ cx, cy, ox: 0, oy: -0.6 - Math.random() * 0.8, vx: 0, vy: 0, grav: 0, vida: 7, total: 7, raio: 0.03, cresce: 0, jeito: "vaga", fase, ambiente: true }, 0xd8ff7a, true);
    else if (tipo === "poeira")
      particula({ cx, cy, ox: 0, oy: -0.4 - Math.random() * 1.2, vx: (Math.random() - 0.5) * 0.08, vy: -0.03, grav: 0, vida: 8, total: 8, raio: 0.018, cresce: 0, jeito: "poeira", fase, ambiente: true }, 0xe8dcc0, true);
    else
      particula({ cx, cy, ox: -0.5, oy: -0.15 - Math.random() * 0.3, vx: 0.9 + Math.random() * 0.6, vy: 0, grav: 0, vida: 2.2, total: 2.2, raio: 0.012, cresce: 0, ambiente: true }, 0xf2d79a, false);
  }

  // ------------------------------------------------------------ clima: noite, entardecer, chuva, neblina, neve
  const fogos = useMemo(() => mapa.superficies.filter((q) => q.tipo === "fogo"), [mapa]);

  function climaQuadro(agora: number, dt: number) {
    const cam_ = camadas.current;
    if (!cam_) return;
    const { centroCasa: proj, casaPx: cp } = projecao.current;
    const est = tempo.current;
    const cv = luz.current;
    const w = caixa.current?.clientWidth ?? 0, h = caixa.current?.clientHeight ?? 0;

    // trocou o clima: limpa o que era do anterior
    if (est.tipo !== climaAtual) {
      est.tipo = climaAtual;
      est.gotas = []; est.flocos = []; est.respingos = [];
      for (const n of est.nuvens) n.destroy();
      est.nuvens = [];
      cam_.chuva.clear(); cam_.respingos.clear();
      if (climaAtual === "neblina") {
        // bancos de neblina deitados no chão (giram e dão zoom junto com o mapa)
        for (let i = 0; i < 10; i++) {
          const n = new Sprite(texNuvem());
          n.anchor.set(0.5);
          n.width = T * (5 + Math.random() * 6); n.height = n.width * (0.5 + Math.random() * 0.3);
          n.position.set(Math.random() * mapa.largura * T, Math.random() * mapa.altura * T);
          n.alpha = 0.55 + Math.random() * 0.35;
          cam_.nevoeiro.addChild(n);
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
        for (const no of nos.current.values()) {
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
    const cl = clarao.current;
    if (cl) {
      if (climaAtual === "chuva" && !calmo && agora > est.proximoRaio) {
        est.raio = agora; est.proximoRaio = agora + 7000 + Math.random() * 12000;
      }
      const e = agora - est.raio;
      const brilho = e > 700 ? 0 : e < 80 ? 0.55 : e < 160 ? 0.1 : e < 260 ? 0.4 : 0.4 * (1 - (e - 260) / 440);
      cl.style.opacity = String(Math.max(0, brilho));
    }

    // ---- chuva: riscos inclinados pelo vento e respingos no chão
    const ch = cam_.chuva;
    ch.clear();
    if (climaAtual === "chuva" && !calmo) {
      const alvo = Math.round((w * h) / 4200);
      while (est.gotas.length < alvo) est.gotas.push({ x: Math.random() * w, y: Math.random() * h, v: 900 + Math.random() * 500, l: 14 + Math.random() * 14 });
      const vento = 0.22;
      for (const g of est.gotas) {
        g.y += g.v * dt; g.x += g.v * vento * dt;
        if (g.y > h || g.x > w + 20) {
          if (Math.random() < 0.35) est.respingos.push({ x: Math.random() * mapa.largura * T, y: Math.random() * mapa.altura * T, t: 0 });
          g.y = -g.l - Math.random() * 40; g.x = Math.random() * (w + 200) - 200;
        }
        ch.moveTo(g.x, g.y).lineTo(g.x - g.l * vento, g.y - g.l);
      }
      if (est.gotas.length) ch.stroke({ color: 0xc8d6f0, alpha: 0.42, width: 1.2 });
    }
    const rs = cam_.respingos;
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
      if (n.x - n.width / 2 > mapa.largura * T) n.x = -n.width / 2;
    }
  }

  // ------------------------------------------------------------ cada quadro: deslizar, bote, golpe, tombo, base pulsando, partículas
  /** Trilha pontilhada andando até a casa do mouse, no modo mover. */
  const caminho = m.previa.caminho;
  const ator0Tam = props.ator ? tamanhoDe(props.ator) : 1;
  function trilhaQuadro(agora: number) {
    const g = camadas.current?.trilha;
    if (!g) return;
    g.clear();
    if (!caminho || caminho.length < 2) return;
    const t = ator0Tam;
    const pts = caminho.map((c) => ({ x: (c.x + t / 2) * T, y: (c.y + t / 2) * T }));
    const passo = T * 0.22, fase = calmo ? 0 : (agora / 600) % 1;
    // pontos igualmente espaçados ao longo do caminho, andando para a frente
    let sobra = passo * (1 - fase);
    for (let i = 1; i < pts.length; i++) {
      const a0 = pts[i - 1], a1 = pts[i];
      const L = Math.hypot(a1.x - a0.x, a1.y - a0.y);
      let d = sobra;
      while (d < L) {
        const f = d / L;
        g.circle(a0.x + (a1.x - a0.x) * f, a0.y + (a1.y - a0.y) * f, T * 0.045).fill({ color: 0xfff1c2, alpha: 0.85 });
        d += passo;
      }
      sobra = d - L;
    }
    const fim = pts[pts.length - 1];
    g.circle(fim.x, fim.y, T * 0.16 * t).stroke({ color: 0xfff1c2, width: T * 0.04, alpha: 0.9 });
  }

  let ultimoQuadro = performance.now();
  quadro.current = () => {
    const agora = performance.now();
    const dt = Math.min(0.05, (agora - ultimoQuadro) / 1000);
    ultimoQuadro = agora;
    const { centroCasa: proj, casaPx: cp } = projecao.current;
    for (const no of nos.current.values()) {
      if (!(no instanceof NoBoneco)) continue;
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
            poeira(no.pos.x, no.pos.y);
            marcar({ x: no.pos.x, y: no.pos.y, tipo: "sangue", tam: Math.max(1, no.lw / Math.max(1, cp * 1.3)) });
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
            particula({ cx: P.x, cy: P.y, ox: lado(), oy: -h * (0.1 + Math.random() * 0.5), vx: 0, vy: -0.9, grav: 0, vida: 0.45, total: 0.45, raio: 0.07, cresce: -0.1 },
              [0xff9a2a, 0xffd04a, 0xff5a1a][Math.floor(Math.random() * 3)], true);
          if (tem("envenenado") && vez("envenenado", 260))
            particula({ cx: P.x, cy: P.y, ox: lado(), oy: -h * (0.2 + Math.random() * 0.4), vx: 0, vy: -0.35, grav: 0, vida: 1.1, total: 1.1, raio: 0.04, cresce: 0.03 }, 0x7ddc4a, false);
          if (tem("sangrando") && vez("sangrando", 480))
            particula({ cx: P.x, cy: P.y, ox: lado() * 0.6, oy: -h * (0.3 + Math.random() * 0.25), vx: 0, vy: 0.1, grav: 2.4, vida: 0.5, total: 0.5, raio: 0.03, cresce: 0 }, 0x9c1010, false);
          if (tem("regenerando") && vez("regenerando", 380))
            particula({ cx: P.x, cy: P.y, ox: lado(), oy: -h * (0.05 + Math.random() * 0.3), vx: 0, vy: -0.45, grav: 0, vida: 1, total: 1, raio: 0.03, cresce: 0 }, 0x8dff9a, true);
          if (tem("congelado") && vez("congelado", 550))
            particula({ cx: P.x, cy: P.y, ox: lado(), oy: -h * Math.random() * 0.8, vx: 0, vy: 0, grav: 0, vida: 0.6, total: 0.6, raio: 0.025, cresce: 0 }, 0xffffff, true);
          if (tem("abencoado") && vez("abencoado", 420))
            particula({ cx: P.x, cy: P.y, ox: lado(), oy: -h * (0.4 + Math.random() * 0.5), vx: 0, vy: -0.3, grav: 0, vida: 0.9, total: 0.9, raio: 0.022, cresce: 0 }, 0xffe08a, true);
          if (tem("amaldicoado") && vez("amaldicoado", 380))
            particula({ cx: P.x, cy: P.y, ox: lado(), oy: -h * (0.1 + Math.random() * 0.4), vx: 0, vy: -0.25, grav: 0, vida: 1.1, total: 1.1, raio: 0.04, cresce: 0.04 }, 0x3a1a4e, false);
          if (tem("acelerado") && vez("acelerado", 160))
            particula({ cx: P.x, cy: P.y, ox: lado() * 1.4, oy: -h * (0.1 + Math.random() * 0.6), vx: (Math.random() < 0.5 ? -1 : 1) * 0.9, vy: 0, grav: 0, vida: 0.3, total: 0.3, raio: 0.018, cresce: 0 }, 0x8fd8ff, true);
          if (tem("lento") && vez("lento", 900))
            particula({ cx: P.x, cy: P.y, ox: lado(), oy: -h * 0.05, vx: 0, vy: -0.05, grav: 0, vida: 1.2, total: 1.2, raio: 0.03, cresce: 0.05 }, 0x8a96a3, false);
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
    // ---- ambiente (quem desligou animações no sistema não vê)
    if (!calmo) {
      // árvores e arbustos balançando, cada um no seu ritmo
      for (const [k, b] of balanco.current) {
        const sp = nos.current.get(k);
        if (!sp || sp instanceof NoBoneco) { balanco.current.delete(k); continue; }
        sp.skew.x = Math.sin(agora / (b.tipo === "arvore" ? 1300 : 900) + b.fase) * (b.tipo === "arvore" ? 0.035 : 0.025)
          + Math.sin(agora / 370 + b.fase * 2) * 0.006;
      }
      ambienteQuadro(agora, dt);
    }
    climaQuadro(agora, dt);
    trilhaQuadro(agora);
    // tranco: meio segundo de tela tremendo, cada vez mais fraco
    const tr = tranco.current;
    let dx = 0, dy = 0;
    if (tr) {
      const e = (agora - tr.t0) / 380;
      if (e >= 1) tranco.current = null;
      else {
        const amp = 7 * tr.forca * (1 - e) * (1 - e);
        dx = Math.sin(agora / 17) * amp; dy = Math.cos(agora / 23) * amp * 0.7;
      }
    }
    const desloc = dx || dy ? `${dx.toFixed(1)}px ${dy.toFixed(1)}px` : "";
    for (const el of [plano.current, hospede.current, sobre.current]) if (el && el.style.translate !== desloc) el.style.translate = desloc;
    // partículas
    const vivas: Particula[] = [];
    for (const pt of particulas.current) {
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
    particulas.current = vivas;
  };

  // ------------------------------------------------------------ desenha o que fica em pé
  const objetosEmPe = useMemo(() => mapa.obstaculos.filter((o) => !OBJETOS_NO_CHAO.has(o.tipo ?? "pedra"))
    .map((o) => ({ o, viz: vizinhos(mapa, o) })), [mapa]);

  // antes de pintar a tela: o quadro seguinte do Pixi já sai com o estado novo (sem um quadro "pulado" no giro)
  useLayoutEffect(() => {
    const cam_ = camadas.current;
    if (!pronto || !cam_) return;
    const usados = new Set<string>();
    // névoa (para jogador): o que está em pé fora da vista fica apagado; na forte, some
    const vistas = new Set((mesa.visiveis ?? []).map((r) => chave(r.x, r.y)));
    const dens = densidadeNevoa(mapa);
    const naNevoa = (sp: Sprite, x: number, y: number) => {
      if (!mapa.nevoa || props.mestre || vistas.has(chave(x, y))) { sp.tint = 0xffffff; return; }
      if (dens === "forte") sp.visible = false;
      else sp.tint = dens === "fraca" ? 0x6c6c74 : 0x3a3a42;
    };
    // o plano do chão no Pixi segue a mesma matriz do desenho do chão
    cam_.chaoFx.setFromMatrix(new Matrix(s * M.a, s * M.b, s * M.c, s * M.d,
      C.x - (s * M.a * W / 2 + s * M.c * H / 2), C.y - (s * M.b * W / 2 + s * M.d * H / 2)));
    const rets: Retangulo[] = [];

    // cenário em pé (só na vista inclinada; de cima ele está desenhado no chão)
    if (inclinada) {
      for (const { o, viz } of objetosEmPe) {
        const k = `o${chave(o.x, o.y)}`;
        const ck = `obj|${o.tipo}|${viz.n}${viz.s}${viz.l}${viz.o}`;
        const tex = texturaSvg(ck, () => svgObjeto(o, viz));
        let sp = nos.current.get(k) as Sprite | undefined;
        if (!sp) { sp = new Sprite(); nos.current.set(k, sp); cam_.emPe.addChild(sp); }
        usados.add(k);
        if (tex && sp.texture !== tex) sp.texture = tex;
        sp.visible = !!tex;
        const c = centroCasa(o.x, o.y);
        sp.anchor.set(-OBJ_X0 / OBJ_W, -OBJ_Y0 / OBJ_H);
        sp.position.set(c.X, c.Y);
        sp.width = OBJ_W * s; sp.height = OBJ_H * s;
        sp.zIndex = ((o.tipo === "arbusto" ? 12 : 10) + (o.x + o.y) * 2) * 10;
        naNevoa(sp, o.x, o.y);
        if (o.tipo === "arvore" || o.tipo === "arbusto") balanco.current.set(k, { tipo: o.tipo, fase: (o.x * 7.3 + o.y * 3.1) % 6.28 });
      }
      for (const sq of m.saques) {
        const k = `s${sq.id}`;
        const tex = texturaSvg("saque", () => SVG_SAQUE);
        let sp = nos.current.get(k) as Sprite | undefined;
        if (!sp) { sp = new Sprite(); nos.current.set(k, sp); cam_.emPe.addChild(sp); }
        usados.add(k);
        if (tex && sp.texture !== tex) sp.texture = tex;
        sp.visible = !!tex;
        const c = centroCasa(sq.x, sq.y);
        sp.anchor.set(0.5, 41 / 44);
        sp.width = casaPx * 0.5; sp.height = casaPx * 0.55;
        sp.position.set(c.X, c.Y);
        sp.zIndex = (10 + (sq.x + sq.y) * 2) * 10;
        naNevoa(sp, sq.x, sq.y);
      }
    }

    // bonecos: aqui só o que muda com o estado; o movimento de cada quadro fica no "quadro" lá embaixo
    const agora = performance.now();
    // borrão em giro (em volta do centro do mapa) para o que o Pixi desenha
    const palco = app.current!.stage;
    if (borrao > 0.05 && !calmo) {
      filtroGiro.angle = borrao * 14 * (giroAnim?.lado ?? 1);
      filtroGiro.center = { x: C.x, y: C.y };
      palco.filters = [filtroGiro];
    } else if (palco.filters && (palco.filters as unknown[]).length) palco.filters = [];
    const giroAgora = `${mapa.giro ?? 0}|${giroAnim?.chave ?? ""}|${vista}`;
    const girou = giroAgora !== ultimoGiro.current;
    ultimoGiro.current = giroAgora;
    if (girou) {
      desenharMarcas();
      for (const no of nos.current.values()) if (no instanceof NoBoneco) no.pos = null;
      // faíscas que estavam no ar ficariam na casa errada: some com elas
      for (const pt of particulas.current) pt.g.destroy();
      particulas.current = [];
    }
    const comLados = usaLados(mesa);
    for (const p of m.vivos) {
      const k = `p${p.id}`;
      let no = nos.current.get(k) as NoBoneco | undefined;
      if (!no) { no = new NoBoneco(); nos.current.set(k, no); cam_.emPe.addChild(no.raiz); }
      usados.add(k);
      const t = tamanhoDe(p);
      const vivo = p.vidaAtual > 0;
      const ec = m.emCena(p, 0, 0);
      const imagem = ec.imagem !== undefined ? ec.imagem : p.imagem;
      const caido = !vivo && !(ec.imagem && ec.imagem === p.imagemCaido);
      const ativo = p.id === m.atualId, sel = p.id === selecionadoId;
      const cor = corAnel(p);
      const ck = `b|${p.classe}|${cor}|${imagem ?? ""}|${ativo}|${sel}|${caido}`;
      const tex = texturaSvg(ck, () => svgBoneco(p, cor, ativo, sel, imagem, caido));

      // começos de animação: bote ou conjurar, golpe recebido, tombo
      const ator = m.cena.atores[p.id];
      if (ator && !no.ultimoAtor && !calmo) {
        no.bote = { t0: agora, pose: ator.pose, dx: ator.dx, dy: ator.dy };
        if (ator.pose === "cast") soltar(m.px(p) + (t - 1) / 2, m.py(p) + (t - 1) / 2, 12, [0xb9a6ff, 0xe9e2ff], { vel: 0.6, grav: -1.2, raio: 0.028, altura: inclinada ? -0.4 * t : -0.25 * t, vida: 0.9 });
      }
      no.ultimoAtor = !!ator;
      const golpe = m.cena.atingidos[p.id] ?? null;
      if (golpe && golpe !== no.ultimoGolpe && !calmo) {
        no.golpe = { t0: agora, tipo: golpe };
        const cx = m.px(p) + (t - 1) / 2, cy = m.py(p) + (t - 1) / 2;
        if (golpe === "dano") soltar(cx, cy, 12, [0xffd27a, 0xff7a2a, 0xffffff], { vel: 2.6, grav: 4, raio: 0.035, altura: inclinada ? -0.55 * t : -0.35 * t });
        if (golpe === "cura") soltar(cx, cy, 14, [0x7dffa8, 0xd8ffe4], { vel: 0.5, grav: -1.4, raio: 0.03, altura: inclinada ? -0.3 * t : -0.2 * t, vida: 1.1 });
      }
      no.ultimoGolpe = golpe;
      if (no.vivo === true && !vivo && !calmo) no.tombo = { t0: agora + 380, depois: tex };
      no.vivo = vivo;
      if (vivo && tex) no.texEmPe = tex;
      const texAgora = no.tombo && no.texEmPe ? no.texEmPe : tex;
      if (no.tombo) no.tombo.depois = tex;
      if (texAgora && no.sprite.texture !== texAgora) no.sprite.texture = texAgora;
      no.sprite.visible = !!texAgora;

      const novoAlvo = { x: m.px(p) + (t - 1) / 2, y: m.py(p) + (t - 1) / 2 };
      // pegadas: andando na neve, na areia ou na lama, cada casa deixada para trás fica marcada
      if (m.andando[p.id] && no.pos && !girou && (no.alvo.x !== novoAlvo.x || no.alvo.y !== novoAlvo.y)) {
        const deixou = { x: Math.round(no.alvo.x - (t - 1) / 2), y: Math.round(no.alvo.y - (t - 1) / 2) };
        const naLama = mapa.superficies.some((q) => q.tipo === "lama" && q.x === deixou.x && q.y === deixou.y);
        const kp = `${deixou.x},${deixou.y}`;
        if ((chaoMarca || naLama) && no.ultimaPegada !== kp) {
          no.ultimaPegada = kp;
          marcar({ x: no.alvo.x, y: no.alvo.y, tipo: "pegada", tam: 1, ang: Math.atan2(novoAlvo.y - no.alvo.y, novoAlvo.x - no.alvo.x) });
        }
      }
      no.alvo = novoAlvo;
      no.andando = !!m.andando[p.id];
      no.ativo = ativo && vivo;
      no.heroi = ladoDe(p) === HEROIS && vivo;
      const c = centroCasa(no.alvo.x, no.alvo.y);
      let lw: number, lh: number;
      if (inclinada) {
        lw = casaPx * 1.35 * (t > 1 ? t * 0.85 : 1); lh = lw * 1.2; no.descida = 0;
        no.sprite.anchor.set(0.5, 103 / 120);
      } else {
        lw = casaPx * 1.3 * t; lh = casaPx * 1.56 * t; no.descida = 0.33 * t;
        no.sprite.anchor.set(0.5, 104 / 120);
      }
      no.lw = lw; no.lh = lh;
      no.sprite.width = lw; no.sprite.height = lh;
      for (const sp of [no.brilho, no.fantasma]) { sp.anchor.copyFrom(no.sprite.anchor); sp.width = lw; sp.height = lh; }
      // sombra macia no chão, puxada para a direita (luz vindo da esquerda, de cima)
      no.sombra.texture = texSombra();
      no.sombra.visible = vivo;
      no.sombra.position.set(lw * 0.12, -lh * 0.01);
      no.sombra.width = lw * 0.95; no.sombra.height = lw * (inclinada ? 0.3 : 0.38);
      no.sombra.alpha = 0.5;
      no.anel.clear();
      if (comLados && vivo) {
        const cor = parseInt(corDoLado(mesa, ladoDe(p)).slice(1), 16);
        const rx = lw * 0.4, ry = lw * (inclinada ? 0.14 : 0.17);
        no.anel.ellipse(0, -lh * 0.01, rx, ry).fill({ color: cor, alpha: 0.35 })
          .stroke({ color: cor, width: Math.max(2.5, casaPx * 0.08), alpha: 1 });
      }
      no.raiz.alpha = vivo ? 1 : 0.6;
      no.corpo.filters = vivo || no.tombo ? [] : [filtroCaido];
      no.raiz.zIndex = inclinada
        ? (vivo ? 11 + Math.round(m.px(p) + m.py(p) + 2 * (t - 1)) * 2 + (m.andando[p.id] || ator ? 1 : 0) : 9) * 10 + 5
        : (vivo ? 10 + Math.round(m.py(p) + t - 1) + (ator ? 30 : 0) : 2);

      // barra de vida em cima da cabeça
      const topo = -lh * (inclinada ? 103 / 120 : 104 / 120);
      no.vida.clear();
      if (vivo) {
        const f = Math.max(0, Math.min(1, p.vidaAtual / Math.max(1, p.calc.vidaMax)));
        const bw = Math.max(18, lw * 0.58), bh = Math.max(3, casaPx * 0.07);
        const by_ = topo + lh * 0.08;
        no.vida.roundRect(-bw / 2, by_, bw, bh, 2).fill({ color: 0x140e09, alpha: 0.85 });
        no.vida.roundRect(-bw / 2 + 1, by_ + 1, (bw - 2) * f, bh - 2, 1).fill(f > 0.5 ? 0x6fbf45 : f > 0.25 ? 0xd9a43a : 0xd5503d);
        // escudo (vida temporária): uma faixa azul por cima, do tamanho dele em relação à vida máxima
        if ((p.vidaTemp ?? 0) > 0) {
          const fe = Math.min(1, (p.vidaTemp ?? 0) / Math.max(1, p.calc.vidaMax));
          no.vida.roundRect(-bw / 2, by_ - bh * 0.75, bw * fe, bh * 0.7, 1).fill({ color: 0x6cc4ff, alpha: 0.95 });
        }
      }
      no.conds = vivo ? m.condicoesIds(p.id) : [];
      const conds = m.condicoesDe(p.id);
      no.cond.text = conds;
      no.cond.visible = !!conds;
      no.cond.style.fontSize = Math.max(10, casaPx * 0.26);
      no.cond.position.set(0, topo + lh * 0.06);

      // nome embaixo (some quando a casa fica pequena demais)
      const mostraNome = casaPx >= 30;
      no.nome.visible = no.nomeFundo.visible = mostraNome;
      if (mostraNome) {
        if (no.nome.text !== p.nome) no.nome.text = p.nome;
        no.nome.style.fontSize = Math.max(10, Math.min(15, casaPx * 0.2));
        no.nome.position.set(0, inclinada ? 2 : casaPx * 0.12);
        const nw = no.nome.width + 8, nh = no.nome.height + 2;
        no.nomeFundo.clear().roundRect(-nw / 2, no.nome.y - 1, nw, nh, 3).fill({ color: 0x140e09, alpha: 0.82 });
      }
      const baseY = c.Y + no.descida * casaPx;
      if (vivo || inclinada) rets.push({ id: p.id, x: c.X - lw / 2, y: baseY + topo, w: lw, h: lh, z: no.raiz.zIndex, casa: { x: p.x!, y: p.y! } });
    }

    for (const [k, no] of nos.current) {
      if (usados.has(k)) continue;
      const alvo = no instanceof NoBoneco ? no.raiz : no;
      alvo.destroy({ children: true });
      nos.current.delete(k);
    }
    retangulos.current = rets.sort((a, b) => b.z - a.z);
  });

  // ------------------------------------------------------------ mouse: casa, clique, arrastar, zoom
  const arrasto = useRef<{ x: number; y: number; panX: number; panY: number; moveu: boolean; botao: number } | null>(null);
  const pontoDe = (e: { clientX: number; clientY: number }) => {
    const r = caixa.current!.getBoundingClientRect();
    return { X: e.clientX - r.left, Y: e.clientY - r.top };
  };
  const casaDoMouse = (e: { clientX: number; clientY: number }): Pos | null => {
    const { X, Y } = pontoDe(e);
    // na vista inclinada o boneco em pé responde pela casa dele (clicar na cabeça também vale)
    if (inclinada) {
      const r = retangulos.current.find((q) => X >= q.x && X <= q.x + q.w && Y >= q.y && Y <= q.y + q.h * 0.92);
      if (r) return r.casa;
    }
    return casaDoPonto(X, Y);
  };
  // os ganchos do miolo esperam um evento de mouse do React; só usam botão, altKey e preventDefault
  const comoMouse = (e: React.PointerEvent) => e as unknown as React.MouseEvent;

  const zoomEm = (fator: number, X: number, Y: number) => setCam((c) => {
    const novo = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, c.zoom * fator));
    const f = novo / c.zoom;
    // o ponto debaixo do mouse fica parado
    const cx = area.w / 2 + c.panX, cy = area.h / 2 + c.panY;
    return { zoom: novo, panX: c.panX + (X - cx) * (1 - f), panY: c.panY + (Y - cy) * (1 - f) };
  });

  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const roda = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomEm(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener("wheel", roda, { passive: false });
    return () => el.removeEventListener("wheel", roda);
  });

  const aoDescer = (e: React.PointerEvent) => {
    if (e.button === 2) return;
    const c = casaDoMouse(e);
    if (m.pincel && e.button === 0) { m.comecarPintura(c, comoMouse(e)); return; }
    arrasto.current = { x: e.clientX, y: e.clientY, panX: cam.panX, panY: cam.panY, moveu: false, botao: e.button };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const aoMover = (e: React.PointerEvent) => {
    const a = arrasto.current;
    if (a) {
      const dx = e.clientX - a.x, dy = e.clientY - a.y;
      if (!a.moveu && Math.hypot(dx, dy) > 5) a.moveu = true;
      if (a.moveu) { setCam((c) => ({ ...c, panX: a.panX + dx, panY: a.panY + dy })); return; }
    }
    m.mudarHover(casaDoMouse(e));
  };
  const aoSubir = (e: React.PointerEvent) => {
    const a = arrasto.current;
    arrasto.current = null;
    if (a && !a.moveu && a.botao === 0) {
      const c = casaDoMouse(e);
      if (e.altKey) m.apontar(c, comoMouse(e)); else m.clicar(c);
    }
    m.terminarPintura();
  };

  // ------------------------------------------------------------ o que continua em HTML por cima
  const hover = m.hover;
  const dicaBoneco = !m.previa.dica && hover && modo.tipo === "nada" ? m.porCasa.get(chave(hover.x, hover.y)) : undefined;
  const dica = m.previa.dica ?? (dicaBoneco ? `${dicaBoneco.nome} — ${dicaBoneco.vidaAtual}/${dicaBoneco.calc.vidaMax} HP` : null);
  const alturaCabeca = inclinada ? casaPx * 1.25 : casaPx * 0.75;

  return (
    <div className={`tabuleiro-caixa tabuleiro-pixi modo-${modo.tipo}`} ref={caixa}>
      {/* chão: o mesmo desenho do tabuleiro de sempre, na posição da câmera */}
      <div className="plano-pixi" ref={plano} style={{
        width: W, height: H, transform: matrizChao,
        background: fundoProprio(mapa.imagemFundo) ? "#1a1714" : fundoCss(mapa.imagemFundo, T),
        filter: [borrao > 0.05 && !calmo ? `blur(${(borrao * 1.6).toFixed(2)}px)` : "",
          climaAtual === "neve" ? "brightness(1.12) saturate(.55)" : climaAtual === "chuva" ? "saturate(.8) brightness(.92)" : ""].join(" ").trim() || undefined,
      }}>
        <DefsCenario />
        {m.chao}
        {m.efeitoCasas}
      </div>
      <div className="pixi-hospede" ref={hospede} />
      <div className="pixi-sobre" ref={sobre}>
        {m.cena.numeros.map((n) => {
          const p = mesa.personagens.find((x) => x.id === n.alvoId);
          if (!p || p.x === null || p.y === null) return null;
          const t = tamanhoDe(p);
          const c = centroCasa(p.x + (t - 1) / 2, p.y + (t - 1) / 2);
          return <div key={n.chave} className="numero-lugar" style={{ left: c.X, top: c.Y - (inclinada ? casaPx * (t > 1 ? 1.2 * t : 1.55) : casaPx * (t / 2 + 0.95)) }}>{m.numeroDe(n)}</div>;
        })}
        {m.projetil((x, y) => { const c = centroCasa(x, y); return { X: c.X, Y: c.Y - casaPx * (inclinada ? 0.6 : 0.3) }; })}
        {pings.filter((pg) => pg.onde === "tabuleiro").map((pg) => {
          const c = centroCasa(pg.x, pg.y);
          return <div key={pg.id} className="ping" style={{ left: c.X, top: c.Y, ["--cor-ping" as string]: pg.cor }}><span>{pg.nome}</span></div>;
        })}
        {hover && dica && (() => {
          const c = centroCasa(hover.x, hover.y);
          return <div className="tabuleiro-dica" style={{ left: c.X, top: c.Y - alturaCabeca }}>{dica}</div>;
        })()}
      </div>
      {/* clima: cor e luz (multiplicando tudo por baixo) e o clarão do relâmpago */}
      {climaAtual && <canvas ref={luz} className="luz-clima" aria-hidden />}
      {climaAtual === "chuva" && <div ref={clarao} className="clarao-clima" aria-hidden />}
      <div className="tabuleiro-captura"
        onPointerDown={aoDescer} onPointerMove={aoMover} onPointerUp={aoSubir}
        onPointerLeave={() => { if (!arrasto.current) { m.setHover(null); m.terminarPintura(); } }}
        onContextMenu={(e) => m.apontar(casaDoMouse(e), e)} />
      <div className="zoom-pixi" role="group" aria-label="Zoom do tabuleiro">
        <button onClick={() => zoomEm(1.25, area.w / 2, area.h / 2)} title="Aproximar (roda do mouse)" aria-label="Aproximar">+</button>
        <button onClick={() => zoomEm(0.8, area.w / 2, area.h / 2)} title="Afastar (roda do mouse)" aria-label="Afastar">−</button>
        <button onClick={() => setCam({ zoom: 1, panX: 0, panY: 0 })} title="Enquadrar o mapa inteiro" aria-label="Enquadrar o mapa">⤢</button>
      </div>
      {overlay}
    </div>
  );
}
