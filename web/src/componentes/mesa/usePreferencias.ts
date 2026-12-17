import { useState } from "react";
import { som } from "../../jogo/som";

/** Preferências de cada aparelho: som, volumes, tema, dados animados e tranco da tela. */
export function usePreferencias() {
  const [somLigado, setSomLigado] = useState(som.ligado);
  const [volume, setVolume] = useState(som.volume);
  const [volumeAmb, setVolumeAmb] = useState(som.volumeAmbiente);
  const [tema, setTema] = useState(document.documentElement.dataset.tema ?? "noite");
  const [animar, setAnimar] = useState(() => localStorage.getItem("rpg-tabuleiro:animar") !== "nao");
  const [tremer, setTremer] = useState(() => { try { return localStorage.getItem("rpg-tabuleiro:tremer") !== "nao"; } catch { return true; } });

  const trocarTema = () => {
    const t = tema === "noite" ? "pergaminho" : "noite";
    setTema(t);
    document.documentElement.dataset.tema = t;
    try { localStorage.setItem("rpg-tabuleiro:tema", t); } catch { /* ignora */ }
  };
  const alternarAnimar = () => { const v = !animar; setAnimar(v); localStorage.setItem("rpg-tabuleiro:animar", v ? "sim" : "nao"); };
  const alternarTremer = () => {
    const v = !tremer;
    setTremer(v);
    try { localStorage.setItem("rpg-tabuleiro:tremer", v ? "sim" : "nao"); } catch { /* só não lembra */ }
  };
  const ligarSom = (v: boolean) => { setSomLigado(v); som.configurar(v, volume); };

  return { somLigado, setSomLigado, ligarSom, volume, setVolume, volumeAmb, setVolumeAmb, tema, trocarTema, animar, alternarAnimar, tremer, alternarTremer };
}

export type Preferencias = ReturnType<typeof usePreferencias>;
