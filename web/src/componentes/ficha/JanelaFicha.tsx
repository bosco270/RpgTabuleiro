import { useEffect, useRef, useState } from "react";
import type { Consumivel, ItemInventario, Mesa, Personagem } from "../../tipos";
import { AbaEquipamento } from "./AbaEquipamento";
import { textoBuff } from "../../jogo/dnd";
import { AbaPersonagem } from "./AbaPersonagem";
import type { Chamar, Ficha } from "./tipos";

type Aba = "equipamento" | "personagem";
const ABAS: [Aba, string][] = [["equipamento", "🎒 Equipamento"], ["personagem", "📜 Personagem"]];

/**
 * A ficha do personagem, como num jogo: no topo quem é (nível, raça, XP, efeitos agora) e duas abas.
 * Equipamento: números, o boneco com os itens em volta, a bolsa e as skills. Personagem: aparência,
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
          {est && (est.condicoes.length > 0 || est.buffs.length > 0 || est.concentrando) && (
            <div className="ficha-buffs" aria-label="Efeitos agora">
              {est.condicoes.map((c, i) => {
                const d = mesa.efeitos.condicoes[c.tipo];
                return <span key={`c${i}`} className="condicao" title={d?.descricao}>{d?.emoji} {d?.nome ?? c.tipo} <small>{c.turnos} turno{c.turnos === 1 ? "" : "s"}</small></span>;
              })}
              {est.concentrando && (
                <span className="concentrando" title="Mantém só uma por vez. Tomar dano pede um teste de CON (CD 10 ou metade do dano).">
                  🧠 Concentrando: {est.concentrando.nome}
                  {podeMexer && <button type="button" className="link" onClick={() => chamar("POST", `/personagens/${p.id}/concentracao/soltar`)}>Soltar</button>}
                </span>
              )}
              {est.buffs.map((b, i) => <span key={`b${i}`} className={b.valor < 0 ? "condicao" : "buff"} title={`${b.nome}, por ${b.aplicadoPor}`}>{b.valor < 0 ? "🔻" : "✨"} {b.nome} <strong>{textoBuff(b.em, b.valor, b.faces, b.atributo)}</strong> <small>{b.turnosRestantes} turno{b.turnosRestantes === 1 ? "" : "s"}</small></span>)}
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
          {aba === "personagem" && <AbaPersonagem {...f} />}
        </div>
      </div>
    </div>
  );
}
