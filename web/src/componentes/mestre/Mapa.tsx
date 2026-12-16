import { densidadeNevoa } from "../Tabuleiro";
import { useState } from "react";
import type { Mesa } from "../../tipos";
import type { Modo } from "../Tabuleiro";
import type { Chamar } from "./chamar";

export function ExtrasMapa({ mesa, chamar, modo, setModo }: { mesa: Mesa; chamar: Chamar; modo: Modo; setModo: (m: Modo) => void }) {
  const climas: [string, string][] = [["", "Normal"], ["noite", "Noite"], ["crepusculo", "Entardecer"], ["chuva", "Chuva"], ["neblina", "Neblina"], ["neve", "Neve"]];
  return (
    <>
      <h3>Clima</h3>
      <div className="ambientes">
        {climas.map(([id, nome]) => (
          <button key={id} type="button" className={`botao ${mesa.mapa.clima === id ? "principal" : ""}`} onClick={() => chamar("PUT", "/mapa/clima", { clima: id })}>{nome}</button>
        ))}
      </div>

      <h3>Névoa de guerra</h3>
      <label className="check"><input type="checkbox" checked={mesa.mapa.nevoa} onChange={(e) => chamar("PUT", "/mapa/nevoa", { ativa: e.target.checked })} />
        Os heróis só enxergam em volta deles</label>
      {mesa.mapa.nevoa && (
        <>
          <div className="linha" role="group" aria-label="Densidade da névoa">
            {([["fraca", "Fraca", 8], ["media", "Média", 6], ["forte", "Forte", 4]] as const).map(([id, nome, casas]) => (
              <button key={id} type="button" className={`botao ${densidadeNevoa(mesa.mapa) === id ? "principal" : ""}`}
                title={`Os heróis enxergam ${casas} casas em volta`}
                onClick={() => chamar("PUT", "/mapa/nevoa", { ativa: true, densidade: id })}>{nome} · {casas} casas</button>
            ))}
          </div>
          <p className="sutil">
            O grupo divide a vista: o que um herói enxerga, todos enxergam. Paredes e árvores tapam. Quando ninguém mais
            vê um lugar, a névoa volta para ele.
          </p>
          <p className="sutil">Para deixar um lugar sempre à vista (uma sala que eles já conhecem, por exemplo):</p>
          <div className="linha">
            <button type="button" className={`botao ${modo.tipo === "nevoa" && modo.revelar ? "principal" : ""}`}
              onClick={() => setModo(modo.tipo === "nevoa" && modo.revelar ? { tipo: "nada" } : { tipo: "nevoa", revelar: true })}>Pincel: revelar</button>
            <button type="button" className={`botao ${modo.tipo === "nevoa" && !modo.revelar ? "principal" : ""}`}
              onClick={() => setModo(modo.tipo === "nevoa" && !modo.revelar ? { tipo: "nada" } : { tipo: "nevoa", revelar: false })}>Pincel: esconder</button>
          </div>
          <div className="linha">
            <button type="button" className="botao" onClick={() => chamar("POST", "/mapa/revelar-tudo", { ativa: true })}>Revelar tudo</button>
            <button type="button" className="botao" onClick={() => chamar("POST", "/mapa/revelar-tudo", { ativa: false })}>Esconder tudo</button>
          </div>
          <p className="sutil">Você vê através da névoa; os jogadores não veem os NPCs fora da vista dos heróis.</p>
        </>
      )}

      <h3>Superfícies</h3>
      <div className="ambientes">
        {Object.entries(mesa.efeitos.superficies).map(([id, s]) => (
          <button key={id} type="button" className={`botao ${modo.tipo === "superficie" && modo.superficie === id ? "principal" : ""}`}
            onClick={() => setModo(modo.tipo === "superficie" && modo.superficie === id ? { tipo: "nada" } : { tipo: "superficie", superficie: id })}>{s.emoji} {s.nome}</button>
        ))}
        <button type="button" className={`botao ${modo.tipo === "superficie" && modo.superficie === "" ? "principal" : ""}`}
          onClick={() => setModo(modo.tipo === "superficie" && modo.superficie === "" ? { tipo: "nada" } : { tipo: "superficie", superficie: "" })}>Borracha</button>
      </div>
      <button type="button" className="botao perigo" onClick={() => confirm("Limpar todas as superfícies?") && chamar("DELETE", "/mapa/superficies", undefined, "Superfícies limpas")}>Limpar superfícies</button>
      <p className="sutil">Fogo queima, óleo e gelo deixam lento, veneno envenena. Fogo em óleo explode; gelo em água congela; raio em água atordoa.</p>
    </>
  );
}

// ===================================================================== CONSUMÍVEIS

export const COR_OBJETO: Record<string, string> = {
  pedra: "#8a8378", arvore: "#2f6b2f", arbusto: "#5d9a45", agua: "#3a7bc0", buraco: "#111", muro: "#6b5a46",
  cerca: "#a07a4a", barril: "#8a5a2b",
};

