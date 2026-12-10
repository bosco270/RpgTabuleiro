import { abrirRevelacao } from "./Avisos";
import { useEffect, useMemo, useRef, useState } from "react";
import type { EntradaLog, Mesa, Papel } from "../tipos";
import { DadosNoLog } from "./Dados";
import { montarCronica, pintarNumeros, type Filtro, type Linha } from "../jogo/cronica";

/** "[Bola de Fogo]" vira negrito; o resto fica como veio. */
function Resumo({ texto }: { texto: string }) {
  const partes = texto.split(/\[([^\]]+)\]/);
  return <>{partes.map((p, i) => (i % 2 ? <b key={i}>{p}</b> : p))}</>;
}

const FILTROS: [Filtro, string][] = [["tudo", "Tudo"], ["acoes", "Ações"], ["conversa", "Conversa"], ["destaques", "Destaques"], ["meus", "Só os meus"]];

/**
 * O pergaminho do combate. O texto vem pronto do servidor
 * (server/Dominio/Narrador.cs); aqui só se desenha.
 */
export interface OpcoesFala { comoPersonagemId?: number; paraJogadorId?: number; paraMestre?: boolean }

export function Log({ mesa, entradas, papel, meus = [], aoFalar, aoNarrar, aoRolar, aoDestacar, aoLimpar }: {
  mesa: Mesa;
  entradas: EntradaLog[];
  papel: Papel;
  /** Personagens de quem está vendo (jogador: os dele; mestre: os NPCs), para o filtro "Só os meus". */
  meus?: number[];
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
  const [filtro, setFiltro] = useState<Filtro>("tudo");
  // linhas abertas para ver a conta inteira
  const [abertas, setAbertas] = useState<Set<number>>(() => new Set());
  const alternar = (id: number) => setAbertas((a) => { const n = new Set(a); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  useEffect(() => { if (papel === "mestre") setModo("narrar"); }, [papel]);

  // chegou coisa nova: desce sempre, mesmo que a pessoa tenha rolado pra cima antes
  const ultimaId = entradas.length ? entradas[entradas.length - 1].id : 0;
  useEffect(() => {
    const el = lista.current;
    if (!el) return;
    const descer = () => { el.scrollTop = el.scrollHeight; ultimoScroll.current = el.scrollTop; };
    setColado(true);
    descer();
    const t = setTimeout(descer, 120); // fontes e dadinhos podem crescer depois
    return () => clearTimeout(t);
  }, [ultimaId]);
  // o botão "Ir para o fim" (ou trocar de filtro) também desce
  useEffect(() => {
    const el = lista.current;
    if (el && colado) { el.scrollTop = el.scrollHeight; ultimoScroll.current = el.scrollTop; }
  }, [colado, filtro]);

  const linhas = useMemo(() => montarCronica(entradas, mesa, filtro, meus), [entradas, mesa, filtro, meus]);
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
          {FILTROS.filter(([f]) => f !== "meus" || meus.length > 0).map(([f, nome]) => (
            <button key={f} className={filtro === f ? "ativo" : ""} aria-pressed={filtro === f} onClick={() => setFiltro(f)}
              title={f === "meus" ? (papel === "mestre" ? "Só o que os NPCs fizeram ou sofreram" : "Só o que os seus personagens fizeram ou sofreram") : undefined}>
              {f === "meus" && papel === "mestre" ? "Só os NPCs" : nome}
            </button>
          ))}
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
        {linhas.length === 0 && (
          <p className="log-vazio">{filtro === "tudo" ? "Nada aconteceu ainda. Quando alguém agir, a história aparece aqui."
            : filtro === "destaques" ? "Nenhum lance marcante ainda: críticos, quedas e saques aparecem aqui."
            : filtro === "meus" ? "Nada com os seus personagens ainda."
            : "Nada por aqui com esse filtro."}</p>
        )}
        {linhas.map((l) => <LinhaCronica key={l.id} l={l} aberta={abertas.has(l.id)} alternar={alternar} mestre={papel === "mestre"} aoDestacar={aoDestacar} />)}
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

function LinhaCronica({ l, aberta, alternar, mestre, aoDestacar }: {
  l: Linha; aberta: boolean; alternar: (id: number) => void; mestre: boolean; aoDestacar: (id: number) => void;
}) {
  if (l.k === "rodada") return <div className="cron-rodada" role="separator"><span>Rodada {l.numero}</span></div>;
  if (l.k === "passaram") return <div className="cron-vez cron-passaram" role="separator">Passaram a vez: {l.nomes.join(", ")}</div>;
  if (l.k === "vez") {
    return (
      <div className="cron-vez" role="separator" style={l.cor ? ({ "--cor-autor": l.cor } as React.CSSProperties) : undefined}>
        <span className="cron-vez-ponto" aria-hidden />Vez de {l.nome}
      </div>
    );
  }
  const { e } = l;
  const queda = l.destaques.some((d) => d.tipo === "queda");
  const forte = l.destaques.some((d) => d.tipo === "critico");
  const conversa = e.tipo === "fala" || e.tipo === "narracao";
  const classes = ["log-entrada", `tipo-${e.tipo}`, e.privado ? "privado" : "", queda ? "cron-queda" : "", forte ? "cron-forte" : "",
    l.destaques.some((d) => d.tipo === "saque") ? "cron-saque" : "", aberta ? "aberta" : ""].join(" ");
  const corpo = (
    <>
      <span className="cron-resumo"><Resumo texto={l.resumo} /></span>
      {l.numeros.length > 0 && (
        <span className="cron-numeros">
          {l.numeros.map((n, i) => (
            <span key={i} className={n.valor < 0 ? "n-dano" : "n-cura"} title={n.nome}>
              {l.numeros.length > 1 && <small>{n.nome.split(" ")[0]} </small>}{n.valor > 0 ? `+${n.valor}` : n.valor}
            </span>
          ))}
        </span>
      )}
      {l.destaques.filter((d) => d.tipo !== "queda").map((d, i) => <span key={i} className={`cron-selo selo-${d.tipo}`}>{d.texto}</span>)}
      {l.juntou > 0 && <span className="cron-selo selo-juntou" title="Passos seguidos juntados numa linha">×{l.juntou + 1}</span>}
    </>
  );
  return (
    <article className={classes} style={e.cor ? ({ "--cor-autor": e.cor } as React.CSSProperties) : undefined}>
      {mestre && e.tipo !== "turno" && e.tipo !== "movimento" && (
        <button className="destacar" title="Mandar para o diário" onClick={() => aoDestacar(e.id)}>📌</button>
      )}
      {e.revelacaoId != null ? (
          <button type="button" className="cron-linha cron-revelacao" title="Ver de novo" onClick={() => abrirRevelacao(e.revelacaoId!)}>
            <pre>{e.texto}</pre><span className="cron-rever">rever</span>
          </button>
        )
        : conversa ? <pre>{e.texto}</pre>
        : l.temDetalhe ? (
          <button type="button" className="cron-linha" aria-expanded={aberta} onClick={() => alternar(e.id)}>
            {corpo}<span className="cron-seta" aria-hidden>{aberta ? "▾" : "▸"}</span>
          </button>
        ) : <div className="cron-linha">{corpo}</div>}
      {e.tipo === "rolagem" && e.rolagens.length > 0 && !aberta && (
        <div className="log-rolagens">{e.rolagens.map((r, i) => <DadosNoLog key={i} r={r} />)}</div>
      )}
      {aberta && (
        <div className="cron-detalhe">
          <pre>{pintarNumeros(e.texto.split("\n").slice(1).join("\n").replace(/^\s+/, "")).map((p, i) => p.cls ? <span key={i} className={p.cls}>{p.t}</span> : p.t)}</pre>
          {e.rolagens.length > 0 && e.tipo !== "sistema" && (
            <div className="log-rolagens">{e.rolagens.map((r, i) => <DadosNoLog key={i} r={r} />)}</div>
          )}
        </div>
      )}
    </article>
  );
}
