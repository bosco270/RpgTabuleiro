import type { Equipamento } from "../tipos";

const SIGLA: Record<string, string> = { For: "FOR", Des: "DES", Con: "CON", Int: "INT" };

/** "+2 CON −1 DES" */
export function bonusTexto(e: Pick<Equipamento, "bonusFor" | "bonusDes" | "bonusCon" | "bonusInt">) {
  return ([["FOR", e.bonusFor], ["DES", e.bonusDes], ["CON", e.bonusCon], ["INT", e.bonusInt]] as const)
    .filter(([, v]) => v).map(([a, v]) => `${v > 0 ? "+" : "−"}${Math.abs(v)} ${a}`).join(" ");
}

/** O que o item faz, em uma linha: "2d4 + FOR · alcance 1 · +1 DES". */
export function resumoItem(e: Equipamento) {
  const base = e.tipo === "Arma" ? `${e.quantidade}d${e.faces} + ${SIGLA[e.atributo]} · alcance ${e.alcance}`
    : e.tipo === "Armadura" ? `armadura +${e.armadura}` : "";
  return [base, bonusTexto(e)].filter(Boolean).join(" · ") || "sem efeito";
}

export const ICONE_ITEM: Record<string, string> = { Arma: "🗡️", Armadura: "🛡️", Amuleto: "📿" };
