import type { Pos } from "../tipos";
import { T, K, R2, type Camera } from "./medidas";

/**
 * Câmera do tabuleiro: onde cada casa do chão cai na tela, com zoom, arrasto, giro e a vista inclinada.
 * M leva o chão (pixels do mundo, relativos ao centro do mapa) para a tela, antes da escala s.
 */
export function projetar(largura: number, altura: number, inclinada: boolean, area: { w: number; h: number }, cam: Camera, angGiro: number) {
  const W = largura * T, H = altura * T;
  const larguraVista = inclinada ? (W + H) / R2 : W;
  const alturaVista = inclinada ? K * (W + H) / R2 + T * 1.6 : H;
  const encaixe = Math.min((area.w - 24) / larguraVista, (area.h - 24) / alturaVista);
  const s = Math.max(0.05, encaixe * cam.zoom);
  const C = { x: area.w / 2 + cam.panX, y: area.h / 2 + cam.panY + (inclinada ? T * 0.6 * s : 0) };
  const teta = ((inclinada ? 45 : 0) + angGiro) * Math.PI / 180;
  const cs = Math.cos(teta), sn = Math.sin(teta), kk = inclinada ? K : 1;
  const M = { a: cs, c: -sn, b: kk * sn, d: kk * cs };
  const tela = (px: number, py: number) => {
    const dx = px - W / 2, dy = py - H / 2;
    return { X: C.x + s * (M.a * dx + M.c * dy), Y: C.y + s * (M.b * dx + M.d * dy) };
  };
  const centroCasa = (x: number, y: number) => tela((x + 0.5) * T, (y + 0.5) * T);
  const casaDoPonto = (X: number, Y: number): Pos | null => {
    const qx = (X - C.x) / s, qy = (Y - C.y) / s;
    const det = M.a * M.d - M.b * M.c;
    const dx = (M.d * qx - M.c * qy) / det, dy = (-M.b * qx + M.a * qy) / det;
    const x = Math.floor((dx + W / 2) / T), y = Math.floor((dy + H / 2) / T);
    return x >= 0 && y >= 0 && x < largura && y < altura ? { x, y } : null;
  };
  const casaPx = T * s; // lado de uma casa na tela (de cima)
  // borrão do giro: mais forte no meio da volta, quando gira mais rápido; zero parado
  const progressoGiro = 1 - Math.min(1, Math.abs(angGiro) / 90);
  const borrao = angGiro === 0 ? 0 : 4 * progressoGiro * (1 - progressoGiro);
  // o plano do chão (desenho em HTML e camada do Pixi) segue esta mesma matriz
  const a = s * M.a, b = s * M.b, c = s * M.c, d = s * M.d;
  const chao = { a, b, c, d, tx: C.x - (a * W / 2 + c * H / 2), ty: C.y - (b * W / 2 + d * H / 2) };
  const matrizChao = `matrix(${a},${b},${c},${d},${chao.tx},${chao.ty})`;
  return { W, H, s, C, centroCasa, casaDoPonto, casaPx, borrao, chao, matrizChao };
}
