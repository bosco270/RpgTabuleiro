import { useState } from "react";
import type { Atributo, Mesa } from "../../tipos";
import { abrirResumo } from "../ResumoCombate";
import { SecaoLados } from "../Lados";
import { SEIS } from "../../jogo/dnd";
import type { Chamar } from "./chamar";

export function AbaCombate({ mesa, chamar }: { mesa: Mesa; chamar: Chamar }) {
  const ativo = mesa.combate?.ativo;
  const noTabuleiro = mesa.personagens.filter((p) => p.x !== null && p.vidaAtual > 0);
  const herois = mesa.personagens.filter((p) => !p.npc);
  const [atr, setAtr] = useState<Atributo>("Des");
  const [dif, setDif] = useState(13);
  const [motivo, setMotivo] = useState("");
  const [quem, setQuem] = useState<number[]>([]);
  const [condAlvo, setCondAlvo] = useState<number | "">("");
  const [cond, setCond] = useState("envenenado");
  const [turnosCond, setTurnosCond] = useState(0);          // 0 = a duração de sempre da condição
  const [condFalha, setCondFalha] = useState("");            // teste: condição em quem falha
  const [turnosFalha, setTurnosFalha] = useState(0);
  const lutando = mesa.combate?.ativo ? mesa.combate.ordem.map((id) => mesa.personagens.find((p) => p.id === id)).filter(Boolean) : [];

  return (
    <div className="aba form">
      {ativo ? (
        <>
          <p>Rodada {mesa.combate!.rodada}. Na vez de um NPC, você joga por ele pela barra de baixo.</p>
          <button className="botao perigo" onClick={() => chamar("POST", "/combate/encerrar", undefined, "Combate encerrado")}>Encerrar combate</button>
          <p className="sutil">Errou um clique? <strong>↩️ Desfazer</strong> (canto do tabuleiro ou Ctrl+Z) volta as últimas ações de combate.</p>
        </>
      ) : (
        <>
          <p>Entram no combate todos os personagens vivos que estão no tabuleiro ({noTabuleiro.length} agora). A iniciativa é rolada na hora.</p>
          <button className="botao principal" disabled={noTabuleiro.length < 2} onClick={() => chamar("POST", "/combate/iniciar", undefined, "Combate iniciado")}>Iniciar combate</button>
          <button className="botao" onClick={() => chamar("POST", "/descanso-curto", undefined, "Descanso curto")} title="Os usos de descanso curto voltam para todos; cada herói gasta dados de vida para se curar">Descanso curto</button>
            <button className="botao" onClick={() => chamar("POST", "/descansar", undefined, "Descanso longo")} title="Vale para todo mundo vivo, inimigos e NPCs também: vida cheia, espaços de magia e todos os usos de volta">Descanso longo</button>
          {mesa.resumo && <button className="botao" onClick={abrirResumo}>📊 Ver resumo do último combate</button>}
          {(mesa.mapa.saques?.length ?? 0) > 0 && (
            <button className="botao" onClick={() => confirm("Tirar do mapa todos os saquinhos que ninguém pegou?") && chamar("DELETE", "/mapa/saques", undefined, "Saques removidos")}>
              💰 Recolher {mesa.mapa.saques!.length} saque{mesa.mapa.saques!.length > 1 ? "s" : ""} do chão
            </button>
          )}
        </>
      )}

      <SecaoLados mesa={mesa} chamar={chamar} />

      <h3>Tempo de turno</h3>
      <div className="linha">
        <select value={mesa.tempoTurno} onChange={(e) => chamar("PUT", "/tempo-turno", { segundos: Number(e.target.value) })} aria-label="Tempo de turno">
          <option value={0}>Sem limite</option>
          {[30, 60, 90, 120, 180, 300].map((s) => <option key={s} value={s}>{s < 60 ? `${s} segundos` : `${s / 60} minuto${s > 60 ? "s" : ""}`}</option>)}
        </select>
        <span className="sutil">Quando acaba, a vez passa sozinha.</span>
      </div>

      <h3>Pedir teste de atributo</h3>
      <p className="sutil">Rola d20 + modificador contra a CD. 20 natural sempre passa, 1 natural sempre falha.</p>
      <div className="linha">
        <label>Atributo
          <select value={atr} onChange={(e) => setAtr(e.target.value as Atributo)}>{SEIS.map((a) => <option key={a} value={a}>{a.toUpperCase()}</option>)}</select>
        </label>
        <label>Dificuldade
          <select value={dif} onChange={(e) => setDif(Number(e.target.value))}>
            <option value={10}>CD 10 · fácil</option><option value={15}>CD 15 · média</option><option value={20}>CD 20 · difícil</option><option value={25}>CD 25 · quase impossível</option>
          </select>
        </label>
      </div>
      <label>Motivo<input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Pular o abismo" maxLength={120} /></label>
      <fieldset className="skills-check">
        <legend>Quem rola <span className="sutil">(nenhum marcado = todos os heróis)</span></legend>
        {herois.map((h) => (
          <label key={h.id} className="check"><input type="checkbox" checked={quem.includes(h.id)}
            onChange={(e) => setQuem(e.target.checked ? [...quem, h.id] : quem.filter((x) => x !== h.id))} />{h.nome}</label>
        ))}
      </fieldset>
      {ativo ? (
        <div className="linha">
          <label>Se falhar
            <select value={condFalha} onChange={(e) => { setCondFalha(e.target.value); setTurnosFalha(0); }}>
              <option value="">Nada acontece</option>
              {Object.entries(mesa.efeitos.condicoes).filter(([, c]) => c.ruim).map(([id, c]) => <option key={id} value={id}>{c.emoji} {c.nome}</option>)}
            </select>
          </label>
          {condFalha && <TurnosCondicao valor={turnosFalha} padrao={mesa.efeitos.condicoes[condFalha]?.turnos ?? 1} aoMudar={setTurnosFalha} />}
        </div>
      ) : <p className="sutil">Durante o combate dá para escolher uma condição para quem falhar (atordoado, envenenado...).</p>}
      <button className="botao principal" onClick={async () => {
        if (await chamar("POST", "/testes", { atributo: atr, dificuldade: dif, motivo, personagemIds: quem, condicao: ativo && condFalha ? condFalha : null, turnos: turnosFalha }, "Teste pedido")) {
          setMotivo(""); setQuem([]);
        }
      }}>Pedir teste</button>

      {ativo && (
        <>
          <h3>Aplicar condição</h3>
          <div className="linha">
            <select value={condAlvo} onChange={(e) => setCondAlvo(e.target.value ? Number(e.target.value) : "")} aria-label="Em quem">
              <option value="">Em quem…</option>
              {lutando.map((p) => <option key={p!.id} value={p!.id}>{p!.nome}</option>)}
            </select>
            <select value={cond} onChange={(e) => { setCond(e.target.value); setTurnosCond(0); }} aria-label="Condição">
              {Object.entries(mesa.efeitos.condicoes).map(([id, c]) => <option key={id} value={id}>{c.emoji} {c.nome}</option>)}
              <option value="nenhuma">🌿 Tirar todas</option>
            </select>
            {cond !== "nenhuma" && <TurnosCondicao valor={turnosCond} padrao={mesa.efeitos.condicoes[cond]?.turnos ?? 1} aoMudar={setTurnosCond} />}
            <button className="botao" disabled={condAlvo === ""} onClick={() => chamar("POST", `/personagens/${condAlvo}/condicao`, { tipo: cond, turnos: turnosCond > 0 ? turnosCond : null })}>Aplicar</button>
          </div>
        </>
      )}
    </div>
  );
}

/** Por quantos turnos a condição dura; "padrão" usa a duração de sempre dela. */
export function TurnosCondicao({ valor, padrao, aoMudar }: { valor: number; padrao: number; aoMudar: (v: number) => void }) {
  return (
    <label>Por quanto tempo
      <select value={valor} onChange={(e) => aoMudar(Number(e.target.value))}>
        <option value={0}>Padrão ({padrao} turno{padrao === 1 ? "" : "s"})</option>
        {[1, 2, 3, 4, 5, 6, 8, 10].map((t) => <option key={t} value={t}>{t} turno{t === 1 ? "" : "s"}</option>)}
      </select>
    </label>
  );
}

// ===================================================================== BESTIÁRIO E ENCONTROS
