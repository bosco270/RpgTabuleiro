import type { Mesa, Personagem } from "../tipos";
import { Retrato } from "./Token";

export function Iniciativa({ mesa, corAnel, aoSelecionar }: {
  mesa: Mesa; corAnel: (p: Personagem) => string; aoSelecionar: (p: Personagem) => void;
}) {
  const c = mesa.combate;
  if (!c?.ativo) return null;
  // começa pelo atual, para a fila ficar "quem joga agora → quem vem depois"
  const ordem = [...c.ordem.slice(c.indice), ...c.ordem.slice(0, c.indice)]
    .map((id) => mesa.personagens.find((p) => p.id === id))
    .filter((p): p is Personagem => !!p);

  return (
    <nav className="iniciativa" aria-label="Ordem de iniciativa">
      <span className="iniciativa-rodada">Rodada {c.rodada}</span>
      <ol>
        {ordem.map((p, i) => (
          <li key={p.id} className={`${i === 0 ? "agora" : ""} ${p.vidaAtual <= 0 ? "caido" : ""}`}>
            <button onClick={() => aoSelecionar(p)} title={`${p.nome} · iniciativa ${c.estados[String(p.id)]?.iniciativa ?? "?"}`}>
              <Retrato p={p} cor={corAnel(p)} tamanho={i === 0 ? 38 : 28} sufixo="i" />
              {i === 0 && <span>{p.nome}</span>}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
