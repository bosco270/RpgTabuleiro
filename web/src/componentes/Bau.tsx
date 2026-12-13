import { useEffect, useState } from "react";
import type { AtributoDnd, EventoBau, Mesa } from "../tipos";
import { chamar as chamarApi } from "../api";
import { NOME_ATR, SEIS } from "../jogo/dnd";
import { CartaItem, itemDoCard } from "./CartaItem";
import { NOME_RARIDADE } from "../jogo/itens";

type Chamar = (metodo: string, caminho: string, corpo?: unknown, ok?: string) => Promise<boolean>;

const ultima = (e: EventoBau) => e.revelacoes[e.revelacoes.length - 1]?.quando ?? "";
const hora = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

/**
 * Baú do mestre: eventos preparados antes da sessão (título, texto, imagem) e revelados com um play.
 * Para quem e o teste secreto são escolhidos só na hora do play.
 */
export function Bau({ mesa, chamar, aoFechar }: { mesa: Mesa; chamar: Chamar; aoFechar: () => void }) {
  const eventos = mesa.bau ?? [];
  const [editando, setEditando] = useState<number | "novo" | null>(eventos.length === 0 ? "novo" : null);
  const [tocando, setTocando] = useState<number | null>(null);
  const guardados = eventos.filter((e) => e.revelacoes.length === 0);
  const usados = eventos.filter((e) => e.revelacoes.length > 0)
    .sort((a, b) => ultima(b).localeCompare(ultima(a)));

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape" && editando === null && tocando === null) aoFechar(); };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [editando, tocando, aoFechar]);

  const cartao = (ev: EventoBau) => editando === ev.id
    ? <FormEvento key={ev.id} mesa={mesa} chamar={chamar} evento={ev} aoTerminar={() => setEditando(null)} />
    : (
      <li key={ev.id} className={`evento-bau ${ev.revelacoes.length ? "usado" : ""}`}>
        <div className="evento-topo">
          {ev.imagem ? <img src={ev.imagem} alt="" /> : <span className="evento-sem-img" aria-hidden>✦</span>}
          <div className="evento-corpo">
            <strong>{ev.titulo}</strong>
            {ev.texto && <p>{ev.texto}</p>}
            {ev.itemId != null && <span className="item-previa">🎁 {itemDoCard(mesa, ev.itemTipo, ev.itemId)?.nome ?? "item apagado"}</span>}
            {ev.opcoes?.length > 0 && <div className="opcoes-previa">{ev.opcoes.map((o, i) => <span key={i}>{o}{i === ev.botaoItem ? " 🎁" : ""}</span>)}</div>}
            {ev.revelacoes.map((r, i) => (
              <small key={i} className="sutil">
                Revelado {r.para === "todos" ? "para todos" : r.para === "ninguém" ? "para ninguém (ninguém passou)" : `para ${r.para}`} às {hora(r.quando)}
                {r.respostas?.map((x, k) => <span key={k} className="resposta-bau">👉 {x}</span>)}
              </small>
            ))}
          </div>
          <button className="play" title={`Revelar "${ev.titulo}"`} aria-label={`Revelar ${ev.titulo}`} aria-expanded={tocando === ev.id}
            onClick={() => setTocando(tocando === ev.id ? null : ev.id)}>▶</button>
        </div>
        {tocando === ev.id && <Play mesa={mesa} chamar={chamar} evento={ev} aoTerminar={() => setTocando(null)} />}
        {tocando !== ev.id && (
          <div className="evento-acoes">
            <button className="link" onClick={() => setEditando(ev.id)}>Editar</button>
            <button className="link" onClick={() => { if (confirm(`Apagar "${ev.titulo}" do baú?`)) chamar("DELETE", `/bau/${ev.id}`); }}>Apagar</button>
          </div>
        )}
      </li>
    );

  return (
    <aside className="bau" aria-label="Baú do mestre">
      <header>
        <h2>Baú</h2>
        <button className="fechar" onClick={aoFechar} aria-label="Fechar o baú">✕</button>
      </header>
      <p className="sutil bau-dica">Cenas e segredos que você preparou. O ▶ mostra na tela de quem você escolher.</p>
      <div className="bau-corpo form">
        {editando === "novo"
          ? <FormEvento mesa={mesa} chamar={chamar} aoTerminar={() => setEditando(null)} />
          : <button className="botao principal bau-novo" onClick={() => { setEditando("novo"); setTocando(null); }}>+ Novo evento</button>}
        {guardados.length > 0 && <ul className="lista-bau">{guardados.map(cartao)}</ul>}
        {eventos.length === 0 && editando !== "novo" && <p className="sutil">O baú está vazio. Prepare a primeira cena ou o primeiro segredo.</p>}
        {usados.length > 0 && (
          <>
            <h3>Já revelados</h3>
            <ul className="lista-bau">{usados.map(cartao)}</ul>
          </>
        )}
      </div>
    </aside>
  );
}

