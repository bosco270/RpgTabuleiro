import { useEffect, useMemo, useRef, useState } from "react";

export type Comando = {
  id: string;
  nome: string;
  /** Agrupa na lista: "Sua vez", "Mesa", "Preparar"... */
  grupo: string;
  /** Tecla que faz o mesmo, para ensinar o atalho. */
  atalho?: string;
  /** Palavras extras que também acham o comando. */
  busca?: string;
  /** Não dá para usar agora (aparece apagado, com o motivo). */
  indisponivel?: string;
  rodar: () => void;
};

/** Sem acento e minúsculo, para "pocao" achar "Poção". */
const normal = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * Paleta de comandos (Ctrl+K): digite o que quer fazer e aperte Enter.
 * Cada palavra digitada precisa aparecer no nome, no grupo ou nas palavras extras.
 */
export function PaletaComandos({ comandos, aoFechar }: { comandos: Comando[]; aoFechar: () => void }) {
  const [busca, setBusca] = useState("");
  const [sel, setSel] = useState(0);
  const lista = useRef<HTMLUListElement>(null);

  const achados = useMemo(() => {
    const palavras = normal(busca).split(/\s+/).filter(Boolean);
    if (palavras.length === 0) return comandos;
    return comandos
      .map((c) => {
        const nome = normal(c.nome), resto = normal(`${c.grupo} ${c.busca ?? ""}`);
        if (!palavras.every((p) => nome.includes(p) || resto.includes(p))) return null;
        // quem começa com o que foi digitado vem primeiro
        const peso = (nome.startsWith(palavras[0]) ? 0 : nome.includes(palavras[0]) ? 1 : 2) + (c.indisponivel ? 3 : 0);
        return { c, peso };
      })
      .filter((x): x is { c: Comando; peso: number } => !!x)
      .sort((a, b) => a.peso - b.peso)
      .map((x) => x.c);
  }, [busca, comandos]);

  useEffect(() => { setSel(0); }, [busca]);
  useEffect(() => {
    lista.current?.querySelector<HTMLElement>(`[data-i="${sel}"]`)?.scrollIntoView({ block: "nearest" });
  }, [sel]);

  const rodar = (c: Comando | undefined) => {
    if (!c || c.indisponivel) return;
    aoFechar();
    c.rodar();
  };

  // agrupa mantendo a ordem dos achados
  const grupos: { nome: string; itens: { c: Comando; i: number }[] }[] = [];
  achados.forEach((c, i) => {
    const g = grupos.find((x) => x.nome === c.grupo) ?? (grupos.push({ nome: c.grupo, itens: [] }), grupos[grupos.length - 1]);
    g.itens.push({ c, i });
  });

  return (
    <div className="paleta-fundo" onMouseDown={aoFechar}>
      <div className="paleta" role="dialog" aria-modal="true" aria-label="Paleta de comandos" onMouseDown={(e) => e.stopPropagation()}>
        <div className="paleta-busca">
          <span aria-hidden>⌘</span>
          <input autoFocus value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="O que você quer fazer? (ex.: iniciar combate, ficha lyra, skills)"
            role="combobox" aria-expanded="true" aria-controls="paleta-lista" aria-activedescendant={achados[sel] ? `cmd-${achados[sel].id}` : undefined}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(achados.length - 1, s + 1)); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
              else if (e.key === "Enter") { e.preventDefault(); rodar(achados[sel]); }
              else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); aoFechar(); }
            }} />
          <kbd>Esc</kbd>
        </div>
        <ul className="paleta-lista" id="paleta-lista" role="listbox" ref={lista}>
          {achados.length === 0 && <li className="paleta-vazio">Nada com "{busca}". Tente outra palavra.</li>}
          {grupos.map((g) => (
            <li key={g.nome} role="presentation">
              <div className="paleta-grupo">{g.nome}</div>
              <ul role="presentation">
                {g.itens.map(({ c, i }) => (
                  <li key={c.id} id={`cmd-${c.id}`} data-i={i} role="option" aria-selected={i === sel} aria-disabled={!!c.indisponivel}
                    className={`paleta-item ${i === sel ? "sel" : ""} ${c.indisponivel ? "off" : ""}`}
                    onMouseMove={() => setSel(i)} onClick={() => rodar(c)}>
                    <span className="paleta-nome">{c.nome}</span>
                    {c.indisponivel && <span className="paleta-motivo">{c.indisponivel}</span>}
                    {c.atalho && <kbd>{c.atalho}</kbd>}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
        <div className="paleta-rodape"><span><kbd>↑</kbd><kbd>↓</kbd> escolher</span><span><kbd>Enter</kbd> fazer</span><span><kbd>Ctrl</kbd>+<kbd>K</kbd> abrir de qualquer lugar</span></div>
      </div>
    </div>
  );
}
