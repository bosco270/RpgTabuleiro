import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Application, ColorMatrixFilter, Container, Graphics, Sprite, Text, Texture } from "pixi.js";
import type { ObjetoMapa, Personagem, Pos } from "../tipos";
import { type Props, useAnguloGiro, useMiolo } from "../componentes/Tabuleiro";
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

/** Um boneco no Pixi: imagem, sombra da base, barra de vida, condições e nome. */
class NoBoneco {
  raiz = new Container();
  sprite = new Sprite();
  vida = new Graphics();
  nomeFundo = new Graphics();
  nome = new Text({ text: "", style: ESTILO_NOME, resolution: 2 });
  cond = new Text({ text: "", style: { fontSize: 14 }, resolution: 2 });
  chaveTex = "";
  constructor() {
    this.raiz.addChild(this.sprite, this.vida, this.cond, this.nomeFundo, this.nome);
    this.nome.anchor.set(0.5, 0);
    this.cond.anchor.set(0.5, 1);
  }
}

const filtroCaido = (() => { const f = new ColorMatrixFilter(); f.desaturate(); return f; })();

export default function TabuleiroPixi(props: Props) {
  const { mesa, modo, selecionadoId, corAnel, overlay, vista, pings, giroAnim } = props;
  const angGiro = useAnguloGiro(giroAnim);
  const m = useMiolo(props, T);
  const { mapa } = m;
  const caixa = useRef<HTMLDivElement>(null);
  const hospede = useRef<HTMLDivElement>(null);
  const app = useRef<Application | null>(null);
  const camadas = useRef<{ emPe: Container } | null>(null);
  const nos = useRef(new Map<string, NoBoneco | Sprite>());
  const retangulos = useRef<Retangulo[]>([]);
  const [pronto, setPronto] = useState(false);
  const [, setVersaoTex] = useState(0);
  const [area, setArea] = useState({ w: 800, h: 600 });
  const [cam, setCam] = useState<Camera>({ zoom: 1, panX: 0, panY: 0 });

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
        a.stage.addChild(emPe);
        app.current = a;
        camadas.current = { emPe };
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
  const matrizChao = (() => {
    const a = s * M.a, b = s * M.b, c = s * M.c, d = s * M.d;
    const cx = W / 2, cy = H / 2;
    return `matrix(${a},${b},${c},${d},${C.x - (a * cx + c * cy)},${C.y - (b * cx + d * cy)})`;
  })();

  // ------------------------------------------------------------ desenha o que fica em pé
  const objetosEmPe = useMemo(() => mapa.obstaculos.filter((o) => !OBJETOS_NO_CHAO.has(o.tipo ?? "pedra"))
    .map((o) => ({ o, viz: vizinhos(mapa, o) })), [mapa]);

  useEffect(() => {
    const cam_ = camadas.current;
    if (!pronto || !cam_) return;
    const usados = new Set<string>();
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
      }
    }

    // bonecos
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
      if (tex && no.sprite.texture !== tex) no.sprite.texture = tex;
      no.sprite.visible = !!tex;

      const bx = m.px(p) + (t - 1) / 2, by = m.py(p) + (t - 1) / 2;
      const c = centroCasa(bx, by);
      let lw: number, lh: number, baseY: number;
      if (inclinada) {
        lw = casaPx * 1.35 * (t > 1 ? t * 0.85 : 1); lh = lw * 1.2; baseY = c.Y;
        no.sprite.anchor.set(0.5, 103 / 120);
      } else {
        lw = casaPx * 1.3 * t; lh = casaPx * 1.56 * t; baseY = c.Y + casaPx * 0.33 * t;
        no.sprite.anchor.set(0.5, 104 / 120);
      }
      no.raiz.position.set(c.X, baseY);
      no.sprite.width = lw; no.sprite.height = lh;
      no.raiz.alpha = vivo ? 1 : 0.55;
      no.raiz.filters = vivo ? [] : [filtroCaido];
      no.raiz.zIndex = inclinada
        ? (vivo ? 11 + Math.round(m.px(p) + m.py(p) + 2 * (t - 1)) * 2 + (m.andando[p.id] || m.cena.atores[p.id] ? 1 : 0) : 9) * 10 + 5
        : (vivo ? 10 + Math.round(m.py(p) + t - 1) + (m.cena.atores[p.id] ? 30 : 0) : 2);

      // barra de vida em cima da cabeça
      const topo = -lh * (inclinada ? 103 / 120 : 104 / 120);
      no.vida.clear();
      if (vivo) {
        const f = Math.max(0, Math.min(1, p.vidaAtual / Math.max(1, p.calc.vidaMax)));
        const bw = Math.max(18, lw * 0.58), bh = Math.max(3, casaPx * 0.07);
        const by_ = topo + lh * 0.08;
        no.vida.roundRect(-bw / 2, by_, bw, bh, 2).fill({ color: 0x140e09, alpha: 0.85 });
        no.vida.roundRect(-bw / 2 + 1, by_ + 1, (bw - 2) * f, bh - 2, 1).fill(f > 0.5 ? 0x6fbf45 : f > 0.25 ? 0xd9a43a : 0xd5503d);
      }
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
      <div className="plano-pixi" style={{
        width: W, height: H, transform: matrizChao,
        background: fundoProprio(mapa.imagemFundo) ? "#1a1714" : fundoCss(mapa.imagemFundo),
      }}>
        <DefsCenario />
        {m.chao}
        {m.efeitoCasas}
      </div>
      <div className="pixi-hospede" ref={hospede} />
      <div className="pixi-sobre">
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
      {m.clima}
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
