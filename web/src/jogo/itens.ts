import type { Equipamento } from "../tipos";

const SIGLA: Record<string, string> = { For: "FOR", Des: "DES", Con: "CON", Int: "INT", Sab: "SAB", Car: "CAR" };

/** "+2 CON −1 DES" */
export function bonusTexto(e: Pick<Equipamento, "bonusFor" | "bonusDes" | "bonusCon" | "bonusInt" | "bonusSab" | "bonusCar">) {
  return ([["FOR", e.bonusFor], ["DES", e.bonusDes], ["CON", e.bonusCon], ["INT", e.bonusInt], ["SAB", e.bonusSab ?? 0], ["CAR", e.bonusCar ?? 0]] as const)
    .filter(([, v]) => v).map(([a, v]) => `${v > 0 ? "+" : "−"}${Math.abs(v)} ${a}`).join(" ");
}

export const NOME_PROP: Record<string, string> = { acuidade: "acuidade", leve: "leve", pesada: "pesada", duasMaos: "duas mãos", alcance: "alcance 2" };
export const NOME_RARIDADE: Record<string, string> = { comum: "comum", incomum: "incomum", raro: "raro", muitoRaro: "muito raro", lendario: "lendário" };
export const NOME_TIPO_ARMADURA: Record<string, string> = { leve: "leve", media: "média", pesada: "pesada" };

/** O que o item faz, em uma linha. No D&D: "1d8 · FOR · leve · +1"; no Legado: "2d4 + FOR · alcance 1 · +1 DES". */
export function resumoItem(e: Equipamento, dnd = false) {
  if (dnd) {
    const magia = e.bonusMagico ? `+${e.bonusMagico}` : "";
    const partes: string[] =
      e.tipo === "Arma" ? [
        `${e.quantidade}d${e.faces}`,
        e.propriedades?.includes("acuidade") ? "FOR ou DES" : SIGLA[e.atributo] ?? "FOR",
        ...(e.propriedades ?? []).filter((p) => p !== "acuidade").map((p) => NOME_PROP[p]),
        e.alcance > 2 ? `distância ${e.alcance}` : "",
        magia,
      ]
      : e.tipo === "Armadura" ? (e.tipoArmadura
        ? [`${NOME_TIPO_ARMADURA[e.tipoArmadura]}`, `CA ${e.caBase}${e.tipoArmadura === "leve" ? " + DES" : e.tipoArmadura === "media" ? " + DES (até 2)" : ""}`, magia]
        : [`soma ${e.armadura} na CA`])
      : e.tipo === "Escudo" ? [`+${(e.armadura || 2) + (e.bonusMagico ?? 0)} na CA`]
      : [NOME_RARIDADE[e.raridade ?? "comum"], e.sintonizacao ? "sintonização" : "", e.bonusCa ? `+${e.bonusCa} CA` : "",
         e.bonusResistencia ? `+${e.bonusResistencia} resistências` : ""];
    return [...partes, bonusTexto(e)].filter(Boolean).join(" · ") || "sem efeito";
  }
  const base = e.tipo === "Arma" ? `${e.quantidade}d${e.faces} + ${SIGLA[e.atributo]} · alcance ${e.alcance}`
    : e.tipo === "Armadura" ? `armadura +${e.armadura}` : "";
  return [base, bonusTexto(e)].filter(Boolean).join(" · ") || "sem efeito";
}

export const ICONE_ITEM: Record<string, string> = {
  Arma: "🗡️", Armadura: "🥋", Amuleto: "📿", Escudo: "🛡️",
  "Mão principal": "🗡️", "Outra mão": "🛡️", "Item mágico": "💍",
};
