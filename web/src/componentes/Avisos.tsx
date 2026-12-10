import { useEffect, useState } from "react";
import type { Mesa, Papel, Personagem } from "../tipos";

type Chamar = (metodo: string, caminho: string, corpo?: unknown, ok?: string) => Promise<boolean>;

/** Carta, imagem ou bilhete que o mestre revela na tela de todos (ou de um jogador). */
export function JanelaRevelacao({ mesa, papel, jogadorId, chamar }: { mesa: Mesa; papel: Papel; jogadorId: number | null; chamar: Chamar }) {
  const r = mesa.revelacao;
  const [fechada, setFechada] = useState<number | null>(null);
  if (!r) return null;
  const opcoes = r.opcoes ?? [];
  const nomeJogador = (id: string | number) => mesa.jogadores.find((j) => j.id === Number(id))?.nome ?? "?";
  if (papel === "mestre") {
    const resp = Object.entries(r.respostas ?? {});
    return (
      <div className="faixa-revelacao">
        🖼️ Revelando: <strong>{r.titulo || "imagem"}</strong>
        {r.para.length > 0 && <span className="sutil"> (só para {r.para.map(nomeJogador).join(", ")})</span>}
        {opcoes.length > 0 && (resp.length === 0
          ? <span className="sutil">esperando a escolha…</span>
          : resp.map(([j, i]) => <span key={j} className="resposta-bau">👉 {nomeJogador(j)}: <strong>{opcoes[i]}</strong></span>))}
        <button className="botao" onClick={() => chamar("DELETE", "/revelar")}>Fechar para todos</button>
      </div>
    );
  }
  if (fechada === r.id) return null;
  const minha = jogadorId !== null ? r.respostas?.[String(jogadorId)] : undefined;
  const podeEscolher = papel === "jogador" && opcoes.length > 0;
  return (
    <div className="modal-fundo revelacao-fundo" role="dialog" aria-modal="true" onClick={() => setFechada(r.id)}>
      <div className="revelacao" onClick={(e) => e.stopPropagation()}>
        {r.titulo && <h2>{r.titulo}</h2>}
        {r.imagem && <img src={r.imagem} alt={r.titulo} />}
        {r.texto && <p>{r.texto}</p>}
        {podeEscolher && (minha === undefined ? (
          <div className="escolhas-revelacao" role="group" aria-label="O que você faz?">
            {opcoes.map((o, i) => <button key={i} className="botao principal" onClick={() => chamar("POST", "/revelar/responder", { opcao: i })}>{o}</button>)}
          </div>
        ) : <p className="escolhido">Você escolheu: <strong>{opcoes[minha]}</strong>. O mestre já sabe.</p>)}
        <button className="botao" onClick={() => setFechada(r.id)}>{podeEscolher && minha === undefined ? "Fechar sem escolher" : "Fechar"}</button>
      </div>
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
          🎯 Teste de {t.atributo.toUpperCase()} (dificuldade {t.dificuldade}){t.motivo && ` — ${t.motivo}`}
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
