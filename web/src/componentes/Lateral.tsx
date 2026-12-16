import { GeradorNpc } from "./GeradorNpc";
import { comprimirImagem } from "../jogo/comprimir";
import { useState } from "react";
import type { Mesa, Papel, PaginaDiario, Verbete } from "../tipos";
import { chamar as chamarApi } from "../api";

type Chamar = (metodo: string, caminho: string, corpo?: unknown, ok?: string) => Promise<boolean>;

const data = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });

/** Envia uma imagem pelo upload do mestre e devolve a URL. */
async function enviarImagem(mesaId: string, arq: File): Promise<string | null> {
  const fd = new FormData();
  fd.append("imagem", await comprimirImagem(arq));
  try { return (await chamarApi<{ url: string }>(mesaId, "POST", "/upload", fd)).url; } catch (ex) { alert((ex as Error).message); return null; }
}

// ===================================================================== DIÁRIO

export function Diario({ mesa, papel, chamar }: { mesa: Mesa; papel: Papel; chamar: Chamar }) {
  const [editando, setEditando] = useState<PaginaDiario | "nova" | null>(null);
  const mestre = papel === "mestre";
  const paginas = [...mesa.diario].sort((a, b) => b.data.localeCompare(a.data));
  const atuais = paginas.filter((p) => !p.arquivada);
  const arquivo = paginas.filter((p) => p.arquivada);
  const [arquivoAberto, setArquivoAberto] = useState(false);
  const [abertaId, setAbertaId] = useState<number | null>(null);

  if (editando) return <FormPagina inicial={editando === "nova" ? null : editando} chamar={chamar} aoFechar={() => setEditando(null)} />;

  return (
    <div className="aba-lateral">
      {mestre && (
        <div className="diario-acoes">
          <button className="botao principal" onClick={() => setEditando("nova")} title="As páginas que estão aqui vão para o arquivo">Nova sessão</button>
          <span className="sutil">A sessão anterior vai para o arquivo.</span>
        </div>
      )}
      {paginas.length === 0 && <p className="sutil">O diário está em branco. {mestre ? "Escreva o resumo da primeira sessão." : "O mestre ainda não escreveu nada."}</p>}
      {atuais.length === 0 && arquivo.length > 0 && <p className="sutil">Nenhuma sessão aberta. As anteriores estão no arquivo.</p>}
      {atuais.map((p) => <Pagina key={p.id} p={p} mestre={mestre} podeComentar={papel !== "visitante"} chamar={chamar} aoEditar={() => setEditando(p)} />)}

      {arquivo.length > 0 && (
        <section className="diario-arquivo">
          <button className="diario-arquivo-topo" aria-expanded={arquivoAberto} onClick={() => setArquivoAberto(!arquivoAberto)}>
            <span aria-hidden>{arquivoAberto ? "▾" : "▸"}</span> 📁 Arquivo <span className="sutil">({arquivo.length} {arquivo.length === 1 ? "sessão" : "sessões"})</span>
          </button>
          {arquivoAberto && (
            <ul>
              {arquivo.map((p) => (
                <li key={p.id}>
                  <button className="diario-arquivo-item" aria-expanded={abertaId === p.id} onClick={() => setAbertaId(abertaId === p.id ? null : p.id)}>
                    <strong>{p.titulo}</strong> <span className="sutil">{data(p.data)}</span>
                  </button>
                  {abertaId === p.id && (
                    <Pagina p={p} mestre={mestre} podeComentar={papel !== "visitante"} chamar={chamar} aoEditar={() => setEditando(p)} />
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

function Pagina({ p, mestre, podeComentar, chamar, aoEditar }: { p: PaginaDiario; mestre: boolean; podeComentar: boolean; chamar: Chamar; aoEditar: () => void }) {
  const [comentario, setComentario] = useState("");
  return (
    <article className="pagina-diario">
      <header>
        <h3>{p.titulo}</h3>
        <span className="sutil">{data(p.data)}</span>
        {mestre && <button className="link" onClick={aoEditar}>Editar</button>}
        {mestre && (
          <button className="link" onClick={() => chamar("POST", `/diario/${p.id}/arquivar`, { arquivada: !p.arquivada })}>
            {p.arquivada ? "Tirar do arquivo" : "Arquivar"}
          </button>
        )}
      </header>
      {p.texto && <p className="pagina-texto">{p.texto}</p>}
      {p.destaques.length > 0 && (
        <div className="pagina-destaques">
          {p.destaques.map((d, i) => <pre key={i}>{d}</pre>)}
        </div>
      )}
      {p.comentarios.map((c, i) => (
        <p key={i} className="comentario"><strong style={{ color: c.cor ?? undefined }}>{c.autor}:</strong> {c.texto}</p>
      ))}
      {podeComentar && (
        <form className="comentar" onSubmit={async (e) => {
          e.preventDefault();
          if (comentario.trim() && await chamar("POST", `/diario/${p.id}/comentarios`, { texto: comentario })) setComentario("");
        }}>
          <input value={comentario} onChange={(e) => setComentario(e.target.value)} placeholder="Anotar algo nesta página…" maxLength={2000} />
          <button className="botao">Anotar</button>
        </form>
      )}
    </article>
  );
}

function FormPagina({ inicial, chamar, aoFechar }: { inicial: PaginaDiario | null; chamar: Chamar; aoFechar: () => void }) {
  const [titulo, setTitulo] = useState(inicial?.titulo ?? "");
  const [texto, setTexto] = useState(inicial?.texto ?? "");
  return (
    <form className="aba-lateral form" onSubmit={async (e) => {
      e.preventDefault();
      const ok = inicial ? await chamar("PUT", `/diario/${inicial.id}`, { titulo, texto }, "Página salva")
        : await chamar("POST", "/diario", { titulo, texto }, "Página criada");
      if (ok) aoFechar();
    }}>
      <h3>{inicial ? "Editar página" : "Nova página"}</h3>
      <label>Título<input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Sessão 2: A mina abandonada" maxLength={80} /></label>
      <label>O que aconteceu<textarea rows={12} value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={20000} /></label>
      <div className="form-botoes">
        <button className="botao principal">Salvar</button>
        <button type="button" className="botao" onClick={aoFechar}>Cancelar</button>
        {inicial && <button type="button" className="botao perigo" onClick={async () => { if (confirm("Apagar esta página?") && await chamar("DELETE", `/diario/${inicial.id}`)) aoFechar(); }}>Apagar</button>}
      </div>
    </form>
  );
}

// ===================================================================== WIKI

const TIPOS_WIKI: [string, string][] = [["npc", "Pessoas"], ["lugar", "Lugares"], ["faccao", "Facções"], ["item", "Itens"], ["outro", "Outros"]];

export function Wiki({ mesa, papel, chamar }: { mesa: Mesa; papel: Papel; chamar: Chamar }) {
  const [filtro, setFiltro] = useState("");
  const [busca, setBusca] = useState("");
  const [editando, setEditando] = useState<Verbete | "novo" | null>(null);
  const [gerando, setGerando] = useState(false);
  const mestre = papel === "mestre";
  if (gerando && mestre) return <div className="aba-lateral"><h3>🎲 Gerar NPC</h3><GeradorNpc chamar={chamar} aoFechar={() => setGerando(false)} /></div>;
  if (editando) return <FormVerbete mesaId={mesa.id} inicial={editando === "novo" ? null : editando} chamar={chamar} aoFechar={() => setEditando(null)} />;

  const lista = mesa.wiki
    .filter((v) => !filtro || v.tipo === filtro)
    .filter((v) => !busca || (v.nome + v.texto).toLowerCase().includes(busca.toLowerCase()))
    .sort((a, b) => a.nome.localeCompare(b.nome));

  return (
    <div className="aba-lateral">
      <div className="wiki-filtros">
        <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Procurar…" aria-label="Procurar na wiki" />
        <select value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Tipo">
          <option value="">Tudo</option>
          {TIPOS_WIKI.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
        </select>
        {mestre && <button className="botao principal" onClick={() => setEditando("novo")}>Novo</button>}
        {mestre && <button className="botao" onClick={() => setGerando(true)} title="Rola um NPC pronto e salva escondido dos jogadores">🎲 NPC</button>}
      </div>
      {lista.length === 0 && <p className="sutil">{mesa.wiki.length === 0 ? "Nada anotado sobre o mundo ainda." : "Nada encontrado."}</p>}
      {lista.map((v) => (
        <article key={v.id} className={`verbete ${v.visivel ? "" : "oculto"}`}>
          {v.imagem && <img src={v.imagem} alt="" />}
          <div>
            <h3>{v.nome} <span className="sutil">· {TIPOS_WIKI.find(([id]) => id === v.tipo)?.[1] ?? v.tipo}</span></h3>
            {!v.visivel && <p className="aviso">Escondido dos jogadores</p>}
            {v.texto && <p className="verbete-texto">{v.texto}</p>}
            {mestre && v.segredo && <p className="segredo">🔒 {v.segredo}</p>}
            {mestre && (
              <div className="item-botoes">
                <button onClick={() => chamar("PUT", `/wiki/${v.id}`, { ...v, visivel: !v.visivel })}>{v.visivel ? "Esconder" : "Mostrar aos jogadores"}</button>
                <button onClick={() => setEditando(v)}>Editar</button>
              </div>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}

function FormVerbete({ mesaId, inicial, chamar, aoFechar }: { mesaId: string; inicial: Verbete | null; chamar: Chamar; aoFechar: () => void }) {
  const [v, setV] = useState<Omit<Verbete, "id">>(inicial ?? { tipo: "npc", nome: "", imagem: null, texto: "", segredo: "", visivel: true });
  const [enviando, setEnviando] = useState(false);
  const muda = <K extends keyof typeof v>(k: K, x: (typeof v)[K]) => setV((a) => ({ ...a, [k]: x }));
  return (
    <form className="aba-lateral form" onSubmit={async (e) => {
      e.preventDefault();
      const ok = inicial ? await chamar("PUT", `/wiki/${inicial.id}`, v, "Salvo") : await chamar("POST", "/wiki", v, "Criado");
      if (ok) aoFechar();
    }}>
      <h3>{inicial ? `Editar ${inicial.nome}` : "Novo verbete"}</h3>
      <label>Nome<input value={v.nome} onChange={(e) => muda("nome", e.target.value)} required maxLength={80} /></label>
      <label>Tipo
        <select value={v.tipo} onChange={(e) => muda("tipo", e.target.value)}>
          {TIPOS_WIKI.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
        </select>
      </label>
      <label>O que os jogadores sabem<textarea rows={5} value={v.texto} onChange={(e) => muda("texto", e.target.value)} /></label>
      <label>Segredo (só você lê)<textarea rows={3} value={v.segredo} onChange={(e) => muda("segredo", e.target.value)} /></label>
      <label className="check"><input type="checkbox" checked={v.visivel} onChange={(e) => muda("visivel", e.target.checked)} /> Os jogadores já conhecem</label>
      <label className="upload">
        {enviando ? "Enviando…" : v.imagem ? "Trocar imagem" : "Imagem (opcional)"}
        <input type="file" accept="image/*" onChange={async (e) => {
          const arq = e.target.files?.[0]; if (!arq) return;
          setEnviando(true); const url = await enviarImagem(mesaId, arq); setEnviando(false);
          if (url) muda("imagem", url);
        }} />
      </label>
      {v.imagem && <img className="previa-img" src={v.imagem} alt="" />}
      <div className="form-botoes">
        <button className="botao principal">Salvar</button>
        <button type="button" className="botao" onClick={aoFechar}>Cancelar</button>
        {inicial && <button type="button" className="botao perigo" onClick={async () => { if (confirm(`Apagar ${inicial.nome}?`) && await chamar("DELETE", `/wiki/${inicial.id}`)) aoFechar(); }}>Apagar</button>}
      </div>
    </form>
  );
}

// ===================================================================== MESA (agenda, votação, testes)

export function MesaInfo({ mesa, papel, jogadorId, chamar }: { mesa: Mesa; papel: Papel; jogadorId: number | null; chamar: Chamar }) {
  const mestre = papel === "mestre";
  const [quando, setQuando] = useState(mesa.agenda.quando ? mesa.agenda.quando.slice(0, 16) : "");
  const [obs, setObs] = useState(mesa.agenda.observacao);
  const [pergunta, setPergunta] = useState("");
  const [opcoes, setOpcoes] = useState("");
  const v = mesa.votacao;
  const total = v ? Object.keys(v.votos).length : 0;
  const meuVoto = v && jogadorId !== null ? v.votos[String(jogadorId)] : undefined;
  const RESP: Record<string, string> = { vou: "✅ Vou", talvez: "🤔 Talvez", nao: "❌ Não vou" };

  return (
    <div className="aba-lateral">
      <section className="cartao">
        <h3>Próxima sessão</h3>
        {mesa.agenda.quando
          ? <p className="agenda-data">{new Date(mesa.agenda.quando).toLocaleString("pt-BR", { weekday: "long", day: "2-digit", month: "long", hour: "2-digit", minute: "2-digit" })}</p>
          : <p className="sutil">Ainda sem data.</p>}
        {mesa.agenda.observacao && <p>{mesa.agenda.observacao}</p>}
        {mesa.agenda.quando && (
          <ul className="presencas">
            {mesa.jogadores.map((j) => (
              <li key={j.id}><span className="bolinha" style={{ background: j.cor }} />{j.nome}: {RESP[mesa.agenda.presencas[String(j.id)]] ?? "sem resposta"}</li>
            ))}
          </ul>
        )}
        {papel === "jogador" && mesa.agenda.quando && (
          <div className="linha">
            {Object.entries(RESP).map(([k, nome]) => (
              <button key={k} className={`botao ${mesa.agenda.presencas[String(jogadorId)] === k ? "principal" : ""}`} onClick={() => chamar("POST", "/agenda/presenca", { resposta: k })}>{nome}</button>
            ))}
          </div>
        )}
        {mestre && (
          <form className="form" onSubmit={(e) => { e.preventDefault(); chamar("PUT", "/agenda", { quando: quando ? new Date(quando).toISOString() : null, observacao: obs }, "Agenda salva"); }}>
            <div className="linha">
              <label>Quando<input type="datetime-local" value={quando} onChange={(e) => setQuando(e.target.value)} /></label>
              <label>Observação<input value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Discord às 20h" maxLength={300} /></label>
            </div>
            <button className="botao">Salvar agenda</button>
          </form>
        )}
      </section>

      <section className="cartao">
        <h3>Votação</h3>
        {v ? (
          <>
            <p><strong>{v.pergunta}</strong>{!v.aberta && <span className="sutil"> · encerrada</span>}</p>
            {v.opcoes.map((o, i) => {
              const n = Object.values(v.votos).filter((x) => x === i).length;
              return (
                <button key={i} className={`opcao-voto ${meuVoto === i ? "meu" : ""}`} disabled={papel !== "jogador" || !v.aberta}
                  onClick={() => chamar("POST", "/votacao/votar", { opcao: i })}>
                  <span className="opcao-barra" style={{ width: `${total ? (100 * n) / total : 0}%` }} />
                  <span>{o}</span><strong>{n}</strong>
                </button>
              );
            })}
            {mestre && (
              <div className="linha">
                {v.aberta && <button className="botao" onClick={() => chamar("POST", "/votacao/encerrar", undefined, "Votação encerrada")}>Encerrar e anunciar</button>}
                <button className="botao perigo" onClick={() => chamar("DELETE", "/votacao")}>Apagar</button>
              </div>
            )}
          </>
        ) : <p className="sutil">Nenhuma votação.</p>}
        {mestre && (!v || !v.aberta) && (
          <form className="form" onSubmit={async (e) => {
            e.preventDefault();
            if (await chamar("POST", "/votacao", { pergunta, opcoes: opcoes.split("\n") }, "Votação aberta")) { setPergunta(""); setOpcoes(""); }
          }}>
            <label>Pergunta<input value={pergunta} onChange={(e) => setPergunta(e.target.value)} placeholder="Pra onde vamos?" required maxLength={160} /></label>
            <label>Opções (uma por linha)<textarea rows={3} value={opcoes} onChange={(e) => setOpcoes(e.target.value)} placeholder={"Floresta\nMontanha"} required /></label>
            <button className="botao principal">Abrir votação</button>
          </form>
        )}
      </section>

      {mesa.testes.length > 0 && (
        <section className="cartao">
          <h3>Testes pendentes</h3>
          {mesa.testes.map((t) => (
            <p key={t.id}>🎯 {t.atributo.toUpperCase()} {t.dificuldade}{t.motivo && ` — ${t.motivo}`}: {t.pendentes.map((id) => mesa.personagens.find((p) => p.id === id)?.nome).filter(Boolean).join(", ")}
              {mestre && <button className="link" onClick={() => chamar("DELETE", `/testes/${t.id}`)}>cancelar</button>}</p>
          ))}
        </section>
      )}

      <section className="cartao">
        <h3>Na mesa</h3>
        {mesa.jogadores.length === 0 && <p className="sutil">Ninguém entrou ainda.</p>}
        <ul className="lista-jogadores">
          {mesa.jogadores.map((j) => (
            <li key={j.id}><span className="bolinha" style={{ background: j.cor }} />{j.nome}
              <span className="sutil"> — {mesa.personagens.filter((p) => p.jogadorId === j.id).map((p) => p.nome).join(", ") || "sem personagem"}</span></li>
          ))}
        </ul>
      </section>
    </div>
  );
}
