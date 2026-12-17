import type { Skill } from "../tipos";
import {
  CONDICOES_BOAS, NOME_VEREDITO, TURNOS_CONDICAO, analisar, casasDaArea, circuloMax, degrauTruque,
  type Analise, type Para,
} from "./equilibrio";

// =============================================================
//  O que a ajuda de equilíbrio fala além do número: combos que quebram o jogo, sugestões que o próprio
//  motor testou (com botão "Aplicar") e skills parecidas da mesa para comparar.
// =============================================================

export interface Dica { nivel: "alto" | "baixo" | "info"; texto: string }
export interface Sugestao { texto: string; mudar: Partial<Skill>; depois: Analise }
type Modelo = { id: number; level: number; vidaMax: number };
type S = Skill;

const truque = (s: S) => (s.nivelMagia ?? 0) === 0 && (s.usosPorDescanso ?? 0) === 0;
/** Escala de alcance no tabuleiro (o D&D original passa de 24 casas, que cobre o mapa todo). */
export const ALCANCE_TABULEIRO = "1 toque · truque 4 a 6 · magia de 1º e 2º círculo 6 a 8 · 3º círculo ou mais 8 a 10 · arco curto 8";
const PERDE_A_VEZ = new Set(["atordoado", "congelado"]);
const CONTROLE_FORTE = new Set(["atordoado", "preso", "cego", "amedrontado", "silenciado"]);

