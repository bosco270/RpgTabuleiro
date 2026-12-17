import type { Consumivel, Equipamento, ItemInventario } from "../../tipos";
import type { Ficha } from "./tipos";

/** O que dá para fazer com um item da bolsa: usar, estudar, equipar, entregar a um herói ou jogar fora. */
export function AcoesGuardado({ f, i, e, c, duasMaos, aoTerminar }: {
  f: Ficha; i: ItemInventario; e?: Equipamento; c?: Consumivel;
  /** A mão principal está com uma arma de duas mãos (não sobra a outra mão). */
  duasMaos: boolean;
  aoTerminar: () => void;
}) {
  const { mesa, p, emCombate, chamar, aoUsar, aoFechar } = f;
  const herois = mesa.personagens.filter((o) => !o.npc && o.id !== p.id);
  const feito = async (pedido: Promise<boolean>) => { if (await pedido) aoTerminar(); };
  return (
    <div className="linha ficha-acoes">
      {c && c.efeito === "Livro" && (
        <button className="botao principal" disabled={emCombate || p.skillIds.includes(c.skillId ?? -1)}
          title={emCombate ? "Leia depois do combate" : p.skillIds.includes(c.skillId ?? -1) ? `${p.nome} já sabe essa skill` : "Aprender a skill (o livro some)"}
          onClick={() => feito(chamar("POST", "/usar-item", { personagemId: p.id, itemId: i.id }, "Skill aprendida"))}>Estudar</button>
      )}
      {c && c.efeito !== "Livro" && (
        <button className="botao principal" disabled={c.efeito === "Pergaminho" && !emCombate}
          title={c.efeito === "Pergaminho" && !emCombate ? "Leia durante o combate, na sua vez" : undefined}
          onClick={() => {
            if ((c.alcance > 0 || c.efeito === "Pergaminho") && emCombate) { aoUsar(i, c); aoFechar(); }
            else feito(chamar("POST", "/usar-item", { personagemId: p.id, itemId: i.id }, `${c.nome} usado`));
          }}>Usar</button>
      )}
      {e && !emCombate && (
        <button className="botao principal" title={e.tipo === "Arma" ? "Na mão principal" : undefined}
          onClick={() => feito(chamar("POST", `/personagens/${p.id}/inventario/${i.id}/equipar`, undefined, `${e.nome} equipado`))}>
          {e.tipo === "Amuleto" ? (e.sintonizacao ? "Sintonizar" : "Usar") : "Equipar"}</button>
      )}
      {e && !emCombate && e.tipo === "Arma" && e.propriedades?.includes("leve") && !duasMaos && (
        <button className="botao" title="Segunda arma leve: ataca com a ação bônus depois do ataque"
          onClick={() => feito(chamar("POST", `/personagens/${p.id}/inventario/${i.id}/equipar?mao=secundaria`, undefined, `${e.nome} na outra mão`))}>Outra mão</button>
      )}
      {!emCombate && herois.length > 0 && (
        <select defaultValue="" aria-label="Entregar para" onChange={(ev) => {
          const para = Number(ev.target.value);
          ev.target.value = "";
          if (para) feito(chamar("POST", `/personagens/${p.id}/inventario/${i.id}/entregar`, { paraPersonagemId: para, quantidade: 1 }, "Entregue"));
        }}>
          <option value="">Entregar para…</option>
          {herois.map((h) => <option key={h.id} value={h.id}>{h.nome}</option>)}
        </select>
      )}
      <button className="botao" title="Jogar fora um" onClick={() => {
        if (confirm(`Jogar fora 1× ${e?.nome ?? c!.nome}?`)) feito(chamar("POST", `/personagens/${p.id}/inventario/${i.id}/descartar`));
      }}>🗑 Jogar fora</button>
    </div>
  );
}
