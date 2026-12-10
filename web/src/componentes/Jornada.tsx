import { PromptMapa } from "./PromptMapa";
import { promptJornada } from "../jogo/promptsMapa";
import { useEffect, useRef, useState } from "react";
import type { Marcador, Mesa } from "../tipos";
import type { Ping } from "../estado";

// =============================================================
//  JORNADA: o mapa do mundo. O mestre envia uma imagem e arrasta
//  os marcadores (a carroça, o grupo, o navio...); todos veem ao
//  vivo, com o rastro do caminho percorrido.
//  Posições são frações da imagem (0 a 1), então funcionam em
//  qualquer tamanho de tela.
// =============================================================

export const TIPOS_MARCADOR: { id: string; nome: string }[] = [
  { id: "grupo", nome: "Grupo de heróis" },
  { id: "carruagem", nome: "Carroça" },
  { id: "navio", nome: "Navio" },
  { id: "acampamento", nome: "Acampamento" },
  { id: "cidade", nome: "Cidade" },
  { id: "perigo", nome: "Perigo" },
  { id: "tesouro", nome: "Tesouro" },
  { id: "bandeira", nome: "Bandeira" },
];

export function IconeMarcador({ tipo }: { tipo: string }) {
  const c = "#2b2118";
  switch (tipo) {
    case "carruagem":
      return <g fill={c}><path d="M8 14 h20 l3 8 h-26 z" /><rect x="10" y="10" width="14" height="5" rx="1" /><circle cx="12" cy="25" r="3.5" /><circle cx="26" cy="25" r="3.5" /><path d="M31 18 h4" stroke={c} strokeWidth="2" /></g>;
    case "navio":
      return <g fill={c}><path d="M6 22 h28 l-4 6 h-20 z" /><rect x="19" y="6" width="2" height="16" /><path d="M21 7 l9 11 h-9 z" /><path d="M19 9 l-8 10 h8 z" opacity=".7" /></g>;
    case "acampamento":
      return <g fill={c}><path d="M20 7 l13 20 h-26 z" /><path d="M20 15 l4 12 h-8 z" fill="#e8cf8a" /><path d="M8 30 h24" stroke={c} strokeWidth="2" /></g>;
    case "cidade":
      return <g fill={c}><rect x="8" y="14" width="24" height="15" /><rect x="6" y="9" width="7" height="20" /><rect x="27" y="9" width="7" height="20" /><path d="M6 9 h2 v-2 h1 v2 h2 v-2 h2 v2" /><rect x="17" y="21" width="6" height="8" fill="#e8cf8a" /></g>;
    case "perigo":
      return <g fill={c}><path d="M20 6 c-7 0 -10 5 -9 11 c1 4 4 4 4 7 h10 c0 -3 3 -3 4 -7 c1 -6 -2 -11 -9 -11 z" /><rect x="15" y="25" width="10" height="5" rx="1" /><circle cx="16.5" cy="16" r="2.6" fill="#e8cf8a" /><circle cx="23.5" cy="16" r="2.6" fill="#e8cf8a" /></g>;
    case "tesouro":
      return <g fill={c}><path d="M7 16 q13 -10 26 0 v3 h-26 z" /><rect x="7" y="19" width="26" height="11" /><rect x="18" y="17" width="4" height="6" fill="#e8cf8a" /></g>;
    case "bandeira":
      return <g fill={c}><rect x="11" y="6" width="2.5" height="26" /><path d="M13.5 7 h17 l-4 5 l4 5 h-17 z" /></g>;
    default: // grupo
      return <g fill={c}><circle cx="13" cy="13" r="4" /><circle cx="27" cy="13" r="4" /><circle cx="20" cy="11" r="4.5" /><path d="M6 30 q0 -10 7 -10 q4 0 5 3 q2 -4 2 -4 q0 0 2 4 q1 -3 5 -3 q7 0 7 10 z" /></g>;
  }
}

