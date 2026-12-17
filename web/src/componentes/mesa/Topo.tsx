import { useState } from "react";
import type { Mesa, Papel } from "../../tipos";
import { som } from "../../jogo/som";
import type { ModoMesa } from "../PainelMestre";
import type { Preferencias } from "./usePreferencias";
import type { Vista } from "./useVistaGiro";

type Props = {
  mesa: Mesa; papel: Papel; jogadorId: number | null; conectado: boolean; ehMinhaVez: boolean; convidado: boolean;
  modoMesa: ModoMesa; usarModoMesa: (m: ModoMesa) => void; preparando: boolean;
  bauAberto: boolean; alternarBau: () => void; painelAberto: boolean; alternarPainel: () => void;
  abrirGuia: () => void; abrirPaleta: () => void; abrirPrompts: () => void; abrirMeusDados: () => void; copiarConvite: () => void;
  pref: Preferencias; vista: Vista; trocarVista: () => void;
};

/** Barra do topo da mesa: nome, papel, conexão, Preparar/Jogar, baú, guia, comandos, convite, som, ajustes. */
export function Topo(p: Props) {
  const { mesa, papel, pref } = p;
  const [ajustes, setAjustes] = useState(false);
  const guardados = (mesa.bau ?? []).filter((e) => e.revelacoes.length === 0).length;
  return (
    <header className="topo">
      <a href="/" className="topo-marca" title="Início">⬡</a>
      <h1>{mesa.nome}</h1>
      <span className={`papel papel-${papel}`}>{papel === "mestre" ? "Mestre" : papel === "jogador" ? mesa.jogadores.find((j) => j.id === p.jogadorId)?.nome : "Assistindo"}</span>
      <span className={`conexao ${p.conectado ? "on" : "off"}`} title={p.conectado ? "Conectado em tempo real" : "Reconectando…"} />
      {p.ehMinhaVez && <span className="sua-vez">Sua vez!</span>}
      {papel === "mestre" && (
        <div className="modo-mesa" role="radiogroup" aria-label="Modo do mestre">
          <button role="radio" aria-checked={p.modoMesa === "preparar"} className={p.modoMesa === "preparar" ? "ativo" : ""} onClick={() => p.usarModoMesa("preparar")}
            title="Montar a aventura: personagens, monstros, skills, itens e mapa">🛠 Preparar</button>
          <button role="radio" aria-checked={p.modoMesa === "jogar"} className={p.modoMesa === "jogar" ? "ativo" : ""} onClick={() => p.usarModoMesa("jogar")}
            title="Conduzir a sessão">⚔️ Jogar{mesa.combate?.ativo && p.modoMesa === "preparar" ? " •" : ""}</button>
        </div>
      )}
      {papel === "mestre" && (
        <button className={`botao-bau ${p.bauAberto ? "aberto" : ""}`} aria-expanded={p.bauAberto} onClick={p.alternarBau}
          title="Cenas e segredos preparados, para revelar com um play">
          🗝 Baú{guardados > 0 && <span className="contador" aria-label={`${guardados} por revelar`}>{guardados}</span>}
        </button>
      )}
      <div className="topo-botoes">
        {p.convidado && <a className="botao salvar-lugar" href="/conta" title="Sem salvar, seu lugar fica só neste navegador">💾 Salvar meu lugar</a>}
        <button onClick={p.abrirGuia} title="Como jogar, como mestrar e o que cada botão faz">📖 Guia</button>
        <button className="botao-paleta" onClick={p.abrirPaleta} title="Procurar qualquer comando (Ctrl+K)">⌘ Comandos <kbd>Ctrl K</kbd></button>
        {papel === "mestre" && <button onClick={p.copiarConvite} title="Link para os amigos entrarem na mesa com a conta deles">Copiar convite</button>}
        <span className="controle-som">
          <button onClick={() => { const v = !pref.somLigado; pref.ligarSom(v); if (v) som.sinoSuaVez(); }}
            aria-pressed={pref.somLigado} title={pref.somLigado ? "Desligar som" : "Ligar som"}>{pref.somLigado ? "🔊" : "🔇"}</button>
          {pref.somLigado && <input type="range" min={0} max={1} step={0.05} value={pref.volume} aria-label="Volume"
            onChange={(e) => { const v = Number(e.target.value); pref.setVolume(v); som.configurar(true, v); }}
            onPointerUp={() => som.quicar(2)} />}
        </span>
        <span className="menu-ajustes">
          <button onClick={() => setAjustes((v) => !v)} aria-expanded={ajustes}>⚙ Ajustes</button>
          {ajustes && (
            <div className="ajustes-lista" onMouseLeave={() => setAjustes(false)}>
              <button onClick={pref.alternarAnimar}>{pref.animar ? "✓ Dados animados" : "Dados sem animação"}</button>
              <button onClick={pref.alternarTremer}
                title="A tela treme de leve num crítico ou numa explosão grande">{pref.tremer ? "✓ Tela treme no crítico" : "Tela parada no crítico"}</button>
              <button onClick={p.trocarVista}>{p.vista === "cima" ? "Vista: precisão" : "Vista: normal"}</button>
              <button onClick={pref.trocarTema}>{pref.tema === "noite" ? "Tema: Noite" : "Tema: Pergaminho"}</button>
              <button onClick={() => { setAjustes(false); p.abrirPrompts(); }}>✨ Prompts para IA</button>
              <label className="ajuste-volume">Efeitos
                <input type="range" min={0} max={1} step={0.05} value={pref.volume} aria-label="Volume dos efeitos"
                  onChange={(e) => { const v = Number(e.target.value); pref.setVolume(v); som.configurar(true, v); pref.setSomLigado(true); }}
                  onPointerUp={() => som.impacto()} />
              </label>
              <label className="ajuste-volume">Ambiente
                <input type="range" min={0} max={1} step={0.05} value={pref.volumeAmb} aria-label="Volume do som ambiente"
                  onChange={(e) => { const v = Number(e.target.value); pref.setVolumeAmb(v); som.configurarAmbiente(v); }} />
              </label>
            </div>
          )}
        </span>
        <button onClick={p.abrirMeusDados}>{papel === "mestre" ? "Meus dados" : "Meu lugar"}</button>
        {papel === "mestre" && !p.preparando && <button className={p.painelAberto ? "ligado" : ""} onClick={p.alternarPainel}>🧰 Ferramentas</button>}
      </div>
    </header>
  );
}
