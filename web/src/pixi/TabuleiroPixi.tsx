import { type Giro } from "../jogo/girar";
import { usaLados } from "../jogo/lados";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Matrix, Sprite } from "pixi.js";
import type { Pos } from "../tipos";
import { densidadeNevoa, type Props, useAnguloGiro, useMiolo } from "../componentes/Tabuleiro";
import { DefsCenario, OBJETOS_NO_CHAO, vizinhos } from "../componentes/Cenario";
import { chave, tamanhoDe } from "../jogo/grade";
import { fundoCss, fundoProprio } from "../jogo/fundos";
import { T, type Retangulo } from "./medidas";
import { texturaSvg } from "./texturas";
import { OBJ_X0, OBJ_Y0, OBJ_W, OBJ_H, svgObjeto, SVG_SAQUE } from "./objetos";
import { NoBoneco } from "./NoBoneco";
import { MARCA_DO_ELEMENTO, MarcasChao } from "./marcas";
import { filtroGiro } from "./clima";
import { Particulas } from "./particulas";
import { projetar } from "./projecao";
import { usePixi } from "./usePixi";
import { useCamera } from "./useCamera";
import { ambienteQuadro } from "./ambiente";
import { climaQuadro, novoTempo } from "./tempo";
import { desenharTrilha } from "./trilha";
import { animarBoneco } from "./animarBoneco";
import { montarBoneco } from "./montarBoneco";

// =============================================================
//  Tabuleiro em PixiJS.
//  O chão continua sendo o desenho de sempre (fundo, grade, superfícies,
//  névoa, prévias), só que posto no lugar pela câmera (projecao.ts). Tudo que fica em pé
//  (bonecos, árvores, muros, saquinhos) é desenhado pelo Pixi, ordenado
//  pela profundidade. A câmera dá zoom (roda do mouse), arrasta (segurar e
//  puxar) e gira suave.
//  Cada quadro: animarBoneco, ambiente, tempo (clima), trilha e partículas.
//  Cada mudança da mesa: montarBoneco e o cenário em pé, no useLayoutEffect.
// =============================================================

