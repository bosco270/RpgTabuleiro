import type { Consumivel, ItemInventario, Mesa, Personagem } from "../../tipos";

export type Chamar = (metodo: string, caminho: string, corpo?: unknown, ok?: string) => Promise<boolean>;

/** O que todas as abas da ficha recebem. */
export interface Ficha {
  mesa: Mesa; p: Personagem; mestre: boolean;
  /** Dono do personagem (ou o mestre). */
  podeMexer: boolean;
  emCombate: boolean;
  chamar: Chamar;
  /** Consumível com alvo: a tela fecha a ficha e espera o clique no tabuleiro. */
  aoUsar: (item: ItemInventario, c: Consumivel) => void;
  aoFechar: () => void;
}
