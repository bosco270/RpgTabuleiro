import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Animacao, EntradaLog, Pos } from "../tipos";
import { marcarParaDepois, somDaAcao, tabuleiroNaTela, tocarDepoisDaAnimacao } from "./som";

// ------------------------------------------------------------ "está animando?"
// Outras partes da tela (fim de combate, anúncio da vez) esperam a animação acabar.
let animandoAgora = false;
const ouvintes = new Set<() => void>();
function mudarAnimando(v: boolean) {
  if (v === animandoAgora) return;
  animandoAgora = v;
  ouvintes.forEach((f) => f());
}
export function useAnimando() {
  return useSyncExternalStore((f) => { ouvintes.add(f); return () => ouvintes.delete(f); }, () => animandoAgora);
}

/** Linhas da mesma ação que só devem "acontecer" depois do golpe (alguém caiu, saque, vitória). */
const DEPOIS = new Set(["morte", "moeda", "vitoria", "derrota"]);

/** O que o tabuleiro precisa desenhar neste momento. */
export interface Cena {
  /** Quem está agindo: pose e direção do bote (em casas, já normalizada). */
  atores: Record<number, { pose: string; dx: number; dy: number; tipo: string }>;
  /** Quem levou: dano (treme e fica vermelho), cura (brilho verde) ou errou (desvia). */
  atingidos: Record<number, "dano" | "cura" | "errou">;
  /** Números subindo em cima de cada um. */
  numeros: { chave: string; alvoId: number; valor: number; rotulo?: string }[];
  /** Casas onde o efeito do elemento aparece. */
  casas: { chave: string; pos: Pos; elemento: string; centro: boolean; atraso: number; cor?: string | null }[];
  /** Flecha ou bola de magia voando de quem age até a mira. */
  projetil: { chave: string; de: Pos; para: Pos; elemento: string; ms: number; cor?: string | null; forma?: string | null } | null;
  /** Tranco na tela no impacto: crítico (forte) ou explosão que pega muita gente (leve). */
  tranco: { chave: string; forca: number } | null;
  /**
   * Dano/cura que já aconteceu no servidor mas ainda não "bateu" na tela.
   * A vida mostrada é a vida atual menos isso: assim ninguém cai antes do golpe chegar.
   */
  aindaNao: Record<number, number>;
}

const VAZIA: Omit<Cena, "aindaNao"> = { atores: {}, atingidos: {}, numeros: [], casas: [], projetil: null, tranco: null };

/** Elementos que viajam até o alvo quando ele está longe. */
const VOAM = new Set(["flecha", "fogo", "gelo", "raio", "sombra", "veneno", "luz", "maldicao"]);

// linha do tempo de uma ação (ms)
const BOTE = 260;      // o boneco avança
const IMPACTO = 300;   // efeito nas casas e o alvo reage
const FIM = 1500;      // tudo some

/**
 * Lê as linhas novas da crônica que trazem um roteiro de animação e toca uma de cada vez.
 * `segurar` = os dados ainda estão rolando: a ação espera eles pararem.
 */
