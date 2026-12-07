// Cópia das contas de server/Dominio/Regras.cs usadas só para a
// prévia nos formulários do mestre. O servidor é quem vale.
import type { Equipamento, Skill } from "../tipos";

const teto = (v: number, d: number) => Math.ceil(v / d);

export function previaPersonagem(p: { for: number; des: number; con: number; int: number; level: number }, equips: (Equipamento | undefined)[]) {
  const soma = (k: "bonusFor" | "bonusDes" | "bonusCon" | "bonusInt") => equips.reduce((t, e) => t + (e?.[k] ?? 0), 0);
  const F = Math.max(0, p.for + soma("bonusFor")), D = Math.max(0, p.des + soma("bonusDes"));
  const C = Math.max(0, p.con + soma("bonusCon")), I = Math.max(0, p.int + soma("bonusInt"));
  const armadura = equips.find((e) => e?.tipo === "Armadura")?.armadura ?? 0;
  return {
    vida: 18 + C * 3 + F + Math.floor(1.5 * p.level),
    pa: 1 + teto(C, 2) + teto(I, 3),
    regen: teto(D, 2) + teto(I, 3),
    movimento: 3 + Math.floor(D / 3),
    skills: 1 + Math.floor(I / 6) + Math.floor(D / 6),
    armadura: Math.floor((C * 2) / 3) + armadura,
    aparo: C < 6 ? 0 : Math.min(80, 35 + (C - 6) * 5),
  };
}

export function custoSkill(s: Pick<Skill, "categoria" | "formato" | "quantidade" | "faces" | "duracaoBuff" | "alcance" | "tamanhoArea" | "recarga" | "hitbox">) {
  let custo: number;
  const max = s.quantidade * s.faces;
  if (s.categoria === "Cura") custo = max <= 10 ? 3 : max <= 15 ? 4 : max <= 25 ? 5 : 6;
  else if (s.categoria === "Buff") {
    custo = 4;
    if (s.quantidade > 3) custo += s.quantidade - 3;
    if (s.duracaoBuff > 3) custo += Math.floor((s.duracaoBuff - 2) / 2);
  } else if (s.categoria === "Teleporte") custo = 2 + Math.floor(s.alcance / 3);
  else if (s.categoria === "Invocacao") custo = 3 + 2 * (Math.min(3, Math.max(1, s.quantidade)) - 1) + (s.duracaoBuff > 3 ? 1 : 0);
  else custo = max <= 12 ? 2 : max <= 18 ? 3 : max <= 22 ? 4 : max <= 26 ? 5 : max <= 30 ? 6 : max <= 36 ? 7 : max <= 45 ? 8 : 9;

  if (s.categoria !== "Teleporte" && s.categoria !== "Invocacao") {
    custo += s.formato === "Raio" ? Math.max(1, s.tamanhoArea) : s.formato === "Cone" ? 1 + (s.tamanhoArea > 3 ? 1 : 0) : s.formato === "Linha" ? 1
      : s.formato === "Livre" ? ((n) => (n <= 1 ? 0 : n <= 5 ? 1 : n <= 12 ? 2 : 3))(s.hitbox?.length ?? 0) : 0;
    if (s.alcance >= 7) custo += 1;
  }
  if (s.recarga >= 3) custo -= 1;
  return Math.min(12, Math.max(1, custo));
}

/** Mesmas contas de Regras.PontosDeAtributo / TetoAtributo. */
export function limitesFicha(nivel: number) {
  return { total: 16 + (nivel - 1) + Math.floor(nivel / 2), teto: 7 + Math.floor((nivel - 1) / 2) };
}

export function nivelEquivalente(p: { for: number; des: number; con: number; int: number }) {
  const soma = p.for + p.des + p.con + p.int, maior = Math.max(p.for, p.des, p.con, p.int);
  for (let n = 1; n <= 20; n++) { const l = limitesFicha(n); if (l.total >= soma && l.teto >= maior) return n; }
  return "20+";
}