export function Jornada({ mesa, mestre, chamar, overlay, pings, aoApontar }: {
  mesa: Mesa;
  mestre: boolean;
  chamar: (metodo: string, caminho: string, corpo?: unknown, ok?: string) => Promise<boolean>;
  overlay?: React.ReactNode;
  pings: Ping[];
  aoApontar: (x: number, y: number) => void;
}) {
  const j = mesa.jornada;
  const caixa = useRef<HTMLDivElement>(null);
  const [tela, setTela] = useState({ w: 800, h: 500 });
  const [proporcao, setProporcao] = useState(16 / 10);
  const [arrastando, setArrastando] = useState<{ id: number; x: number; y: number } | null>(null);
  // onde o mouse pegou o marcador (a distância até a ponta) e se já passou do "tremidinho" de um clique
  const pega = useRef<{ dx: number; dy: number; sx: number; sy: number; andou: boolean } | null>(null);
  const [selecionado, setSelecionado] = useState<number | null>(null);
  const [novoTipo, setNovoTipo] = useState("grupo");
  const [novoNome, setNovoNome] = useState("");
  const [enviando, setEnviando] = useState(false);
  const ultimoEnvio = useRef(0);

  // tamanho do mapa: cabe na área mantendo a proporção da imagem
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const medir = () => {
      const W = el.clientWidth - 24, H = el.clientHeight - 24;
      const w = Math.min(W, H * proporcao);
      setTela({ w, h: w / proporcao });
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [proporcao]);

  useEffect(() => {
    if (!j.imagemMapa) { setProporcao(16 / 10); return; }
    const img = new Image();
    img.onload = () => setProporcao(img.naturalWidth / Math.max(1, img.naturalHeight));
    img.src = j.imagemMapa;
  }, [j.imagemMapa]);

  const fracao = (e: { clientX: number; clientY: number }) => {
    const r = caixa.current!.querySelector(".jornada-mapa")!.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  };

  const mover = (id: number, x: number, y: number, final: boolean) =>
    chamar("POST", `/jornada/marcadores/${id}/mover`, { x, y, final });

  const sel = j.marcadores.find((m) => m.id === selecionado) ?? null;
  const entrar = async (lugarId: number) => { if (await chamar("POST", "/jornada/entrar", { lugarId })) setSelecionado(null); };
  const voltar = async (nivel: number) => { if (await chamar("POST", "/jornada/voltar", { nivel })) setSelecionado(null); };
  const caminho = j.caminho ?? [];
  const dentro = caminho.length > 0;
  const nomeMundo = dentro ? "Mapa do mundo" : j.nome;

  return (
    <div className="jornada" ref={caixa}>
      {mestre && (
        <div className="jornada-ferramentas">
          <label className="botao jornada-upload">
            {enviando ? "Enviando…" : j.imagemMapa ? "Trocar mapa" : "Enviar mapa"}
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={async (e) => {
              const arq = e.target.files?.[0];
              if (!arq) return;
              setEnviando(true);
              const fd = new FormData(); fd.append("imagem", arq);
              await chamar("POST", "/jornada/mapa", fd, "Mapa trocado");
              setEnviando(false);
              e.target.value = "";
            }} />
          </label>
          <span className="jornada-novo">
            <select value={novoTipo} onChange={(e) => setNovoTipo(e.target.value)} aria-label="Tipo do marcador">
              {TIPOS_MARCADOR.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
            </select>
            <input value={novoNome} onChange={(e) => setNovoNome(e.target.value)} placeholder="Nome (opcional)" maxLength={40} />
            <button className="botao" onClick={async () => {
              if (await chamar("POST", "/jornada/marcadores", { tipo: novoTipo, nome: novoNome || TIPOS_MARCADOR.find((t) => t.id === novoTipo)?.nome }))
                setNovoNome("");
            }}>Pôr no mapa</button>
          </span>
          <button className="botao" onClick={() => chamar("PUT", "/jornada", { mostrarRastro: !j.mostrarRastro })}>
            {j.mostrarRastro ? "Esconder rastro" : "Mostrar rastro"}
          </button>
          {sel && (
            <span className="jornada-sel">
              <strong>{sel.nome}</strong>
              <button className="botao" onClick={() => { const n = prompt("Novo nome:", sel.nome); if (n) chamar("PUT", `/jornada/marcadores/${sel.id}`, { nome: n }); }}>Renomear</button>
              <button className={`botao ${sel.fixo ? "ligado" : ""}`} aria-pressed={!!sel.fixo}
                title={sel.fixo ? "Soltar para poder arrastar de novo" : "Prender no lugar: não mexe mais ao clicar ou arrastar"}
                onClick={() => chamar("PUT", `/jornada/marcadores/${sel.id}/fixar`, { fixo: !sel.fixo })}>{sel.fixo ? "📌 Fixo" : "📌 Fixar"}</button>
              <button className="botao" onClick={() => chamar("POST", `/jornada/marcadores/${sel.id}/limpar-rastro`)}>Limpar rastro</button>
              <label className="jornada-leva">Leva a
                <select value={sel.levaA ?? ""} onChange={async (e) => {
                  const v = e.target.value;
                  if (v === "novo") await chamar("POST", "/jornada/lugares", { nome: sel.nome, marcadorId: sel.id }, `Lugar "${sel.nome}" criado. Entre nele para enviar o mapa.`);
                  else await chamar("PUT", `/jornada/marcadores/${sel.id}/ligar`, { lugarId: v === "" ? null : Number(v) });
                }}>
                  <option value="">Nenhum lugar</option>
                  {(j.lugares ?? []).map((l) => <option key={l.id} value={l.id}>{l.nome}{l.tem ? "" : " (sem mapa)"}</option>)}
                  <option value="novo">+ Novo lugar "{sel.nome}"</option>
                </select>
              </label>
              {sel.levaA != null && <button className="botao principal" onClick={() => entrar(sel.levaA!)}>🚪 Entrar</button>}
              <button className="botao perigo" onClick={() => { if (confirm(`Tirar ${sel.nome} do mapa?`)) { chamar("DELETE", `/jornada/marcadores/${sel.id}`); setSelecionado(null); } }}>Tirar</button>
            </span>
          )}
        </div>
      )}

      {mestre && (
        <PromptMapa titulo={dentro ? `Prompt para gerar o mapa de ${j.nome}` : "Prompt para gerar o mapa do mundo"}
          gerar={(cena) => promptJornada(dentro ? j.nome : null, cena)} rotulo={dentro ? `Como é ${j.nome}` : "Como é o mundo"}
          exemplo={dentro ? "Cidade portuária com muralhas, um castelo no morro, mercado no centro e docas ao sul" : "Um continente com deserto a oeste, montanhas geladas ao norte, um vulcão a leste e ilhas flutuantes"} />
      )}
      {(dentro || mestre) && (
        <nav className="jornada-caminho" aria-label="Onde o grupo está">
          {dentro && mestre && <button className="botao" onClick={() => voltar(caminho.length - 1)} title="Voltar um nível">⬑ Voltar</button>}
          <ol>
            <li>{dentro && mestre ? <button className="link" onClick={() => voltar(0)}>{nomeMundo}</button> : <span>{nomeMundo}</span>}</li>
            {caminho.map((c, i) => (
              <li key={c.id}>{mestre && i < caminho.length - 1 ? <button className="link" onClick={() => voltar(i + 1)}>{c.nome}</button>
                : <span aria-current={i === caminho.length - 1 ? "location" : undefined}>{c.nome}</span>}</li>
            ))}
          </ol>
          {dentro && mestre && (
            <span className="jornada-tabuleiro">
              <label>Tabuleiro deste lugar
                <select value={j.tabuleiro ? `${j.tabuleiro.tipo}:${j.tabuleiro.id}` : ""} onChange={(e) => {
                  const [tipo, id] = e.target.value.split(":");
                  chamar("PUT", `/jornada/lugares/${j.id}/tabuleiro`, tipo ? { tipo, refId: Number(id) } : { tipo: null, refId: null });
                }}>
                  <option value="">Nenhum (só narrativa)</option>
                  {(mesa.encontros?.length ?? 0) > 0 && (
                    <optgroup label="Encontros (mapa + inimigos)">
                      {mesa.encontros!.map((e) => <option key={e.id} value={`encontro:${e.id}`}>{e.nome} · {e.inimigos} inimigo{e.inimigos === 1 ? "" : "s"}</option>)}
                    </optgroup>
                  )}
                  {(mesa.mapasSalvos?.length ?? 0) > 0 && (
                    <optgroup label="Mapas salvos (só o terreno)">
                      {mesa.mapasSalvos!.map((x) => <option key={x.id} value={`mapa:${x.id}`}>{x.nome}</option>)}
                    </optgroup>
                  )}
                  {j.tabuleiro && j.tabuleiro.nome === null && <option value={`${j.tabuleiro.tipo}:${j.tabuleiro.id}`}>(apagado)</option>}
                </select>
              </label>
              {j.tabuleiro?.nome && (
                <button className="botao principal" disabled={!!mesa.combate?.ativo}
                  title={mesa.combate?.ativo ? "Encerre o combate antes de trocar o tabuleiro" : `Carrega "${j.tabuleiro.nome}" e leva todos para o Tabuleiro`}
                  onClick={() => {
                    if (confirm(`Trocar o tabuleiro atual por "${j.tabuleiro!.nome}"?${j.tabuleiro!.tipo === "encontro" ? " Os inimigos que estão no tabuleiro saem e os do encontro entram inteiros." : ""} Dá para desfazer com Ctrl+Z.`))
                      chamar("POST", `/jornada/lugares/${j.id}/ir-ao-tabuleiro`);
                  }}>⚔️ Ir para o tabuleiro</button>
              )}
            </span>
          )}
          {dentro && mestre && (
            <span className="jornada-lugar-acoes">
              <button className="link" onClick={() => { const n = prompt("Nome do lugar:", j.nome); if (n) chamar("PUT", `/jornada/lugares/${j.id}`, { nome: n }); }}>Renomear lugar</button>
              <button className="link" onClick={() => { if (confirm(`Apagar o lugar "${j.nome}"? Os marcadores dentro dele somem junto.`)) chamar("DELETE", `/jornada/lugares/${j.id}`); }}>Apagar lugar</button>
            </span>
          )}
        </nav>
      )}

      <div className="jornada-area">
        <div className={`jornada-mapa ${j.imagemMapa ? "" : "sem-mapa"}`}
          style={{ width: tela.w, height: tela.h, backgroundImage: j.imagemMapa ? `url("${j.imagemMapa}")` : undefined }}
          onClick={(e) => { if (e.altKey || e.button === 1) { const f = fracao(e); aoApontar(f.x, f.y); } else setSelecionado(null); }}
          onContextMenu={(e) => { e.preventDefault(); const f = fracao(e); aoApontar(f.x, f.y); }}
          title="Clique com o botão direito (ou Alt + clique) para apontar">
          {!j.imagemMapa && (
            <p className="jornada-vazio">{mestre
              ? (dentro ? `Envie o mapa de ${j.nome} no botão "Enviar mapa", lá em cima.` : "Envie a imagem de um mapa para começar a jornada.")
              : (dentro ? `Vocês estão em ${j.nome}.` : "O mestre ainda não abriu o mapa.")}</p>
          )}

          {j.mostrarRastro && (
            <svg className="jornada-rastro" viewBox="0 0 1000 1000" preserveAspectRatio="none">
              {j.marcadores.filter((m) => m.rastro.length > 1).map((m) => (
                <polyline key={m.id} fill="none" stroke="#7a1f14" strokeWidth="3" strokeDasharray="10 8" vectorEffect="non-scaling-stroke"
                  strokeLinecap="round" points={[...m.rastro, ...(arrastando?.id === m.id ? [arrastando] : [{ x: m.x, y: m.y }])]
                    .map((p) => `${p.x * 1000},${p.y * 1000}`).join(" ")} />
              ))}
            </svg>
          )}

          {j.marcadores.map((m) => {
            const pos = arrastando?.id === m.id ? arrastando : m;
            return (
              <MarcadorNoMapa key={m.id} m={m} x={pos.x * tela.w} y={pos.y * tela.h} mestre={mestre} selecionado={selecionado === m.id}
                aoEntrar={m.levaA != null ? () => entrar(m.levaA!) : undefined}
                aoPegar={(e) => {
                  if (!mestre) return;
                  e.stopPropagation();
                  setSelecionado(m.id);
                  if (m.fixo) return;   // fixo: só seleciona
                  (e.target as Element).setPointerCapture(e.pointerId);
                  const f = fracao(e);
                  pega.current = { dx: m.x - f.x, dy: m.y - f.y, sx: e.clientX, sy: e.clientY, andou: false };
                  setArrastando({ id: m.id, x: m.x, y: m.y });
                }}
                aoMover={(e) => {
                  if (!arrastando || arrastando.id !== m.id || !pega.current) return;
                  const p0 = pega.current;
                  // clique com a mão tremendo não é arrasto
                  if (!p0.andou && Math.hypot(e.clientX - p0.sx, e.clientY - p0.sy) < 5) return;
                  p0.andou = true;
                  const g = fracao(e);
                  const f = { x: Math.min(1, Math.max(0, g.x + p0.dx)), y: Math.min(1, Math.max(0, g.y + p0.dy)) };
                  setArrastando({ id: m.id, ...f });
                  // enquanto arrasta, os outros veem a carroça andando (no máximo ~6 vezes por segundo)
                  const agora = Date.now();
                  if (agora - ultimoEnvio.current > 160) { ultimoEnvio.current = agora; mover(m.id, f.x, f.y, false); }
                }}
                aoSoltar={() => {
                  if (!arrastando || arrastando.id !== m.id) return;
                  const p0 = pega.current; pega.current = null;
                  if (!p0?.andou) { setArrastando(null); return; }   // foi só um clique: não mexe
                  mover(m.id, arrastando.x, arrastando.y, true).finally(() => setArrastando(null));
                }} />
            );
          })}

          {pings.filter((p) => p.onde === "jornada").map((p) => (
            <div key={p.id} className="ping" style={{ left: p.x * tela.w, top: p.y * tela.h, ["--cor-ping" as string]: p.cor }}>
              <span>{p.nome}</span>
            </div>
          ))}
        </div>
        {overlay}
      </div>
    </div>
  );
}

function MarcadorNoMapa({ m, x, y, mestre, selecionado, aoEntrar, aoPegar, aoMover, aoSoltar }: {
  m: Marcador; x: number; y: number; mestre: boolean; selecionado: boolean; aoEntrar?: () => void;
  aoPegar: (e: React.PointerEvent) => void; aoMover: (e: React.PointerEvent) => void; aoSoltar: (e: React.PointerEvent) => void;
}) {
  return (
    <div className={`marcador ${mestre && !m.fixo ? "arrastavel" : ""} ${mestre ? "do-mestre" : ""} ${selecionado ? "selecionado" : ""}`} style={{ left: x, top: y }}
      onPointerDown={aoPegar} onPointerMove={aoMover} onPointerUp={aoSoltar} onClick={(e) => e.stopPropagation()}
      onDoubleClick={aoEntrar && ((e) => { e.stopPropagation(); aoEntrar(); })}
      title={mestre ? `${m.nome} (${m.fixo ? "fixo" : "arraste para mover"}${aoEntrar ? "; dois cliques para entrar com o grupo" : ""})` : m.nome}>
      <svg width="46" height="58" viewBox="0 0 46 58" aria-hidden="true">
        <path d="M23 57 L14 40 A20 20 0 1 1 32 40 Z" fill="#c9a24a" stroke="#5a4210" strokeWidth="2" />
        <circle cx="23" cy="22" r="16" fill="#ecdfbd" stroke="#5a4210" strokeWidth="1.5" />
        <g transform="translate(7 6) scale(0.8)"><IconeMarcador tipo={m.tipo} /></g>
      </svg>
      {aoEntrar && <span className="marcador-porta" aria-label="Leva a um lugar">🚪</span>}
      <span className="marcador-nome">{m.nome}</span>
    </div>
  );
}
