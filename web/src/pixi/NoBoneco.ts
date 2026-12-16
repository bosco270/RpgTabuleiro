import { Container, Graphics, Sprite, Text, Texture } from "pixi.js";
import type { Pos } from "../tipos";

export const ESTILO_NOME = { fontFamily: "Alegreya Sans, system-ui, sans-serif", fontSize: 12, fill: "#ecdfbd", fontWeight: "600" as const };

export type Bote = { t0: number; pose: string; dx: number; dy: number };

export type Golpe = { t0: number; tipo: "dano" | "cura" | "errou" };

/** Um boneco no Pixi: imagem, base pulsando na vez, rastro do bote, brilho, barra de vida, condições e nome. */
export class NoBoneco {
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
