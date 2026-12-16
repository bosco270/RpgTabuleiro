import { useState } from "react";
import { CampoBusca, NadaAchado, casaBusca } from "../Busca";
import type { Mesa } from "../../tipos";
import { Retrato } from "../Token";
import type { Chamar } from "./chamar";

export function AbaBestiario({ mesa, chamar }: { mesa: Mesa; chamar: Chamar }) {
  const [qtd, setQtd] = useState<Record<number, number>>({});
  const [busca, setBusca] = useState("");
  const todosModelos = mesa.modelos ?? [];
  const nomesTam = ["", "medio", "grande", "enorme", "imenso"];
  const modelos = todosModelos.filter((m) => casaBusca(busca, m.nome, m.classe, m.historia, nomesTam[m.tamanho ?? 1], `nivel ${m.level}`));
  return (
    <div className="aba form">
      <h3>Bestiário</h3>
      <p className="sutil">Salve um NPC como modelo (botão "Modelo" na aba Personagens) e invoque quantos quiser.</p>
      {todosModelos.length === 0 && <p className="sutil">Nenhum modelo ainda.</p>}
      {todosModelos.length > 0 && <CampoBusca valor={busca} aoMudar={setBusca} placeholder="Buscar monstro: nome, grande, morto-vivo…" total={todosModelos.length} achados={modelos.length} />}
      {busca && modelos.length === 0 && <NadaAchado busca={busca} />}
      <ul className="lista-itens">
        {modelos.map((m) => (
          <li key={m.id}>
            <Retrato p={m} cor={m.cor} tamanho={30} sufixo="b" />
            <div className="item-texto">
              <strong>{m.nome}</strong>
              <span className="sutil">{`nível ${m.level}${(m.tamanho ?? 1) > 1 ? ` · ${["", "", "Grande", "Enorme", "Imenso"][m.tamanho!]} ${m.tamanho}×${m.tamanho}` : ""} · ${m.dnd.vidaMax} HP · CA ${m.dnd2?.ca ?? m.dnd.ca} · FOR ${m.dnd.for} DES ${m.dnd.des} CON ${m.dnd.con} · ${m.calc.xpRecompensa} XP`}</span>
            </div>
            <div className="item-botoes">
              <input type="number" min={1} max={12} value={qtd[m.id] ?? 1} onChange={(e) => setQtd({ ...qtd, [m.id]: Number(e.target.value) })} aria-label="Quantos" />
              <button onClick={() => chamar("POST", `/modelos/${m.id}/invocar`, { quantidade: qtd[m.id] ?? 1 }, "Invocados")}>Invocar</button>
              <button onClick={() => confirm(`Apagar o modelo ${m.nome}?`) && chamar("DELETE", `/modelos/${m.id}`)}>Apagar</button>
            </div>
          </li>
        ))}
      </ul>

      <SecaoEncontros mesa={mesa} chamar={chamar} />
    </div>
  );
}

/** Encontros salvos: o mapa e os inimigos de uma luta pronta. Aparece no Bestiário e na seção Encontros. */
export function SecaoEncontros({ mesa, chamar, titulo = true }: { mesa: Mesa; chamar: Chamar; titulo?: boolean }) {
  const [nomeEncontro, setNomeEncontro] = useState("");
  const encontros = mesa.encontros ?? [];
  return (
    <section className="secao-encontros">
        {titulo && <h3>Encontros salvos</h3>}
        <p className="sutil">Guarda o mapa (tamanho, fundo, pedras, superfícies) e os inimigos que estão no tabuleiro agora. Carregar troca o mapa e os inimigos; os heróis ficam.</p>
        <div className="linha">
          <input value={nomeEncontro} onChange={(e) => setNomeEncontro(e.target.value)} placeholder="Emboscada na ponte" maxLength={60} aria-label="Nome do encontro" />
          <button className="botao principal" onClick={async () => { if (await chamar("POST", "/encontros", { nome: nomeEncontro }, "Encontro salvo")) setNomeEncontro(""); }}>Salvar o atual</button>
        </div>
        <ul className="lista-itens">
          {encontros.map((e) => (
            <li key={e.id}>
              <div className="item-texto"><strong>{e.nome}</strong><span className="sutil">{e.largura}×{e.altura} · {e.inimigos} inimigo{e.inimigos === 1 ? "" : "s"}</span></div>
              <div className="item-botoes">
                <button onClick={() => confirm(`Carregar "${e.nome}"? Os NPCs que estão no tabuleiro saem.`) && chamar("POST", `/encontros/${e.id}/carregar`, undefined, "Encontro carregado")}>Carregar</button>
                <button onClick={() => confirm(`Apagar "${e.nome}"?`) && chamar("DELETE", `/encontros/${e.id}`)}>Apagar</button>
              </div>
            </li>
          ))}
        </ul>
      {encontros.length === 0 && <p className="sutil">Nenhum encontro salvo ainda. Monte a luta no tabuleiro (mapa e inimigos) e clique em "Salvar o atual".</p>}
    </section>
  );
}

// ===================================================================== CENA E MESA
