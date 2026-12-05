import { useEffect, useRef, useState } from "react";
import type { EntradaLog, Pos } from "../tipos";

type Ponto = { x: number; y: number; passo: boolean };

/**
 * Faz o boneco percorrer o caminho em vez de pular de casa.
 * Olha as linhas novas da crônica que trazem "caminho" e devolve, para quem está andando,
 * a posição na tela neste quadro (com casas fracionadas no meio do passo).
 */
export function useAndando(log: EntradaLog[]): Record<number, Ponto> {
  const visto = useRef<number | null>(null);
  const [pos, setPos] = useState<Record<number, Ponto>>({});
  const cancelar = useRef<Record<number, () => void>>({});

  useEffect(() => {
    const ultimo = log.length ? log[log.length - 1].id : 0;
    const antes = visto.current;
    visto.current = ultimo;
    if (antes === null) return; // ao abrir a página ninguém anda
    const calmo = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (calmo) return;
    for (const e of log) {
      if (e.id <= antes || !e.personagemId || !e.caminho || e.caminho.length < 2) continue;
      animar(e.personagemId, e.caminho);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [log]);

  useEffect(() => () => Object.values(cancelar.current).forEach((c) => c()), []);

  function animar(id: number, caminho: Pos[]) {
    cancelar.current[id]?.();
    const passos = caminho.length - 1;
    const porCasa = Math.min(190, 1600 / passos); // caminho longo anda mais rápido
    const inicio = performance.now();
    let quadro = 0;
    const tick = (agora: number) => {
      // o Firefox pode dar ao primeiro quadro um horário um pouco ANTES do início: nunca deixar negativo
      const t = Math.max(0, (agora - inicio) / porCasa);
      if (!(t < passos)) {
        delete cancelar.current[id];
        setPos((p) => { const n = { ...p }; delete n[id]; return n; });
        return;
      }
      const i = Math.min(passos - 1, Math.floor(t)), f = Math.min(1, t - i);
      const a = caminho[i], b = caminho[i + 1];
      if (!a || !b) { cancelar.current[id]?.(); return; }
      // suaviza cada passo (sai devagar, chega devagar)
      const s = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;
      setPos((p) => ({ ...p, [id]: { x: a.x + (b.x - a.x) * s, y: a.y + (b.y - a.y) * s, passo: f < 0.5 } }));
      quadro = requestAnimationFrame(tick);
    };
    quadro = requestAnimationFrame(tick);
    cancelar.current[id] = () => {
      cancelAnimationFrame(quadro);
      setPos((p) => { const n = { ...p }; delete n[id]; return n; });
    };
  }

  return pos;
}