const ORDEM_RAR = ["comum", "incomum", "raro", "muitoRaro", "lendario"];

function FormEvento({ mesa, chamar, evento, aoTerminar }: { mesa: Mesa; chamar: Chamar; evento?: EventoBau; aoTerminar: () => void }) {
  const [titulo, setTitulo] = useState(evento?.titulo ?? "");
  const [texto, setTexto] = useState(evento?.texto ?? "");
  const [imagem, setImagem] = useState<string | null>(evento?.imagem ?? null);
  const [enviando, setEnviando] = useState(false);
  const [opcoes, setOpcoes] = useState<string[]>(() => [0, 1, 2].map((i) => evento?.opcoes?.[i] ?? ""));
  // card de item: "equipamento:12" ou "consumivel:5"
  const [item, setItem] = useState(evento?.itemId != null ? `${evento.itemTipo}:${evento.itemId}` : "");
  const [botaoItem, setBotaoItem] = useState<number | null>(evento?.botaoItem ?? null);
  const [itemTipo, itemId] = item ? [item.split(":")[0], Number(item.split(":")[1])] : [null, null];
  const raros = [...mesa.equipamentos].filter((e) => e.tipo !== "Arma" || !(mesa.modelos ?? []).some((m) => m.armaId === e.id))
    .sort((a, b) => ORDEM_RAR.indexOf(b.raridade ?? "comum") - ORDEM_RAR.indexOf(a.raridade ?? "comum") || a.nome.localeCompare(b.nome));
  const corpo = () => ({ titulo, texto, imagem, opcoes, itemTipo, itemId, botaoItem: item && botaoItem !== null && opcoes[botaoItem]?.trim() ? botaoItem : null });
  return (
    <form className="form-bau" onSubmit={async (e) => {
      e.preventDefault();
      const ok = evento
        ? await chamar("PUT", `/bau/${evento.id}`, corpo(), "Evento salvo")
        : await chamar("POST", "/bau", corpo(), "Guardado no baú");
      if (ok) aoTerminar();
    }}>
      <label>Título <span className="sutil">(só você vê)</span>
        <input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="O taverneiro mente" maxLength={80} autoFocus required /></label>
      <label>O que os jogadores leem
        <textarea rows={4} value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={4000}
          placeholder="Você nota terra fresca nas botas dele. Ele disse que não saiu da taverna o dia todo." /></label>
      <label className="upload">
        {enviando ? "Enviando…" : imagem ? "Trocar imagem" : "Imagem (opcional)"}
        <input type="file" accept="image/*" onChange={async (e) => {
          const arq = e.target.files?.[0]; if (!arq) return;
          setEnviando(true);
          const fd = new FormData(); fd.append("imagem", arq);
          try { setImagem((await chamarApi<{ url: string }>(mesa.id, "POST", "/upload", fd)).url); } catch { /* aviso já mostrado */ }
          setEnviando(false);
        }} />
      </label>
      {imagem && (
        <div className="linha">
          <img className="previa-img" src={imagem} alt="" />
          <button type="button" className="link" onClick={() => setImagem(null)}>Tirar imagem</button>
        </div>
      )}
      <label>Item <span className="sutil">(opcional: aparece como card)</span>
        <select value={item} onChange={(e) => setItem(e.target.value)}>
          <option value="">Sem item</option>
          <optgroup label="Equipamentos">
            {raros.map((e) => <option key={e.id} value={`equipamento:${e.id}`}>{e.nome} · {NOME_RARIDADE[e.raridade ?? "comum"]}</option>)}
          </optgroup>
          <optgroup label="Consumíveis">
            {mesa.consumiveis.map((c) => <option key={c.id} value={`consumivel:${c.id}`}>{c.nome}</option>)}
          </optgroup>
        </select>
      </label>
      {item && <CartaItem mesa={mesa} tipo={itemTipo} id={itemId} imagem={imagem} />}
      <fieldset className="opcoes-bau">
        <legend>Botões de escolha <span className="sutil">(opcional)</span></legend>
        <p className="sutil">Quem recebe clica num deles e você fica sabendo o que escolheu. Deixe em branco para só narrar.</p>
        {opcoes.map((o, i) => (
          <div key={i} className="opcao-bau">
            <input value={o} maxLength={40} aria-label={`Botão ${i + 1}`}
              placeholder={item ? ["Pegar o item", "Deixar onde está", "Examinar"][i] : ["Pegar a chave", "Ignorar", "Chutar a chave"][i]}
              onChange={(e) => setOpcoes(opcoes.map((x, k) => (k === i ? e.target.value : x)))} />
            {item && (
              <label className="check" title="O primeiro que clicar neste botão leva o item para a mochila">
                <input type="radio" name="botao-item" checked={botaoItem === i} disabled={!o.trim()} onChange={() => setBotaoItem(i)} />🎁 entrega
              </label>
            )}
          </div>
        ))}
        {item && (
          <p className="sutil">
            {botaoItem !== null && opcoes[botaoItem]?.trim()
              ? <>O primeiro que clicar em <strong>{opcoes[botaoItem]}</strong> leva o item. <button type="button" className="link" onClick={() => setBotaoItem(null)}>Prefiro entregar eu</button></>
              : "Nenhum botão entrega o item: você entrega na mão, pela janela da revelação."}
          </p>
        )}
      </fieldset>
      <div className="linha">
        <button className="botao principal" disabled={enviando || !titulo.trim()}>{evento ? "Salvar" : "Guardar no baú"}</button>
        <button type="button" className="botao" onClick={aoTerminar}>Cancelar</button>
      </div>
    </form>
  );
}

