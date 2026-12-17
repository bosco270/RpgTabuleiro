import { useState } from "react";
import type { Ficha } from "./tipos";

/** As ferramentas do mestre na ficha (ouro, XP e dar item), separadas do que o jogador usa. */
export function MestreFicha({ mesa, p, chamar }: Ficha) {
  const [tipo, setTipo] = useState<"consumivel" | "equipamento">("consumivel");
  const [id, setId] = useState<number | "">("");
  const [qtd, setQtd] = useState(1);
  return (
    <details className="ficha-mestre">
      <summary>🎲 Mestre: ouro, XP e itens</summary>
      <div className="linha">
        <button className="botao" onClick={() => { const v = prompt("Quanto de ouro? (negativo para tirar)", "10"); if (v && !isNaN(+v)) chamar("POST", `/personagens/${p.id}/ouro`, { quantidade: +v }); }}>± Ouro</button>
        {!p.npc && <button className="botao" onClick={() => { const v = prompt("Quanto de XP?", "50"); if (v && !isNaN(+v)) chamar("POST", `/personagens/${p.id}/xp`, { quantidade: +v }); }}>+ XP</button>}
      </div>
      <div className="linha">
        <select value={tipo} onChange={(e) => { setTipo(e.target.value as "consumivel" | "equipamento"); setId(""); }} aria-label="Tipo de item">
          <option value="consumivel">Consumível</option>
          <option value="equipamento">Equipamento</option>
        </select>
        <select value={id} onChange={(e) => setId(e.target.value ? Number(e.target.value) : "")} aria-label="Item">
          <option value="">Escolha…</option>
          {(tipo === "consumivel" ? mesa.consumiveis : mesa.equipamentos).map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
        </select>
        <input type="number" min={1} max={99} value={qtd} onChange={(e) => setQtd(Number(e.target.value))} aria-label="Quantidade" />
        <button className="botao principal" disabled={id === ""} onClick={() => chamar("POST", `/personagens/${p.id}/inventario`, { tipo, refId: id, quantidade: qtd }, "Item entregue")}>Dar</button>
      </div>
    </details>
  );
}
