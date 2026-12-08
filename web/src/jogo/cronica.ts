import type { EntradaLog, Mesa } from "../tipos";

// =============================================================
//  A crônica limpa: cada ação vira UMA linha curta.
//  O texto completo do servidor (Narrador.cs) continua lá, e
//  aparece quando a pessoa clica na linha.
// =============================================================

export type Filtro = "tudo" | "acoes" | "conversa" | "destaques" | "meus";

export interface Destaque { texto: string; tipo: "critico" | "aparo" | "perigo" | "explosao" | "saque" | "queda" }

export interface Numero { nome: string; valor: number }

export type Linha =
  | { k: "rodada"; id: number; numero: number }
  | { k: "vez"; id: number; nome: string; cor: string | null }
  /** Várias vezes seguidas em que ninguém fez nada, numa linha só. */
  | { k: "passaram"; id: number; nomes: string[] }
  | {
      k: "entrada"; id: number; e: EntradaLog;
      /** A frase curta (primeira linha do texto, ou a soma de vários passos). */
      resumo: string;
      /** Dano e cura de cada um, já com o nome. */
      numeros: Numero[];
      destaques: Destaque[];
      /** Tem mais coisa para ver ao clicar (contas, dados, efeitos). */
      temDetalhe: boolean;
      /** Movimentos seguidos do mesmo boneco que entraram nesta linha. */
      juntou: number;
    };

const CONVERSA = new Set(["fala", "narracao"]);

/** Uma linha só de texto, sem a pontuação de enfeite do narrador. */
function primeiraLinha(t: string) {
  const ls = t.split("\n").map((l) => l.trim()).filter((l) => l && !/^[━═─\s]+$/.test(l));
  const a = (ls[0] ?? "").replace(/^[├╰╭─│]+\s*/, "");
  // "Efeitos em Orc:" sozinho não diz nada: junta com o primeiro efeito
  return a.endsWith(":") && ls[1] ? `${a} ${ls[1].replace(/^[├╰╭─│\s]+/, "")}${ls.length > 2 ? " …" : ""}` : a;
}

function destaquesDe(e: EntradaLog): Destaque[] {
  const d: Destaque[] = [];
  const t = e.texto;
  // iniciativa também rola dado, mas crítico só conta em ação
  // no D&D o crítico é o 20 natural no acerto (o texto diz); no Legado, todos os dados no máximo
  const dnd = / contra (CA|CD) /.test(t);
  if (dnd ? t.includes("CRÍTICO") : ["acao", "cura", "buff", "rolagem"].includes(e.tipo) && e.rolagens.some((r) => r.critico)) d.push({ texto: "Crítico", tipo: "critico" });
  if (t.includes("Aparo Perfeito")) d.push({ texto: "Aparo perfeito", tipo: "aparo" });
  if (e.tipo === "morte" || / caiu!/.test(t)) d.push({ texto: "Caiu", tipo: "queda" });
  // vida como ficou NAQUELA hora (o texto guarda "Nome: 5/28 HP")
  for (const m of t.matchAll(/🛡️\s+(.+?): (\d+)\/(\d+) HP/g)) {
    const v = Number(m[2]), max = Number(m[3]);
    if (v > 0 && v <= max * 0.25) d.push({ texto: `${m[1]} por um fio`, tipo: "perigo" });
  }
  if (/(^|\n)\s*💥/.test(t) && e.tipo === "efeito" || /explod/i.test(t)) d.push({ texto: "Explosão", tipo: "explosao" });
  if (/💰|🎒/.test(t)) d.push({ texto: "Saque", tipo: "saque" });
  return d;
}

const ehSeparadorDeVez = (e: EntradaLog) => e.tipo === "turno" && e.texto.startsWith("▶");
const ehFimDeVezVazio = (e: EntradaLog) => e.tipo === "turno" && e.texto.startsWith("⏳") && !e.texto.includes("\n");

/** A entrada fala de algum destes personagens (fez, levou, foi citado)? */
function envolve(e: EntradaLog, ids: Set<number>, nomes: string[]) {
  if (e.personagemId != null && ids.has(e.personagemId)) return true;
  const a = e.animacao;
  if (a && (ids.has(a.autorId) || Object.keys(a.vida ?? {}).some((k) => ids.has(Number(k)))
    || [...(a.errou ?? []), ...(a.resistiu ?? []), ...(a.aparou ?? [])].some((id) => ids.has(id)))) return true;
  return nomes.some((n) => e.texto.includes(n));
}

