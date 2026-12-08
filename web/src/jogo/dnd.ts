import type { AtributoDnd, Mesa, Personagem, Skill } from "../tipos";

// =============================================================
//  Ajudas do sistema D&D na tela (as contas de verdade são do servidor).
// =============================================================

export const SEIS: AtributoDnd[] = ["For", "Des", "Con", "Int", "Sab", "Car"];
export const NOME_ATR: Record<AtributoDnd, string> = {
  For: "Força", Des: "Destreza", Con: "Constituição", Int: "Inteligência", Sab: "Sabedoria", Car: "Carisma",
};
export const SIGLA: Record<AtributoDnd, string> = { For: "FOR", Des: "DES", Con: "CON", Int: "INT", Sab: "SAB", Car: "CAR" };
export const DICA_ATR: Record<AtributoDnd, string> = {
  For: "Golpes com arma pesada, carregar, empurrar",
  Des: "Arcos e armas leves, esquivar de explosões, iniciativa",
  Con: "Aguentar veneno e cansaço",
  Int: "Magia de estudo (magos)",
  Sab: "Percepção e magia divina (clérigos, druidas)",
  Car: "Conversa e magia de talento (bardos, feiticeiros)",
};

export const ehDnd = (m: Mesa) => m.sistema === "dnd";
/** Limites das magias no D&D (iguais aos do servidor, em RegrasDnd.cs). */
export const LIM_DND = { skillDadosMax: 20, skillAlcanceMax: 30, skillRaioMax: 6, skillConeMax: 8 };
export const mod = (v: number) => Math.floor((v - 10) / 2);
export const sinal = (v: number) => (v >= 0 ? `+${v}` : `${v}`);
export const valorAtr = (p: Personagem, a: AtributoDnd) => p.dnd[a.toLowerCase() as "for"];

/** Skills da mesa que valem no sistema atual. */
export const skillsDoSistema = (m: Mesa) => m.skills.filter((s) => (s.sistema ?? "legado") === (m.sistema ?? "legado"));

export function espacosLivres(p: Personagem, nivel: number) {
  if (nivel < 1 || nivel > 9) return Infinity;
  return Math.max(0, (p.dnd.espacos[nivel - 1] ?? 0) - (p.dnd.espacosUsados[nivel - 1] ?? 0));
}

/** Por que a magia não pode ser usada agora (ou null). */
export function motivoMagiaDnd(m: Mesa, p: Personagem, s: Skill): string | null {
  const est = m.combate?.ativo ? m.combate.estados[String(p.id)] : undefined;
  if (!est) return "Fora de combate";
  if ((s.uso ?? "acao") === "bonus" ? est.bonusUsada : est.acaoUsada) return s.uso === "bonus" ? "Ação bônus já usada" : "Ação já usada";
  if ((s.nivelMagia ?? 0) > 0 && espacosLivres(p, s.nivelMagia!) === 0) return `Sem espaço de nível ${s.nivelMagia}`;
  return null;
}

export function descreverDnd(s: Skill) {
  const nivel = (s.nivelMagia ?? 0) === 0 ? "truque" : `nível ${s.nivelMagia}`;
  const teste = s.teste === "resistencia" ? `resistência de ${SIGLA[s.resistencia ?? "Des"]}${s.metadeSePassar ? " (metade)" : ""}`
    : s.teste === "nenhum" ? "acerta sempre" : "ataque contra a CA";
  const efeito = s.categoria === "Buff" ? `${s.quantidade > 0 ? "+" : ""}${s.quantidade} ${SIGLA[s.atributo as AtributoDnd] ?? s.atributo} por ${s.duracaoBuff}t`
    : s.categoria === "Teleporte" ? `teleporte até ${s.alcance}` : s.categoria === "Invocacao" ? "invocação"
    : `${s.quantidade}d${s.faces}${s.somaModificador ? ` + ${SIGLA[s.atributo as AtributoDnd]}` : ""}${s.categoria === "Cura" ? " de cura" : ""}`;
  const forma = s.formato === "Alvo" ? (s.alcance === 0 ? "em si" : `alvo a ${s.alcance}`) : s.formato === "Raio" ? `raio ${s.tamanhoArea}, a ${s.alcance}`
    : s.formato === "Linha" ? `linha de ${s.alcance}` : s.formato === "Livre" ? "desenho" : `cone de ${s.tamanhoArea}`;
  return `${nivel} · ${s.uso === "bonus" ? "ação bônus" : "ação"} · ${efeito} · ${forma}${s.categoria === "Dano" ? ` · ${teste}` : ""}`;
}

