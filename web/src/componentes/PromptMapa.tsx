import { useState } from "react";
import type { Mesa } from "../tipos";
import { promptJornada, promptTabuleiro } from "../jogo/promptsMapa";

/**
 * Texto pronto para gerar a imagem de um mapa numa IA. O mestre descreve o cenário,
 * copia o texto e depois envia a imagem pela ferramenta (Jornada ou fundo do tabuleiro).
 */
export function PromptMapa({ gerar, exemplo, rotulo = "Como é o lugar" }: { gerar: (cena: string) => string; exemplo: string; rotulo?: string }) {
  const [cena, setCena] = useState("");
  const [copiado, setCopiado] = useState(false);
  const texto = gerar(cena);
  const copiar = async () => {
    try { await navigator.clipboard.writeText(texto); setCopiado(true); setTimeout(() => setCopiado(false), 1800); }
    catch { window.prompt("Copie o texto:", texto); }
  };
  return (
    <div className="prompt-mapa-corpo">
      <label>{rotulo}
        <textarea rows={2} value={cena} onChange={(e) => setCena(e.target.value)} placeholder={exemplo} maxLength={600} />
      </label>
      <textarea readOnly rows={9} value={texto} aria-label="Texto para a IA" onFocus={(e) => e.currentTarget.select()} />
      <button type="button" className="botao" onClick={copiar}>{copiado ? "Copiado!" : "Copiar texto"}</button>
    </div>
  );
}

/** Janela aberta pelos Ajustes: escolhe o tipo de mapa e mostra o texto. */
export function JanelaPromptMapa({ mesa, aoFechar }: { mesa: Mesa; aoFechar: () => void }) {
  const j = mesa.jornada;
  const dentro = (j.caminho ?? []).length > 0;
  const [tipo, setTipo] = useState<"jornada" | "tabuleiro">("jornada");
  return (
    <div className="modal-fundo" role="dialog" aria-modal="true" aria-labelledby="prompt-mapa-titulo" onClick={aoFechar}
      onKeyDown={(e) => { if (e.key === "Escape") aoFechar(); }}>
      <div className="modal modal-largo" onClick={(e) => e.stopPropagation()}>
        <h2 id="prompt-mapa-titulo">✨ Prompt para gerar um mapa</h2>
        <p className="sutil">Descreva o lugar, copie o texto e cole numa IA de imagem (ChatGPT, Gemini, Copilot...). Depois envie a imagem
          em {tipo === "jornada" ? "🗺️ Jornada → Enviar mapa" : "Preparar → Mapa → Enviar imagem própria"}.</p>
        <div className="seletor-tipo-img" role="radiogroup" aria-label="Que mapa">
          <button type="button" role="radio" aria-checked={tipo === "jornada"} className={tipo === "jornada" ? "ativo" : ""} onClick={() => setTipo("jornada")}>
            {dentro ? `Jornada: ${j.nome}` : "Jornada: mapa do mundo"}</button>
          <button type="button" role="radio" aria-checked={tipo === "tabuleiro"} className={tipo === "tabuleiro" ? "ativo" : ""} onClick={() => setTipo("tabuleiro")}>
            Fundo do tabuleiro ({mesa.mapa.largura}×{mesa.mapa.altura})</button>
        </div>
        {tipo === "jornada" ? (
          <PromptMapa key="j" gerar={(c) => promptJornada(dentro ? j.nome : null, c)} rotulo={dentro ? `Como é ${j.nome}` : "Como é o mundo"}
            exemplo={dentro ? "Cidade portuária com muralhas, um castelo no morro, mercado no centro e docas ao sul" : "Um continente com deserto a oeste, montanhas geladas ao norte, um vulcão a leste e ilhas flutuantes"} />
        ) : (
          <PromptMapa key="t" gerar={(c) => promptTabuleiro(mesa.mapa.largura, mesa.mapa.altura, c)}
            exemplo="Taverna de madeira com balcão, mesas redondas, lareira acesa e uma escada no canto" />
        )}
        <div className="linha"><button className="botao" onClick={aoFechar} autoFocus>Fechar</button></div>
      </div>
    </div>
  );
}
