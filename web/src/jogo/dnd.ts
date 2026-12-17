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

/** Limites das magias no D&D (iguais aos do servidor, em RegrasDnd.cs). */
export const LIM_DND = { skillDadosMax: 20, skillAlcanceMax: 30, skillRaioMax: 6, skillConeMax: 8, usos: 10 };
export const mod = (v: number) => Math.floor((v - 10) / 2);
export const sinal = (v: number) => (v >= 0 ? `+${v}` : `${v}`);
export const valorAtr = (p: Personagem, a: AtributoDnd) => p.dnd[a.toLowerCase() as "for"];

/** Skills do D&D da mesa, sem as propostas que ainda esperam o mestre (as antigas do Legado ficam escondidas). */
export const skillsDoSistema = (m: Mesa) => m.skills.filter((s) => !s.proposta && s.sistema === "dnd");
/** Propostas de skill esperando o mestre (o jogador recebe só as dele). */
export const propostasDeSkill = (m: Mesa) => m.skills.filter((s) => s.proposta && s.sistema === "dnd");

/** Turnos padrão de cada condição (igual ao servidor, Efeitos.Condicoes): mede o peso de uma duração diferente. */
const TURNOS_PADRAO: Record<string, number> = {
  envenenado: 3, queimando: 2, sangrando: 3, atordoado: 1, lento: 2, congelado: 1, regenerando: 3, derrubado: 1, atrasado: 1,
};

export function espacosLivres(p: Personagem, nivel: number) {
  if (nivel < 1 || nivel > 9) return Infinity;
  return Math.max(0, (p.dnd.espacos[nivel - 1] ?? 0) - (p.dnd.espacosUsados[nivel - 1] ?? 0));
}

/** Quantos usos sobram até o descanso (Infinity = sem esse limite). */
export function usosLivres(p: Personagem, s: Skill) {
  const max = s.usosPorDescanso ?? 0;
  if (max <= 0) return Infinity;
  return Math.max(0, max - (p.dnd.usosGastos?.[String(s.id)] ?? 0));
}

/** O que limita a skill, curto: "truque", "2º" ou "2×/curto". */
export function custoDnd(s: Skill, longo = false) {
  if ((s.usosPorDescanso ?? 0) > 0) return `${s.usosPorDescanso}×/${s.voltaNoDescanso === "longo" ? "longo" : "curto"}`;
  if ((s.nivelMagia ?? 0) === 0) return "truque";
  return longo ? `${s.nivelMagia}º nível` : `${s.nivelMagia}º`;
}

/** Por que a magia não pode ser usada agora (ou null). */
export function motivoMagiaDnd(m: Mesa, p: Personagem, s: Skill): string | null {
  const est = m.combate?.ativo ? m.combate.estados[String(p.id)] : undefined;
  if (!est) return "Fora de combate";
  if ((s.uso ?? "acao") === "bonus" ? est.bonusUsada : est.acaoUsada) return s.uso === "bonus" ? "Ação bônus já usada" : "Ação já usada";
  if ((s.nivelMagia ?? 0) > 0 && espacosLivres(p, s.nivelMagia!) === 0) return `Sem espaço de nível ${s.nivelMagia}`;
  if (usosLivres(p, s) === 0) return `Usos acabaram (volta no descanso ${s.voltaNoDescanso === "longo" ? "longo" : "curto"})`;
  return null;
}

/** Nome das condições para a descrição curta (igual ao catálogo do servidor). */
const NOME_COND: Record<string, string> = {
  envenenado: "Envenenado", queimando: "Queimando", sangrando: "Sangrando", atordoado: "Atordoado", lento: "Lento", congelado: "Congelado",
  regenerando: "Regenerando", derrubado: "Derrubado", atrasado: "Atrasado", invisivel: "Invisível", cego: "Cego", silenciado: "Silenciado",
  preso: "Preso", abencoado: "Abençoado", amaldicoado: "Amaldiçoado", provocado: "Provocado", amedrontado: "Amedrontado", acelerado: "Acelerado",
};