/** As escolhas da hora do play: para quem e, se quiser, um teste secreto. */
function Play({ mesa, chamar, evento, aoTerminar }: { mesa: Mesa; chamar: Chamar; evento: EventoBau; aoTerminar: () => void }) {
  const herois = mesa.personagens.filter((p) => !p.npc && !p.invocadoPor);
  const [todos, setTodos] = useState(true);
  const [escolhidos, setEscolhidos] = useState<number[]>([]);
  const [comTeste, setComTeste] = useState(false);
  const [atributo, setAtributo] = useState<AtributoDnd>("Sab");
  const [cd, setCd] = useState(13);
  const dono = (jid: number | null) => mesa.jogadores.find((j) => j.id === jid)?.nome;
  const pronto = todos || escolhidos.length > 0;
  return (
    <div className="play-bau">
      <fieldset>
        <legend>Para quem</legend>
        <label className="check"><input type="radio" name={`para-${evento.id}`} checked={todos} onChange={() => setTodos(true)} />Todos</label>
        <label className="check"><input type="radio" name={`para-${evento.id}`} checked={!todos} onChange={() => setTodos(false)} />Escolher heróis</label>
        {!todos && (
          <div className="play-herois">
            {herois.length === 0 && <span className="sutil">Nenhum herói na mesa ainda.</span>}
            {herois.map((h) => (
              <label key={h.id} className="check">
                <input type="checkbox" checked={escolhidos.includes(h.id)}
                  onChange={(e) => setEscolhidos(e.target.checked ? [...escolhidos, h.id] : escolhidos.filter((x) => x !== h.id))} />
                {h.nome}{dono(h.jogadorId) ? <span className="sutil"> · {dono(h.jogadorId)}</span> : <span className="sutil"> · sem jogador</span>}
              </label>
            ))}
          </div>
        )}
      </fieldset>
      <fieldset>
        <legend>
          <label className="check"><input type="checkbox" checked={comTeste} onChange={(e) => setComTeste(e.target.checked)} />Teste secreto</label>
        </legend>
        {comTeste ? (
          <div className="linha">
            <label>Atributo
              <select value={atributo} onChange={(e) => setAtributo(e.target.value as AtributoDnd)}>
                {SEIS.map((a) => <option key={a} value={a}>{NOME_ATR[a]}{a === "Sab" ? " (Percepção)" : a === "Int" ? " (Investigação)" : ""}</option>)}
              </select>
            </label>
            <label>CD<input type="number" min={2} max={30} value={cd} onChange={(e) => setCd(Math.max(2, Math.min(30, Number(e.target.value))))} /></label>
          </div>
        ) : <p className="sutil">Sem teste, todo mundo escolhido vê.</p>}
        {comTeste && <p className="sutil">O sistema rola por cada um. Só você vê os dados; quem falhar não fica sabendo.</p>}
      </fieldset>
      <div className="linha">
        <button className="botao principal" disabled={!pronto} onClick={async () => {
          const ok = await chamar("POST", `/bau/${evento.id}/revelar`,
            { todos, personagemIds: todos ? null : escolhidos, teste: comTeste ? atributo : null, dificuldade: cd },
            comTeste ? "Teste rolado. Veja na crônica quem percebeu" : "Revelado");
          if (ok) aoTerminar();
        }}>{comTeste ? "Rolar e revelar" : "Revelar"}</button>
        <button className="botao" onClick={aoTerminar}>Cancelar</button>
      </div>
    </div>
  );
}
