import { useCallback, useEffect, useState } from "react";
import type { Giro } from "../../jogo/girar";

export type Vista = "cima" | "inclinada";

/**
 * Vista (de cima ou inclinada) e giro do mapa. Os dois são só da tela de cada um e ficam guardados no aparelho.
 * Teclas: V troca a vista, Q e E giram (fora de campos de texto).
 */
export function useVistaGiro() {
  const [vista, setVista] = useState<Vista>(() => (localStorage.getItem("rpg-tabuleiro:vista") === "inclinada" ? "inclinada" : "cima"));
  const usarVista = (v: Vista) => {
    setVista(v);
    try { localStorage.setItem("rpg-tabuleiro:vista", v); } catch { /* ignora */ }
  };
  const trocarVista = () => usarVista(vista === "cima" ? "inclinada" : "cima");
  // giro do mapa (0 a 3 vezes 90°)
  const [giro, setGiro] = useState<Giro>(() => (Number(localStorage.getItem("rpg-tabuleiro:giro")) % 4) as Giro || 0);
  // o giro acontece na tela (animação) e a rosa dos ventos acompanha; "voltas" não zera para a rosa girar sempre pelo caminho curto
  const [giroAnim, setGiroAnim] = useState<{ lado: 1 | -1; chave: number } | null>(null);
  const [voltas, setVoltas] = useState<number>(giro);
  const girarPara = useCallback((lado: 1 | -1) => {
    setGiro((g) => {
      const n = (((g + lado) % 4) + 4) % 4 as Giro;
      try { localStorage.setItem("rpg-tabuleiro:giro", String(n)); } catch { /* ignora */ }
      return n;
    });
    setVoltas((v) => v + lado);
    setGiroAnim({ lado, chave: Date.now() });
  }, []);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.target instanceof Element && e.target.closest("input, textarea, select")) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key.toLowerCase() === "q") girarPara(-1);
      if (e.key.toLowerCase() === "e") girarPara(1);
      if (e.key.toLowerCase() === "v") setVista((v) => {
        const nova = v === "cima" ? "inclinada" : "cima";
        try { localStorage.setItem("rpg-tabuleiro:vista", nova); } catch { /* ignora */ }
        return nova;
      });
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [girarPara]);

  return { vista, trocarVista, giro, giroAnim, voltas, girarPara };
}
