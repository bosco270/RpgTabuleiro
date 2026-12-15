// =============================================================
//  Loja (aba ao lado de Tabuleiro e Jornada). O mestre arrasta do
//  catálogo para a loja (ou usa o "+"), põe preço e abre quando o
//  grupo acha um vendedor. Os jogadores só veem a aba com a loja
//  aberta e compram com o ouro do herói: item vai para a mochila,
//  skill o herói aprende na hora.
// =============================================================
import { useState } from "react";
import type { ItemLoja, Mesa, Personagem } from "../tipos";
import { resumoItem } from "../jogo/itens";
import { descreverDnd, skillsDoSistema } from "../jogo/dnd";
import { IconeItem } from "./ImagemItem";
import { IconeSkill } from "./BarraAcoes";
import { resumoConsumivel } from "./JanelaMochila";
import { CampoBusca, casaBusca } from "./Busca";

type Chamar = (metodo: string, caminho: string, corpo?: unknown, ok?: string) => Promise<boolean>;
type Tipo = ItemLoja["tipo"];
type Coisa = { tipo: Tipo; id: number; nome: string; texto: string; icone: JSX.Element };

const ROTULO: Record<Tipo, string> = { equipamento: "Equipamento", consumivel: "Consumível", skill: "Skill" };
/** Preço sugerido ao pôr na loja (o mestre muda depois). */
const PRECO_PADRAO: Record<Tipo, number> = { equipamento: 15, consumivel: 25, skill: 50 };

/** Junta equipamento, consumível e skill num formato só (nome, texto curto e ícone). */
function coisaDe(mesa: Mesa, tipo: Tipo, id: number): Coisa | null {
  if (tipo === "equipamento") {
    const e = mesa.equipamentos.find((x) => x.id === id);
    return e ? { tipo, id, nome: e.nome, texto: resumoItem(e), icone: <IconeItem e={e} tamanho={34} /> } : null;
  }
  if (tipo === "consumivel") {
    const c = mesa.consumiveis.find((x) => x.id === id);
    return c ? { tipo, id, nome: c.nome, texto: resumoConsumivel(c, mesa.skills), icone: <IconeItem c={c} tamanho={34} /> } : null;
  }
  const s = mesa.skills.find((x) => x.id === id && !x.proposta);
  return s ? { tipo, id, nome: s.nome, texto: descreverDnd(s), icone: <span className="loja-icone-skill"><IconeSkill s={s} tamanho={30} /></span> } : null;
}

export function Loja({ mesa, mestre, meus, chamar }: { mesa: Mesa; mestre: boolean; meus: Personagem[]; chamar: Chamar }) {
  const loja = mesa.loja;
  if (!loja) return <div className="loja"><p className="sutil">A loja está fechada.</p></div>;
  return mestre ? <LojaMestre mesa={mesa} chamar={chamar} meus={meus} /> : <Vitrine mesa={mesa} meus={meus} chamar={chamar} />;
}

// ------------------------------------------------------------------ mestre: monta a loja

