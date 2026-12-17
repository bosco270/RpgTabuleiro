import { renderToStaticMarkup } from "react-dom/server";
import type { Mesa, Personagem } from "../tipos";
import { HEROIS, corDoLado, ladoDe } from "../jogo/lados";
import { tamanhoDe } from "../jogo/grade";
import { Miniatura } from "../componentes/Miniatura";
import type { useMiolo } from "../componentes/Tabuleiro";
import { RES, type Retangulo } from "./medidas";
import { texturaSvg, fotoEmbutida, texSombra } from "./texturas";
import { filtroCaido } from "./clima";
import { NoBoneco } from "./NoBoneco";
import type { Particulas, Proj } from "./particulas";
import type { MarcasChao } from "./marcas";

async function svgBoneco(p: Personagem, cor: string, ativo: boolean, selecionado: boolean, imagemUrl: string | null | undefined, caido: boolean) {
  // sem conseguir a foto, cai no bonequinho desenhado (melhor que sumir)
  const imagem = imagemUrl ? await fotoEmbutida(imagemUrl).catch(() => null) : null;
  return renderToStaticMarkup(
    <svg xmlns="http://www.w3.org/2000/svg" width={100 * RES} height={120 * RES} viewBox="0 0 100 120" overflow="visible">
      <Miniatura classe={p.classe} cor={cor} id={`px${p.id}`} ativo={ativo} selecionado={selecionado} imagem={imagem} caido={caido} />
    </svg>);
}

/** O que muda com o estado da mesa, para montar cada boneco (o movimento de cada quadro fica em animarBoneco). */
export type MontagemBoneco = {
  m: ReturnType<typeof useMiolo>; mesa: Mesa; agora: number; inclinada: boolean; casaPx: number; centroCasa: Proj;
  calmo: boolean; girou: boolean; comLados: boolean; chaoMarca: boolean; superficies: { x: number; y: number; tipo: string }[];
  selecionadoId: number | null | undefined; corAnel: (p: Personagem) => string; parts: Particulas; marcas: MarcasChao;
};

/**
 * Põe um boneco em dia com a mesa: desenho, começo das animações (bote, golpe, tombo), pegadas,
 * tamanho, sombra, anel do lado, barra de vida, condições e nome. Devolve onde ele está na tela (para o clique).
 */
export function montarBoneco(no: NoBoneco, p: Personagem, o: MontagemBoneco): Retangulo | null {
  const { m, mesa, agora, inclinada, casaPx, centroCasa, calmo, girou, comLados, chaoMarca, selecionadoId, corAnel, parts, marcas } = o;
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
    if (ator.pose === "cast") parts.soltar(m.px(p) + (t - 1) / 2, m.py(p) + (t - 1) / 2, 12, [0xb9a6ff, 0xe9e2ff], { vel: 0.6, grav: -1.2, raio: 0.028, altura: inclinada ? -0.4 * t : -0.25 * t, vida: 0.9 });
  }
  no.ultimoAtor = !!ator;
  const golpe = m.cena.atingidos[p.id] ?? null;
  if (golpe && golpe !== no.ultimoGolpe && !calmo) {
    no.golpe = { t0: agora, tipo: golpe };
    const cx = m.px(p) + (t - 1) / 2, cy = m.py(p) + (t - 1) / 2;
    if (golpe === "dano") parts.soltar(cx, cy, 12, [0xffd27a, 0xff7a2a, 0xffffff], { vel: 2.6, grav: 4, raio: 0.035, altura: inclinada ? -0.55 * t : -0.35 * t });
    if (golpe === "cura") parts.soltar(cx, cy, 14, [0x7dffa8, 0xd8ffe4], { vel: 0.5, grav: -1.4, raio: 0.03, altura: inclinada ? -0.3 * t : -0.2 * t, vida: 1.1 });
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
    const naLama = o.superficies.some((q) => q.tipo === "lama" && q.x === deixou.x && q.y === deixou.y);
    const kp = `${deixou.x},${deixou.y}`;
    if ((chaoMarca || naLama) && no.ultimaPegada !== kp) {
      no.ultimaPegada = kp;
      marcas.marcar({ x: no.alvo.x, y: no.alvo.y, tipo: "pegada", tam: 1, ang: Math.atan2(novoAlvo.y - no.alvo.y, novoAlvo.x - no.alvo.x) });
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
  return vivo || inclinada ? { id: p.id, x: c.X - lw / 2, y: baseY + topo, w: lw, h: lh, z: no.raiz.zIndex, casa: { x: p.x!, y: p.y! } } : null;
}
