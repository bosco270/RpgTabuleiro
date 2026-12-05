import { useEffect, useRef, useState } from "react";
import type { EntradaLog, Mesa, Papel } from "../tipos";
import { DadosNoLog } from "./Dados";

/**
 * O pergaminho do combate. O texto vem pronto do servidor
 * (server/Dominio/Narrador.cs); aqui só se desenha.
 */
export interface OpcoesFala { comoPersonagemId?: number; paraJogadorId?: number; paraMestre?: boolean }

export function Log({ mesa, entradas, papel, aoFalar, aoNarrar, aoRolar, aoDestacar, aoLimpar }: {
  mesa: Mesa;
  entradas: EntradaLog[];
  papel: Papel;
  aoFalar: (t: string, opcoes: OpcoesFala) => Promise<void>;
  aoNarrar: (t: string) => Promise<void>;
  aoRolar: (expr: string, motivo: string, secreto: boolean) => Promise<void>;
  aoDestacar: (entradaId: number) => void;
  /** Só o mestre: apaga a crônica de todo mundo. */
  aoLimpar?: () => void;
}) {
  const lista = useRef<HTMLDivElement>(null);
  const ultimoScroll = useRef(0);
  const [colado, setColado] = useState(true);
  const [texto, setTexto] = useState("");
  // narrar | falar | como:<personagemId> | para:<jogadorId> | mestre
  const [modo, setModo] = useState<string>(papel === "mestre" ? "narrar" : "falar");
  const [secreto, setSecreto] = useState(false);
  const [dado, setDado] = useState("d20");
  const [filtro, setFiltro] = useState<"tudo" | "combate">("tudo");

  useEffect(() => { if (papel === "mestre") setModo("narrar"); }, [papel]);

  // acompanha o fim do log, a não ser que a pessoa tenha rolado pra cima
  useEffect(() => {
    const el = lista.current;
    if (!el || !colado) return;
    const descer = () => { el.scrollTop = el.scrollHeight; ultimoScroll.current = el.scrollTop; };
    descer();
    const t = setTimeout(descer, 120); // fontes e dadinhos podem crescer depois
    return () => clearTimeout(t);
  }, [entradas.length, colado]);

  const visiveis = filtro === "tudo" ? entradas : entradas.filter((e) => !["fala", "sistema", "movimento"].includes(e.tipo));
  const pode = papel !== "visitante";

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = texto.trim();
    if (!t) return;
    if (t.startsWith("/r ")) { await aoRolar(t.slice(3), "", secreto); setTexto(""); return; }
    if (modo === "narrar") await aoNarrar(t);
    else if (modo.startsWith("como:")) await aoFalar(t, { comoPersonagemId: Number(modo.slice(5)) });
    else if (modo.startsWith("para:")) await aoFalar(t, { paraJogadorId: Number(modo.slice(5)) });
    else if (modo === "mestre") await aoFalar(t, { paraMestre: true });
    else await aoFalar(t, {});
    setTexto("");
  };
  const npcs = mesa.personagens.filter((p) => p.npc);
  const placeholder = modo === "narrar" ? "Descreva a cena…" : modo.startsWith("para:") || modo === "mestre" ? "Só vocês dois vão ler…"
    : modo.startsWith("como:") ? "O que o personagem diz…" : "Diga algo à mesa…";

  return (
    <section className="log" aria-label="Log de combate">
      <header className="log-topo">
        <h2>Crônica</h2>
        <div className="log-filtro" role="group" aria-label="Filtrar log">
          <button className={filtro === "tudo" ? "ativo" : ""} onClick={() => setFiltro("tudo")}>Tudo</button>
          <button className={filtro === "combate" ? "ativo" : ""} onClick={() => setFiltro("combate")}>Só o combate</button>
          {aoLimpar && <button onClick={aoLimpar} title="Apaga a crônica para todos. Use 📌 antes para guardar no diário o que importa.">🧹 Limpar</button>}
        </div>
      </header>

      <div className="log-lista" ref={lista}
        onScroll={(e) => {
          const el = e.currentTarget;
          const noFim = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
          if (noFim) setColado(true);
          else if (el.scrollTop < ultimoScroll.current - 4) setColado(false); // a pessoa rolou pra cima
          ultimoScroll.current = el.scrollTop;
        }}>
        {visiveis.length === 0 && <p className="log-vazio">Nada aconteceu ainda. Quando alguém agir, a história aparece aqui.</p>}
        {visiveis.map((e) => (
          <article key={e.id} className={`log-entrada tipo-${e.tipo} ${e.privado ? "privado" : ""}`} style={e.cor ? ({ "--cor-autor": e.cor } as React.CSSProperties) : undefined}>
            {papel === "mestre" && e.tipo !== "turno" && e.tipo !== "movimento" && (
              <button className="destacar" title="Mandar para o diário" onClick={() => aoDestacar(e.id)}>📌</button>
            )}
            <pre>{e.texto}</pre>
            {e.rolagens.length > 0 && e.tipo !== "sistema" && (
              <div className="log-rolagens">{e.rolagens.map((r, i) => <DadosNoLog key={i} r={r} />)}</div>
            )}
          </article>
        ))}
      </div>
      {!colado && <button className="log-descer" onClick={() => setColado(true)}>Ir para o fim</button>}

      {pode && (
        <div className="log-entrada-form">
          <form onSubmit={enviar} className="log-falar">
            <select value={modo} onChange={(e) => setModo(e.target.value)} aria-label="Tipo de mensagem">
              {papel === "mestre" ? (
                <>
                  <option value="narrar">Narrar</option>
                  <option value="falar">Falar</option>
                  {npcs.length > 0 && <optgroup label="Falar como">{npcs.map((p) => <option key={p.id} value={`como:${p.id}`}>{p.nome}</option>)}</optgroup>}
                  {mesa.jogadores.length > 0 && <optgroup label="Sussurrar para">{mesa.jogadores.map((j) => <option key={j.id} value={`para:${j.id}`}>{j.nome}</option>)}</optgroup>}
                </>
              ) : (
                <>
                  <option value="falar">Falar</option>
                  <option value="mestre">Sussurrar ao mestre</option>
                </>
              )}
            </select>
            <input value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={1000} placeholder={placeholder} aria-label="Mensagem" />
            <button type="submit">Enviar</button>
          </form>
          <form className="log-rolar" onSubmit={async (e) => { e.preventDefault(); await aoRolar(dado, "", secreto); }}>
            <label htmlFor="rolar-livre">Rolar</label>
            <input id="rolar-livre" value={dado} onChange={(e) => setDado(e.target.value)} size={7} />
            {["d4", "d6", "d8", "d12", "d20"].map((d) => (
              <button type="button" key={d} onClick={() => aoRolar(d, "", secreto)}>{d}</button>
            ))}
            <button type="submit">Rolar</button>
            {papel === "mestre" && (
              <label className="secreto" title="Só você vê o resultado"><input type="checkbox" checked={secreto} onChange={(e) => setSecreto(e.target.checked)} />🔒</label>
            )}
          </form>
        </div>
      )}
    </section>
  );
}
