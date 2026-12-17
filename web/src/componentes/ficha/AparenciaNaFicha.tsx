import { useState } from "react";
import type { Personagem } from "../../tipos";
import { CAMPOS_APARENCIA } from "../../jogo/aparencia";
import { FichaAparencia } from "../FichaAparencia";

type Chamar = (metodo: string, caminho: string, corpo?: unknown, ok?: string) => Promise<boolean>;

/** O bloco "Aparência" da ficha: o resumo para todos e, para quem controla o personagem, o botão de editar. */
export function AparenciaNaFicha({ p, podeMexer, chamar }: { p: Personagem; podeMexer: boolean; chamar: Chamar }) {
  const [editando, setEditando] = useState<Record<string, string> | null>(null);
  const a = p.aparencia ?? {};
  const preenchidos = CAMPOS_APARENCIA.filter((c) => a[c.chave]);
  if (!preenchidos.length && !podeMexer) return null;

  return (
    <div className="ficha-bloco">
      <h3>Aparência {podeMexer && !editando && <button className="link" onClick={() => setEditando({ ...a })}>editar</button>}</h3>
      {editando ? (
        <>
          <FichaAparencia valor={editando} aoMudar={setEditando} prefixo={`ap-ficha-${p.id}`} />
          <div className="linha">
            <button className="botao principal" onClick={async () => {
              if (await chamar("PUT", `/personagens/${p.id}/aparencia`, editando, "Aparência salva")) setEditando(null);
            }}>Salvar</button>
            <button className="botao" onClick={() => setEditando(null)}>Cancelar</button>
          </div>
        </>
      ) : preenchidos.length ? (
        <dl className="ficha-aparencia-resumo">
          {preenchidos.map((c) => <div key={c.chave}><dt>{c.nome}</dt><dd>{a[c.chave]}</dd></div>)}
        </dl>
      ) : (
        <p className="sutil">Ainda sem aparência. Ela ajuda a narrar e deixa o texto para gerar a imagem bem mais certeiro.</p>
      )}
    </div>
  );
}
