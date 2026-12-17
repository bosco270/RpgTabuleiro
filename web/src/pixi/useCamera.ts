import { useEffect, useLayoutEffect, useState, type RefObject } from "react";
import { ZOOM_MIN, ZOOM_MAX, type Camera } from "./medidas";

/**
 * Tamanho da área e câmera do tabuleiro: zoom pela roda do mouse (o ponto debaixo do mouse fica parado)
 * e volta ao enquadramento quando `enquadrar` muda (trocou de vista ou de mapa).
 */
export function useCamera(caixa: RefObject<HTMLDivElement>, enquadrar: string) {
  const [area, setArea] = useState({ w: 800, h: 600 });
  const [cam, setCam] = useState<Camera>({ zoom: 1, panX: 0, panY: 0 });

  useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const medir = () => setArea({ w: el.clientWidth, h: el.clientHeight });
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setCam({ zoom: 1, panX: 0, panY: 0 }); }, [enquadrar]);

  const zoomEm = (fator: number, X: number, Y: number) => setCam((c) => {
    const novo = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, c.zoom * fator));
    const f = novo / c.zoom;
    const cx = area.w / 2 + c.panX, cy = area.h / 2 + c.panY;
    return { zoom: novo, panX: c.panX + (X - cx) * (1 - f), panY: c.panY + (Y - cy) * (1 - f) };
  });

  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const roda = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomEm(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener("wheel", roda, { passive: false });
    return () => el.removeEventListener("wheel", roda);
  });

  return { area, cam, setCam, zoomEm };
}
