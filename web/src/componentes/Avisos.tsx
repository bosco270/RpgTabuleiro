import { useEffect, useState } from "react";
import type { Mesa, Papel, Personagem } from "../tipos";
import { CartaItem } from "./CartaItem";

type Chamar = (metodo: string, caminho: string, corpo?: unknown, ok?: string) => Promise<boolean>;

const EVENTO_REVELACAO = "rpg:abrir-revelacao";

/** A crônica chama isto quando alguém clica em "rever" numa linha de revelação. */
export function abrirRevelacao(id: number) {
  window.dispatchEvent(new CustomEvent(EVENTO_REVELACAO, { detail: id }));
}

/**
 * Carta, imagem ou bilhete que o mestre revela na tela de todos (ou de alguns).
 * A aberta mais nova aparece sozinha; qualquer uma reabre pela crônica. Enquanto aberta, os botões de escolha valem;
 * o mestre encerra com "Fechar para todos".
 */
export function JanelaRevelacao({ mesa, papel, jogadorId, chamar }: { mesa: Mesa; papel: Papel; jogadorId: number | null; chamar: Chamar }) {
  const chaveVistas = `rpg-tabuleiro:${mesa.id}:revelacoes-vistas`;
  const [vistas, setVistas] = useState<number[]>(() => {
    try { return JSON.parse(sessionStorage.getItem(chaveVistas) ?? "[]"); } catch { return []; }
  });
  const [aberta, setAberta] = useState<number | null>(null);
  const revs = mesa.revelacoes ?? [];

  useEffect(() => {
    const ouvir = (e: Event) => setAberta((e as CustomEvent<number>).detail);
    window.addEventListener(EVENTO_REVELACAO, ouvir);
    return () => window.removeEventListener(EVENTO_REVELACAO, ouvir);
  }, []);

  const marcarVista = (id: number) => setVistas((v) => {
    const n = v.includes(id) ? v : [...v, id].slice(-60);
    try { sessionStorage.setItem(chaveVistas, JSON.stringify(n)); } catch { /* sem storage */ }
    return n;
  });

  const nomeJogador = (id: string | number) => mesa.jogadores.find((j) => j.id === Number(id))?.nome ?? "?";
  // a aberta mais nova que eu ainda não vi aparece sozinha (para o mestre também: ele vê o que mostrou)
  const nova = [...revs].reverse().find((r) => r.aberta && !vistas.includes(r.id));
  const r = (aberta !== null ? revs.find((x) => x.id === aberta) : undefined) ?? nova;
  const fechar = () => { if (r) marcarVista(r.id); setAberta(null); };

  const faixa = papel === "mestre" && revs.some((x) => x.aberta) && (
    <div className="faixa-revelacao">
      {revs.filter((x) => x.aberta).map((x) => {
        const opcoes = x.opcoes ?? [];
        const resp = Object.entries(x.respostas ?? {});
        return (
          <span key={x.id} className="revelacao-aberta">
            🖼️ <strong>{x.titulo || "imagem"}</strong>
            <span className="sutil">{x.para.length > 0 ? ` só para ${x.para.map(nomeJogador).join(", ")}` : " para todos"}</span>
            {opcoes.length > 0 && (resp.length === 0
              ? <span className="sutil">· esperando a escolha…</span>
              : resp.map(([j, i]) => <span key={j} className="resposta-bau">👉 {nomeJogador(j)}: <strong>{opcoes[i]}</strong></span>))}
            <button className="botao" onClick={() => chamar("DELETE", `/revelar/${x.id}`)}>Fechar para todos</button>
          </span>
        );
      })}
    </div>
  );

  if (!r) return faixa || null;
  const opcoes = r.opcoes ?? [];
  const temItem = r.itemId != null && (r.itemTipo === "equipamento"
    ? mesa.equipamentos.some((e) => e.id === r.itemId) : mesa.consumiveis.some((c) => c.id === r.itemId));
  const minha = jogadorId !== null ? r.respostas?.[String(jogadorId)] : undefined;
  const escolhe = papel === "jogador" && opcoes.length > 0;
  return (
    <>
      {faixa}
      <div className="modal-fundo revelacao-fundo" role="dialog" aria-modal="true" aria-label={r.titulo || "Revelação"} onClick={fechar}>
        <div className="revelacao" onClick={(e) => e.stopPropagation()}>
          {r.titulo && <h2>{r.titulo}</h2>}
          {r.imagem && !temItem && <img src={r.imagem} alt={r.titulo} />}
          {r.texto && <p>{r.texto}</p>}
          {temItem && <CartaItem mesa={mesa} tipo={r.itemTipo} id={r.itemId} imagem={r.imagem} com={r.itemCom} />}
          {escolhe && (minha !== undefined
            ? <p className="escolhido">Você escolheu: <strong>{opcoes[minha]}</strong>. O mestre já sabe.</p>
            : r.aberta ? (
              <div className="escolhas-revelacao" role="group" aria-label="O que você faz?">
                {opcoes.map((o, i) => {
                  const pego = temItem && i === r.botaoItem && !!r.itemCom;
                  return (
                    <button key={i} className="botao principal" disabled={pego} title={pego ? `${r.itemCom} já pegou` : undefined}
                      onClick={() => chamar("POST", "/revelar/responder", { revelacaoId: r.id, opcao: i })}>
                      {o}{temItem && i === r.botaoItem ? " 🎁" : ""}
                    </button>
                  );
                })}
              </div>
            ) : <p className="escolhido sutil">O mestre encerrou a escolha.</p>)}
          {papel === "mestre" && opcoes.length > 0 && (
            <div className="escolhas-revelacao" aria-label="Botões que o jogador vê">
              {opcoes.map((o, i) => <button key={i} className="botao principal" disabled>{o}{temItem && i === r.botaoItem ? " 🎁" : ""}</button>)}
            </div>
          )}
          {papel === "mestre" && temItem && !r.itemCom && <EntregarItem mesa={mesa} revelacaoId={r.id} chamar={chamar} />}
          {papel === "mestre" && (
            <p className="revelacao-previa">👁 Você está vendo o que {r.para.length === 0 ? "todos" : r.para.map(nomeJogador).join(", ")} {r.para.length === 1 ? "recebeu" : "receberam"}.</p>
          )}
          <button className="botao" onClick={fechar}>{escolhe && r.aberta && minha === undefined ? "Fechar (dá para voltar pela crônica)" : "Fechar"}</button>
        </div>
      </div>
    </>
  );
}

