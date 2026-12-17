import { useEffect, useRef, useState } from "react";
import type { Consumivel, ItemInventario, Mesa, Personagem } from "../../tipos";
import { AbaEquipamento } from "./AbaEquipamento";
import { AbaAtaques } from "./AbaAtaques";
import { AbaPersonagem } from "./AbaPersonagem";
import type { Chamar, Ficha } from "./tipos";

type Aba = "equipamento" | "ataques" | "personagem";
const ABAS: [Aba, string][] = [["equipamento", "🎒 Equipamento"], ["ataques", "⚔️ Ataques e magias"], ["personagem", "📜 Personagem"]];

/**
 * A ficha do personagem, como num jogo: no topo quem é (nível, raça, XP, efeitos agora) e três abas.
 * Equipamento: números, o boneco com os itens em volta e a bolsa. Ataques e magias. Personagem: aparência,
 * personalidade, história e anotações. O que só o mestre mexe aparece só para ele.
 */
export function JanelaFicha({ mesa, p, cor, mestre, podeMexer, emCombate, chamar, aoImagem, aoUsar, aoFechar }: {
  mesa: Mesa; p: Personagem; cor: string; mestre: boolean;
  /** Dono do personagem (ou o mestre). */
  podeMexer: boolean;
  emCombate: boolean;
  chamar: Chamar;
  aoImagem?: () => void;
  aoUsar: (item: ItemInventario, c: Consumivel) => void;
  aoFechar: () => void;
}) {
  // Esc fecha. O ouvinte fica fixo (com a função mais nova num ref): se ele fosse trocado a cada
  // desenho, outro atalho que redesenha a tela no mesmo aperto faria este nunca ser chamado.
  const fechar = useRef(aoFechar);
  fechar.current = aoFechar;
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") fechar.current(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  const [aba, setAba] = useState<Aba>("equipamento");

  const est = mesa.combate?.ativo ? mesa.combate.estados[String(p.id)] : undefined;
  const xpFracao = Math.min(1, p.xp / Math.max(1, p.calc.xpProximo));
  const raca = p.aparencia?.raca;
  const f: Ficha = { mesa, p: { ...p, cor }, mestre, podeMexer, emCombate, chamar, aoUsar, aoFechar };

  return (
    <div className="modal-fundo" onClick={aoFechar}>
      <div className="modal ficha-janela ficha-jogo" role="dialog" aria-modal="true" aria-labelledby="ficha-titulo" onClick={(e) => e.stopPropagation()}
        style={{ ["--cor-ficha" as string]: cor }}>
        <header className="ficha-topo">
          <div className="ficha-topo-quem">
            <h2 id="ficha-titulo">{p.nome}</h2>
            <p className="ficha-sub">Nível {p.level}{raca ? ` · ${raca}` : ""}{p.npc ? " · NPC" : ""}</p>
            {!p.npc && p.calc.xpProximo > 0 && (
              <div className="ficha-xp" title={`${p.xp} de ${p.calc.xpProximo} XP`}>
                <span className="xp-barra"><span style={{ width: `${xpFracao * 100}%` }} /></span>
                <small>{p.xp}/{p.calc.xpProximo} XP para o nível {p.level + 1}</small>
              </div>
            )}
          </div>
          {est && (est.condicoes.length > 0 || est.buffs.length > 0) && (
            <div className="ficha-buffs" aria-label="Efeitos agora">
              {est.condicoes.map((c, i) => {
                const d = mesa.efeitos.condicoes[c.tipo];
                return <span key={`c${i}`} title={d?.descricao}>{d?.emoji} {d?.nome ?? c.tipo} · {c.turnos}t</span>;
              })}
              {est.buffs.map((b, i) => <span key={`b${i}`} title={`por ${b.aplicadoPor}`}>{b.nome} {b.valor > 0 ? "+" : ""}{b.valor} {b.atributo.toUpperCase()} · {b.turnosRestantes}t</span>)}
            </div>
          )}
          {aoImagem && <button className="botao ficha-trocar-img" onClick={aoImagem}>🖼 Trocar imagem</button>}
          <button className="ficha-fechar" onClick={aoFechar} aria-label="Fechar a ficha">✕</button>
        </header>

        <nav className="ficha-abas" role="tablist" aria-label="Partes da ficha">
          {ABAS.map(([id, nome]) => (
            <button key={id} type="button" role="tab" aria-selected={aba === id} className={aba === id ? "ativo" : ""} onClick={() => setAba(id)}>{nome}</button>
          ))}
        </nav>

        <div className="ficha-corpo" role="tabpanel">
          {aba === "equipamento" && <AbaEquipamento {...f} />}
          {aba === "ataques" && <AbaAtaques {...f} />}
          {aba === "personagem" && <AbaPersonagem {...f} />}
        </div>
      </div>
    </div>
  );
}
