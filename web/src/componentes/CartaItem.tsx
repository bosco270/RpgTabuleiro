import type { Mesa } from "../tipos";
import { ICONE_ITEM, NOME_RARIDADE, resumoItem } from "../jogo/itens";
import { resumoConsumivel } from "./JanelaMochila";

/** O item de um card do baú, achado no catálogo da mesa (null se o mestre apagou). */
export function itemDoCard(mesa: Mesa, tipo?: string | null, id?: number | null) {
  if (id == null || !tipo) return null;
  if (tipo === "equipamento") {
    const e = mesa.equipamentos.find((x) => x.id === id);
    return e ? {
      nome: e.nome, icone: ICONE_ITEM[e.tipo] ?? "✦", raridade: e.raridade ?? "comum", arte: e.imagem ?? null,
      tipo: [e.tipo === "Amuleto" ? "Item mágico" : e.tipo, e.sintonizacao ? "precisa de sintonização" : ""].filter(Boolean).join(" · "),
      // raridade e sintonização já estão na linha de cima
      efeito: resumoItem(e).split(" · ").filter((x) => x !== NOME_RARIDADE[e.raridade ?? "comum"] && x !== "sintonização").join(" · ") || "sem efeito",
      lore: e.descricao,
    } : null;
  }
  const c = mesa.consumiveis.find((x) => x.id === id);
  return c ? { nome: c.nome, icone: "🧪", raridade: "", tipo: "Consumível", efeito: resumoConsumivel(c, mesa.skills), lore: c.descricao, arte: c.imagem ?? null } : null;
}

/**
 * Card de item raro: borda na cor da raridade, o que ele faz em linguagem de jogo e o texto de sabor.
 * A arte é a imagem do evento (opcional).
 */
export function CartaItem({ mesa, tipo, id, imagem, com }: { mesa: Mesa; tipo?: string | null; id?: number | null; imagem?: string | null; com?: string | null }) {
  const it = itemDoCard(mesa, tipo, id);
  if (!it) return null;
  return (
    <article className={`carta-item raridade-${it.raridade || "consumivel"}`} aria-label={`Item: ${it.nome}`}>
      {/* arte: a imagem do evento; sem ela, a do próprio item; sem nenhuma, o ícone */}
      {imagem ? <img src={imagem} alt="" /> : it.arte ? <img className="carta-arte-item" src={it.arte} alt="" /> : <span className="carta-icone" aria-hidden>{it.icone}</span>}
      <h3>{it.nome}</h3>
      <p className="carta-tipo">{it.raridade ? `${it.tipo} · ${NOME_RARIDADE[it.raridade] ?? it.raridade}` : it.tipo}</p>
      <p className="carta-efeito">{it.efeito}</p>
      {it.lore && <p className="carta-lore">{it.lore}</p>}
      {com && <p className="carta-com">🎁 Ficou com {com}</p>}
    </article>
  );
}
