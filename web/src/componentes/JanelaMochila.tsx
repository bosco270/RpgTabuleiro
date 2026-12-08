import { useState } from "react";
import type { Consumivel, Equipamento, ItemInventario, Mesa, Personagem, Skill } from "../tipos";
import { ICONE_ITEM, resumoItem } from "../jogo/itens";

type Chamar = (metodo: string, caminho: string, corpo?: unknown, ok?: string) => Promise<boolean>;

export function resumoConsumivel(c: Consumivel, skills?: Skill[], dnd = false) {
  if (c.efeito === "Pergaminho") {
    const s = skills?.find((x) => x.id === c.skillId);
    return s ? `lança [${s.nome}] uma vez · sem gastar espaço · ${c.uso === "bonus" ? "ação bônus" : "ação"}` : "pergaminho em branco: escolha a magia";
  }
  if (c.efeito === "Livro") {
    const s = skills?.find((x) => x.id === c.skillId);
    return s ? `ensina [${s.nome}] · ler fora do combate` : "livro em branco: escolha a skill";
  }
  const alvo = c.alcance === 0 ? "em si" : c.raio > 0 ? `explosão de raio ${c.raio}, a ${c.alcance}` : `alvo a ${c.alcance}`;
  const efeito = c.efeito === "Buff" ? `${c.valor > 0 ? "+" : ""}${c.valor} ${c.atributo.toUpperCase()} por ${c.duracao}t`
    : c.efeito === "Remedio" ? "tira condições ruins"
    : `${c.efeito === "Cura" ? "cura" : "dano"} ${c.quantidade}d${c.faces}${dnd && c.bonusFixo ? `+${c.bonusFixo}` : ""}`;
  if (dnd) {
    const resist = c.efeito === "Dano" && c.cd ? ` · resistência ${(c.resistencia ?? "Des").toUpperCase()} CD ${c.cd}${c.metadeSePassar ? " (metade)" : ""}` : "";
    return `${efeito}${resist} · ${alvo} · ${c.uso === "bonus" ? "ação bônus" : "ação"}`;
  }
  return `${efeito} · ${alvo} · ${c.custoPa} PA`;
}

