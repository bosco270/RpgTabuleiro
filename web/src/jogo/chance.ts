import { aliados } from "./lados";
import type { AtributoDnd, Mesa, Personagem, Skill } from "../tipos";
import { distanciaCorpos, tamanhoDe } from "./grade";
import { MAESTRIAS } from "./itens";

// =============================================================
//  Chance de acerto mostrada ao mirar (como nos jogos de tática).
//  É a mesma conta do servidor (MotorCombate.Dnd): d20 + bônus contra a CA,
//  1 natural sempre erra, 20 natural sempre acerta; vantagem rola dois e fica
//  com o maior. Só informa: quem decide o resultado continua sendo o servidor.
// =============================================================

/** Chance (0..1) de um d20 + bônus chegar em `alvo`, com 1 natural errando e 20 acertando. */
function chanceD20(bonus: number, alvo: number, modo: "" | "vantagem" | "desvantagem") {
  const p = Math.min(19, Math.max(1, 21 - (alvo - bonus))) / 20;
  return modo === "vantagem" ? 1 - (1 - p) ** 2 : modo === "desvantagem" ? p * p : p;
}

const ativo = (p: Personagem) => p.x !== null && p.y !== null && (p.vidaAtual > 0 || !!p.dnd2?.caido);

/** Vantagem e desvantagem da situação no tabuleiro (igual a Situacao, no servidor). */
function situacao(mesa: Mesa, atacante: Personagem, alvo: Personagem, aDistancia: boolean, rolagemSkill?: string) {
  let v = 0, d = 0;
  if (rolagemSkill === "vantagem") v++;
  if (rolagemSkill === "desvantagem") d++;
  const conds = mesa.combate?.estados?.[alvo.id]?.condicoes ?? [];
  if (conds.some((c) => c.tipo === "atordoado" || c.tipo === "congelado")) v++;
  if (alvo.dnd2?.caido) v++;
  if (conds.some((c) => c.tipo === "derrubado")) { if (aDistancia) d++; else v++; }
  const meu = mesa.combate?.estados?.[atacante.id]?.condicoes ?? [];
  const tem = (lista: { tipo: string }[], t: string) => lista.some((c) => c.tipo === t);
  if (tem(meu, "derrubado")) d++;
  // as mesmas regras do servidor (Situacao): invisível, cego, preso, medo
  if (tem(conds, "invisivel")) d++;
  if (tem(meu, "invisivel")) v++;
  if (tem(meu, "cego")) d++;
  if (tem(conds, "cego")) v++;
  if (tem(conds, "preso")) v++;
  if (tem(meu, "amedrontado")) d++;
  if (aDistancia && atacante.x !== null && atacante.y !== null) {
    const colado = mesa.personagens.some((o) => o.vidaAtual > 0 && o.x !== null && o.y !== null && !aliados(o, atacante)
      && distanciaCorpos({ x: atacante.x!, y: atacante.y! }, tamanhoDe(atacante), { x: o.x!, y: o.y! }, tamanhoDe(o)) <= 1);
    if (colado) d++;
  }
  // o mestre pode ter dado vantagem/desvantagem para a próxima rolagem de quem ataca
  const prox = mesa.combate?.estados?.[atacante.id]?.proximaRolagem;
  if (prox === "vantagem") v++;
  if (prox === "desvantagem") d++;
  return v > 0 && d === 0 ? "vantagem" : d > 0 && v === 0 ? "desvantagem" : "";
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
const rotuloModo = (m: string) => (m === "vantagem" ? " ⬆" : m === "desvantagem" ? " ⬇" : "");

/** "72% ⬆" para um ataque com a arma equipada, ou null se não der para calcular. */
export function chanceArma(mesa: Mesa, atacante: Personagem, alvo: Personagem): string | null {
  if (!atacante.dnd2 || !alvo.dnd2) return null;
  const arma = mesa.equipamentos.find((e) => e.id === atacante.armaId);
  const modo = situacao(mesa, atacante, alvo, (arma?.alcance ?? 1) > 1);
  const ma = mesa.maestriaArmas !== false && arma?.maestria ? MAESTRIAS[arma.maestria] : undefined;
  return pct(chanceD20(atacante.dnd2.acertoArma, alvo.dnd2.ca, modo)) + rotuloModo(modo) + (ma ? ` · ${ma.emoji} ${ma.nome}` : "");
}

/**
 * Chance de uma skill de dano pegar cada alvo: ataque contra a CA, ou o alvo falhar a resistência.
 * Devolve "Lobo 65%, Esqueleto 40%" (até 3 nomes) ou null quando não há teste (acerta sempre).
 */
export function chanceSkill(mesa: Mesa, atacante: Personagem, s: Skill, alvos: Personagem[]): string | null {
  if (!atacante.dnd2 || s.categoria !== "Dano") return null;
  const teste = s.teste ?? "ataque";
  if (teste === "nenhum") return null;
  const arma = s.usaArma ? mesa.equipamentos.find((e) => e.id === atacante.armaId && e.tipo === "Arma") : undefined;
  const mod = (s.somaModificador ? atacante.dnd2.mods[s.atributo as AtributoDnd] ?? 0 : 0) + (arma?.bonusMagico ?? 0);
  const partes: string[] = [];
  for (const a of alvos.filter((x) => x.id !== atacante.id && ativo(x) && x.dnd2).slice(0, 3)) {
    let txt: string;
    if (teste === "resistencia") {
      const atr = s.resistencia ?? "Des";
      const cd = s.somaModificador ? 8 + atacante.dnd2.prof + mod : atacante.dnd2.cd;
      // caído não resiste com força nem destreza
      const falha = a.dnd2!.caido && (atr === "For" || atr === "Des") ? 1 : 1 - chanceD20(a.dnd2!.resist[atr] ?? 0, cd, "");
      txt = `${pct(falha)} de falhar`;
    } else {
      const bonus = s.somaModificador ? atacante.dnd2.prof + mod : atacante.dnd2.acertoMagia;
      const modo = situacao(mesa, atacante, a, s.alcance > 1, s.rolagem);
      txt = pct(chanceD20(bonus, a.dnd2!.ca, modo)) + rotuloModo(modo);
    }
    partes.push(`${a.nome} ${txt}`);
  }
  return partes.length ? partes.join(", ") : null;
}
