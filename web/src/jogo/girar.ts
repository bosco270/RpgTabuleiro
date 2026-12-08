import type { EntradaLog, Mapa, Mesa, Pos } from "../tipos";
import type { Ping } from "../estado";

// =============================================================
//  Girar o mapa em passos de 90°.
//  Só a TELA gira: o jogo continua com as mesmas casas. Para isso
//  a mesa é "girada" antes de desenhar (todas as posições passam
//  pela conta abaixo) e o clique faz a conta ao contrário.
//  Distância, linha de visão e áreas não mudam com o giro, então
//  as prévias de alcance continuam certas.
// =============================================================

export type Giro = 0 | 1 | 2 | 3; // vezes 90° no sentido do relógio

/** Casa do jogo → casa na tela. */
export function girarPos(p: Pos, g: Giro, largura: number, altura: number): Pos {
  switch (g) {
    case 1: return { x: altura - 1 - p.y, y: p.x };
    case 2: return { x: largura - 1 - p.x, y: altura - 1 - p.y };
    case 3: return { x: p.y, y: largura - 1 - p.x };
    default: return p;
  }
}

/** Casa na tela → casa do jogo (o giro ao contrário). */
export function desgirarPos(p: Pos, g: Giro, largura: number, altura: number): Pos {
  // largura/altura são as do jogo; na tela, com giro ímpar, elas trocam de lugar
  switch (g) {
    case 1: return { x: p.y, y: altura - 1 - p.x };
    case 2: return { x: largura - 1 - p.x, y: altura - 1 - p.y };
    case 3: return { x: largura - 1 - p.y, y: p.x };
    default: return p;
  }
}

function girarMapa(m: Mapa, g: Giro): Mapa {
  const gp = <T extends Pos>(o: T): T => ({ ...o, ...girarPos(o, g, m.largura, m.altura) });
  return {
    ...m,
    largura: g % 2 ? m.altura : m.largura,
    altura: g % 2 ? m.largura : m.altura,
    obstaculos: m.obstaculos.map(gp),
    superficies: m.superficies.map(gp),
    reveladas: m.reveladas.map(gp),
    saques: m.saques?.map(gp),
  };
}

function girarEntrada(e: EntradaLog, g: Giro, l: number, a: number): EntradaLog {
  if (!e.caminho && !e.animacao) return e;
  const gp = (p: Pos) => girarPos(p, g, l, a);
  return {
    ...e,
    caminho: e.caminho?.map(gp) ?? e.caminho,
    animacao: e.animacao ? { ...e.animacao, de: e.animacao.de ? gp(e.animacao.de) : null, casas: e.animacao.casas.map(gp) } : e.animacao,
  };
}

/** A mesa como ela aparece girada (só para desenhar o tabuleiro). */
export function girarMesa(mesa: Mesa, g: Giro): Mesa {
  if (!g) return mesa;
  const { largura: l, altura: a } = mesa.mapa;
  return {
    ...mesa,
    mapa: girarMapa(mesa.mapa, g),
    personagens: mesa.personagens.map((p) => (p.x === null || p.y === null ? p : { ...p, ...girarPos({ x: p.x, y: p.y }, g, l, a) })),
    log: mesa.log.map((e) => girarEntrada(e, g, l, a)),
  };
}

export function girarPings(pings: Ping[], g: Giro, mapa: Mapa): Ping[] {
  if (!g) return pings;
  return pings.map((p) => (p.onde === "tabuleiro" ? { ...p, ...girarPos({ x: p.x, y: p.y }, g, mapa.largura, mapa.altura) } : p));
}
