import { useState } from "react";

/** A palavra que libera ações sem volta (apagar mesa). */
export const PALAVRA_CONFIRMAR = "confirmar";

/**
 * Janela para ação que não dá para desfazer: o botão só libera depois de digitar "confirmar".
 * Evita o clique por engano, que um "OK" comum não evita.
 */
export function ConfirmarDigitando({ titulo, texto, botao, aoConfirmar, aoFechar }: {
  titulo: string;
  texto: string;
  botao: string;
  aoConfirmar: () => Promise<void>;
  aoFechar: () => void;
}) {
  const [digitado, setDigitado] = useState("");
  const [fazendo, setFazendo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const liberado = digitado.trim().toLowerCase() === PALAVRA_CONFIRMAR;

  const confirmar = async () => {
    if (!liberado) return;
    setFazendo(true);
    setErro(null);
    try { await aoConfirmar(); } catch (e) { setErro((e as Error).message); setFazendo(false); }
  };

  return (
    <div className="modal-fundo" role="dialog" aria-modal="true" aria-labelledby="confirmar-titulo" onKeyDown={(e) => e.key === "Escape" && aoFechar()}>
      <form className="modal confirmar-digitando" onSubmit={(e) => { e.preventDefault(); confirmar(); }}>
        <h2 id="confirmar-titulo">{titulo}</h2>
        <p>{texto}</p>
        <label><span>Para confirmar, escreva <strong>{PALAVRA_CONFIRMAR}</strong></span>
          <input value={digitado} onChange={(e) => setDigitado(e.target.value)} autoFocus autoComplete="off" spellCheck={false} />
        </label>
        {erro && <p className="erro">{erro}</p>}
        <div className="form-botoes">
          <button type="button" className="botao" onClick={aoFechar}>Cancelar</button>
          <button className="botao perigo" disabled={!liberado || fazendo}>{fazendo ? "Apagando…" : botao}</button>
        </div>
      </form>
    </div>
  );
}
