import { useEffect, useState } from "react";
import type { Personagem } from "../tipos";
import { converter, promptBonequinho, type Conversao } from "../jogo/imagem";
import { MiniaturaSvg } from "./Miniatura";
import { CLASSES } from "./Token";

/**
 * Janela para trocar o bonequinho por uma imagem própria.
 * A conversão acontece aqui no navegador; o servidor só guarda o PNG pronto.
 */
export function JanelaImagem({ p, cor, aoEnviar, aoRemover, aoFechar }: {
  p: Personagem;
  cor: string;
  aoEnviar: (blob: Blob) => Promise<boolean>;
  aoRemover: () => Promise<boolean>;
  aoFechar: () => void;
}) {
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [tirarFundo, setTirarFundo] = useState(true);
  const [tolerancia, setTolerancia] = useState(32);
  const [resultado, setResultado] = useState<Conversao | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const classe = CLASSES.find((c) => c.id === p.classe)?.nome ?? p.classe;
  const prompt = promptBonequinho({ nome: p.nome, classe, historia: p.historia });

  // refaz a conversão quando muda o arquivo ou os ajustes
  useEffect(() => {
    if (!arquivo) return;
    let cancelado = false;
    setErro(null);
    const t = setTimeout(() => {
      converter(arquivo, tirarFundo, tolerancia)
        .then((r) => { if (!cancelado) setResultado((antigo) => { if (antigo) URL.revokeObjectURL(antigo.url); return r; }); })
        .catch((e) => { if (!cancelado) { setErro((e as Error).message); setResultado(null); } });
    }, 120);
    return () => { cancelado = true; clearTimeout(t); };
  }, [arquivo, tirarFundo, tolerancia]);

  const copiar = async () => {
    try { await navigator.clipboard.writeText(prompt); setCopiado(true); setTimeout(() => setCopiado(false), 1800); }
    catch { window.prompt("Copie o texto:", prompt); }
  };

  return (
    <div className="modal-fundo" role="dialog" aria-modal="true" aria-labelledby="img-titulo">
      <div className="modal modal-largo">
        <h2 id="img-titulo">Bonequinho de {p.nome}</h2>

        <section className="img-passos">
          <div>
            <h3>1. Gere a imagem numa IA</h3>
            <p className="sutil">Cole este texto no ChatGPT, Gemini, Copilot ou outra IA de imagem. Pode mudar a última linha à vontade.</p>
            <textarea readOnly value={prompt} rows={8} onFocus={(e) => e.currentTarget.select()} />
            <button type="button" className="botao" onClick={copiar}>{copiado ? "Copiado!" : "Copiar texto"}</button>
          </div>

          <div>
            <h3>2. Envie a imagem</h3>
            <label className="upload">
              {arquivo ? arquivo.name : "Escolher imagem (PNG, JPG ou WEBP)"}
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} />
            </label>
            {arquivo && (
              <div className="img-ajustes">
                <label className="check">
                  <input type="checkbox" checked={tirarFundo} onChange={(e) => setTirarFundo(e.target.checked)} disabled={resultado?.tinhaTransparencia} />
                  {resultado?.tinhaTransparencia ? "A imagem já tem fundo transparente" : "Tirar o fundo"}
                  {resultado && !resultado.tinhaTransparencia && tirarFundo && <span className="amostra" style={{ background: resultado.fundo }} title={`Fundo detectado: ${resultado.fundo}`} />}
                </label>
                {tirarFundo && !resultado?.tinhaTransparencia && (
                  <label>Tolerância {tolerancia}
                    <input type="range" min={5} max={70} value={tolerancia} onChange={(e) => setTolerancia(Number(e.target.value))} />
                  </label>
                )}
                <p className="sutil">Se sobrar borda do fundo, aumente a tolerância. Se sumir pedaço do personagem, diminua.</p>
              </div>
            )}
            {erro && <p className="erro-form">{erro}</p>}
          </div>
        </section>

        <section className="img-previa">
          <div>
            <span className="sutil">Agora</span>
            <div className="img-palco"><MiniaturaSvg classe={p.classe} cor={cor} tamanho={110} id={`ja${p.id}`} imagem={p.imagem} /></div>
          </div>
          <div>
            <span className="sutil">Como vai ficar</span>
            <div className="img-palco">
              {resultado ? <MiniaturaSvg classe={p.classe} cor={cor} tamanho={110} id={`jn${p.id}`} imagem={resultado.url} />
                : <p className="sutil">Escolha uma imagem</p>}
            </div>
          </div>
        </section>

        <div className="form-botoes">
          <button className="botao principal" disabled={!resultado || enviando} onClick={async () => {
            if (!resultado) return;
            setEnviando(true);
            const ok = await aoEnviar(resultado.blob);
            setEnviando(false);
            if (ok) aoFechar();
          }}>{enviando ? "Enviando…" : "Usar esta imagem"}</button>
          <button className="botao" onClick={aoFechar}>Fechar</button>
          {p.imagem && <button className="botao perigo" onClick={async () => { if (await aoRemover()) aoFechar(); }}>Voltar ao bonequinho padrão</button>}
        </div>
      </div>
    </div>
  );
}
