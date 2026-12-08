import { useEffect, useRef, useState } from "react";
import type { Animacao, EntradaLog, Pos } from "../tipos";
import { somDaAcao, tabuleiroNaTela } from "./som";

/** O que o tabuleiro precisa desenhar neste momento. */
export interface Cena {
  /** Quem está agindo: pose e direção do bote (em casas, já normalizada). */
  atores: Record<number, { pose: string; dx: number; dy: number; tipo: string }>;
  /** Quem levou: dano (treme e fica vermelho), cura (brilho verde) ou aparo. */
  atingidos: Record<number, "dano" | "cura" | "aparo">;
  /** Números subindo em cima de cada um. */
  numeros: { chave: string; alvoId: number; valor: number; aparou: boolean }[];
  /** Casas onde o efeito do elemento aparece. */
  casas: { chave: string; pos: Pos; elemento: string; centro: boolean; atraso: number }[];
  /** Flecha ou bola de magia voando de quem age até a mira. */
  projetil: { chave: string; de: Pos; para: Pos; elemento: string; ms: number } | null;
}

const VAZIA: Cena = { atores: {}, atingidos: {}, numeros: [], casas: [], projetil: null };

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
  const fila = useRef<{ id: number; a: Animacao }[]>([]);
  const tocando = useRef(false);
  const timers = useRef<number[]>([]);
  const [cena, setCena] = useState<Cena>(VAZIA);
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    const ultimo = log.length ? log[log.length - 1].id : 0;
    const antes = visto.current;
    visto.current = ultimo;
    if (antes === null) return; // ao abrir a página nada é tocado
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let novos = false;
    for (const e of log) if (e.id > antes && e.animacao) { fila.current.push({ id: e.id, a: e.animacao }); novos = true; }
    if (fila.current.length > 4) fila.current = fila.current.slice(-4); // muita coisa de uma vez: só as últimas
    // espera um instante: os dados dessa mesma ação ainda vão aparecer e segurar a cena
    if (novos) timers.current.push(window.setTimeout(() => setVersao((v) => v + 1), 90));
  }, [log]);

  useEffect(() => {
    if (segurar || tocando.current || !fila.current.length) return;
    const { id, a } = fila.current.shift()!;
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
    const voo = longe >= 1.5 && VOAM.has(elemento) && a.tipo !== "item" ? Math.round(Math.min(480, Math.max(160, longe * (elemento === "raio" ? 25 : 55)))) : 0;
    if (voo) t(saida - 60, () => setCena((c) => ({ ...c, projetil: { chave: `${id}-p`, de: a.de!, para: alvo!, elemento, ms: voo } })));
    const chegada = saida + voo;
    t(chegada, () => somDaAcao(a, "impacto"));
    t(chegada, () => {
      // a área se espalha a partir do centro da mira
      const centro = a.casas[0];
      const casas = a.casas.slice(0, 40).map((pos, i) => ({
        chave: `${id}-${i}`, pos, elemento, centro: i === 0,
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
        numeros.push({ chave: `${id}-n${pid}`, alvoId: pid, valor: v, aparou: a.aparou.includes(pid) });
      }
      for (const pid of a.aparou) {
        if (atingidos[pid] === undefined) { atingidos[pid] = "aparo"; numeros.push({ chave: `${id}-a${pid}`, alvoId: pid, valor: 0, aparou: true }); }
      }
      setCena((c) => ({ ...c, atingidos, numeros }));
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
    return () => { tabuleiroNaTela(false); timers.current.forEach(clearTimeout); };
  }, []);

  return cena;
}

/** Imagem do boneco para a pose do momento (sem a pose desenhada, fica a imagem normal). */
export function imagemDaPose(p: { imagem: string | null; imagemGolpe?: string | null; imagemCast?: string | null }, pose?: string) {
  if (pose === "golpe") return p.imagemGolpe || p.imagem;
  if (pose === "cast") return p.imagemCast || p.imagem;
  return p.imagem;
}