/** Os avisos de regra: o que costuma quebrar o jogo ou não faz o que o mestre pensa. */
export function alertas(s: S, n: number, para: Para = "heroi", modelos: Modelo[] = []): Dica[] {
  const d: Dica[] = [];
  const add = (nivel: Dica["nivel"], texto: string) => d.push({ nivel, texto });
  const usos = s.usosPorDescanso ?? 0;
  const area = s.formato !== "Alvo";
  const boa = (c: string) => CONDICOES_BOAS.has(c);
  const condTurnos = !s.condicao ? 0 : s.categoria === "Buff" ? Math.max(1, s.duracaoBuff ?? 1) : (s.duracaoCondicao ?? 0) > 0 ? s.duracaoCondicao! : TURNOS_CONDICAO[s.condicao] ?? 1;

  // ---- o que não faz sentido (provavelmente um engano no "Atinge")
  if (s.categoria === "Dano" && s.afeta === "Aliados") add("alto", "Dano que só pega aliados: confira o \"Atinge\" (o comum é \"Só inimigos\").");
  if (s.categoria === "Cura" && s.afeta === "Inimigos") add("alto", "Cura que só pega inimigos: confira o \"Atinge\".");
  if (s.categoria === "Buff" && s.afeta === "Inimigos" && (s.quantidade > 0 || boa(s.condicao))) add("alto", "Buff bom em inimigos: confira o \"Atinge\" ou o sinal do valor (negativo enfraquece).");
  if (s.categoria === "Buff" && (s.afeta === "Aliados" || s.afeta === "Proprio") && (s.quantidade < 0 || (s.condicao && !boa(s.condicao)))) add("alto", "Enfraquece aliados: confira o \"Atinge\".");
  if (s.categoria === "Buff" && s.quantidade === 0 && !s.condicao) add("alto", "Buff sem valor e sem condição não faz nada. Escolha o valor ou uma condição.");
  if (s.concentracao && (s.categoria === "Dano" || s.categoria === "Cura") && !s.condicao && !s.superficie)
    add("info", "Concentração aqui não muda nada: não há efeito que dure (condição ou chão). Ela só faz sentido em buff, controle ou área que fica.");

  // ---- limite errado para o tamanho do efeito
  if (para === "heroi" && (s.nivelMagia ?? 0) > circuloMax(n))
    add("info", `Um grupo de nível ${n} ainda não tem espaço de ${s.nivelMagia}º nível (vai até ${circuloMax(n)}º). Por enquanto, só dá para usar lendo de um pergaminho.`);
  if (truque(s)) {
    if (s.categoria === "Buff" && (s.quantidade > 0 || boa(s.condicao)))
      add("alto", `Buff como truque fica ligado o tempo todo (dá para refazer todo turno${s.uso === "bonus" ? " com a ação bônus" : ""}). No 5e, buff que dura gasta espaço de magia, tem usos por descanso ou vale só até o próximo turno.`);
    if (s.categoria === "Cura") add("alto", s.modoCura === "reviver" ? "Reviver à vontade tira o perigo da morte: no 5e, Revivificar é magia de 3º nível."
      : s.modoCura === "limpar" ? "Tirar condições à vontade apaga veneno, medo e prisão de graça: no 5e é magia de 2º nível."
      : "Cura à vontade costuma quebrar o jogo: no 5e curar sempre gasta espaço de magia (ou é um golpe com usos por descanso).");
    if (s.categoria === "Dano" && s.uso === "bonus" && (s.somaModificador || s.usaArma))
      add("alto", "Golpe na ação bônus como truque dá um ataque a mais em todo turno (quase dobra o dano). O comum é 1 ou 2 usos por descanso curto.");
    if (s.categoria === "Teleporte" && s.uso === "bonus" && s.alcance > 3 && para === "heroi")
      add("alto", "Teleporte à vontade na ação bônus: ninguém consegue alcançar nem prender quem tem isso. Passo Nebuloso (6 casas) é magia de 2º nível.");
    if (s.categoria === "Dano" && n >= 5)
      add("info", `No 5e os truques crescem sozinhos (2 dados no nível 5, 3 no 11, 4 no 17). Aqui não: para um grupo de nível ${n}, um truque costuma ter ${degrauTruque(n)}× os dados do nível 1.`);
  }
  if (usos > 3) add("info", `${usos} usos por descanso é bastante: no 5e o comum é 1 a 3.`);

  // ---- combos que costumam quebrar
  if (s.condicao && PERDE_A_VEZ.has(s.condicao) && area && s.categoria !== "Cura")
    add("alto", `Fazer perder a vez em área é o efeito mais forte do jogo: no 5e só magias de nível alto fazem isso, e com resistência${s.teste === "resistencia" ? "" : " (esta não tem resistência)"}.`);
  if (s.condicao && PERDE_A_VEZ.has(s.condicao) && s.teste === "nenhum") add("alto", "Perder a vez sem chance de escapar (acerta sempre) trava o inimigo: dê resistência ou ataque contra a CA.");
  if (s.condicao && !boa(s.condicao) && condTurnos >= 4) add("alto", `${s.condicao} por ${condTurnos} turnos é muito: a luta toda costuma durar 3 a 5 rodadas.`);
  if (s.condicao && CONTROLE_FORTE.has(s.condicao) && !s.concentracao && !truque(s) && condTurnos >= 2 && s.categoria === "Buff")
    add("baixo", "No 5e, controle que dura (medo, cegueira, prisão) costuma exigir concentração: assim não dá para empilhar vários.");
  if ((s.rouboVida ?? 0) >= 100) add("alto", "Roubar todo o dano deixa quem usa quase sem perder vida. Toque Vampírico rouba metade.");
  if (Math.abs(s.empurrar ?? 0) >= 3 && area) add("info", "Empurrar longe em área pode jogar vários inimigos no fogo ou para fora do alcance de uma vez. É divertido, mas pesa.");
  if ((s.projeteis ?? 1) > 5) add("info", `${s.projeteis} projéteis: cada um rola dano; com acerto, cada um rola ataque (a crônica fica longa).`);
  if (area && casasDaArea(s) >= 45) add("info", `Área enorme (${casasDaArea(s)} casas): pega quase todo mundo num mapa pequeno.`);
  if (s.categoria === "Buff" && !s.buffEm && s.quantidade !== 0 && s.atributo !== "For" && s.atributo !== "Des")
    add("info", `+${Math.abs(s.quantidade)} em ${s.atributo} mexe pouco (+2 no valor = +1 no modificador). Buffs de CA, acerto ou dano são mais claros.`);
  if (s.categoria === "Invocacao") {
    const mo = modelos.find((m) => m.id === s.modeloId);
    if ((s.duracaoBuff ?? 0) === 0) add("info", "A criatura fica até cair. No 5e as invocações duram perto de 10 rodadas (a luta toda) e pedem concentração.");
    if (mo && mo.level > n + 1) add("alto", `A criatura é de nível ${mo.level}, acima do grupo (nível ${n}): ela pode resolver a luta sozinha.`);
    if (s.quantidade >= 3) add("info", "Três criaturas são três turnos a mais na ordem: a rodada demora mais.");
  }

  // ---- alcance no tabuleiro
  const alc = s.alcance ?? 0;
  const teto = truque(s) ? 6 : 10;
  if (alc > teto && s.categoria !== "Teleporte" && s.formato !== "Livre" && s.formato !== "Linha")
    add("alto", `Alcance ${alc} é muito no tabuleiro: ${alc >= 16 ? "pega quase o mapa todo" : "dá para atirar de muito longe, sem precisar se expor"}. Escala comum: ${ALCANCE_TABULEIRO}${truque(s) ? " (truque: até 6)" : ""}.`);
  return d;
}

