import type { Giro } from "../../jogo/girar";
import type { Vista } from "./useVistaGiro";

/** Para onde aponta o topo original do mapa na tela (graus, horário a partir de cima). */
function anguloNorte(voltas: number, vista: Vista) {
  if (vista === "cima") return voltas * 90;
  // na vista inclinada o chão está girado 45° e achatado: projeta a direção "para cima" do mapa girado
  const g = ((voltas % 4) + 4) % 4, a = (g * Math.PI) / 2;
  const vx = Math.sin(a), vy = -Math.cos(a), c = Math.SQRT1_2;
  const X = vx * c - vy * c, Y = 0.56 * (vx * c + vy * c);
  return (Math.atan2(X, -Y) * 180) / Math.PI + 360 * Math.floor(voltas / 4);
}

/** Canto do tabuleiro: girar o mapa (com a rosa dos ventos) e trocar a vista. */
export function CantoVista({ vista, giro, voltas, girarPara, trocarVista }: {
  vista: Vista; giro: Giro; voltas: number; girarPara: (lado: 1 | -1) => void; trocarVista: () => void;
}) {
  return (
    <div className="canto-vista">
      <div className="girar-mapa" role="group" aria-label="Girar o mapa">
        <button onClick={() => girarPara(-1)} title="Girar o mapa para a esquerda (tecla Q)" aria-label="Girar para a esquerda">⟲</button>
        <button onClick={() => girarPara(1)} title="Girar o mapa para a direita (tecla E)" aria-label="Girar para a direita">⟳</button>
        <span className="rosa-giro" title={giro === 0 ? "O mapa está como o mestre montou" : "A seta aponta para onde era o topo do mapa"} aria-hidden>
          <span style={{ transform: `rotate(${anguloNorte(voltas, vista)}deg)` }}>▲<br />N</span>
        </span>
      </div>
      <button className={`troca-vista ${vista === "cima" ? "precisao" : ""}`} onClick={trocarVista}
        title={vista === "cima" ? "Voltar para a vista normal (tecla V)" : "Ver de cima, casa por casa (tecla V)"}>
        {vista === "cima" ? (
          <svg viewBox="0 0 20 14" width="20" height="14" aria-hidden><rect x="3" y="1" width="14" height="12" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M10 1v12M3 7h14" stroke="currentColor" strokeWidth="1" /></svg>
        ) : (
          <svg viewBox="0 0 20 14" width="20" height="14" aria-hidden><polygon points="10,1 19,7 10,13 1,7" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
        )}
        <span>{vista === "cima" ? "Precisão" : "Normal"}</span>
        <kbd>V</kbd>
      </button>
    </div>
  );
}
