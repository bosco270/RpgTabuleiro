import type { Consumivel, Equipamento, Skill } from "../tipos";

const SIGLA: Record<string, string> = { For: "FOR", Des: "DES", Con: "CON", Int: "INT", Sab: "SAB", Car: "CAR" };

/** "+2 CON −1 DES" */
export function bonusTexto(e: Pick<Equipamento, "bonusFor" | "bonusDes" | "bonusCon" | "bonusInt" | "bonusSab" | "bonusCar">) {
  return ([["FOR", e.bonusFor], ["DES", e.bonusDes], ["CON", e.bonusCon], ["INT", e.bonusInt], ["SAB", e.bonusSab ?? 0], ["CAR", e.bonusCar ?? 0]] as const)
    .filter(([, v]) => v).map(([a, v]) => `${v > 0 ? "+" : "−"}${Math.abs(v)} ${a}`).join(" ");
}

export const NOME_PROP: Record<string, string> = { acuidade: "acuidade", leve: "leve", pesada: "pesada", duasMaos: "duas mãos", alcance: "alcance 2" };
export const NOME_RARIDADE: Record<string, string> = { comum: "comum", incomum: "incomum", raro: "raro", muitoRaro: "muito raro", lendario: "lendário" };
export const NOME_TIPO_ARMADURA: Record<string, string> = { leve: "leve", media: "média", pesada: "pesada" };

/** O que o item faz, em uma linha: "1d8 · FOR · leve · +1". */
/** Maestria de armas (SRD 5.2.1): o efeito de cada arma ao acertar. */
export const MAESTRIAS: Record<string, { nome: string; emoji: string; resumo: string }> = {
  derrubar: { nome: "Derrubar", emoji: "🤸", resumo: "Acertou: o alvo testa Constituição; se falhar, cai." },
  empurrar: { nome: "Empurrar", emoji: "💨", resumo: "Acertou: empurra o alvo 2 casas para longe (até tamanho grande)." },
  atrasar: { nome: "Atrasar", emoji: "🐢", resumo: "Acertou: o alvo anda 2 casas a menos na próxima vez dele." },
  enfraquecer: { nome: "Enfraquecer", emoji: "🫥", resumo: "Acertou: o próximo ataque do alvo tem desvantagem." },
  atormentar: { nome: "Atormentar", emoji: "🎯", resumo: "Acertou: o seu próximo ataque tem vantagem." },
  raspao: { nome: "Raspão", emoji: "🩹", resumo: "Errou: ainda causa dano igual ao seu modificador do atributo." },
  trespassar: { nome: "Trespassar", emoji: "🪓", resumo: "Acertou de perto: ataca de graça outro inimigo colado no primeiro (1× por turno)." },
  corteDuplo: { nome: "Corte duplo", emoji: "⚔️", resumo: "O ataque da mão secundária sai sem gastar a ação bônus (1× por turno)." },
};

export function resumoItem(e: Equipamento) {
  const magia = e.bonusMagico ? `+${e.bonusMagico}` : "";
  const partes: string[] =
    e.tipo === "Arma" ? [
      `${e.quantidade}d${e.faces}`,
      e.propriedades?.includes("acuidade") ? "FOR ou DES" : SIGLA[e.atributo] ?? "FOR",
      ...(e.propriedades ?? []).filter((p) => p !== "acuidade").map((p) => NOME_PROP[p]),
      e.alcance > 2 ? `distância ${e.alcance}` : "",
      magia,
      e.maestria && MAESTRIAS[e.maestria] ? `${MAESTRIAS[e.maestria].emoji} ${MAESTRIAS[e.maestria].nome}` : "",
    ]
    : e.tipo === "Armadura" ? (e.tipoArmadura
      ? [`${NOME_TIPO_ARMADURA[e.tipoArmadura]}`, `CA ${e.caBase}${e.tipoArmadura === "leve" ? " + DES" : e.tipoArmadura === "media" ? " + DES (até 2)" : ""}`, magia]
      : [`soma ${e.armadura} na CA`])
    : e.tipo === "Escudo" ? [`+${(e.armadura || 2) + (e.bonusMagico ?? 0)} na CA`]
    : [NOME_RARIDADE[e.raridade ?? "comum"], e.sintonizacao ? "sintonização" : "", e.bonusCa ? `+${e.bonusCa} CA` : "",
       e.bonusResistencia ? `+${e.bonusResistencia} resistências` : ""];
  return [...partes, bonusTexto(e)].filter(Boolean).join(" · ") || "sem efeito";
}

export const ICONE_ITEM: Record<string, string> = {
  Arma: "🗡️", Armadura: "🥋", Amuleto: "📿", Escudo: "🛡️",
  "Mão principal": "🗡️", "Outra mão": "🛡️", "Item mágico": "💍",
};

/** Uma linha que diz o que o consumível faz (dano, cura, alcance, ação...). */
export function resumoConsumivel(c: Consumivel, skills?: Skill[]) {
  if (c.efeito === "Pergaminho") {
    const s = skills?.find((x) => x.id === c.skillId);
    return s ? `lança [${s.nome}] uma vez · sem gastar espaço · ${c.uso === "bonus" ? "ação bônus" : "ação"}` : "pergaminho em branco: escolha a magia";
  }
  if (c.efeito === "Livro") {
    const s = skills?.find((x) => x.id === c.skillId);
    return s ? `ensina [${s.nome}] · ler fora do combate` : "livro em branco: escolha a skill";
  }
  const alvo = c.alcance === 0 ? "em si" : c.raio > 0 ? `explosão de raio ${c.raio}, a ${c.alcance}` : `alvo a ${c.alcance}`;
  const efeito = c.efeito === "Buff" ? `${c.valor > 0 ? "+" : ""}${c.valor} ${c.atributo.toUpperCase()} por ${c.duracao}t`
    : c.efeito === "Remedio" ? "tira condições ruins"
    : `${c.efeito === "Cura" ? "cura" : "dano"} ${c.quantidade}d${c.faces}${c.bonusFixo ? `+${c.bonusFixo}` : ""}`;
  const resist = c.efeito === "Dano" && c.cd ? ` · resistência ${(c.resistencia ?? "Des").toUpperCase()} CD ${c.cd}${c.metadeSePassar ? " (metade)" : ""}` : "";
  return `${efeito}${resist} · ${alvo} · ${c.uso === "bonus" ? "ação bônus" : "ação"}`;
}