export default function TabuleiroPixi(props: Props) {
  const { mesa, modo, selecionadoId, corAnel, overlay, vista, pings, giroAnim } = props;
  const angGiro = useAnguloGiro(giroAnim);
  const m = useMiolo(props, T);
  const { mapa } = m;
  const caixa = useRef<HTMLDivElement>(null);
  const hospede = useRef<HTMLDivElement>(null);
  const plano = useRef<HTMLDivElement>(null);
  const sobre = useRef<HTMLDivElement>(null);
  const luz = useRef<HTMLCanvasElement>(null);
  const clarao = useRef<HTMLDivElement>(null);
  const quadro = useRef<() => void>(() => {});
  const nos = useRef(new Map<string, NoBoneco | Sprite>());
  const { app, camadas, pronto } = usePixi(hospede, quadro, () => nos.current.clear());
  const { area, cam, setCam, zoomEm } = useCamera(caixa, `${vista}|${mapa.largura}|${mapa.altura}`);
  const retangulos = useRef<Retangulo[]>([]);
  const [parts] = useState(() => new Particulas());
  const [marcasChao] = useState(() => new MarcasChao());
  const balanco = useRef(new Map<string, { tipo: string; fase: number }>());
  const tempo = useRef(novoTempo());
  /** Último giro visto: girar troca as casas de todo mundo de uma vez, e aí ninguém desliza (a câmera é que gira). */
  const ultimoGiro = useRef<string>("");
  const calmo = useMemo(() => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches, []);
  /** Tranco da tela em andamento (crítico, explosão grande). */
  const tranco = useRef<{ t0: number; forca: number } | null>(null);

  // ------------------------------------------------------------ câmera e projeção
  const inclinada = vista === "inclinada";
  const pj = projetar(mapa.largura, mapa.altura, inclinada, area, cam, angGiro);
  const { W, H, s, C, centroCasa, casaPx, borrao } = pj;
  const projecao = useRef(pj);
  projecao.current = pj;
  const climaAtual = mapa.clima ?? "";
  if (camadas.current) { parts.fx = camadas.current.fx; marcasChao.g = camadas.current.marcas; }

  // ------------------------------------------------------------ ambiente: água, superfícies e o que vive no ar
  const casasAgua = useMemo(() => [
    ...mapa.obstaculos.filter((o) => o.tipo === "agua").map((o) => ({ x: o.x, y: o.y, gelo: false })),
    ...mapa.superficies.filter((q) => q.tipo === "agua" || q.tipo === "gelo").map((q) => ({ x: q.x, y: q.y, gelo: q.tipo === "gelo" })),
  ], [mapa]);
  const casasFogo = useMemo(() => mapa.superficies.filter((q) => q.tipo === "fogo" || q.tipo === "veneno"), [mapa]);
  const fogos = useMemo(() => mapa.superficies.filter((q) => q.tipo === "fogo"), [mapa]);
  const presetAmbiente = !mapa.imagemFundo ? "campo" : mapa.imagemFundo.startsWith("preset:") ? mapa.imagemFundo.slice(7) : "";
  const reveladasAmb = useMemo(() => {
    // no ar só aparece o que os heróis enxergam agora (para jogador); o mestre vê tudo
    if (props.mestre) return null;
    return new Set((mesa.visiveis ?? []).map((r) => chave(r.x, r.y)));
  }, [mesa.visiveis, props.mestre]);

  // ------------------------------------------------------------ marcas da luta no chão (somem quando o combate acaba)
  const giroTela = (mapa.giro ?? 0) as Giro;
  marcasChao.giro = giroTela;
  [marcasChao.larg, marcasChao.alt] = giroTela % 2 ? [mapa.altura, mapa.largura] : [mapa.largura, mapa.altura];
  marcasChao.calmo = calmo;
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
      window.setTimeout(() => marcasChao.marcar({ x: c.pos.x, y: c.pos.y, tipo, tam: 1, centro: c.centro }), c.atraso + 120);
    }
    if (marcasVistas.current.size > 400) marcasVistas.current = new Set(m.cena.casas.map((c) => c.chave));
  }, [m.cena.casas, marcasChao]);
  // fim do combate ou mapa novo: o chão fica limpo de novo
  const combateAtivo = !!mesa.combate?.ativo;
  useEffect(() => {
    if (!combateAtivo) marcasChao.limpar();
  }, [combateAtivo, mapa.largura, mapa.altura, mapa.imagemFundo, marcasChao]);
  // tranco: crítico ou explosão grande (quem desligou animações, ou o tranco nos ajustes, não sente)
  useEffect(() => {
    const tr = m.cena.tranco;
    if (!tr || calmo) return;
    try { if (localStorage.getItem("rpg-tabuleiro:tremer") === "nao") return; } catch { /* sem armazenamento: treme */ }
    tranco.current = { t0: performance.now(), forca: tr.forca };
  }, [m.cena.tranco?.chave]); // eslint-disable-line react-hooks/exhaustive-deps

  // ------------------------------------------------------------ cada quadro
  const caminho = m.previa.caminho;
  const ator0Tam = props.ator ? tamanhoDe(props.ator) : 1;
  let ultimoQuadro = performance.now();
  quadro.current = () => {
    const cam_ = camadas.current;
    if (!cam_) return;
    const agora = performance.now();
    const dt = Math.min(0.05, (agora - ultimoQuadro) / 1000);
    ultimoQuadro = agora;
    const { centroCasa: proj, casaPx: cp } = projecao.current;
    for (const no of nos.current.values())
      if (no instanceof NoBoneco) animarBoneco(no, { agora, dt, proj, cp, calmo, parts, marcas: marcasChao });
    // ambiente (quem desligou animações no sistema não vê)
    if (!calmo) {
      // árvores e arbustos balançando, cada um no seu ritmo
      for (const [k, b] of balanco.current) {
        const sp = nos.current.get(k);
        if (!sp || sp instanceof NoBoneco) { balanco.current.delete(k); continue; }
        sp.skew.x = Math.sin(agora / (b.tipo === "arvore" ? 1300 : 900) + b.fase) * (b.tipo === "arvore" ? 0.035 : 0.025)
          + Math.sin(agora / 370 + b.fase * 2) * 0.006;
      }
      ambienteQuadro({ agua: cam_.agua, casasAgua, casasFogo, reveladas: reveladasAmb, nevoa: !!mapa.nevoa, preset: presetAmbiente,
        clima: mapa.clima ?? "", largura: mapa.largura, altura: mapa.altura, parts }, agora, dt);
    }
    climaQuadro(tempo.current, { chuva: cam_.chuva, respingos: cam_.respingos, nevoeiro: cam_.nevoeiro, luz: luz.current, clarao: clarao.current,
      w: caixa.current?.clientWidth ?? 0, h: caixa.current?.clientHeight ?? 0, proj, cp, nos: nos.current.values(), fogos,
      clima: climaAtual, calmo, largura: mapa.largura, altura: mapa.altura }, agora, dt);
    desenharTrilha(cam_.trilha, caminho, ator0Tam, agora, calmo);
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
    parts.mover(agora, dt, proj, cp);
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
    const { a, b, c, d, tx, ty } = pj.chao;
    cam_.chaoFx.setFromMatrix(new Matrix(a, b, c, d, tx, ty));
    const rets: Retangulo[] = [];
    const sprite = (k: string) => {
      let sp = nos.current.get(k) as Sprite | undefined;
      if (!sp) { sp = new Sprite(); nos.current.set(k, sp); cam_.emPe.addChild(sp); }
      usados.add(k);
      return sp;
    };

    // cenário em pé (só na vista inclinada; de cima ele está desenhado no chão)
    if (inclinada) {
      for (const { o, viz } of objetosEmPe) {
        const k = `o${chave(o.x, o.y)}`;
        const tex = texturaSvg(`obj|${o.tipo}|${viz.n}${viz.s}${viz.l}${viz.o}`, () => svgObjeto(o, viz));
        const sp = sprite(k);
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
        const tex = texturaSvg("saque", () => SVG_SAQUE);
        const sp = sprite(`s${sq.id}`);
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
      marcasChao.desenhar();
      for (const no of nos.current.values()) if (no instanceof NoBoneco) no.pos = null;
      // faíscas que estavam no ar ficariam na casa errada: some com elas
      parts.limpar();
    }

    // bonecos: aqui só o que muda com o estado; o movimento de cada quadro fica em animarBoneco
    const montagem = { m, mesa, agora: performance.now(), inclinada, casaPx, centroCasa, calmo, girou, comLados: usaLados(mesa), chaoMarca,
      superficies: mapa.superficies, selecionadoId, corAnel, parts, marcas: marcasChao };
    for (const p of m.vivos) {
      const k = `p${p.id}`;
      let no = nos.current.get(k) as NoBoneco | undefined;
      if (!no) { no = new NoBoneco(); nos.current.set(k, no); cam_.emPe.addChild(no.raiz); }
      usados.add(k);
      const r = montarBoneco(no, p, montagem);
      if (r) rets.push(r);
    }

    for (const [k, no] of nos.current) {
      if (usados.has(k)) continue;
      const alvo = no instanceof NoBoneco ? no.raiz : no;
      alvo.destroy({ children: true });
      nos.current.delete(k);
    }
    retangulos.current = rets.sort((a, b) => b.z - a.z);
  });

  // ------------------------------------------------------------ mouse: casa, clique, arrastar
  const arrasto = useRef<{ x: number; y: number; panX: number; panY: number; moveu: boolean; botao: number } | null>(null);
  const casaDoMouse = (e: { clientX: number; clientY: number }): Pos | null => {
    const r = caixa.current!.getBoundingClientRect();
    const X = e.clientX - r.left, Y = e.clientY - r.top;
    // na vista inclinada o boneco em pé responde pela casa dele (clicar na cabeça também vale)
    if (inclinada) {
      const q = retangulos.current.find((q) => X >= q.x && X <= q.x + q.w && Y >= q.y && Y <= q.y + q.h * 0.92);
      if (q) return q.casa;
    }
    return pj.casaDoPonto(X, Y);
  };
  // os ganchos do miolo esperam um evento de mouse do React; só usam botão, altKey e preventDefault
  const comoMouse = (e: React.PointerEvent) => e as unknown as React.MouseEvent;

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
        width: W, height: H, transform: pj.matrizChao,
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