/** Mochila do personagem: equipados, itens guardados, ouro e XP (fica dentro da ficha). */
export function Mochila({ mesa, p, mestre, podeMexer, emCombate, chamar, aoUsar, aoFechar }: {
  mesa: Mesa;
  p: Personagem;
  mestre: boolean;
  podeMexer: boolean;
  emCombate: boolean;
  chamar: Chamar;
  /** Consumível com alvo: a tela fecha a mochila e espera o clique no tabuleiro. */
  aoUsar: (item: ItemInventario, c: Consumivel) => void;
  aoFechar: () => void;
}) {
  const [darTipo, setDarTipo] = useState<"consumivel" | "equipamento">("consumivel");
  const [darId, setDarId] = useState<number | "">("");
  const [darQtd, setDarQtd] = useState(1);
  const herois = mesa.personagens.filter((o) => !o.npc && o.id !== p.id);
  const eq = (id: number | null) => mesa.equipamentos.find((e) => e.id === id);
  const cons = (id: number) => mesa.consumiveis.find((c) => c.id === id);
  const dnd = mesa.sistema === "dnd";
  // D&D: duas mãos, armadura e os itens mágicos em uso; Legado: arma, armadura e amuleto
  const equipados: [string, string, Equipamento | undefined][] = dnd ? [
    ["arma", "Mão principal", eq(p.armaId)],
    ["secundaria", "Outra mão", eq(p.secundariaId ?? null)],
    ["armadura", "Armadura", eq(p.armaduraId)],
    ...(p.amuletoId ? [["amuleto", "Item mágico", eq(p.amuletoId)] as [string, string, Equipamento | undefined]] : []),
    ...(p.magicosIds ?? []).map((id) => [`magico:${id}`, "Item mágico", eq(id)] as [string, string, Equipamento | undefined]),
  ] : [
    ["arma", "Arma", eq(p.armaId)], ["armadura", "Armadura", eq(p.armaduraId)], ["amuleto", "Amuleto", eq(p.amuletoId)],
  ];
  const sintonizados = dnd ? equipados.filter(([, n, e]) => n === "Item mágico" && e?.sintonizacao).length : 0;
  const principal = eq(p.armaId);
  const ocupada2maos = !!principal?.propriedades?.includes("duasMaos");

  return (
      <div className="mochila">
        <div className="mochila-topo">
          <span className="ouro">🪙 {p.ouro} de ouro</span>
          {mestre && (
            <span className="mochila-mestre">
              <button className="botao" onClick={() => { const v = prompt("Quanto de ouro? (negativo para tirar)", "10"); if (v && !isNaN(+v)) chamar("POST", `/personagens/${p.id}/ouro`, { quantidade: +v }); }}>± Ouro</button>
              {!p.npc && <button className="botao" onClick={() => { const v = prompt("Quanto de XP?", "50"); if (v && !isNaN(+v)) chamar("POST", `/personagens/${p.id}/xp`, { quantidade: +v }); }}>+ XP</button>}
            </span>
          )}
        </div>

        <h3>Equipado {dnd && <span className="sutil" title="Itens mágicos que pedem sintonização: no máximo 3">· sintonizados {sintonizados}/3</span>}</h3>
        <ul className="mochila-lista">
          {equipados.map(([slot, nome, e]) => (
            <li key={slot}>
              <span className="mochila-icone">{ICONE_ITEM[nome]}</span>
              <span className="mochila-texto">
                <small className="mochila-slot">{nome}</small>
                <strong>{e?.nome ?? (slot === "secundaria" && ocupada2maos ? "Ocupada (arma de duas mãos)" : "Vazio")}</strong>
                {e && <em>{resumoItem(e, dnd)}</em>}
              </span>
              {e && podeMexer && !emCombate && <button className="botao" onClick={() => chamar("POST", `/personagens/${p.id}/desequipar`, { slot })}>Guardar</button>}
            </li>
          ))}
        </ul>

        <h3>Guardado</h3>
        {p.inventario.length === 0 && <p className="sutil">A mochila está vazia.</p>}
        <ul className="mochila-lista">
          {p.inventario.map((i) => {
            const e = i.tipo === "equipamento" ? eq(i.refId) : undefined;
            const c = i.tipo === "consumivel" ? cons(i.refId) : undefined;
            if (!e && !c) return null;
            return (
              <li key={i.id}>
                <span className="mochila-icone">{e ? ICONE_ITEM[e.tipo] : c!.efeito === "Livro" ? "📖" : c!.efeito === "Pergaminho" ? "📜" : "🧪"}</span>
                <span className="mochila-texto">
                  <strong>{i.quantidade > 1 ? `${i.quantidade}× ` : ""}{e?.nome ?? c!.nome}</strong>
                  <em>{e ? resumoItem(e, dnd) : resumoConsumivel(c!, mesa.skills, dnd)}</em>
                  {(e?.descricao || c?.descricao) && <small>{e?.descricao || c?.descricao}</small>}
                </span>
                {podeMexer && (
                  <span className="mochila-botoes">
                    {c && c.efeito === "Livro" && (
                      <button className="botao principal" disabled={emCombate || p.skillIds.includes(c.skillId ?? -1)}
                        title={emCombate ? "Leia depois do combate" : p.skillIds.includes(c.skillId ?? -1) ? `${p.nome} já sabe essa skill` : "Aprender a skill (o livro some)"}
                        onClick={() => chamar("POST", "/usar-item", { personagemId: p.id, itemId: i.id }, "Skill aprendida")}>Estudar</button>
                    )}
                    {c && c.efeito !== "Livro" && <button className="botao principal" disabled={c.efeito === "Pergaminho" && !emCombate}
                      title={c.efeito === "Pergaminho" && !emCombate ? "Leia durante o combate, na sua vez" : undefined} onClick={() => {
                      if ((c.alcance > 0 || c.efeito === "Pergaminho") && emCombate) { aoUsar(i, c); aoFechar(); }
                      else chamar("POST", "/usar-item", { personagemId: p.id, itemId: i.id }, `${c.nome} usado`);
                    }}>Usar</button>}
                    {e && !emCombate && <button className="botao principal" onClick={() => chamar("POST", `/personagens/${p.id}/inventario/${i.id}/equipar`, undefined, `${e.nome} equipado`)}
                      title={dnd && e.tipo === "Arma" ? "Na mão principal" : undefined}>{dnd && e.tipo === "Amuleto" ? (e.sintonizacao ? "Sintonizar" : "Usar") : "Equipar"}</button>}
                    {e && dnd && !emCombate && e.tipo === "Arma" && e.propriedades?.includes("leve") && !ocupada2maos && (
                      <button className="botao" title="Segunda arma leve: ataca com a ação bônus depois do ataque"
                        onClick={() => chamar("POST", `/personagens/${p.id}/inventario/${i.id}/equipar?mao=secundaria`, undefined, `${e.nome} na outra mão`)}>Outra mão</button>
                    )}
                    {!emCombate && herois.length > 0 && (
                      <select defaultValue="" aria-label="Entregar para" onChange={(ev) => {
                        const para = Number(ev.target.value);
                        if (para) chamar("POST", `/personagens/${p.id}/inventario/${i.id}/entregar`, { paraPersonagemId: para, quantidade: 1 }, "Entregue");
                        ev.target.value = "";
                      }}>
                        <option value="">Entregar para…</option>
                        {herois.map((h) => <option key={h.id} value={h.id}>{h.nome}</option>)}
                      </select>
                    )}
                    <button className="botao" title="Jogar fora um" onClick={() => confirm(`Jogar fora 1× ${e?.nome ?? c!.nome}?`) && chamar("POST", `/personagens/${p.id}/inventario/${i.id}/descartar`)}>🗑</button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>

        {mestre && (
          <div className="mochila-dar">
            <h3>Dar item</h3>
            <div className="linha">
              <select value={darTipo} onChange={(e) => { setDarTipo(e.target.value as "consumivel" | "equipamento"); setDarId(""); }} aria-label="Tipo de item">
                <option value="consumivel">Consumível</option>
                <option value="equipamento">Equipamento</option>
              </select>
              <select value={darId} onChange={(e) => setDarId(e.target.value ? Number(e.target.value) : "")} aria-label="Item">
                <option value="">Escolha…</option>
                {(darTipo === "consumivel" ? mesa.consumiveis : mesa.equipamentos).map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
              </select>
              <input type="number" min={1} max={99} value={darQtd} onChange={(e) => setDarQtd(Number(e.target.value))} aria-label="Quantidade" />
              <button className="botao principal" disabled={darId === ""} onClick={() => chamar("POST", `/personagens/${p.id}/inventario`, { tipo: darTipo, refId: darId, quantidade: darQtd }, "Item entregue")}>Dar</button>
            </div>
          </div>
        )}

      </div>
  );
}