// ------------------------------------------------------------ referências de equilíbrio
// Números aproximados que costumam funcionar no D&D 5e (faixas gerais, não tabelas copiadas).
// Servem para avisar quando algo foge muito; o mestre decide.

const media = (q: number, f: number) => (q * (f + 1)) / 2;

/** Dano médio esperado de uma magia, por nível e por formato (um alvo ou área). */
export function danoReferencia(nivel: number, area: boolean) {
  if (nivel <= 0) return area ? 4 : 6; // truque: ~1d10 num alvo, ~1d6 em área
  return area ? 7 + 7 * nivel : 6 + 9 * nivel;
}

export interface Aviso { nivel: "ok" | "alto" | "baixo"; texto: string }

export function avaliarMagia(s: Pick<Skill, "categoria" | "quantidade" | "faces" | "formato" | "nivelMagia" | "teste" | "metadeSePassar">): Aviso | null {
  if (s.categoria !== "Dano" && s.categoria !== "Cura") return null;
  const n = s.nivelMagia ?? 0;
  const area = s.formato !== "Alvo";
  const med = media(s.quantidade, s.faces);
  if (s.categoria === "Cura") {
    const ref = n === 0 ? 0 : 4.5 * n + 3;
    if (n === 0) return { nivel: "alto", texto: "Cura à vontade (truque) costuma quebrar o jogo: no D&D curar sempre gasta espaço de magia." };
    return med > ref * 1.5 ? { nivel: "alto", texto: `Cura média ${med.toFixed(0)}. Para nível ${n}, o comum é perto de ${ref.toFixed(0)} (mais o atributo).` } : null;
  }
  const ref = danoReferencia(n, area);
  // acertar sempre vale mais: o comum é dar menos dano
  const peso = s.teste === "nenhum" ? 1.35 : 1;
  const efetivo = med * peso;
  const txt = `Dano médio ${med.toFixed(0)}${s.teste === "nenhum" ? " (acerta sempre)" : ""}. Para ${n === 0 ? "um truque" : `nível ${n}`}${area ? " em área" : " num alvo"}, o comum é perto de ${ref}.`;
  if (efetivo > ref * 1.3) return { nivel: "alto", texto: txt + " Está forte demais." };
  if (efetivo < ref * 0.6) return { nivel: "baixo", texto: txt + " Está fraco para o nível." };
  return { nivel: "ok", texto: txt };
}

/** Referências para uma criatura feita para enfrentar um grupo de certo nível. */
export function referenciaInimigo(nivelGrupo: number) {
  const n = Math.max(1, nivelGrupo);
  return {
    ca: `${12 + Math.floor(n / 4)}–${14 + Math.floor(n / 3)}`,
    vida: `${8 + 7 * n}–${20 + 15 * n}`,
    acerto: `+${3 + Math.floor(n / 3)}`,
    dano: `${4 + 3 * n}–${7 + 4 * n} por turno`,
    cd: `${11 + Math.floor(n / 3)}`,
  };
}

/** Referências para armas e armaduras. */
export const REFERENCIA_EQUIP = {
  arma: "Armas comuns: 1d4 (adaga) a 1d12 ou 2d6 (armas grandes de duas mãos). Arma mágica soma +1 a +3.",
  armadura: "No D&D a armadura dá a CA: leve 11–12, média 13–15, pesada 16–18; escudo +2. Aqui ela soma na CA da ficha.",
  pocao: "Poção de cura simples cura perto de 2d4+2; as mais fortes 4d4+4 a 8d4+8.",
};
