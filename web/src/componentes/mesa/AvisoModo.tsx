import type { Mesa } from "../../tipos";
import type { Modo } from "../Tabuleiro";

/** Faixa que explica o que o clique no tabuleiro vai fazer agora (mover, atacar, pintar...), com o Cancelar. */
export function AvisoModo({ mesa, modo, cancelar }: { mesa: Mesa; modo: Modo; cancelar: () => void }) {
  if (modo.tipo === "nada") return null;
  return (
    <div className="modo-aviso">
      {modo.tipo === "mover" && "Escolha para onde andar. Verde é onde o movimento deste turno alcança (lama conta em dobro)."}
      {modo.tipo === "atacar" && "Escolha um inimigo ao alcance."}
      {modo.tipo === "skill" && `${modo.skill.nome}: escolha ${modo.skill.formato === "Linha" || modo.skill.formato === "Cone" ? "a direção" : "o alvo"}.`}
      {modo.tipo === "posicionar" && "Clique na casa onde o personagem deve ficar."}
      {modo.tipo === "objeto" && (modo.objeto
        ? `${mesa.efeitos.objetos[modo.objeto]?.emoji} Clique ou arraste para pôr ${mesa.efeitos.objetos[modo.objeto]?.nome.toLowerCase()}. Clique de novo para tirar.`
        : "Arraste para apagar objetos.")}
      {modo.tipo === "item" && `${modo.consumivel.nome}: escolha o alvo.`}
      {modo.tipo === "nevoa" && (modo.revelar ? "Arraste para revelar casas." : "Arraste para esconder casas.")}
      {modo.tipo === "superficie" && (modo.superficie ? `Arraste para pintar ${mesa.efeitos.superficies[modo.superficie]?.nome.toLowerCase()}.` : "Arraste para apagar superfícies.")}
      <button onClick={cancelar}>Cancelar (Esc)</button>
    </div>
  );
}