export function useEfeitos(log: EntradaLog[], segurar: boolean): Cena {
  const visto = useRef<number | null>(null);
  const fila = useRef<{ id: number; a: Animacao; depois: EntradaLog[] }[]>([]);
  const tocando = useRef(false);
  const timers = useRef<number[]>([]);
  const [cena, setCena] = useState<Omit<Cena, "aindaNao">>(VAZIA);
  const [versao, setVersao] = useState(0);
  // ações cujo golpe ainda não chegou (na fila ou voando)
  const [pendentes, setPendentes] = useState<{ id: number; a: Animacao }[]>([]);

  useEffect(() => {
    const ultimo = log.length ? log[log.length - 1].id : 0;
    const antes = visto.current;
    visto.current = ultimo;
    if (antes === null) return; // ao abrir a página nada é tocado
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    type Item = { id: number; a: Animacao; depois: EntradaLog[] };
    const novos: Item[] = [];
    for (const e of log) {
      if (e.id <= antes) continue;
      if (e.animacao) novos.push({ id: e.id, a: e.animacao, depois: [] });
      else if (novos.length && DEPOIS.has(e.som)) {
        // o "caiu!" e o saque desta ação tocam quando o golpe chegar
        novos[novos.length - 1].depois.push(e);
        marcarParaDepois(e.id);
      }
    }
    if (!novos.length) return;
    fila.current.push(...novos);
    let fora: Item[] = [];
    if (fila.current.length > 4) {
      // muita coisa de uma vez: só as últimas; as outras "batem" na hora
      fora = fila.current.slice(0, -4);
      fila.current = fila.current.slice(-4);
      fora.forEach((f) => f.depois.forEach(tocarDepoisDaAnimacao));
    }
    setPendentes((ps) => [...ps.filter((p) => !fora.some((f) => f.id === p.id)), ...novos.filter((n) => !fora.includes(n)).map(({ id, a }) => ({ id, a }))]);
    mudarAnimando(true);
    // espera um instante: os dados dessa mesma ação ainda vão aparecer e segurar a cena
    timers.current.push(window.setTimeout(() => setVersao((v) => v + 1), 90));
  }, [log]);

  const pendentesRef = useRef(pendentes);
  pendentesRef.current = pendentes;

  useEffect(() => {
    if (segurar || tocando.current) return;
    if (!fila.current.length) { if (!pendentesRef.current.length) mudarAnimando(false); return; }
    const { id, a, depois } = fila.current.shift()!;
    tocando.current = true;
    const t = (ms: number, f: () => void) => timers.current.push(window.setTimeout(f, ms));

    const alvo = a.casas[0] ?? a.de;
    let dx = 0, dy = 0;
    if (a.de && alvo) {
      const vx = alvo.x - a.de.x, vy = alvo.y - a.de.y, n = Math.hypot(vx, vy);
      if (n > 0) { dx = vx / n; dy = vy / n; }
    }
    const atores = { [a.autorId]: { pose: a.pose, dx, dy, tipo: a.tipo } };
    setCena({ ...VAZIA, atores });
    t(a.pose === "golpe" ? 90 : 60, () => somDaAcao(a, "soltar"));

    // tiro de longe: o projétil sai no fim do bote e o efeito só aparece quando ele chega
    const saida = a.pose === "golpe" ? BOTE : BOTE + 120;
    const longe = a.de && alvo ? Math.hypot(alvo.x - a.de.x, alvo.y - a.de.y) : 0;
    const elemento = a.elemento || (a.pose === "golpe" ? "corte" : "arcano");
    // a skill pode escolher o que voa (ou que nada voe); sem escolha, voa o que o elemento usa
    const voa = a.forma ? a.forma !== "nenhum" : VOAM.has(elemento);
    const voo = longe >= 1.5 && voa && a.tipo !== "item" ? Math.round(Math.min(480, Math.max(160, longe * ((a.forma ?? elemento) === "raio" ? 25 : 55)))) : 0;
    if (voo) t(saida - 60, () => setCena((c) => ({ ...c, projetil: { chave: `${id}-p`, de: a.de!, para: alvo!, elemento, ms: voo, cor: a.cor, forma: a.forma } })));
    const chegada = saida + voo;
    t(chegada, () => {
      somDaAcao(a, "impacto");
      // o golpe chegou: agora a vida pode cair na tela
      setPendentes((ps) => ps.filter((p) => p.id !== id));
    });
    t(chegada + 380, () => depois.forEach(tocarDepoisDaAnimacao));
    t(chegada, () => {
      // a área se espalha a partir do centro da mira
      const centro = a.casas[0];
      const casas = a.casas.slice(0, 40).map((pos, i) => ({
        chave: `${id}-${i}`, pos, elemento, centro: i === 0, cor: a.cor,
        atraso: centro ? Math.round(Math.hypot(pos.x - centro.x, pos.y - centro.y) * 45) : 0,
      }));
      setCena((c) => ({ ...c, casas, projetil: null }));
    });
    t(chegada + IMPACTO - 120, () => {
      const atingidos: Cena["atingidos"] = {};
      const numeros: Cena["numeros"] = [];
      for (const [k, v] of Object.entries(a.vida)) {
        const pid = Number(k);
        atingidos[pid] = v < 0 ? "dano" : "cura";
        numeros.push({ chave: `${id}-n${pid}`, alvoId: pid, valor: v,
          rotulo: a.resistiu?.includes(pid) ? "resistiu" : undefined });
      }
      // D&D: quem foi errado desvia; quem resistiu sem levar nada também aparece
      for (const pid of [...(a.errou ?? []), ...(a.resistiu ?? [])]) {
        if (atingidos[pid] !== undefined) continue;
        atingidos[pid] = "errou";
        numeros.push({ chave: `${id}-e${pid}`, alvoId: pid, valor: 0, rotulo: a.errou?.includes(pid) ? "errou" : "resistiu" });
      }
      const doeu = Object.values(a.vida).some((v) => v < 0);
      const forca = a.critico && doeu ? 1 : doeu && a.casas.length >= 5 ? 0.55 : 0;
      setCena((c) => ({ ...c, atingidos, numeros, tranco: forca ? { chave: `${id}-t`, forca } : null }));
    });
    t(BOTE + IMPACTO + 250, () => setCena((c) => ({ ...c, atores: {} })));
    t(FIM + voo, () => {
      setCena(VAZIA);
      tocando.current = false;
      setVersao((v) => v + 1); // próxima da fila
    });
  }, [versao, segurar]);

  useEffect(() => {
    tabuleiroNaTela(true);
    return () => { tabuleiroNaTela(false); timers.current.forEach(clearTimeout); mudarAnimando(false); };
  }, []);

  const aindaNao: Record<number, number> = {};
  for (const { a } of pendentes) for (const [k, v] of Object.entries(a.vida)) aindaNao[Number(k)] = (aindaNao[Number(k)] ?? 0) + v;
  return { ...cena, aindaNao };
}

/** Imagem do boneco para a pose do momento (sem a pose desenhada, fica a imagem normal). */
export function imagemDaPose(p: { imagem: string | null; imagemGolpe?: string | null; imagemCast?: string | null }, pose?: string) {
  if (pose === "golpe") return p.imagemGolpe || p.imagem;
  if (pose === "cast") return p.imagemCast || p.imagem;
  return p.imagem;
}
