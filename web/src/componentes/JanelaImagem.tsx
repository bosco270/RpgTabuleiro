import { useEffect, useState } from "react";
import type { Personagem } from "../tipos";
import { converter, converterPoses, promptBonequinho, promptPoses, type Conversao } from "../jogo/imagem";
import { MiniaturaSvg } from "./Miniatura";
import { CLASSES } from "./Token";

/**
 * Janela para trocar o bonequinho por uma imagem própria.
 * A conversão acontece aqui no navegador; o servidor só guarda o PNG pronto.
 */
export function JanelaImagem({ p, cor, aoEnviar, aoRemover, aoFechar }: {
  p: Personagem;
  cor: string;
  /** pose: sem = imagem principal (apaga as poses antigas); "golpe", "cast" ou "caido" = pose extra. */
  aoEnviar: (blob: Blob, pose?: "golpe" | "cast" | "caido") => Promise<boolean>;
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
  // "uma" = só o boneco parado; "poses" = uma imagem com parado, golpe, conjurando e caído lado a lado
  const [tipo, setTipo] = useState<"uma" | "poses">("uma");
  // poses separadas, na ordem parado/golpe/conjurando/caído (null = jogada fora)
  const [poses, setPoses] = useState<(Conversao | null)[] | null>(null);
  const [achou, setAchou] = useState(4);
  const classe = CLASSES.find((c) => c.id === p.classe)?.nome ?? p.classe;
  const dadosPrompt = { nome: p.nome, classe, historia: p.historia };
  const prompt = tipo === "poses" ? promptPoses(dadosPrompt) : promptBonequinho(dadosPrompt);

  // refaz a conversão quando muda o arquivo ou os ajustes
  useEffect(() => {
    if (!arquivo) return;
    let cancelado = false;
    setErro(null);
    const t = setTimeout(() => {
      if (tipo === "poses") {
        converterPoses(arquivo, tirarFundo, tolerancia)
          .then((r) => {
            if (cancelado) return;
            setAchou(r.achou);
            setResultado(r.idle);
            setPoses([r.idle, r.golpe, r.cast, r.caido]);
          })
          .catch((e) => { if (!cancelado) { setErro((e as Error).message); setResultado(null); setPoses(null); } });
        return;
      }
      setPoses(null);
      converter(arquivo, tirarFundo, tolerancia)
        .then((r) => { if (!cancelado) setResultado((antigo) => { if (antigo) URL.revokeObjectURL(antigo.url); return r; }); })
        .catch((e) => { if (!cancelado) { setErro((e as Error).message); setResultado(null); } });
    }, 120);
    return () => { cancelado = true; clearTimeout(t); };
  }, [arquivo, tirarFundo, tolerancia, tipo]);

  const trocar = (i: number, j: number) => setPoses((ps) => {
    if (!ps) return ps;
    const n = [...ps]; [n[i], n[j]] = [n[j], n[i]];
    return n;
  });
  const principal = tipo === "poses" ? poses?.[0] ?? null : resultado;

  const copiar = async () => {
    try { await navigator.clipboard.writeText(prompt); setCopiado(true); setTimeout(() => setCopiado(false), 1800); }
    catch { window.prompt("Copie o texto:", prompt); }
  };

  return (
    <div className="modal-fundo" role="dialog" aria-modal="true" aria-labelledby="img-titulo">
      <div className="modal modal-largo">
        <h2 id="img-titulo">Bonequinho de {p.nome}</h2>
        <div className="seletor-tipo-img" role="radiogroup" aria-label="Tipo de imagem">
          <button type="button" role="radio" aria-checked={tipo === "uma"} className={tipo === "uma" ? "ativo" : ""} onClick={() => setTipo("uma")}>Uma imagem</button>
          <button type="button" role="radio" aria-checked={tipo === "poses"} className={tipo === "poses" ? "ativo" : ""} onClick={() => setTipo("poses")}>Com poses (golpe, magia e caído)</button>
        </div>
        {tipo === "poses" && <p className="sutil">A IA desenha o personagem 4 vezes numa imagem só: parado, golpeando, conjurando e caído. Na hora do ataque ou da magia o boneco troca de pose, e a 0 de vida ele aparece caído.</p>}

        <section className="img-passos">
          <div>
            <h3>1. Gere a imagem numa IA</h3>
            <p className="sutil">Cole este texto no ChatGPT, Gemini, Copilot ou outra IA de imagem. Pode mudar a última linha à vontade.</p>
            <textarea readOnly value={prompt} rows={tipo === "poses" ? 10 : 8} onFocus={(e) => e.currentTarget.select()} />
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

        {tipo === "poses" && poses && (
          <section className="img-poses">
            {achou === 0 && <p className="aviso-form">Não achei 4 figuras separadas, então cortei em quatro partes iguais. Se ficou estranho, peça para a IA deixar mais espaço entre elas.</p>}
            {achou === 3 && <p className="sutil">Achei 3 figuras (o formato antigo, sem a pose caído). Sem ela, o boneco tomba de lado quando cai.</p>}
            {poses.map((ps, i) => (
              <figure key={i} className={ps ? "" : "jogada-fora"}>
                <figcaption>{["Parado", "Golpe", "Conjurando", "Caído"][i]}</figcaption>
                <div className="img-palco">
                  {ps ? <MiniaturaSvg classe={p.classe} cor={cor} tamanho={96} id={`jp${p.id}-${i}`} imagem={ps.url} /> : <span className="sutil">sem esta pose</span>}
                </div>
                <div className="img-pose-botoes">
                  <button type="button" className="botao mini" disabled={i === 0} onClick={() => trocar(i, i - 1)} aria-label="Trocar com a da esquerda">◀</button>
                  {i > 0 && (ps
                    ? <button type="button" className="botao mini" onClick={() => setPoses((x) => x && x.map((v, j) => (j === i ? null : v)))}>Tirar</button>
                    : null)}
                  <button type="button" className="botao mini" disabled={i === poses.length - 1} onClick={() => trocar(i, i + 1)} aria-label="Trocar com a da direita">▶</button>
                </div>
              </figure>
            ))}
          </section>
        )}

        <section className="img-previa">
          <div>
            <span className="sutil">Agora</span>
            <div className="img-palco"><MiniaturaSvg classe={p.classe} cor={cor} tamanho={110} id={`ja${p.id}`} imagem={p.imagem} /></div>
          </div>
          <div>
            <span className="sutil">Como vai ficar</span>
            <div className="img-palco">
              {principal ? <MiniaturaSvg classe={p.classe} cor={cor} tamanho={110} id={`jn${p.id}`} imagem={principal.url} />
                : <p className="sutil">Escolha uma imagem</p>}
            </div>
          </div>
        </section>

        <div className="form-botoes">
          <button className="botao principal" disabled={!principal || enviando} onClick={async () => {
            if (!principal) return;
            setEnviando(true);
            // a principal primeiro (ela apaga as poses antigas), depois as poses
            let ok = await aoEnviar(principal.blob);
            if (ok && tipo === "poses" && poses) {
              if (poses[1]) ok = await aoEnviar(poses[1].blob, "golpe");
              if (ok && poses[2]) ok = await aoEnviar(poses[2].blob, "cast");
              if (ok && poses[3]) ok = await aoEnviar(poses[3].blob, "caido");
            }
            setEnviando(false);
            if (ok) aoFechar();
          }}>{enviando ? "Enviando…" : tipo === "poses" ? "Usar estas poses" : "Usar esta imagem"}</button>
          <button className="botao" onClick={aoFechar}>Fechar</button>
          {p.imagem && <button className="botao perigo" onClick={async () => { if (await aoRemover()) aoFechar(); }}>Voltar ao bonequinho padrão</button>}
        </div>
      </div>
    </div>
  );
}
