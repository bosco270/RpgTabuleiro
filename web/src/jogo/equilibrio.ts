import type { Mapa, Skill } from "../tipos";
import { area } from "./grade";

// =============================================================
//  Ajuda de equilíbrio do construtor de skills.
//  Mede quanto uma skill "vale" por uso, em pontos de dano (o que ela tira, cura, protege ou atrapalha, tudo
//  convertido para dano), e compara com o que uma magia ou golpe do 5e costuma valer com o mesmo limite.
//  São médias para um grupo típico, não uma simulação: servem para o mestre ver de longe se fugiu muito.
//  Números de referência: faixas gerais do 5e (dano de magia por nível, monstros por nível), com palavras nossas.
// =============================================================

/** Quem vai usar a skill muda a régua: vilão pode ter golpes mais fortes que herói. */
export type Para = "heroi" | "monstro";
export type Veredito = "fraco" | "ok" | "forte" | "muito forte";

export interface Parte { rotulo: string; valor: number }
export interface Analise {
  /** Quanto vale por uso (pontos de dano equivalentes). */
  valor: number;
  /** Quanto costuma valer uma skill com o mesmo limite (nível, usos, ação). */
  referencia: number;
  razao: number;
  veredito: Veredito;
  /** De onde vem o valor, do maior para o menor. */
  partes: Parte[];
  /** O limite em palavras ("magia de 3º nível em área", "golpe 2× por descanso curto"). */
  limite: string;
  /** Uma linha para listas: "Vale ~24; o comum é ~21." */
  resumo: string;
}

// ------------------------------------------------------------ o grupo e os inimigos típicos, por nível

const nv = (n: number) => Math.min(20, Math.max(1, Math.round(n)));
export const prof = (n: number) => 2 + Math.floor((nv(n) - 1) / 4);
/** Modificador do atributo principal de quem usa (o comum: 16 no começo, 18 no 4, 20 no 8). */
export const modPrincipal = (n: number) => (nv(n) < 4 ? 3 : nv(n) < 8 ? 4 : 5);
/** Ataques por turno de um herói que luta com arma (ataque extra no 5, mais um no 11). */
const ataques = (n: number) => (nv(n) >= 11 ? 3 : nv(n) >= 5 ? 2 : 1);
/** Dano por turno: herói e inimigo típicos do nível. */
export const dprAliado = (n: number) => 0.65 * (4.5 + modPrincipal(n)) * ataques(n);
export const dprInimigo = (n: number) => 5.5 + 3.5 * nv(n);

/** Dano de magia "no papel" por nível (índice 0 = truque): um alvo e cada alvo de uma área. */
const UM_ALVO = [5.5, 11, 16.5, 27.5, 33, 44, 55, 60.5, 66, 82.5];
const POR_ALVO_AREA = [3.5, 7, 14, 21, 24.5, 28, 38.5, 42, 45.5, 49];
/** Truque cresce nos níveis 5, 11 e 17 (no 5e os dados sobem sozinhos; aqui o mestre ajusta). */
export const degrauTruque = (n: number) => 1 + (nv(n) >= 5 ? 1 : 0) + (nv(n) >= 11 ? 1 : 0) + (nv(n) >= 17 ? 1 : 0);
/** Maior círculo de magia que um conjurador completo do nível já tem. */
export const circuloMax = (n: number) => Math.min(9, Math.ceil(nv(n) / 2));

export const media = (q: number, f: number) => (q * (Math.max(1, f) + 1)) / 2;

// ------------------------------------------------------------ o que cada condição vale, por turno e por alvo