/** Passa da lista crua da crônica para as linhas limpas. meus = personagens de quem está vendo (filtro "Só os meus"). */
export function montarCronica(entradas: EntradaLog[], mesa: Mesa, filtro: Filtro, meus: number[] = []): Linha[] {
  const nome = (id: number) => mesa.personagens.find((p) => p.id === id)?.nome ?? `#${id}`;
  const idsMeus = new Set(meus);
  const nomesMeus = meus.map(nome).filter((n) => n.length >= 3);
  const linhas: Linha[] = [];
  for (const e of entradas) {
    // separadores
    if (e.tipo === "rodada") {
      if (filtro === "conversa") continue;
      const n = Number(/RODADA (\d+)/.exec(e.texto)?.[1] ?? 0);
      linhas.push({ k: "rodada", id: e.id, numero: n });
      continue;
    }
    if (ehSeparadorDeVez(e)) {
      if (filtro === "conversa" || filtro === "destaques") continue;
      if (filtro === "meus" && !envolve(e, idsMeus, nomesMeus)) continue;
      linhas.push({ k: "vez", id: e.id, nome: /Vez de (.+?) —/.exec(e.texto)?.[1] ?? "", cor: e.cor });
      continue;
    }
    if (ehFimDeVezVazio(e)) continue;

    if (filtro === "acoes" && (CONVERSA.has(e.tipo) || e.tipo === "sistema")) continue;
    if (filtro === "conversa" && !CONVERSA.has(e.tipo)) continue;
    if (filtro === "meus" && !envolve(e, idsMeus, nomesMeus)) continue;

    // passos seguidos do mesmo boneco viram um passeio só
    const anterior = linhas[linhas.length - 1];
    if (e.tipo === "movimento" && e.caminho && anterior?.k === "entrada" && anterior.e.tipo === "movimento"
      && anterior.e.personagemId === e.personagemId && !e.texto.includes("\n") && !anterior.e.texto.includes("\n")) {
      const casas = (t: string) => Number(/avançou (\d+)/.exec(t)?.[1] ?? 0);
      const total = casas(anterior.resumo) + casas(e.texto);
      anterior.resumo = anterior.resumo.replace(/avançou \d+ casas?/, `avançou ${total} casa${total === 1 ? "" : "s"}`);
      anterior.juntou++;
      continue;
    }

    const numeros: Numero[] = Object.entries(e.animacao?.vida ?? {})
      .map(([id, v]) => ({ nome: nome(Number(id)), valor: v }))
      .sort((a, b) => a.valor - b.valor);
    const resumo = primeiraLinha(e.texto);
    const destaques = destaquesDe(e);
    if (filtro === "destaques" && destaques.length === 0 && e.tipo !== "vitoria") continue;
    linhas.push({
      k: "entrada", id: e.id, e, resumo, numeros, destaques, juntou: 0,
      // rolagem livre mostra os dados direto, então não precisa abrir
      temDetalhe: !CONVERSA.has(e.tipo) && (e.texto.trim().includes("\n") || (e.rolagens.length > 0 && e.tipo !== "rolagem")),
    });
  }
  // rodada sem nada dentro (acontece nos filtros) não aparece
  const semRodadaVazia = linhas.filter((l, i) => l.k !== "rodada" || (linhas[i + 1] && linhas[i + 1].k !== "rodada"));
  return juntarVezesVazias(semRodadaVazia);
}

/** "Vez de A", "Vez de B", "Vez de C" sem nada no meio viram "Passaram a vez: A, B, C". */
function juntarVezesVazias(linhas: Linha[]): Linha[] {
  const out: Linha[] = [];
  for (let i = 0; i < linhas.length; i++) {
    const l = linhas[i];
    const prox = linhas[i + 1];
    const vazia = l.k === "vez" && prox && (prox.k === "vez" || prox.k === "rodada");
    if (!vazia || l.k !== "vez") { out.push(l); continue; }
    const ult = out[out.length - 1];
    if (ult?.k === "passaram") ult.nomes.push(l.nome);
    else out.push({ k: "passaram", id: l.id, nomes: [l.nome] });
  }
  // uma só não vale a linha extra: volta a ser "Vez de"
  return out.map((l) => (l.k === "passaram" && l.nomes.length === 1 ? { k: "vez", id: l.id, nome: l.nomes[0], cor: null } : l));
}

/** Pedaços do texto completo com os números importantes marcados (dano, vida, aparo). */
export function pintarNumeros(texto: string): { t: string; cls?: string }[] {
  const re = /(💥\s?\d+|Dano final: \d+|Cura: [^\n]*?= \d+|\+\d+ HP|\d+\/\d+ HP|Aparo Perfeito!|Aparo Parcial!)/g;
  const out: { t: string; cls?: string }[] = [];
  let i = 0;
  for (const m of texto.matchAll(re)) {
    if (m.index! > i) out.push({ t: texto.slice(i, m.index) });
    const s = m[0];
    const cls = s.startsWith("💥") || s.startsWith("Dano") ? "n-dano" : s.startsWith("Cura") || s.startsWith("+") ? "n-cura"
      : s.startsWith("Aparo") ? "n-aparo" : "n-vida";
    out.push({ t: s, cls });
    i = m.index! + s.length;
  }
  if (i < texto.length) out.push({ t: texto.slice(i) });
  return out;
}