/** "+2 FOR", "+2 na CA", "+1 no acerto", "+1d4 de dano nos golpes" (igual ao servidor, RegrasDnd.TextoBuff). */
export function textoBuff(em: string | undefined, valor: number, faces: number | undefined, atributo: string) {
  const s = valor > 0 ? "+" : "";
  if (em === "ca") return `${s}${valor} na CA`;
  if (em === "acerto") return `${s}${valor} no acerto`;
  if (em === "dano") return (faces ?? 1) > 1 ? `+${valor}d${faces} de dano nos golpes` : `+${valor} de dano nos golpes`;
  return `${s}${valor} ${SIGLA[atributo as AtributoDnd] ?? atributo.toUpperCase()}`;
}

export function descreverDnd(s: Skill) {
  const nivel = (s.usosPorDescanso ?? 0) > 0 ? `${s.usosPorDescanso}× por descanso ${s.voltaNoDescanso === "longo" ? "longo" : "curto"}`
    : (s.nivelMagia ?? 0) === 0 ? "truque" : `nível ${s.nivelMagia}`;
  const teste = s.teste === "resistencia" ? `resistência de ${SIGLA[s.resistencia ?? "Des"]}${s.metadeSePassar ? " (metade)" : ""}`
    : s.teste === "nenhum" ? "acerta sempre" : `ataque contra a CA${s.rolagem === "vantagem" ? " com vantagem" : s.rolagem === "desvantagem" ? " com desvantagem" : ""}`;
  // buff sem valor só deixa a condição (Bênção, Invisibilidade)
  const efeito = s.categoria === "Buff" && s.quantidade === 0 ? `${NOME_COND[s.condicao] ?? (s.condicao || "efeito")} por ${s.duracaoBuff}t`
    : s.categoria === "Buff" ? `${textoBuff(s.buffEm, s.quantidade, s.faces, s.atributo)} por ${s.duracaoBuff}t${s.condicao ? ` + ${(NOME_COND[s.condicao] ?? s.condicao).toLowerCase()}` : ""}`
    : s.categoria === "Teleporte" ? `teleporte até ${s.alcance}` : s.categoria === "Invocacao" ? "invocação"
    : s.usaArma && s.categoria === "Dano" ? "dano da arma equipada"
    : `${s.quantidade}d${s.faces}${s.somaModificador ? ` + ${SIGLA[s.atributo as AtributoDnd]}` : ""}${s.categoria === "Cura" ? " de cura" : ""}`;
  const forma = s.formato === "Alvo" ? (s.alcance === 0 ? "em si" : s.usaArma && s.categoria === "Dano" ? "alvo no alcance da arma" : `alvo a ${s.alcance}`) : s.formato === "Raio" ? `raio ${s.tamanhoArea}, a ${s.alcance}`
    : s.formato === "Linha" ? `linha de ${s.alcance}` : s.formato === "Livre" ? "desenho" : `cone de ${s.tamanhoArea}`;
  // efeitos extras, curtinhos, no fim
  const extras = [
    (s.projeteis ?? 1) > 1 ? `${s.projeteis} projéteis${s.espalhar ? " espalhados" : ""}` : "",
    (s.rouboVida ?? 0) > 0 ? `rouba ${s.rouboVida}% do dano` : "",
    (s.empurrar ?? 0) > 0 ? `empurra ${s.empurrar}` : (s.empurrar ?? 0) < 0 ? `puxa ${-(s.empurrar ?? 0)}` : "",
    s.concentracao ? "🧠 concentração" : "",
    s.modoCura === "escudo" ? "escudo (vida temporária)" : s.modoCura === "limpar" ? "tira condições ruins" : s.modoCura === "reviver" ? "revive quem morreu" : "",
  ].filter(Boolean);
  return `${nivel} · ${s.uso === "bonus" ? "ação bônus" : "ação"} · ${efeito} · ${forma}${s.categoria === "Dano" ? ` · ${teste}` : ""}${extras.length ? ` · ${extras.join(" · ")}` : ""}`;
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

type MagiaAvaliada = Pick<Skill, "categoria" | "quantidade" | "faces" | "formato" | "nivelMagia" | "teste" | "metadeSePassar">
  & Partial<Pick<Skill, "uso" | "duracaoBuff" | "concentracao" | "buffEm" | "usosPorDescanso" | "voltaNoDescanso" | "somaModificador" | "condicao" | "duracaoCondicao" | "alcance" | "usaArma" | "rolagem" | "projeteis" | "rouboVida" | "empurrar" | "formato">>;

/** Escala de alcance no tabuleiro (o D&D original passa de 24 casas, que cobre o mapa todo). */
export const ALCANCE_TABULEIRO = "1 toque · truque 4 a 6 · magia de 1º e 2º círculo 6 a 8 · 3º círculo ou mais 8 a 10 · arco curto 8";

/** Avisos de equilíbrio de uma magia ou golpe, com o alcance junto. */
export function avaliarMagia(s: MagiaAvaliada): Aviso | null {
  const r = avaliarSemAlcance(s);
  const alc = s.alcance ?? 0;
  // só aviso (o mestre decide): truque passando de 6, o resto passando de 10
  const truque = (s.nivelMagia ?? 0) === 0 && (s.usosPorDescanso ?? 0) === 0;
  const teto = truque ? 6 : 10;
  if (alc <= teto || s.categoria === "Teleporte") return r;
  const txt = `Alcance ${alc} é muito no tabuleiro: ${alc >= 16 ? "pega quase o mapa todo" : "dá para atirar de muito longe, sem precisar se expor"}. ` +
    `Escala comum: ${ALCANCE_TABULEIRO}${truque ? " (truque: até 6)" : ""}.`;
  return { nivel: "alto", texto: r && r.nivel !== "ok" ? `${r.texto} ${txt}` : txt };
}

function avaliarSemAlcance(s: MagiaAvaliada): Aviso | null {
  const usos = s.usosPorDescanso ?? 0;
  // golpe de ação bônus à vontade = um ataque a mais em todo turno
  const golpe = s.categoria === "Dano" && (s.somaModificador || s.usaArma);
  if (golpe && s.uso === "bonus" && usos === 0 && (s.nivelMagia ?? 0) === 0)
    return { nivel: "alto", texto: "Golpe na ação bônus como truque dá um ataque a mais em todo turno (quase dobra o dano). O comum é 1 ou 2 usos por descanso curto." };
  if (s.usaArma && s.categoria === "Dano")
    return { nivel: "ok", texto: `Bate com a arma equipada: o dado, o atributo e o bônus mágico vêm dela${usos > 0 ? `, ${usos}× por descanso ${s.voltaNoDescanso === "longo" ? "longo" : "curto"}` : ""}.` };
  if (usos > 0) {
    // golpe com usos por descanso: compara como uma magia de nível baixo (curto ≈ 1º, longo ≈ 2º)
    const eq = s.voltaNoDescanso === "longo" ? 2 : 1;
    const extra = usos > 3 ? ` ${usos} usos por descanso é bastante: no 5e o comum é 1 a 3.` : "";
    if (s.categoria === "Buff") return { nivel: usos > 3 ? "alto" : "ok", texto: `Buff com usos por descanso: bom para golpes de guerreiro (ex.: "1 vez por descanso curto").${extra}` };
    if (s.categoria !== "Dano" && s.categoria !== "Cura") return extra ? { nivel: "alto", texto: extra.trim() } : null;
    const r = avaliarSemAlcance({ ...s, usosPorDescanso: 0, nivelMagia: eq });
    if (!r) return null;
    return { nivel: r.nivel === "ok" && usos > 3 ? "alto" : r.nivel, texto: r.texto.replace(`nível ${eq}`, `um golpe por descanso ${eq === 2 ? "longo" : "curto"}`) + extra };
  }
  if (s.categoria === "Buff") {
    if ((s.nivelMagia ?? 0) === 0 && s.quantidade > 0)
      return { nivel: "alto", texto: `Buff como truque fica ligado o tempo todo (dá para refazer todo turno${s.uso === "bonus" ? " com a ação bônus" : ""}). No 5e, buff que dura gasta espaço de magia (nível 1+), tem usos por descanso ou vale só até o próximo turno.${s.buffEm ? "" : " Bônus de atributo: +2 no valor = +1 no modificador; +1 só muda se o valor for ímpar."}` };
    const ref = s.buffEm === "ca" ? " Referência do 5e: +2 na CA (Escudo da Fé, 1º nível, concentração)." : s.buffEm === "acerto" ? " Referência do 5e: +1d4 nos ataques (Bênção, 1º nível) ou +1 (arma mágica)." : s.buffEm === "dano" ? " Referência do 5e: +1d4 (Favor Divino, 1º nível) a +2 (Fúria do bárbaro)." : "";
    return { nivel: (s.buffEm === "ca" || s.buffEm === "acerto") && s.quantidade > 2 ? "alto" : "ok", texto: "Buff com espaço de magia: dá para usar poucas vezes até o descanso longo. Usar de novo só renova a duração (não acumula)." + ref +
      (!s.concentracao && (s.duracaoBuff ?? 2) > 1 ? " No 5e, buff que dura costuma exigir concentração: sem ela, dá para empilhar vários." : "") };
  }
  if (s.categoria !== "Dano" && s.categoria !== "Cura") return null;
  const n = s.nivelMagia ?? 0;
  const area = s.formato !== "Alvo";
  const med = media(s.quantidade, s.faces);
  if (s.categoria === "Cura") {
    const ref = n === 0 ? 0 : 4.5 * n + 3;
    if (n === 0) return { nivel: "alto", texto: "Cura à vontade (truque) costuma quebrar o jogo: no 5e curar sempre gasta espaço de magia." };
    return med > ref * 1.5 ? { nivel: "alto", texto: `Cura média ${med.toFixed(0)}. Para nível ${n}, o comum é perto de ${ref.toFixed(0)} (mais o atributo).` } : null;
  }
  const ref = danoReferencia(n, area);
  // golpe: soma o modificador do atributo (perto de +3 para quem é bom nele)
  const comMod = med + (s.somaModificador ? 3 : 0);
  // acertar sempre vale mais: o comum é dar menos dano
  // vantagem acerta bem mais (perto de +20%); desvantagem, bem menos
  const peso = s.teste === "nenhum" ? 1.35 : s.rolagem === "vantagem" ? 1.2 : s.rolagem === "desvantagem" ? 0.8 : 1;
  // condição também é estrago: perder a vez vale muito; lento, veneno, fogo e sangramento valem alguns pontos
  // durar mais que o padrão pesa na mesma proporção (atordoado por 3 turnos vale 3 vezes mais)
  const base = s.condicao ? (s.condicao === "atordoado" || s.condicao === "congelado" ? 7 : 3) : 0;
  const padrao = TURNOS_PADRAO[s.condicao ?? ""] ?? 1;
  const cond = base * ((s.duracaoCondicao ?? 0) > 0 ? s.duracaoCondicao! / padrao : 1);
  const proj = s.formato === "Alvo" ? Math.max(1, s.projeteis ?? 1) : 1;
  const extra = ((s.rouboVida ?? 0) / 100) * comMod * 0.5 + Math.abs(s.empurrar ?? 0) * 0.75;
  const efetivo = comMod * proj * peso + cond + extra;
  const txt = `Dano médio ${(comMod * proj).toFixed(0)}${proj > 1 ? ` (${proj} projéteis)` : ""}${s.somaModificador ? " (com o atributo)" : ""}${s.teste === "nenhum" ? " (acerta sempre)" : ""}` +
    `${s.condicao ? `, mais a condição "${s.condicao}"${(s.duracaoCondicao ?? 0) > 0 ? ` por ${s.duracaoCondicao}t` : ""}` : ""}. Para ${n === 0 ? "um truque" : `nível ${n}`}${area ? " em área" : " num alvo"}, o comum é perto de ${ref}${s.condicao ? " (contando a condição)" : ""}.`;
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
  armadura: "No 5e a armadura dá a CA: leve 11–12, média 13–15, pesada 16–18; escudo +2. Aqui ela soma na CA da ficha.",
  pocao: "Poção de cura simples cura perto de 2d4+2; as mais fortes 4d4+4 a 8d4+8.",
};

// ------------------------------------------------------------ referências para itens
// Faixas gerais que costumam funcionar no D&D 5e (palavras e números nossos, não tabelas copiadas).

export const nivelDoGrupo = (m: Mesa) => {
  const h = m.personagens.filter((p) => !p.npc && !p.invocadoPor);
  return h.length ? Math.max(1, Math.round(h.reduce((t, p) => t + p.level, 0) / h.length)) : 1;
};

/** Bônus mágico que costuma aparecer em cada fase do jogo. */
export const bonusMagicoEsperado = (nivel: number) => (nivel >= 13 ? 3 : nivel >= 9 ? 2 : nivel >= 4 ? 1 : 0);

const avisos = (lista: (Aviso | null)[]) => lista.filter((a): a is Aviso => !!a);

export function avaliarArma(e: import("../tipos").Equipamento, nivelGrupo: number): Aviso[] {
  const med = media(e.quantidade, e.faces);
  const p = e.propriedades ?? [];
  const duas = p.includes("duasMaos"), leve = p.includes("leve"), pesada = p.includes("pesada"), longe = e.alcance > 2;
  const esp = bonusMagicoEsperado(nivelGrupo);
  return avisos([
    leve && med > 3.5 ? { nivel: "alto", texto: `Arma leve costuma ser d4 ou d6 (esta faz ${med.toFixed(1)} em média). Ela é leve justamente para lutar com duas.` } : null,
    !duas && !leve && med > 5.5 ? { nivel: "alto", texto: `Para uma mão, o comum vai até d10 (média 5,5). Só armas pesadas de duas mãos chegam a d12 ou 2d6.` } : null,
    duas && med > 7 ? { nivel: "alto", texto: `Duas mãos chega no máximo a d12 ou 2d6 (média 6,5–7). Esta faz ${med.toFixed(1)}.` } : null,
    pesada && !duas ? { nivel: "baixo", texto: "Arma pesada quase sempre é de duas mãos (machadão, espada grande)." } : null,
    longe && med > 5.5 ? { nivel: "alto", texto: "Arma de distância costuma ser d6 a d10 (arco longo d8, besta pesada d10)." } : null,
    (e.bonusMagico ?? 0) > esp ? { nivel: "alto", texto: `+${e.bonusMagico} é forte para um grupo de nível ${nivelGrupo}: o comum é +1 a partir do nível 4–5, +2 do 9 e +3 do 13.` } : null,
    { nivel: "ok", texto: `Dano médio ${med.toFixed(1)}${e.bonusMagico ? ` + ${e.bonusMagico} mágico` : ""} + atributo. Referência: adaga 1d4, espada 1d8, machadão 1d12.` },
  ]);
}

export const FAIXA_ARMADURA: Record<string, [number, number, string]> = {
  leve: [11, 12, "couro, couro batido: base + DES inteira"],
  media: [12, 15, "gibão de peles, camisão de malha, meia-armadura: base + DES até +2"],
  pesada: [14, 18, "cota de anéis, cota de malha, placas: só a base, sem DES"],
};

export function avaliarArmadura(e: import("../tipos").Equipamento, nivelGrupo: number): Aviso[] {
  if (e.tipo === "Escudo") {
    const total = (e.armadura || 2) + (e.bonusMagico ?? 0);
    return avisos([
      (e.armadura || 2) > 2 ? { nivel: "alto", texto: "Escudo comum dá +2 na CA; mais que isso só se for mágico (+1 a +3 por cima)." } : null,
      { nivel: "ok", texto: `Soma +${total} na CA. Ocupa a outra mão: não dá para usar com arma de duas mãos nem lutar com duas armas.` },
    ]);
  }
  const tipo = e.tipoArmadura;
  if (!tipo) return [{ nivel: "baixo", texto: "Escolha leve, média ou pesada para a CA ser calculada no jeito do 5e." }];
  const [min, max, ex] = FAIXA_ARMADURA[tipo];
  const ca = e.caBase ?? 0;
  const final = (des: number) => ca + (e.bonusMagico ?? 0) + (tipo === "leve" ? des : tipo === "media" ? Math.min(2, des) : 0);
  return avisos([
    ca < min || ca > max ? { nivel: ca > max ? "alto" : "baixo", texto: `Armadura ${NOME_TIPO[tipo]} costuma ter CA ${min}–${max} (${ex}).` } : null,
    (e.bonusMagico ?? 0) > bonusMagicoEsperado(nivelGrupo) ? { nivel: "alto", texto: `+${e.bonusMagico} é forte para um grupo de nível ${nivelGrupo}.` } : null,
    final(4) + 2 > 21 ? { nivel: "alto", texto: `Com escudo, alguém bem ágil chega a CA ${final(4) + 2}. Acima de 20 os inimigos quase não acertam.` } : null,
    { nivel: "ok", texto: `CA com DES +0: ${final(0)} · DES +2: ${final(2)} · DES +4: ${final(4)} (escudo soma +2).` },
  ]);
}
const NOME_TIPO: Record<string, string> = { leve: "leve", media: "média", pesada: "pesada" };

const PODER_RARIDADE: Record<string, number> = { comum: 0, incomum: 1, raro: 2, muitoRaro: 3, lendario: 4 };

export function avaliarItemMagico(e: import("../tipos").Equipamento): Aviso[] {
  const atr = [e.bonusFor, e.bonusDes, e.bonusCon, e.bonusInt, e.bonusSab ?? 0, e.bonusCar ?? 0].filter((v) => v > 0).reduce((a, b) => a + b, 0);
  // +2 num atributo vale mais ou menos +1 de CA ou de resistência
  const poder = (e.bonusCa ?? 0) + (e.bonusResistencia ?? 0) + atr / 2;
  const esperado = PODER_RARIDADE[e.raridade ?? "comum"];
  return avisos([
    poder > esperado ? { nivel: "alto", texto: `Forte para um item ${e.raridade === "muitoRaro" ? "muito raro" : e.raridade ?? "comum"}. O comum: incomum +1, raro +2, muito raro +3 (CA, resistência; +2 num atributo conta como +1).` } : null,
    poder >= 1 && !e.sintonizacao ? { nivel: "baixo", texto: "Item com bônus de CA, resistência ou atributo quase sempre pede sintonização (é o que segura o limite de 3)." } : null,
    poder === 0 ? { nivel: "ok", texto: "Sem bônus de número: bom para itens de história (uma chave, um medalhão que brilha perto de mortos-vivos)." } : null,
    poder > 0 && poder <= esperado ? { nivel: "ok", texto: "Na medida para a raridade." } : null,
  ]);
}

export function avaliarConsumivel(c: import("../tipos").Consumivel): Aviso[] {
  const med = media(c.quantidade, c.faces) + (c.bonusFixo ?? 0);
  if (c.efeito === "Cura") {
    const nivel = med <= 9 ? "comum (2d4+2)" : med <= 18 ? "maior (4d4+4)" : med <= 32 ? "superior (8d4+8)" : "suprema (10d4+20)";
    return [{ nivel: med > 50 ? "alto" : "ok", texto: `Cura média ${med.toFixed(0)}: no nível de uma poção ${nivel}. Quanto mais cura, mais rara e cara.` }];
  }
  if (c.efeito === "Dano") {
    const area = c.raio > 0;
    const ref = c.cd ? (area ? 10 : 12) : 5;
    return avisos([
      !c.cd ? { nivel: med > ref ? "alto" : "ok", texto: `Acerta direto, sem resistência: o comum é pouco dano (perto de 1d4–2d4). Este faz ${med.toFixed(0)}.` }
        : { nivel: med > ref * 1.4 ? "alto" : "ok", texto: `Dano médio ${med.toFixed(0)} com CD ${c.cd}. Frasco ou bomba comum: perto de 2d6–3d6 e CD 10–13; mais que isso é item raro (dano de magia de 1º–2º nível).` },
      c.cd && c.cd > 15 ? { nivel: "alto", texto: `CD ${c.cd} é alta para item: a maioria fica entre 10 e 13.` } : null,
    ]);
  }
  return [];
}

// ------------------------------------------------------------ ajuda na ficha (heróis e monstros)

/** Espaços de magia de um conjurador completo, por nível de personagem (índice 0 = nível 1). Tabela de mecânica do SRD 5.1. */
const ESPACOS_COMPLETO: number[][] = [
  [2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 1, 1, 1, 1], [4, 3, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 3, 2, 2, 1, 1],
];

/** Espaços de magia sugeridos para o nível: conjurador completo, meio conjurador (começa no nível 2) ou nenhum. */
export function espacosPara(tipo: "completo" | "meio" | "nenhum", nivel: number): number[] {
  const n = Math.min(20, Math.max(1, nivel));
  const linha = tipo === "completo" ? ESPACOS_COMPLETO[n - 1] : tipo === "meio" && n >= 2 ? ESPACOS_COMPLETO[Math.ceil(n / 2) - 1] : [];
  return Array.from({ length: 9 }, (_, i) => linha[i] ?? 0);
}

/** Vida sugerida: dado de vida cheio no 1º nível, a média depois, mais CON em cada nível. */
export const vidaSugerida = (dadoVida: number, nivel: number, con: number) =>
  Math.max(1, dadoVida + (nivel - 1) * (dadoVida / 2 + 1) + nivel * mod(con));

/** Matriz padrão do D&D, em ordem. */
export const MATRIZ_PADRAO = [15, 14, 13, 12, 10, 8];

/** Avisos sobre uma ficha D&D: compara com o que é comum para o nível (herói) ou para o grupo (monstro). */
/** comArmadura: a CA da ficha é a sem armadura; com armadura equipada, a CA final vem dela (não avisa sobre a CA). */
export function avaliarFicha(f: import("../tipos").FichaDnd, nivel: number, npc: boolean, nivelGrupo: number, comArmadura = false): Aviso[] {
  const avisos: Aviso[] = [];
  const vals = [f.for, f.des, f.con, f.int, f.sab, f.car];
  const p = 2 + Math.floor((Math.min(20, Math.max(1, nivel)) - 1) / 4);
  if (!npc) {
    // matriz padrão soma +5 nos modificadores; cada melhoria (níveis 4, 8...) vale +1
    const melhorias = [4, 8, 12, 16, 19].filter((x) => nivel >= x).length;
    const esperado = 5 + melhorias, soma = vals.reduce((t, v) => t + mod(v), 0);
    if (vals.some((v) => v > 20)) avisos.push({ nivel: "alto", texto: "Herói passa de 20 num atributo: no 5e, 20 é o máximo (só itens lendários passam disso)." });
    if (soma > esperado + 2) avisos.push({ nivel: "alto", texto: `Atributos fortes para o nível ${nivel}: os modificadores somam ${sinal(soma)}; o comum é perto de ${sinal(esperado)} (matriz padrão${melhorias ? ` + ${melhorias} melhoria${melhorias > 1 ? "s" : ""}` : ""}).` });
    else if (soma < esperado - 3) avisos.push({ nivel: "baixo", texto: `Atributos fracos: os modificadores somam ${sinal(soma)}; o comum é perto de ${sinal(esperado)}.` });
    const vs = vidaSugerida(f.dadoVida, nivel, f.con);
    if (f.vidaMax > vs * 1.35) avisos.push({ nivel: "alto", texto: `Vida ${f.vidaMax} é muita para o nível ${nivel} (sugestão ≈${vs}).` });
    else if (f.vidaMax < vs * 0.7) avisos.push({ nivel: "baixo", texto: `Vida ${f.vidaMax} é pouca para o nível ${nivel} (sugestão ≈${vs}).` });
    const maxCompleto = espacosPara("completo", nivel);
    if (f.espacos.some((n, i) => n > maxCompleto[i])) avisos.push({ nivel: "alto", texto: `Mais espaços de magia do que um conjurador completo tem no nível ${nivel} (${maxCompleto.filter((n) => n > 0).join("/")}).` });
    if (!comArmadura && f.ca > 20) avisos.push({ nivel: "alto", texto: `CA ${f.ca} sem armadura é muito alta: herói costuma ficar entre 12 e 18 com tudo somado.` });
  } else {
    const ref = referenciaInimigo(nivelGrupo);
    const faixa = (t: string) => t.split("–").map(Number);
    const [caMin, caMax] = faixa(ref.ca), [vMin, vMax] = faixa(ref.vida);
    const acerto = Math.max(mod(f.for), mod(f.des)) + p, acRef = Number(ref.acerto);
    if (comArmadura) { /* a CA final vem da armadura */ }
    else if (f.ca > caMax + 2) avisos.push({ nivel: "alto", texto: `CA ${f.ca} é difícil de acertar para um grupo de nível ${nivelGrupo} (comum ${ref.ca}).` });
    else if (f.ca < caMin - 2) avisos.push({ nivel: "baixo", texto: `CA ${f.ca} é fácil de acertar (comum ${ref.ca}).` });
    if (f.vidaMax > vMax * 1.5) avisos.push({ nivel: "alto", texto: `Vida ${f.vidaMax}: é um chefe para o grupo de nível ${nivelGrupo} (comum ${ref.vida}). Se for a ideia, ótimo.` });
    else if (f.vidaMax < vMin * 0.5) avisos.push({ nivel: "baixo", texto: `Vida ${f.vidaMax}: cai com um golpe (comum ${ref.vida}). Bom para capangas.` });
    if (acerto > acRef + 3) avisos.push({ nivel: "alto", texto: `Acerto ${sinal(acerto)} com arma: vai acertar quase sempre (comum ${ref.acerto}).` });
    if (avisos.length === 0) avisos.push({ nivel: "ok", texto: `À altura de um grupo de nível ${nivelGrupo}: CA ${ref.ca}, vida ${ref.vida}, acerto ${ref.acerto}.${comArmadura ? " A CA final, com a armadura, aparece na ficha." : ""}` });
  }
  return avisos;
}

/** Skill que bate com a arma equipada: mira com o alcance da arma (num alvo só). */
export function comArma(mesa: Mesa, ator: Personagem, s: Skill): Skill {
  if (!s.usaArma || s.categoria !== "Dano" || s.formato !== "Alvo") return s;
  const arma = mesa.equipamentos.find((e) => e.id === ator.armaId && e.tipo === "Arma");
  return { ...s, alcance: arma?.alcance ?? 1 };
}