/** Dano (ou cura) por turno das condições que mexem na vida (igual ao servidor, Efeitos.Condicoes). */
const DADO_CONDICAO: Record<string, number> = { envenenado: 2.5, queimando: 3.5, sangrando: 2, regenerando: 2.5 };
/** Turnos padrão (igual ao servidor): duração 0 numa skill de dano vale o padrão. */
export const TURNOS_CONDICAO: Record<string, number> = {
  envenenado: 3, queimando: 2, sangrando: 3, atordoado: 1, lento: 2, congelado: 1, regenerando: 3, derrubado: 1, atrasado: 1,
  invisivel: 3, cego: 2, silenciado: 2, preso: 2, abencoado: 3, amaldicoado: 3, provocado: 2, amedrontado: 2, acelerado: 2,
};
/** Peso das condições de controle: fração do dano por turno do alvo que ela tira (ou soma, nas boas). */
const PESO_CONDICAO: Record<string, number> = {
  // desvantagem nos ataques tira perto de 35% do dano; vantagem de quem bate nele soma mais um pouco
  atordoado: 1, preso: 0.45, congelado: 0.25, cego: 0.55, amedrontado: 0.35, silenciado: 0.35, derrubado: 0.3,
  amaldicoado: 0.3, provocado: 0.15, lento: 0.2, atrasado: 0.1,
  // as boas: invisível ataca com vantagem e apanha com desvantagem; abençoado soma 1d4 no ataque e na resistência
  invisivel: 0.8, abencoado: 0.3, acelerado: 0.25,
};
export const CONDICOES_BOAS = new Set(["regenerando", "invisivel", "abencoado", "acelerado"]);

/** Quanto uma condição vale por alvo durante `turnos` turnos, para um grupo de nível n. */
export function valorCondicao(c: string, turnos: number, n: number): number {
  if (!c) return 0;
  if (DADO_CONDICAO[c] != null) return DADO_CONDICAO[c] * turnos;
  const dpr = CONDICOES_BOAS.has(c) ? dprAliado(n) : dprInimigo(n);
  return (PESO_CONDICAO[c] ?? 0.2) * dpr * turnos;
}

/** O que o chão faz com quem fica nele (o fogo queima, o óleo e o gelo deixam lento...). */
const CONDICAO_DO_CHAO: Record<string, string> = { fogo: "queimando", veneno: "envenenado", oleo: "lento", gelo: "lento" };

// ------------------------------------------------------------ quantos alvos uma área pega

const MAPA_VAZIO: Mapa = { largura: 31, altura: 31, imagemFundo: null, obstaculos: [], clima: "", nevoa: false, reveladas: [], superficies: [] } as unknown as Mapa;

/** Quantas casas a área cobre (num mapa vazio). */
export function casasDaArea(s: Pick<Skill, "formato" | "alcance" | "tamanhoArea" | "hitbox">): number {
  if (s.formato === "Alvo") return 1;
  const o = { x: 15, y: 15 };
  const alvo = s.formato === "Raio" ? { x: 15 + Math.min(4, Math.max(0, s.alcance)), y: 15 } : { x: 16, y: 15 };
  return Math.max(1, area(MAPA_VAZIO, s, o, alvo).length);
}

/**
 * Inimigos que uma área costuma pegar: 2 numa área de raio 2 (25 casas), e o tamanho pesa de leve (eles não
 * ficam todos juntos). É a mesma conta da régua do 5e para dano em área.
 */
export function fatorArea(casas: number) {
  return casas <= 1 ? 1 : Math.min(1.35, Math.max(0.6, Math.pow(casas / 25, 0.2)));
}
export const alvosInimigos = (casas: number) => (casas <= 1 ? 1 : 2 * fatorArea(casas));
/** Aliados num buff ou cura em área (contando quem usa, quando pega nele). */
export const alvosAliados = (casas: number) => (casas <= 1 ? 1 : Math.min(2.5, 1 + (casas - 1) / 6));

// ------------------------------------------------------------ a régua: quanto costuma valer com esse limite

type Avaliada = Pick<Skill, "categoria" | "quantidade" | "faces" | "formato" | "alcance" | "tamanhoArea"> & Partial<Skill>;