/** O mestre põe o item do card na mochila de um herói. */
function EntregarItem({ mesa, revelacaoId, chamar }: { mesa: Mesa; revelacaoId: number; chamar: Chamar }) {
  const herois = mesa.personagens.filter((p) => !p.npc && !p.invocadoPor);
  const [para, setPara] = useState<number | "">(herois[0]?.id ?? "");
  if (herois.length === 0) return null;
  return (
    <div className="entregar-item form">
      <label>Entregar a
        <select value={para} onChange={(e) => setPara(Number(e.target.value))}>
          {herois.map((h) => <option key={h.id} value={h.id}>{h.nome}</option>)}
        </select>
      </label>
      <button className="botao principal" disabled={para === ""} onClick={() => chamar("POST", `/revelar/${revelacaoId}/entregar`, { personagemId: para }, "Item entregue")}>🎁 Entregar</button>
    </div>
  );
}

/** Faixa no alto do tabuleiro: testes para os meus personagens e votação aberta. */
export function FaixaPedidos({ mesa, papel, jogadorId, meus, chamar }: {
  mesa: Mesa; papel: Papel; jogadorId: number | null; meus: Personagem[]; chamar: Chamar;
}) {
  const meusIds = new Set(meus.map((p) => p.id));
  // um pedido por teste, com um botão para cada personagem meu que ainda não rolou
  const testes = mesa.testes
    .map((t) => ({ t, ps: t.pendentes.filter((id) => meusIds.has(id)).map((id) => mesa.personagens.find((x) => x.id === id)).filter((x): x is Personagem => !!x) }))
    .filter((x) => x.ps.length > 0);
  const v = mesa.votacao;
  const votar = papel === "jogador" && v?.aberta && jogadorId !== null && v.votos[String(jogadorId)] === undefined;
  if (testes.length === 0 && !votar) return null;
  return (
    <div className="faixa-pedidos">
      {testes.map(({ t, ps }) => (
        <span key={t.id} className="pedido-teste">
          🎯 Teste de {t.atributo.toUpperCase()} (dificuldade {t.dificuldade}){t.motivo && ` — ${t.motivo}`}{t.condicaoFalha && mesa.efeitos.condicoes[t.condicaoFalha] && (() => {
            const c = mesa.efeitos.condicoes[t.condicaoFalha!]; const n = t.turnosCondicao || c.turnos;
            return <span className="sutil"> · se falhar: {c.emoji} {c.nome.toLowerCase()} por {n} turno{n === 1 ? "" : "s"}</span>;
          })()}
          {ps.map((p) => (
            <button key={p.id} className="botao principal" onClick={() => chamar("POST", `/testes/${t.id}/rolar`, { personagemId: p.id })}>
              {ps.length > 1 || papel === "mestre" ? `Rolar ${p.nome}` : `Rolar d20 + ${t.atributo.toUpperCase()}`}
            </button>
          ))}
        </span>
      ))}
      {votar && v && (
        <span className="pedido-voto">
          🗳️ {v.pergunta}
          {v.opcoes.map((o, i) => <button key={i} className="botao" onClick={() => chamar("POST", "/votacao/votar", { opcao: i })}>{o}</button>)}
        </span>
      )}
    </div>
  );
}

/** Contagem regressiva do turno (quando o mestre ligou o tempo). */
export function Relogio({ mesa }: { mesa: Mesa }) {
  const [, setTick] = useState(0);
  useEffect(() => { const t = setInterval(() => setTick((x) => x + 1), 500); return () => clearInterval(t); }, []);
  const c = mesa.combate;
  if (!c?.ativo || !mesa.tempoTurno) return null;
  const passou = (Date.now() - new Date(c.turnoComecouEm).getTime()) / 1000;
  const falta = Math.max(0, Math.ceil(mesa.tempoTurno - passou));
  return <span className={`relogio ${falta <= 10 ? "acabando" : ""}`} title="Tempo do turno">⏱ {falta}s</span>;
}