// ------------------------------------------------------------ sugestões que o motor testou

const NOME_CAMPO: Partial<Record<keyof Skill, string>> = {
  quantidade: "Dados", faces: "Dado", nivelMagia: "Nível", tamanhoArea: "Área", duracaoCondicao: "Condição", duracaoBuff: "Duração",
  alcance: "Alcance", usosPorDescanso: "Usos", projeteis: "Projéteis",
};

function descrever(s: S, m: Partial<Skill>): string {
  const partes: string[] = [];
  for (const [k, v] of Object.entries(m) as [keyof Skill, unknown][]) {
    if (k === "concentracao") partes.push(v ? "Exigir concentração" : "Tirar a concentração");
    else if (k === "teste") partes.push(v === "ataque" ? "Acerta sempre → ataque contra a CA" : v === "resistencia" ? "Ataque → resistência" : String(v));
    else if (k === "uso") partes.push(v === "acao" ? "Ação bônus → ação" : "Ação → ação bônus");
    else if (k === "afeta") partes.push("Atinge todo mundo → só inimigos");
    else if (k === "rolagem") partes.push("Tirar a vantagem");
    else if (k === "voltaNoDescanso") partes.push(v === "longo" ? "Usos voltam só no descanso longo" : "Usos voltam no descanso curto");
    else if (k === "condicao") partes.push(v ? `Condição: ${s.condicao} → ${v}` : `Tirar a condição (${s.condicao})`);
    else if (k === "quantidade" && s.categoria === "Dano" || k === "quantidade" && s.categoria === "Cura")
      partes.push(`Dados: ${s.quantidade}d${s.faces} → ${v}d${m.faces ?? s.faces}`);
    else if (k === "faces" && m.quantidade == null) partes.push(`Dado: ${s.quantidade}d${s.faces} → ${s.quantidade}d${v}`);
    else if (k === "faces") continue;
    else if (k === "quantidade") partes.push((s.categoria === "Invocacao" ? `Criaturas: ` : `Valor: `) + `${s.quantidade} → ${v}`);
    else if (k === "nivelMagia") partes.push(`Nível: ${s.nivelMagia ? `${s.nivelMagia}º` : "truque"} → ${v ? `${v}º` : "truque"}`);
    else if (k === "duracaoCondicao" || k === "duracaoBuff") partes.push(`${NOME_CAMPO[k]}: ${(s[k] as number) || TURNOS_CONDICAO[s.condicao] || 1}t → ${v}t`);
    else partes.push(`${NOME_CAMPO[k] ?? k}: ${s[k] as number} → ${v}`);
  }
  return partes.join(" · ");
}

/**
 * Mudanças de um campo que levam a skill para "na medida", testadas no próprio motor. As que mudam menos o
 * jeito da skill vêm primeiro (mexer nos dados antes de mexer no nível). Só sugere quando está fora da medida.
 */