export function limiteDe(s: Avaliada): string {
  const usos = s.usosPorDescanso ?? 0, n = s.nivelMagia ?? 0;
  const lim = usos > 0 ? `${usos}× por descanso ${s.voltaNoDescanso === "longo" ? "longo" : "curto"}` : n === 0 ? "truque" : `${n}º nível`;
  return `${lim}${s.uso === "bonus" ? ", ação bônus" : ""}`;
}

/** Nível de magia equivalente: golpe por descanso curto ≈ 1º, longo ≈ 2º. */
const nivelEquivalente = (s: Avaliada) => ((s.usosPorDescanso ?? 0) > 0 ? (s.voltaNoDescanso === "longo" ? 2 : 1) : s.nivelMagia ?? 0);

export function referencia(s: Avaliada, n: number, para: Para): number {
  const area = s.formato !== "Alvo" && s.categoria === "Dano";
  const eq = nivelEquivalente(s);
  let ref = area ? POR_ALVO_AREA[eq] * 2 : UM_ALVO[eq];
  if (eq === 0) ref *= degrauTruque(n);
  const usos = s.usosPorDescanso ?? 0;
  if (usos > 2) ref *= Math.sqrt(2 / usos); // muitos usos: cada um vale menos
  if (s.uso === "bonus") ref *= 0.6; // ação bônus vem por cima da ação
  if (s.categoria === "Cura") ref *= 0.7; // 1 de vida curada vale menos que 1 de dano (Curar Ferimentos 1d8+3 ≈ 1º nível)
  if (para === "monstro") ref *= 1.4; // golpes de vilão costumam ser mais pesados (e o mestre só tem um)
  return ref;
}

// ------------------------------------------------------------ quanto a skill vale

