import { useState } from "react";
import type { Mesa, Papel } from "../tipos";
import { Dado, SKINS } from "./Dados";
import { MiniaturaSvg } from "./Miniatura";

export const CORES_JOGADOR = ["#3fa34d", "#2e86de", "#e67e22", "#9b59b6", "#e84393", "#f1c40f", "#16a085", "#ecf0f1"];

/** Janela para entrar na mesa, escolher cor, dados e personagem. */
export function Entrar({ mesa, papel, jogadorId, aoEntrar, aoAtualizar, aoAssumir, aoSoltar, aoCriar, aoFechar }: {
  mesa: Mesa;
  papel: Papel;
  jogadorId: number | null;
  aoEntrar: (nome: string, cor: string, skin: string) => Promise<void>;
  aoAtualizar: (dados: { nome?: string; cor?: string; skin?: string }) => Promise<void>;
  aoAssumir: (pid: number) => Promise<void>;
  aoSoltar: (pid: number) => Promise<void>;
  /** Abre a criação do próprio herói (quando o mestre deixa). */
  aoCriar?: () => void;
  aoFechar?: () => void;
}) {
  const eu = mesa.jogadores.find((j) => j.id === jogadorId);
  const [nome, setNome] = useState(eu?.nome ?? "");
  const [cor, setCor] = useState(eu?.cor ?? CORES_JOGADOR[mesa.jogadores.length % CORES_JOGADOR.length]);
  const [skin, setSkin] = useState(eu?.skin ?? (papel === "mestre" ? mesa.skinMestre : "esmeralda"));
  const entrou = papel === "jogador";
  const livres = mesa.personagens.filter((p) => !p.npc && (p.jogadorId === null || p.jogadorId === jogadorId));
  const podeCriar = !!aoCriar && !!mesa.jogadoresCriam && mesa.personagens.filter((p) => p.criadoPor === jogadorId).length < 2;

  return (
    <div className="modal-fundo" role="dialog" aria-modal="true" aria-labelledby="entrar-titulo">
      <div className="modal">
        <h2 id="entrar-titulo">{papel === "mestre" ? "Seus dados de mestre" : entrou ? "Seu lugar à mesa" : `Sentar à mesa "${mesa.nome}"`}</h2>

        {papel !== "mestre" && (
          <>
            <label>Seu nome<input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={30} autoFocus placeholder="Como os amigos te chamam" /></label>
            <fieldset className="cores">
              <legend>Sua cor no tabuleiro</legend>
              {CORES_JOGADOR.map((c) => (
                <button type="button" key={c} className={cor === c ? "ativo" : ""} style={{ background: c }} onClick={() => setCor(c)} aria-label={`Cor ${c}`} />
              ))}
            </fieldset>
          </>
        )}

        <fieldset className="skins">
          <legend>Seus dados</legend>
          {SKINS.map((s) => (
            <button type="button" key={s.id} className={skin === s.id ? "ativo" : ""} onClick={() => setSkin(s.id)} title={s.nome}>
              <Dado faces={20} valor={20} skin={s} tamanho={44} />
              <span>{s.nome}</span>
            </button>
          ))}
        </fieldset>

        {entrou && (
          <fieldset className="escolher-personagem">
            <legend>Seu personagem</legend>
            {podeCriar && (
              <button type="button" className="criar-novo" onClick={aoCriar}>
                <span className="criar-mais" aria-hidden>+</span>
                <span><strong>Criar meu personagem</strong><em>Nome, aparência, estilo de jogo e atributos</em></span>
              </button>
            )}
            {livres.length === 0 && !podeCriar && <p className="sutil">Nenhum personagem livre. Peça ao mestre para criar um.</p>}
            <p className="sutil">Depois de escolher, dá para trocar o bonequinho por uma imagem sua no botão "Trocar imagem" da ficha. O "📖 Guia" do topo explica tudo.</p>
            {livres.map((p) => {
              const meu = p.jogadorId === jogadorId;
              return (
                <button type="button" key={p.id} className={meu ? "ativo" : ""} onClick={() => (meu ? aoSoltar(p.id) : aoAssumir(p.id))}>
                  <MiniaturaSvg classe={p.classe} cor={cor} tamanho={44} id={`e${p.id}`} />
                  <span><strong>{p.nome}</strong><em>{p.historia}</em></span>
                  <span className="sutil">{meu ? "Seu · clique para largar" : "Jogar com este"}</span>
                </button>
              );
            })}
          </fieldset>
        )}

        <div className="form-botoes">
          {papel === "visitante" ? (
            <button className="botao principal" disabled={!nome.trim()} onClick={() => aoEntrar(nome.trim(), cor, skin)}>Sentar à mesa</button>
          ) : (
            <button className="botao principal" onClick={async () => { await aoAtualizar(papel === "mestre" ? { skin } : { nome, cor, skin }); aoFechar?.(); }}>Salvar</button>
          )}
          {aoFechar && <button className="botao" onClick={aoFechar}>{papel === "visitante" ? "Só assistir" : "Fechar"}</button>}
        </div>
      </div>
    </div>
  );
}