export function sugestoes(s: S, n: number, para: Para = "heroi", modelos: Modelo[] = []): Sugestao[] {
  const agora = analisar(s, n, para, modelos);
  if (agora.veredito === "ok") return [];
  const forte = agora.razao > 1;
  const cands: { mudar: Partial<Skill>; custo: number }[] = [];
  const c = (mudar: Partial<Skill>, custo: number) => cands.push({ mudar, custo });
  const usos = s.usosPorDescanso ?? 0, nivel = s.nivelMagia ?? 0;

  if ((s.categoria === "Dano" && !s.usaArma) || (s.categoria === "Cura" && !s.modoCura?.match(/limpar|reviver/)) || (s.categoria === "Buff" && s.buffEm === "dano"))
    for (let q = 1; q <= (s.categoria === "Buff" ? 4 : 20); q++) if (q !== s.quantidade) c({ quantidade: q }, 0);
  if (s.categoria === "Dano" && !s.usaArma) for (const f of [4, 6, 8, 10, 12]) if (f !== s.faces) c({ faces: f }, 0.05);
  if (s.categoria === "Buff" && s.buffEm !== "dano" && s.quantidade !== 0)
    for (let v = 1; v <= 4; v++) if (v !== Math.abs(s.quantidade)) c({ quantidade: Math.sign(s.quantidade) * v }, 0);
  if (s.categoria === "Buff") for (let t = 1; t <= 5; t++) if (t !== s.duracaoBuff) c({ duracaoBuff: t }, 0.05);
  if (s.categoria === "Buff" && !s.concentracao && forte) c({ concentracao: true }, 0.1);
  if (s.condicao && s.categoria !== "Buff") {
    const t = (s.duracaoCondicao ?? 0) || TURNOS_CONDICAO[s.condicao] || 1;
    for (let k = 1; k <= 4; k++) if (k !== t) c({ duracaoCondicao: k }, 0.05);
  }
  if (s.formato === "Raio" || s.formato === "Cone") for (const a of [s.tamanhoArea - 1, s.tamanhoArea + 1]) if (a >= (s.formato === "Cone" ? 2 : 1) && a <= 4) c({ tamanhoArea: a }, 0.1);
  if (s.teste === "nenhum" && s.categoria === "Dano" && forte) c({ teste: "ataque" }, 0.1);
  if (s.rolagem === "vantagem" && forte) c({ rolagem: "" }, 0.1);
  if ((s.projeteis ?? 1) > 1) for (let p = 1; p <= 6; p++) if (p !== s.projeteis) c({ projeteis: p }, 0.05);
  if (s.afeta === "Todos" && s.formato !== "Alvo" && !forte && s.categoria === "Dano") c({ afeta: "Inimigos" }, 0.1);
  if (s.uso === "bonus" && forte) c({ uso: "acao" }, 0.15);
  if (usos > 1 && forte) c({ usosPorDescanso: usos - 1 }, 0.15);
  if (usos === 0) for (const k of [nivel - 1, nivel + 1, nivel + 2]) if (k >= 0 && k <= 9 && (para === "monstro" || k <= Math.max(circuloMax(n), nivel))) c({ nivelMagia: k }, 0.2);
  if (s.categoria === "Teleporte") for (let a = 1; a <= 12; a++) if (a !== s.alcance) c({ alcance: a }, 0);
  if (s.categoria === "Invocacao") for (let q = 1; q < s.quantidade; q++) c({ quantidade: q }, 0);
  if (s.categoria === "Invocacao") for (let t = 1; t <= 5; t++) if (t !== s.duracaoBuff) c({ duracaoBuff: t }, 0.05);
  if (usos > 0 && s.voltaNoDescanso !== "longo" && forte) c({ voltaNoDescanso: "longo" }, 0.15);
  if (usos > 0 && s.voltaNoDescanso === "longo" && !forte) c({ voltaNoDescanso: "curto" }, 0.15);
  if (s.condicao && s.categoria === "Dano" && forte) c({ condicao: "" }, 0.3);
  if (s.condicao && PERDE_A_VEZ.has(s.condicao) && forte) c({ condicao: "derrubado" }, 0.25);
  if (s.teste === "ataque" && s.formato !== "Alvo" && s.categoria === "Dano" && forte) c({ teste: "resistencia" }, 0.1);

  const testar = (mudar: Partial<Skill>, custo: number) => {
    const depois = analisar({ ...s, ...mudar }, n, para, modelos);
    return { mudar, depois, nota: Math.abs(Math.log(depois.razao)) + custo };
  };
  const naMedida = (x: { depois: Analise }) => x.depois.veredito === "ok" && x.depois.razao >= 0.7 && x.depois.razao <= 1.2;
  const todas = cands.map(({ mudar, custo }) => testar(mudar, custo));
  let testadas = todas.filter(naMedida);
  // nenhuma mudança sozinha basta: tenta duas juntas, entre as que mais andaram na direção certa
  if (testadas.length === 0) {
    const melhores = todas.filter((x) => (forte ? x.depois.razao < agora.razao : x.depois.razao > agora.razao))
      .sort((a, b) => a.nota - b.nota);
    const umaPorCampo = melhores.filter((x, i) => melhores.findIndex((y) => Object.keys(y.mudar)[0] === Object.keys(x.mudar)[0]) === i).slice(0, 6);
    for (let i = 0; i < umaPorCampo.length; i++)
      for (let j = i + 1; j < umaPorCampo.length; j++)
        testadas.push(testar({ ...umaPorCampo[i].mudar, ...umaPorCampo[j].mudar }, 0.3));
    // dentro de cada par de campos, a melhor combinação de valores
    for (const a of melhores) for (const b of melhores) {
      const ka = Object.keys(a.mudar)[0], kb = Object.keys(b.mudar)[0];
      if (ka < kb) testadas.push(testar({ ...a.mudar, ...b.mudar }, 0.3));
    }
    testadas = testadas.filter(naMedida);
  }
  // uma por campo, as melhores primeiro
  const porCampo = new Map<string, (typeof testadas)[number]>();
  for (const t of testadas.sort((a, b) => a.nota - b.nota)) {
    const k = Object.keys(t.mudar).join("+");
    if (!porCampo.has(k)) porCampo.set(k, t);
  }
  return [...porCampo.values()].slice(0, 3).map((t) => ({ texto: descrever(s, t.mudar), mudar: t.mudar, depois: t.depois }));
}