export function analisar(s: Avaliada, nivelGrupo: number, para: Para = "heroi", modelos: { id: number; level: number; vidaMax: number }[] = []): Analise {
  const n = nv(nivelGrupo);
  const partes: Parte[] = [];
  const add = (rotulo: string, valor: number) => { if (valor > 0.05) partes.push({ rotulo, valor }); };
  const casas = casasDaArea(s);
  const emArea = s.formato !== "Alvo";
  const mp = modPrincipal(n);

  if (s.categoria === "Dano") {
    // precisão: acertar sempre vale mais; vantagem perto de +20%; resistência sem metade perde no erro
    const prec = s.teste === "nenhum" ? 1.3 : s.teste === "resistencia" ? (s.metadeSePassar === false ? 0.85 : 1)
      : s.rolagem === "vantagem" ? 1.2 : s.rolagem === "desvantagem" ? 0.75 : 1;
    const proj = s.formato === "Alvo" ? Math.max(1, s.projeteis ?? 1) : 1;
    const dado = s.usaArma ? 4.5 : media(s.quantidade, s.faces);
    const atr = s.usaArma || s.somaModificador ? mp : 0;
    const porAcerto = (dado + atr) * proj;
    const fa = emArea ? alvosInimigos(casas) : 1;
    add(`dano ${s.usaArma ? "da arma (≈1d8)" : `${s.quantidade}d${s.faces}`}${atr ? ` + ${atr} do atributo` : ""}${proj > 1 ? ` × ${proj} projéteis` : ""}`, porAcerto * prec * fa);
    if (prec !== 1) partes[partes.length - 1].rotulo += prec > 1 ? (s.teste === "nenhum" ? " (acerta sempre)" : " (com vantagem)") : " (pior chance de acertar)";
    if (emArea) partes[partes.length - 1].rotulo += ` × ${fa.toFixed(1)} alvos (área de ${casas} casas)`;
    // a condição pega quem levou o golpe cheio (acertou ou falhou na resistência): perto de 60%
    if (s.condicao) {
      const t = (s.duracaoCondicao ?? 0) > 0 ? s.duracaoCondicao! : TURNOS_CONDICAO[s.condicao] ?? 1;
      add(`condição "${s.condicao}" por ${t}t`, valorCondicao(s.condicao, t, n) * 0.6 * fa * proj ** 0.5);
    }
    if (s.superficie && CONDICAO_DO_CHAO[s.superficie]) {
      const r = Math.min(3, (s.duracaoSuperficie ?? 0) > 0 ? s.duracaoSuperficie! : 3);
      add(`chão de ${s.superficie} por ${r} rodadas`, valorCondicao(CONDICAO_DO_CHAO[s.superficie], 1, n) * r * 0.4 * fa);
    } else if (s.superficie === "lama") add("chão de lama (terreno difícil)", 1.5 * fa);
    if ((s.rouboVida ?? 0) > 0) add(`rouba ${s.rouboVida}% do dano como cura`, porAcerto * prec * ((s.rouboVida ?? 0) / 100) * 0.65 * 0.7);
    if (s.empurrar) add(`${s.empurrar > 0 ? "empurra" : "puxa"} ${Math.abs(s.empurrar)} casa${Math.abs(s.empurrar) > 1 ? "s" : ""}`, Math.abs(s.empurrar) * 1.2 * fa);
    // atinge os dois lados: na prática pega aliado às vezes
    if (emArea && s.afeta === "Todos") { const t = partes.reduce((a, p) => a + p.valor, 0) * 0.15; partes.push({ rotulo: "pega aliados também (risco)", valor: -t }); }
  } else if (s.categoria === "Cura") {
    const alvos = emArea ? alvosAliados(casas) : 1;
    // martelo de guerreiro (usos por descanso) cura sem o atributo de magia; magia soma
    const atr = (s.usosPorDescanso ?? 0) > 0 ? 0 : mp;
    const modo = s.modoCura ?? "";
    // utilidade: vale o que vale uma magia do nível em que o 5e a põe (Restauração Menor 2º, Revivificar 3º)
    if (modo === "limpar") add("tira as condições ruins", UM_ALVO[2] * 0.7 * alvos);
    else if (modo === "reviver") add("traz de volta quem morreu", UM_ALVO[3] * 0.7);
    else add(`${modo === "escudo" ? "escudo de vida" : "cura"} ${s.quantidade}d${s.faces}${atr ? ` + ${atr}` : ""}${alvos > 1 ? ` × ${alvos.toFixed(1)} aliados` : ""}`,
      (media(s.quantidade, s.faces) + atr) * alvos * (modo === "escudo" ? 0.9 : 1));
    if (s.condicao) add(`condição "${s.condicao}"`, valorCondicao(s.condicao, (s.duracaoCondicao ?? 0) || TURNOS_CONDICAO[s.condicao] || 1, n) * alvos);
  } else if (s.categoria === "Buff") {
    const t = Math.max(1, s.duracaoBuff ?? 1);
    const aliado = s.afeta !== "Inimigos";
    const alvos = s.afeta === "Proprio" || s.formato === "Alvo" ? 1 : aliado ? alvosAliados(casas) : alvosInimigos(casas);
    const v = s.quantidade;
    const em = s.buffEm ?? "";
    const dpr = aliado ? dprAliado(n) : dprInimigo(n);
    const ataquesTurno = aliado ? ataques(n) : 1;
    let porTurno = 0;
    if (v !== 0) {
      if (em === "ca") porTurno = Math.abs(v) * 0.05 * (aliado ? dprInimigo(n) : dprAliado(n)) / 0.6;
      else if (em === "acerto") porTurno = Math.abs(v) * 0.05 * dpr / 0.65;
      else if (em === "dano") porTurno = media(v, s.faces) * 0.65 * ataquesTurno;
      else {
        // atributo: +2 no valor = +1 no modificador; FOR e DES mexem no acerto e no dano das armas
        const m = Math.abs(v) / 2;
        porTurno = s.atributo === "For" || s.atributo === "Des" ? m * (0.05 * dpr / 0.65 + 0.65 * ataquesTurno) : m * 0.4;
      }
      add(`${v > 0 ? "+" : "−"}${em === "dano" && s.faces > 1 ? `${Math.abs(v)}d${s.faces}` : Math.abs(v)} ${em === "ca" ? "na CA" : em === "acerto" ? "no acerto" : em === "dano" ? "de dano" : s.atributo} por ${t}t${alvos > 1 ? ` × ${alvos.toFixed(1)} alvos` : ""}`, porTurno * t * alvos);
    }
    if (s.condicao) add(`condição "${s.condicao}" por ${t}t${alvos > 1 ? ` × ${alvos.toFixed(1)} alvos` : ""}`, valorCondicao(s.condicao, t, n) * alvos);
    // com teste de resistência, o inimigo escapa perto de 40% das vezes (a mesma conta da condição do dano)
    if (!aliado && s.teste === "resistencia") { const tot = partes.reduce((a, p) => a + p.valor, 0); partes.push({ rotulo: `o inimigo resiste (${s.resistencia ?? "Sab"}) ~40% das vezes`, valor: -tot * 0.4 }); }
    if (s.concentracao) { const tot = partes.reduce((a, p) => a + p.valor, 0); partes.push({ rotulo: "exige concentração (pode cair; uma por vez)", valor: -tot * 0.15 }); }
  } else if (s.categoria === "Teleporte") {
    add(`teleporte até ${s.alcance} casas`, s.alcance * 1.6);
  } else if (s.categoria === "Invocacao") {
    const mo = modelos.find((m) => m.id === s.modeloId);
    const lv = mo?.level ?? 1, vida = mo?.vidaMax ?? 10;
    const turnos = (s.duracaoBuff ?? 0) > 0 ? Math.min(5, s.duracaoBuff!) : 5;
    const q = Math.max(1, s.quantidade);
    add(`${q}× ${mo ? "criatura" : "criatura"} (${vida} de vida) por ${turnos}t`, q * (0.65 * (4 + 2 * lv) * Math.min(turnos, 4) * 0.6 + vida * 0.4));
  }

  // concentração em dano só pesa se houver algo que dure
  if (s.categoria === "Dano" && s.concentracao && (s.condicao || s.superficie)) {
    const tot = partes.reduce((a, p) => a + p.valor, 0);
    partes.push({ rotulo: "exige concentração", valor: -tot * 0.1 });
  }
  partes.sort((a, b) => b.valor - a.valor);
  const valor = Math.max(0, partes.reduce((a, p) => a + p.valor, 0));
  const ref = s.categoria === "Teleporte" ? refTeleporte(s, para) : referencia(s, n, para);
  const razao = ref > 0 ? valor / ref : 1;
  const veredito: Veredito = razao < 0.55 ? "fraco" : razao <= 1.3 ? "ok" : razao <= 1.75 ? "forte" : "muito forte";
  const limite = `${limiteDe(s)}${s.categoria === "Dano" && emArea ? ", em área" : ""}`;
  return {
    valor, referencia: ref, razao, veredito, partes, limite,
    resumo: `Vale ~${Math.round(valor)} por uso; ${limite} costuma valer ~${Math.round(ref)}.`,
  };
}

/** Teleporte: Passo Nebuloso (2º, ação bônus) leva 6 casas. Truque de ação bônus leva pouco. */
function refTeleporte(s: Avaliada, para: Para) {
  const eq = nivelEquivalente(s);
  const casas = [2, 4, 6, 10, 12, 15, 18, 20, 24, 30][eq];
  return casas * 1.6 * (s.uso === "bonus" ? 1 : 1.3) * (para === "monstro" ? 1.4 : 1);
}

/** Texto curto do veredito, para selos e listas. */
export const NOME_VEREDITO: Record<Veredito, string> = { fraco: "Fraca", ok: "Na medida", forte: "Forte", "muito forte": "Forte demais" };