/** Desenho pequeno do mapa (para reconhecer na lista). */
export function MiniMapa({ mapa }: { mapa: Mesa["mapa"] }) {
  const k = 64 / Math.max(mapa.largura, mapa.altura);
  return (
    <svg className="mini-mapa" width={mapa.largura * k} height={mapa.altura * k} viewBox={`0 0 ${mapa.largura} ${mapa.altura}`} aria-hidden>
      <rect width={mapa.largura} height={mapa.altura} fill="#4b6b3a" />
      {mapa.superficies.map((s, i) => <rect key={`s${i}`} x={s.x} y={s.y} width={1} height={1} fill="#7aa7d6" opacity={0.6} />)}
      {mapa.obstaculos.map((o, i) => <rect key={i} x={o.x + 0.1} y={o.y + 0.1} width={0.8} height={0.8} fill={COR_OBJETO[o.tipo ?? "pedra"] ?? "#999"} />)}
    </svg>
  );
}

/**
 * Slots de mapas de batalha: guarda o cenário de agora com um nome e abre de novo quando quiser,
 * sem remontar tudo. Só o cenário (tamanho, fundo, objetos, clima); quem está no tabuleiro não vai junto.
 */
export function SecaoMapasSalvos({ mesa, chamar }: { mesa: Mesa; chamar: Chamar }) {
  const [nome, setNome] = useState("");
  const [renomeando, setRenomeando] = useState<number | null>(null);
  const [novoNome, setNovoNome] = useState("");
  const [confirmar, setConfirmar] = useState<string | null>(null); // "apagar:3", "abrir:3", "atualizar:3"
  const mapas = mesa.mapasSalvos ?? [];
  const emCombate = !!mesa.combate?.ativo;
  const pedir = (acao: string, f: () => void) => { if (confirmar === acao) { setConfirmar(null); f(); } else setConfirmar(acao); };

  return (
    <section className="mapas-salvos">
      <h3>Mapas salvos</h3>
      <form className="linha" onSubmit={async (e) => {
        e.preventDefault();
        if (await chamar("POST", "/mapas", { nome }, "Mapa guardado")) setNome("");
      }}>
        <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome (ex.: Ponte do rio)" maxLength={60} aria-label="Nome do mapa" />
        <button type="submit" className="botao">Guardar o mapa de agora</button>
      </form>
      {mapas.length === 0 && <p className="sutil">Monte o cenário e guarde aqui. Depois é só abrir de novo numa próxima batalha.</p>}
      <p className="sutil">Guarda só o cenário. Para guardar os inimigos junto, use "Encontros salvos" na aba Bestiário.</p>
      <ul className="lista-mapas">
        {mapas.map((s) => (
          <li key={s.id} onMouseLeave={() => setConfirmar((c) => (c?.endsWith(`:${s.id}`) ? null : c))}>
            <MiniMapa mapa={s.mapa} />
            <div className="mapa-info">
              {renomeando === s.id ? (
                <form onSubmit={async (e) => { e.preventDefault(); if (await chamar("PUT", `/mapas/${s.id}`, { nome: novoNome })) setRenomeando(null); }}>
                  <input autoFocus value={novoNome} onChange={(e) => setNovoNome(e.target.value)} maxLength={60} aria-label="Novo nome"
                    onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setRenomeando(null); } }} onBlur={() => setRenomeando(null)} />
                </form>
              ) : (
                <button type="button" className="mapa-nome" title="Clique para renomear" onClick={() => { setRenomeando(s.id); setNovoNome(s.nome); }}>{s.nome}</button>
              )}
              <span className="sutil">{s.mapa.largura}×{s.mapa.altura} · {s.mapa.obstaculos.length} objetos · {new Date(s.salvoEm).toLocaleDateString()}</span>
              <div className="mapa-botoes">
                <button type="button" className="botao mini principal" disabled={emCombate} title={emCombate ? "Encerre o combate antes de trocar de mapa" : "Troca o mapa da mesa por este"}
                  onClick={() => pedir(`abrir:${s.id}`, () => chamar("POST", `/mapas/${s.id}/carregar`, undefined, `Mapa "${s.nome}" aberto`))}>
                  {confirmar === `abrir:${s.id}` ? "Trocar o mapa atual?" : "Abrir"}
                </button>
                <button type="button" className="botao mini" title="Guarda o mapa de agora por cima deste"
                  onClick={() => pedir(`atualizar:${s.id}`, () => chamar("POST", `/mapas/${s.id}/atualizar`, undefined, "Mapa atualizado"))}>
                  {confirmar === `atualizar:${s.id}` ? "Substituir?" : "Atualizar"}
                </button>
                <button type="button" className="botao mini perigo"
                  onClick={() => pedir(`apagar:${s.id}`, () => chamar("DELETE", `/mapas/${s.id}`, undefined, "Mapa apagado"))}>
                  {confirmar === `apagar:${s.id}` ? "Apagar mesmo?" : "Apagar"}
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
