import { useState } from "react";

/**
 * Barrinha fechada com um texto pronto para gerar a imagem numa IA.
 * O mestre descreve o cenário, copia o texto e depois envia a imagem pela ferramenta.
 */
export function PromptMapa({ titulo, gerar, exemplo, rotulo = "Como é o lugar" }: { titulo: string; gerar: (cena: string) => string; exemplo: string; rotulo?: string }) {
  const [cena, setCena] = useState("");
  const [copiado, setCopiado] = useState(false);
  const texto = gerar(cena);
  const copiar = async () => {
    try { await navigator.clipboard.writeText(texto); setCopiado(true); setTimeout(() => setCopiado(false), 1800); }
    catch { window.prompt("Copie o texto:", texto); }
  };
  return (
    <details className="prompt-mapa">
      <summary>✨ {titulo}</summary>
      <div className="prompt-mapa-corpo">
        <p className="sutil">Descreva o cenário, copie o texto e cole numa IA de imagem (ChatGPT, Gemini, Copilot...). Depois envie a imagem aqui.</p>
        <label>{rotulo}
          <textarea rows={2} value={cena} onChange={(e) => setCena(e.target.value)} placeholder={exemplo} maxLength={600} />
        </label>
        <textarea readOnly rows={8} value={texto} aria-label="Texto para a IA" onFocus={(e) => e.currentTarget.select()} />
        <button type="button" className="botao" onClick={copiar}>{copiado ? "Copiado!" : "Copiar texto"}</button>
      </div>
    </details>
  );
}