function LojaMestre({ mesa, chamar, meus }: { mesa: Mesa; chamar: Chamar; meus: Personagem[] }) {
  const loja = mesa.loja!;
  const [filtro, setFiltro] = useState<Tipo | "">("");
  const [busca, setBusca] = useState("");
  const [nome, setNome] = useState(loja.nome);
  const [solto, setSolto] = useState(false);
  const naLoja = new Set(loja.itens.map((i) => `${i.tipo}:${i.refId}`));
  const fora: Coisa[] = [
    ...mesa.equipamentos.map((e) => coisaDe(mesa, "equipamento", e.id)),
    ...mesa.consumiveis.map((c) => coisaDe(mesa, "consumivel", c.id)),
    ...skillsDoSistema(mesa).filter((s) => !s.proposta).map((s) => coisaDe(mesa, "skill", s.id)),
  ].filter((c): c is Coisa => !!c && !naLoja.has(`${c.tipo}:${c.id}`) && (!filtro || c.tipo === filtro));
  const catalogo = fora.filter((c) => casaBusca(busca, c.nome, c.texto, ROTULO[c.tipo]));

  const por = (tipo: Tipo, id: number) => chamar("POST", "/loja/itens", { tipo, refId: id, preco: PRECO_PADRAO[tipo] });
  const soltar = (ev: React.DragEvent) => {
    ev.preventDefault(); setSolto(false);
    const [tipo, id] = ev.dataTransfer.getData("text/plain").split(":");
    if (tipo && id) por(tipo as Tipo, Number(id));
  };

  return (
    <div className="loja loja-mestre">
      <header className="loja-topo">
        <input className="loja-nome" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} aria-label="Nome da loja"
          onBlur={() => nome.trim() && nome !== loja.nome && chamar("PUT", "/loja", { nome })} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />
        <label className="check loja-abrir">
          <input type="checkbox" checked={loja.aberta} onChange={(e) => chamar("PUT", "/loja", { aberta: e.target.checked })} />
          {loja.aberta ? "Aberta para os jogadores" : "Fechada (só você vê)"}
        </label>
      </header>
      <div className="loja-colunas">
        <section className={`loja-prateleira ${solto ? "soltando" : ""}`} aria-label="Na loja"
          onDragOver={(e) => { e.preventDefault(); setSolto(true); }} onDragLeave={() => setSolto(false)} onDrop={soltar}>
          <h3>Na loja <span className="sutil">· {loja.itens.length}</span></h3>
          {loja.itens.length === 0 && <p className="sutil loja-vazia">Arraste coisas do catálogo para cá (ou use o ＋).</p>}
          <ul>
            {loja.itens.map((it) => {
              const c = coisaDe(mesa, it.tipo, it.refId);
              if (!c) return null;
              return (
                <li key={it.id} className="loja-linha">
                  {c.icone}
                  <div className="loja-linha-texto"><strong>{c.nome}</strong><span className="sutil">{ROTULO[c.tipo]}</span></div>
                  <label title="Preço em ouro">💰<input type="number" min={0} max={100000} defaultValue={it.preco} aria-label={`Preço de ${c.nome}`}
                    onBlur={(e) => Number(e.target.value) !== it.preco && chamar("PUT", `/loja/itens/${it.id}`, { refId: it.refId, preco: Number(e.target.value) || 0 })} /></label>
                  <label title="Quantos tem (vazio = não acaba)">📦<input type="number" min={0} max={999} placeholder="∞" defaultValue={it.estoque ?? ""} aria-label={`Estoque de ${c.nome}`}
                    onBlur={(e) => chamar("PUT", `/loja/itens/${it.id}`, { refId: it.refId, estoque: e.target.value === "" ? -1 : Number(e.target.value) })} /></label>
                  <button type="button" className="link" onClick={() => chamar("DELETE", `/loja/itens/${it.id}`)} aria-label={`Tirar ${c.nome} da loja`} title="Tirar da loja">✕</button>
                </li>
              );
            })}
          </ul>
        </section>
        <section className="loja-catalogo" aria-label="Catálogo">
          <h3>Catálogo</h3>
          <div className="loja-filtros">
            <select value={filtro} onChange={(e) => setFiltro(e.target.value as Tipo | "")} aria-label="Tipo">
              <option value="">Tudo</option><option value="equipamento">Equipamentos</option><option value="consumivel">Consumíveis</option><option value="skill">Skills</option>
            </select>
            <CampoBusca valor={busca} aoMudar={setBusca} placeholder="Buscar no catálogo" total={fora.length} achados={catalogo.length} />
          </div>
          <ul>
            {catalogo.map((c) => (
              <li key={`${c.tipo}:${c.id}`} className="loja-linha arrastavel" draggable
                onDragStart={(e) => { e.dataTransfer.setData("text/plain", `${c.tipo}:${c.id}`); e.dataTransfer.effectAllowed = "copy"; }}>
                {c.icone}
                <div className="loja-linha-texto"><strong>{c.nome}</strong><span className="sutil">{ROTULO[c.tipo]} · {c.texto}</span></div>
                <button type="button" className="botao" onClick={() => por(c.tipo, c.id)} aria-label={`Pôr ${c.nome} na loja`} title="Pôr na loja">＋</button>
              </li>
            ))}
          </ul>
        </section>
      </div>
      {loja.aberta && <><h3 className="loja-previa-titulo">Como os jogadores veem</h3><Vitrine mesa={mesa} meus={meus} chamar={chamar} /></>}
    </div>
  );
}

// ------------------------------------------------------------------ jogadores: a vitrine

function Vitrine({ mesa, meus, chamar }: { mesa: Mesa; meus: Personagem[]; chamar: Chamar }) {
  const loja = mesa.loja!;
  const herois = meus.filter((p) => !p.npc && !p.invocadoPor);
  const [quem, setQuem] = useState<number | null>(herois[0]?.id ?? null);
  const comprador = herois.find((p) => p.id === quem) ?? herois[0];
  const itens = loja.itens.map((it) => ({ it, c: coisaDe(mesa, it.tipo, it.refId) })).filter((x): x is { it: ItemLoja; c: Coisa } => !!x.c);
  const jaSabe = (it: ItemLoja) => it.tipo === "skill" && !!comprador?.skillIds.includes(it.refId);

  return (
    <div className="loja-vitrine">
      <div className="loja-quem">
        {herois.length > 1 ? (
          <label>Comprar para
            <select value={comprador?.id ?? ""} onChange={(e) => setQuem(Number(e.target.value))}>
              {herois.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
            </select>
          </label>
        ) : comprador && <strong>{comprador.nome}</strong>}
        {comprador && <span className="loja-ouro">💰 {comprador.ouro} de ouro</span>}
        {!comprador && <span className="sutil">Você precisa de um herói para comprar.</span>}
      </div>
      {itens.length === 0 && <p className="sutil">Nada à venda por enquanto.</p>}
      <ul className="loja-cards">
        {itens.map(({ it, c }) => {
          const esgotado = it.estoque === 0, caro = !!comprador && comprador.ouro < it.preco, sabe = jaSabe(it);
          return (
            <li key={it.id} className={`loja-card ${esgotado ? "esgotado" : ""}`}>
              <div className="loja-card-topo">{c.icone}<div><strong>{c.nome}</strong><span className="sutil">{ROTULO[c.tipo]}</span></div></div>
              <p className="loja-card-texto">{c.texto}</p>
              <div className="loja-card-pe">
                <span className="loja-preco">💰 {it.preco}</span>
                {it.estoque != null && <span className="sutil">{esgotado ? "esgotado" : `${it.estoque} sobrando`}</span>}
                <button type="button" className="botao principal" disabled={!comprador || esgotado || caro || sabe}
                  title={sabe ? "Já conhece" : caro ? "Ouro não dá" : undefined}
                  onClick={() => comprador && chamar("POST", "/loja/comprar", { itemId: it.id, personagemId: comprador.id })}>
                  {sabe ? "Já sabe" : it.tipo === "skill" ? "Aprender" : "Comprar"}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

