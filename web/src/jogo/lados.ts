// Lados do combate: mesmo lado = aliados; lados diferentes brigam entre si.
// Sem lado escolhido, herói fica em Heróis e NPC em Inimigos (igual ao servidor, Dominio/Lados.cs).
import type { Mesa, Personagem } from "../tipos";

export const HEROIS = "herois", INIMIGOS = "inimigos";
export const COR_HEROIS = "#4f9be0", COR_INIMIGOS = "#d5503d";
/** Cores sugeridas para os lados novos (bem distintas das de Heróis e Inimigos). */
export const CORES_LADO = ["#e0a030", "#8e5fd0", "#3fae7a", "#d65aa0", "#7a8a96", "#c97a3a"];

type ComLado = Pick<Personagem, "npc"> & { lado?: string | null };
export const ladoDe = (p: ComLado) => p.lado ?? (p.npc ? INIMIGOS : HEROIS);
export const aliados = (a: ComLado, b: ComLado) => ladoDe(a) === ladoDe(b);

/** Os lados da mesa, começando pelos dois de sempre. */
export function todosOsLados(mesa: Mesa) {
  return [
    { id: HEROIS, nome: "Heróis", cor: COR_HEROIS, fixo: true },
    { id: INIMIGOS, nome: "Inimigos", cor: COR_INIMIGOS, fixo: true },
    ...(mesa.lados ?? []).map((l) => ({ ...l, fixo: false })),
  ];
}
export const corDoLado = (mesa: Mesa, id: string) => todosOsLados(mesa).find((l) => l.id === id)?.cor ?? COR_INIMIGOS;
export const nomeDoLado = (mesa: Mesa, id: string) => todosOsLados(mesa).find((l) => l.id === id)?.nome ?? id;

/** Só mostra anel de lado quando o mestre usa lados (senão o tabuleiro fica igual ao de sempre). */
export const usaLados = (mesa: Mesa) =>
  (mesa.lados?.length ?? 0) > 0 || mesa.personagens.some((p) => p.lado);
