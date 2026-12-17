import { CAMPOS_APARENCIA, sortearAparencia } from "../jogo/aparencia";

/**
 * Os campos de aparência (raça, cabelo, roupa...). Cada um sugere opções, mas aceita qualquer texto.
 * Usado no gerador de imagem por IA e na ficha do personagem.
 */
export function FichaAparencia({ valor, aoMudar, prefixo }: {
  valor: Record<string, string>; aoMudar: (v: Record<string, string>) => void;
  /** Único na página, para ligar cada campo à sua lista de sugestões. */
  prefixo: string;
}) {
  const mudar = (chave: string, texto: string) => {
    const novo = { ...valor, [chave]: texto };
    if (!texto) delete novo[chave];
    aoMudar(novo);
  };
  return (
    <div className="ficha-aparencia">
      <div className="ficha-aparencia-campos">
        {CAMPOS_APARENCIA.map((c) => (
          <label key={c.chave} className={c.chave === "detalhe" ? "largo" : undefined} title={c.dica}>
            {c.nome}
            {c.chave === "detalhe"
              ? <textarea rows={2} value={valor[c.chave] ?? ""} maxLength={c.max} placeholder={c.dica} onChange={(e) => mudar(c.chave, e.target.value)} />
              : <input list={`${prefixo}-${c.chave}`} value={valor[c.chave] ?? ""} maxLength={c.max} placeholder={c.dica ?? "escolha ou escreva"}
                  onChange={(e) => mudar(c.chave, e.target.value)} />}
            <datalist id={`${prefixo}-${c.chave}`}>{c.sugestoes.map((s) => <option key={s} value={s} />)}</datalist>
          </label>
        ))}
      </div>
      <div className="linha">
        <button type="button" className="botao" onClick={() => aoMudar(sortearAparencia(valor))} title="Sorteia só os campos vazios">🎲 Sortear o que está vazio</button>
        <button type="button" className="botao" onClick={() => aoMudar({})}>Limpar</button>
      </div>
    </div>
  );
}
