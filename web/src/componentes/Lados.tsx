// =============================================================
//  Lados do combate (Jogar → Combate). Mesmo lado = aliados;
//  lados diferentes brigam entre si. Heróis e Inimigos sempre
//  existem; o mestre cria outros ("Bandidos do Corvo", "Lobos")
//  e põe cada boneco no seu. NPC no lado Heróis luta com o grupo.
// =============================================================
import { useEffect, useState } from "react";
import type { Mesa } from "../tipos";
import { CORES_LADO, HEROIS, ladoDe, todosOsLados } from "../jogo/lados";

type Chamar = (metodo: string, caminho: string, corpo?: unknown, ok?: string) => Promise<boolean>;

/** Nome que salva ao sair do campo (ou Enter), sem mandar a cada letra. */
function NomeLado({ id, nome, chamar }: { id: string; nome: string; chamar: Chamar }) {
  const [v, setV] = useState(nome);
  useEffect(() => setV(nome), [nome]);
  const salvar = () => { if (v.trim() && v.trim() !== nome) chamar("PUT", `/lados/${id}`, { nome: v.trim() }); else setV(nome); };
  return <input value={v} onChange={(e) => setV(e.target.value)} onBlur={salvar} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
    maxLength={30} aria-label="Nome do lado" />;
}

export function SecaoLados({ mesa, chamar }: { mesa: Mesa; chamar: Chamar }) {
  const lados = todosOsLados(mesa);
  const extras = mesa.lados ?? [];
  const [novo, setNovo] = useState("");
  const noTabuleiro = mesa.personagens.filter((p) => p.x !== null && !p.invocadoPor);
  const criar = async () => {
    const nome = novo.trim();
    if (!nome) return;
    const usadas = new Set(extras.map((l) => l.cor));
    const cor = CORES_LADO.find((c) => !usadas.has(c)) ?? CORES_LADO[extras.length % CORES_LADO.length];
    if (await chamar("POST", "/lados", { nome, cor })) setNovo("");
  };

  return (
    <section className="secao-lados">
      <h3>🚩 Lados</h3>
      <p className="sutil">Mesmo lado = aliados; lados diferentes brigam entre si. Um NPC no lado Heróis luta com o grupo (você continua jogando
        por ele) e enxerga junto na névoa. O combate acaba quando só o lado dos Heróis fica de pé, ou quando ele cai inteiro.</p>
      <ul className="lista-lados">
        {lados.map((l) => (
          <li key={l.id}>
            {l.fixo ? (
              <><span className="pinta-lado" style={{ background: l.cor }} aria-hidden /><span className="nome-lado-fixo">{l.nome}</span></>
            ) : (
              <>
                <input type="color" value={l.cor} onChange={(e) => chamar("PUT", `/lados/${l.id}`, { cor: e.target.value })} aria-label={`Cor de ${l.nome}`} />
                <NomeLado id={l.id} nome={l.nome} chamar={chamar} />
                <button type="button" className="link" title="Apagar o lado (quem estava nele volta para o padrão)"
                  onClick={() => confirm(`Apagar o lado "${l.nome}"? Quem estava nele volta para Heróis ou Inimigos.`) && chamar("DELETE", `/lados/${l.id}`)}>🗑</button>
              </>
            )}
            {(() => { const n = noTabuleiro.filter((p) => ladoDe(p) === l.id).length;
              return <span className="sutil conta-lado" title={`${n} no tabuleiro`} aria-label={`${n} no tabuleiro`}>{n}</span>; })()}
          </li>
        ))}
      </ul>
      {extras.length < 6 && (
        <form className="linha" onSubmit={(e) => { e.preventDefault(); criar(); }}>
          <input value={novo} onChange={(e) => setNovo(e.target.value)} placeholder="Novo lado (ex.: Bandidos do Corvo)" maxLength={30} aria-label="Nome do novo lado" />
          <button className="botao" disabled={!novo.trim()}>Criar lado</button>
        </form>
      )}
      {noTabuleiro.length > 0 && (
        <details className="quem-em-qual-lado" open={extras.length > 0}>
          <summary>Quem luta com quem ({noTabuleiro.length})</summary>
          <ul>
            {noTabuleiro.map((p) => {
              const atual = ladoDe(p);
              const padrao = p.npc ? "inimigos" : HEROIS;
              return (
                <li key={p.id}>
                  <span className="pinta-lado" style={{ background: lados.find((l) => l.id === atual)?.cor }} aria-hidden />
                  <span className="nome-quem">{p.nome}{p.npc ? "" : " (herói)"}</span>
                  <select value={atual} onChange={(e) => chamar("PUT", `/personagens/${p.id}/lado`, { valor: e.target.value === padrao ? "" : e.target.value })}
                    aria-label={`Lado de ${p.nome}`}>
                    {lados.map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}
                  </select>
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </section>
  );
}
