import { useEffect } from "react";

/** Ctrl+K (ou /) abre a paleta de comandos; Ctrl+Z desfaz a última ação de combate (só o mestre, quando dá). */
export function useAtalhos(setPaleta: (f: (v: boolean) => boolean) => void, podeDesfazer: boolean, desfazer: () => void) {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const emCampo = e.target instanceof Element && e.target.closest("input, textarea, select");
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPaleta((v) => !v); }
      else if (e.key === "/" && !emCampo) { e.preventDefault(); setPaleta(() => true); }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!podeDesfazer) return;
    const tecla = (e: KeyboardEvent) => {
      if ((e.target instanceof Element && e.target.closest("input, textarea, select"))) return;
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z") { e.preventDefault(); desfazer(); }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  });
}
