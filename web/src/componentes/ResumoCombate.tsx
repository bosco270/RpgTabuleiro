import { useEffect, useRef, useState } from "react";
import type { Mesa } from "../tipos";

type Chamar = (metodo: string, caminho: string, corpo?: unknown, ok?: string) => Promise<boolean>;

/** Abre o quadro de novo (botão "Ver resumo" na aba Combate do mestre). */
export const abrirResumo = () => window.dispatchEvent(new Event("rpg:abrir-resumo"));

/**
 * Quadro do fim do combate: dano, dano recebido, cura, inimigos derrubados, XP,
 * o destaque da luta e o que caiu dos inimigos. Aparece sozinho quando um combate termina.
 */
export function ResumoDoCombate({ mesa, mestre, chamar, esperar }: { mesa: Mesa; mestre: boolean; chamar: Chamar; esperar: boolean }) {
  const r = mesa.resumo;
  const anterior = useRef<number | null | undefined>(undefined);
  const [pendente, setPendente] = useState(false);
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    const antes = anterior.current;
    anterior.current = r?.id ?? null;
    if (antes === undefined || !r || antes === r.id) return; // ao abrir a página não aparece
    setPendente(true);
  }, [r?.id]);
  useEffect(() => {
    if (!pendente || esperar) return;
    const t = setTimeout(() => { setAberto(true); setPendente(false); }, 700);
    return () => clearTimeout(t);
  }, [pendente, esperar]);
  useEffect(() => {
    const abrir = () => setAberto(true);
    window.addEventListener("rpg:abrir-resumo", abrir);
    return () => window.removeEventListener("rpg:abrir-resumo", abrir);
  }, []);
  useEffect(() => {
    if (!aberto) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [aberto]);

  if (!aberto || !r) return null;
  const herois = r.linhas.filter((l) => !l.npc);
  const noChao = mesa.mapa.saques?.length ?? 0;
  const inimigos = r.linhas.filter((l) => l.npc);
  const titulo = r.vitoria === true ? "Vitória" : r.vitoria === false ? "Derrota" : "Combate encerrado";
  const maior = (k: "dano" | "recebido" | "cura" | "abates") => Math.max(1, ...herois.map((l) => l[k]));

  return (
    <div className="modal-fundo" onClick={() => setAberto(false)}>
      <div className={`modal resumo-combate ${r.vitoria === true ? "vitoria" : r.vitoria === false ? "derrota" : ""}`}
        role="dialog" aria-modal aria-labelledby="resumo-titulo" onClick={(e) => e.stopPropagation()}>
        <header>
          <h2 id="resumo-titulo">{r.vitoria === true ? "🏆" : r.vitoria === false ? "💀" : "🏳️"} {titulo}</h2>
          <span className="sutil">{r.rodadas} rodada{r.rodadas === 1 ? "" : "s"}</span>
        </header>
        {r.destaque && <p className="resumo-destaque"><span aria-hidden>⭐</span> <strong>Destaque</strong> — {r.destaque}</p>}

        <table className="resumo-tabela">
          <thead>
            <tr><th>Herói</th><th title="Dano causado">⚔️ Dano</th><th title="Dano recebido">🛡️ Levou</th><th title="Cura feita">💚 Cura</th><th title="Inimigos derrubados">☠️</th><th>✨ XP</th></tr>
          </thead>
          <tbody>
            {herois.map((l) => (
              <tr key={l.personagemId} className={l.caiu ? "caiu" : ""}>
                <th scope="row"><span className="bolinha" style={{ background: l.cor }} />{l.nome}{l.caiu && <small> caiu</small>}</th>
                <td><Barra v={l.dano} max={maior("dano")} cls="dano" /></td>
                <td><Barra v={l.recebido} max={maior("recebido")} cls="recebido" /></td>
                <td><Barra v={l.cura} max={maior("cura")} cls="cura" /></td>
                <td className="num">{l.abates || "—"}</td>
                <td className="num">{l.xp ? `+${l.xp}` : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {inimigos.length > 0 && (
          <p className="resumo-inimigos sutil">
            Inimigos: {inimigos.map((l) => `${l.nome}${l.caiu ? " ☠️" : ""}${l.dano ? ` (${l.dano} de dano)` : ""}`).join(" · ")}
          </p>
        )}
        {r.saques.length > 0 && (
          <div className="resumo-saques">
            <strong>💰 Caiu dos inimigos</strong>
            <ul>{r.saques.map((s, i) => <li key={i}>{s}</li>)}</ul>
            {noChao > 0 && <p className="sutil">Ainda tem {noChao} saquinho{noChao > 1 ? "s" : ""} no chão: é só parar em cima.</p>}
          </div>
        )}

        <div className="form-botoes">
          {mestre && <button className="botao" onClick={() => chamar("POST", "/resumo/diario", undefined, "Resumo guardado no diário")}>📖 Guardar no diário</button>}
          <button className="botao principal" onClick={() => setAberto(false)} autoFocus>Fechar</button>
        </div>
      </div>
    </div>
  );
}

function Barra({ v, max, cls }: { v: number; max: number; cls: string }) {
  return (
    <span className={`resumo-barra ${cls}`}>
      <i style={{ width: `${(v / max) * 100}%` }} />
      <b>{v}</b>
    </span>
  );
}
