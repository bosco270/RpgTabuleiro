import { useEffect, useState } from "react";
import type { Consumivel, Equipamento } from "../tipos";
import { chamar as chamarApi } from "../api";
import { converterItem, type Conversao } from "../jogo/imagem";
import { ICONE_ITEM } from "../jogo/itens";

type Chamar = (metodo: string, caminho: string, corpo?: unknown, ok?: string) => Promise<boolean>;

/** Emoji de quando o item não tem imagem. */
export function emojiDoItem(e?: Equipamento, c?: Consumivel): string {
  if (e) return ICONE_ITEM[e.tipo] ?? "✦";
  if (c) return c.efeito === "Livro" ? "📖" : c.efeito === "Pergaminho" ? "📜" : "🧪";
  return "✦";
}

/** O ícone de um item: a imagem dele, se tiver; senão o emoji do tipo. */
export function IconeItem({ e, c, tamanho = 28, emoji }: { e?: Equipamento; c?: Consumivel; tamanho?: number; emoji?: string }) {
  const img = e?.imagem ?? c?.imagem;
  if (img) return <img className="icone-item" src={img} alt="" width={tamanho} height={tamanho} loading="lazy" />;
  return <span className="icone-item-emoji" aria-hidden style={{ fontSize: tamanho * 0.7 }}>{emoji ?? emojiDoItem(e, c)}</span>;
}

/** Abre a janela de prompts já na aba do item. */
export function abrirPromptItem(tipo: "equipamento" | "consumivel", id: number) {
  window.dispatchEvent(new CustomEvent("abrirPrompts", { detail: { aba: "item", item: `${tipo}:${id}` } }));
}

/**
 * Imagem do item no editor do mestre: escolhe o arquivo, tira o fundo, mostra a prévia e envia.
 * Só para itens já salvos (precisa do id).
 */
export function EnviarImagemItem({ mesaId, tipo, item, chamar, aoMudar }: {
  mesaId: string; tipo: "equipamento" | "consumivel" | "skill"; item: { id: number; nome: string; imagem?: string | null }; chamar: Chamar; aoMudar: (url: string | null) => void;
}) {
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [tirarFundo, setTirarFundo] = useState(true);
  const [previa, setPrevia] = useState<Conversao | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!arquivo) return;
    let cancelado = false;
    setErro(null);
    converterItem(arquivo, tirarFundo)
      .then((r) => { if (!cancelado) setPrevia((a) => { if (a) URL.revokeObjectURL(a.url); return r; }); })
      .catch((e) => { if (!cancelado) { setErro((e as Error).message); setPrevia(null); } });
    return () => { cancelado = true; };
  }, [arquivo, tirarFundo]);

  const coisa = tipo === "skill" ? "a skill" : "o item";
  if (!item.id) return <p className="sutil">Salve {coisa} primeiro para pôr uma imagem.</p>;

  const enviar = async () => {
    if (!previa) return;
    setEnviando(true);
    const fd = new FormData();
    fd.append("imagem", new File([previa.blob], "item.png", { type: "image/png" }));
    try {
      const r = await chamarApi<{ url: string }>(mesaId, "POST", `/itens/${tipo}/${item.id}/imagem`, fd);
      aoMudar(r.url);
      setArquivo(null); setPrevia(null);
    } catch { /* o aviso já aparece */ }
    setEnviando(false);
  };

  return (
    <fieldset className="imagem-item">
      <legend>{tipo === "skill" ? "Ícone da skill" : "Imagem do item"} <span className="sutil">(opcional)</span></legend>
      <div className="imagem-item-corpo">
        <div className="imagem-item-quadro">
          {previa ? <img src={previa.url} alt="Prévia" /> : item.imagem ? <img src={item.imagem} alt={item.nome} /> : <span className="sutil">Sem imagem</span>}
        </div>
        <div className="imagem-item-acoes">
          <label className="upload">
            {arquivo ? arquivo.name : item.imagem ? "Trocar imagem" : "Escolher imagem"}
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(ev) => setArquivo(ev.target.files?.[0] ?? null)} />
          </label>
          {arquivo && (
            <label className="check"><input type="checkbox" checked={tirarFundo} onChange={(ev) => setTirarFundo(ev.target.checked)} disabled={previa?.tinhaTransparencia} />
              {previa?.tinhaTransparencia ? "A imagem já tem fundo transparente" : "Tirar o fundo"}</label>
          )}
          {erro && <p className="erro-form">{erro}</p>}
          <div className="linha">
            {previa && <button type="button" className="botao principal" disabled={enviando} onClick={enviar}>{enviando ? "Enviando…" : "Usar esta imagem"}</button>}
            {item.imagem && !previa && (
              <button type="button" className="botao" onClick={async () => { if (await chamar("DELETE", `/itens/${tipo}/${item.id}/imagem`, undefined, "Imagem tirada")) aoMudar(null); }}>Tirar imagem</button>
            )}
            {tipo !== "skill" && <button type="button" className="link" onClick={() => abrirPromptItem(tipo, item.id)}>✨ Prompt para gerar</button>}
          </div>
        </div>
      </div>
    </fieldset>
  );
}
