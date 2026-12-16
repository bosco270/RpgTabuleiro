import { renderToStaticMarkup } from "react-dom/server";
import type { ObjetoMapa } from "../tipos";
import { conteudoEmPe, DefsCenario, vizinhos } from "../componentes/Cenario";
import { T, K, R2, RES } from "./medidas";

/** Caixa do desenho em pé: o (0,0) é o centro da casa no chão. */
export const S_OBJ = T;

export const HW = (T * R2) / 2;

export const HH = HW * K;

export const OBJ_X0 = -HW - T * 0.15;

export const OBJ_Y0 = -T * 1.8;

export const OBJ_W = 2 * (HW + T * 0.15);

export const OBJ_H = T * 1.8 + HH + T * 0.15;

export function svgObjeto(o: ObjetoMapa, viz: ReturnType<typeof vizinhos>) {
  return renderToStaticMarkup(
    <svg xmlns="http://www.w3.org/2000/svg" width={OBJ_W * RES} height={OBJ_H * RES} viewBox={`${OBJ_X0} ${OBJ_Y0} ${OBJ_W} ${OBJ_H}`}>
      <DefsCenario />
      {conteudoEmPe(o.tipo ?? "pedra", viz, S_OBJ, HW, HH)}
    </svg>);
}

export const SVG_SAQUE = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="110" viewBox="0 0 40 44"><ellipse cx="20" cy="41" rx="14" ry="3" fill="rgba(0,0,0,.35)"/><path d="M8 38 C3 30 6 18 15 14 L25 14 C34 18 37 30 32 38 Z" fill="#9a6a34" stroke="#3e2712" stroke-width="2"/><path d="M14 14 C12 9 15 6 20 8 C25 6 28 9 26 14 Z" fill="#b07c3f" stroke="#3e2712" stroke-width="2"/><path d="M14 14.5 Q20 17 26 14.5" stroke="#e9b949" stroke-width="2.4" fill="none"/><circle cx="20" cy="27" r="6" fill="#e9b949" stroke="#7a5a12" stroke-width="1.6"/></svg>`;
