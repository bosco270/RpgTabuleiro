import { useState } from "react";
import { AparenciaNaFicha } from "./AparenciaNaFicha";
import type { Ficha } from "./tipos";

/** Personalidade e origem, como na ficha do 5e. As chaves são as do servidor (Aparencia.CamposDetalhes). */
const CAMPOS: { chave: string; nome: string; max: number; dica: string; linhas?: number }[] = [
  { chave: "antecedente", nome: "Antecedente", max: 60, dica: "soldado, nobre, criminoso, sábio, artesão, eremita..." },
  { chave: "idiomas", nome: "Idiomas", max: 120, dica: "comum, élfico, anão..." },
  { chave: "tracos", nome: "Traços de personalidade", max: 300, dica: "Como age no dia a dia: fala demais, coleciona pedrinhas, nunca recusa um desafio...", linhas: 2 },
  { chave: "ideal", nome: "Ideal", max: 200, dica: "No que acredita: liberdade, honra, conhecimento, a família..." },
  { chave: "vinculo", nome: "Vínculo", max: 200, dica: "A quem ou ao que é ligado: a vila natal, um mentor, uma dívida..." },
  { chave: "defeito", nome: "Defeito", max: 200, dica: "O ponto fraco: orgulho, medo do escuro, não resiste a ouro..." },
];

/** A aba com os detalhes: aparência, personalidade, origem, história e anotações. */
export function AbaPersonagem({ p, mestre, podeMexer, chamar }: Ficha) {
  const [editando, setEditando] = useState<{ detalhes: Record<string, string>; anotacoes: string } | null>(null);
  const d = p.detalhes ?? {};
  const preenchidos = CAMPOS.filter((c) => d[c.chave]);
  const veAnotacoes = p.anotacoes != null; // o servidor só manda para o dono e o mestre

  return (
    <div className="ficha-aba-personagem">
      <AparenciaNaFicha p={p} podeMexer={podeMexer} chamar={chamar} />

      <div className="ficha-bloco">
        <h3>Personalidade e origem {podeMexer && !editando && <button className="link" onClick={() => setEditando({ detalhes: { ...d }, anotacoes: p.anotacoes ?? "" })}>editar</button>}</h3>
        {editando ? (
          <>
            <div className="ficha-aparencia-campos">
              {CAMPOS.map((c) => (
                <label key={c.chave} className={c.linhas ? "largo" : undefined}>
                  {c.nome}
                  {c.linhas
                    ? <textarea rows={c.linhas} maxLength={c.max} placeholder={c.dica} value={editando.detalhes[c.chave] ?? ""}
                        onChange={(e) => setEditando({ ...editando, detalhes: { ...editando.detalhes, [c.chave]: e.target.value } })} />
                    : <input maxLength={c.max} placeholder={c.dica} value={editando.detalhes[c.chave] ?? ""}
                        onChange={(e) => setEditando({ ...editando, detalhes: { ...editando.detalhes, [c.chave]: e.target.value } })} />}
                </label>
              ))}
              {veAnotacoes && (
                <label className="largo">
                  Anotações <small className="sutil">(só o dono e o mestre veem)</small>
                  <textarea rows={4} maxLength={2000} placeholder="Objetivos, segredos, contatos, dívidas..." value={editando.anotacoes}
                    onChange={(e) => setEditando({ ...editando, anotacoes: e.target.value })} />
                </label>
              )}
            </div>
            <div className="linha">
              <button className="botao principal" onClick={async () => {
                if (await chamar("PUT", `/personagens/${p.id}/detalhes`, editando, "Ficha salva")) setEditando(null);
              }}>Salvar</button>
              <button className="botao" onClick={() => setEditando(null)}>Cancelar</button>
            </div>
          </>
        ) : preenchidos.length ? (
          <dl className="ficha-detalhes">
            {preenchidos.map((c) => <div key={c.chave} className={c.linhas ? "largo" : undefined}><dt>{c.nome}</dt><dd>{d[c.chave]}</dd></div>)}
          </dl>
        ) : (
          <p className="sutil">{podeMexer ? "Quem é esse personagem por dentro? Antecedente, ideal, vínculo e defeito dão ganchos para o mestre e ajudam a interpretar." : "Ainda não preenchida."}</p>
        )}
      </div>

      {p.historia && (
        <div className="ficha-bloco">
          <h3>História</h3>
          <p className="ficha-historia">{p.historia}</p>
        </div>
      )}

      {veAnotacoes && !editando && p.anotacoes && (
        <div className="ficha-bloco ficha-anotacoes">
          <h3>Anotações <small className="sutil">· só o dono e o mestre veem</small></h3>
          <p className="ficha-historia">{p.anotacoes}</p>
        </div>
      )}
    </div>
  );
}