// ------------------------------------------------------------ parecidas da mesa

/** Até 3 skills da mesa do mesmo tipo e limite parecido, para o mestre comparar. */
export function parecidas(s: S, todas: S[], n: number, para: Para = "heroi", modelos: Modelo[] = []): { s: S; a: Analise }[] {
  const eq = (x: S) => ((x.usosPorDescanso ?? 0) > 0 ? (x.voltaNoDescanso === "longo" ? 2 : 1) : x.nivelMagia ?? 0);
  const area = (x: S) => x.formato !== "Alvo";
  return todas
    .filter((x) => x.id !== s.id && x.categoria === s.categoria && !x.proposta && x.sistema === "dnd")
    .map((x) => ({ s: x, dist: Math.abs(eq(x) - eq(s)) + (area(x) !== area(s) ? 1 : 0) + (x.uso !== s.uso ? 0.5 : 0) }))
    .sort((a, b) => a.dist - b.dist)
    .slice(0, 3)
    .map(({ s: x }) => ({ s: x, a: analisar(x, n, para, modelos) }));
}

/** Uma linha para listas e propostas: o veredito e o aviso mais sério. */
export function resumoEquilibrio(s: S, n: number, para: Para = "heroi", modelos: Modelo[] = []): { nivel: "ok" | "alto" | "baixo"; texto: string } {
  const a = analisar(s, n, para, modelos);
  const al = alertas(s, n, para, modelos).find((d) => d.nivel === "alto");
  const nivel = al || a.veredito === "forte" || a.veredito === "muito forte" ? "alto" : a.veredito === "fraco" ? "baixo" : "ok";
  return { nivel, texto: `${NOME_VEREDITO[a.veredito]}. ${a.resumo}${al ? ` ${al.texto}` : ""}` };
}
