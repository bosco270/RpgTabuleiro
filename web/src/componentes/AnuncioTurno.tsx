import { HEROIS, ladoDe } from "../jogo/lados";
import { useEffect, useRef, useState } from "react";
import type { Mesa, Personagem } from "../tipos";
import { Retrato } from "./Token";

/**
 * Faixa grande no meio do tabuleiro quando o turno troca:
 * "Sua vez!" para quem vai jogar, "Vez de Fulano" para os outros.
 */
export function AnuncioTurno({ mesa, controla, papel, corAnel, esperar }: {
  mesa: Mesa; controla: (p: Personagem) => boolean; papel: "mestre" | "jogador" | "visitante"; corAnel: (p: Personagem) => string;
  /** Enquanto os dados rolam, o anúncio espera (para não ficar por cima). */
  esperar: boolean;
}) {
  const c = mesa.combate?.ativo ? mesa.combate : null;
  const chaveTurno = c ? `${c.rodada}:${c.atualId}` : "";
  const anterior = useRef<string | null>(null);
  type Aviso = { k: string; p: Personagem; rodadaNova: boolean };
  const [pendente, setPendente] = useState<Aviso | null>(null);
  const [mostrando, setMostrando] = useState<Aviso | null>(null);

  // guarda a troca de turno...
  useEffect(() => {
    const antes = anterior.current;
    anterior.current = chaveTurno;
    if (antes === null || !c || !chaveTurno || antes === chaveTurno) return; // nada ao abrir a página
    const p = mesa.personagens.find((x) => x.id === c.atualId);
    if (!p) return;
    const rodadaNova = !antes || antes.split(":")[0] !== String(c.rodada);
    setPendente({ k: chaveTurno, p, rodadaNova });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveTurno]);

  // ...e mostra quando os dados param
  useEffect(() => {
    if (!pendente || esperar) return;
    const t0 = setTimeout(() => { setMostrando(pendente); setPendente(null); }, 150);
    return () => clearTimeout(t0);
  }, [pendente, esperar]);
  useEffect(() => {
    if (!mostrando) return;
    const t = setTimeout(() => setMostrando(null), 2300);
    return () => clearTimeout(t);
  }, [mostrando]);

  if (!mostrando || !c || mostrando.k !== chaveTurno) return null;
  const { p, rodadaNova } = mostrando;
  const minha = papel === "jogador" && controla(p);
  const cor = corAnel(p);
  return (
    <div className={`anuncio-turno ${minha ? "minha" : ""} ${ladoDe(p) !== HEROIS ? "inimigo" : ""}`} key={mostrando.k} style={{ ["--cor-turno" as string]: cor }} aria-live="polite">
      <div className="anuncio-faixa">
        <Retrato p={p} cor={cor} tamanho={78} sufixo="anuncio" />
        <div>
          {rodadaNova && <small>Rodada {c.rodada}</small>}
          <strong>{minha ? "Sua vez!" : `Vez de ${p.nome}`}</strong>
          {papel === "mestre" && p.npc && <small>você joga por ele</small>}
          {minha && <small>{p.nome} · ação, bônus e movimento</small>}
        </div>
      </div>
    </div>
  );
}
