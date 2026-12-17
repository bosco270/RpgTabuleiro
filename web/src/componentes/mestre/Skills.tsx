import { IconeSkill } from "../BarraAcoes";
import { useState } from "react";
import type { Mesa, Skill } from "../../tipos";
import { CampoBusca, NadaAchado, casaBusca } from "../Busca";
import { custoDnd, descreverDnd, nivelDoGrupo, propostasDeSkill, skillsDoSistema } from "../../jogo/dnd";
import { resumoEquilibrio } from "../../jogo/equilibrioDicas";
import { ChipEquilibrio } from "./AjudaEquilibrio";
import { type Chamar } from "./chamar";
import { novaSkill, FormSkill } from "./FormSkill";

/** Algumas das skills de exemplo do D&D: se faltar alguma, a seção oferece trazer. */
export const FALTAM_EXEMPLOS = ["Bola de Fogo", "Mísseis Mágicos", "Curar Ferimentos", "Golpe Poderoso", "Fuga Ágil", "Ímpeto"];

export function AbaSkills({ mesa, chamar }: { mesa: Mesa; chamar: Chamar }) {
  const [editando, setEditando] = useState<Skill | null>(null);
  const [busca, setBusca] = useState("");
  if (editando) return <FormSkill inicial={editando} chamar={chamar} aoFechar={() => setEditando(null)} lim={mesa.limites} efeitos={mesa.efeitos} modelos={mesa.modelos ?? []} mesaId={mesa.id} mesa={mesa} />;
  const lista = skillsDoSistema(mesa);
  // procura no nome, na história, no que ela faz (dano, cura, área, condição...) e em quem tem
  const quemTem = (s: Skill) => mesa.personagens.filter((p) => p.skillIds.includes(s.id)).map((p) => p.nome).join(" ");
  const achadas = lista.filter((s) => casaBusca(busca, s.nome, s.historia, s.categoria, s.condicao, s.superficie, descreverDnd(s), custoDnd(s, true), quemTem(s)));
  const propostas = propostasDeSkill(mesa);
  return (
    <div className="aba">
      {!FALTAM_EXEMPLOS.every((n) => lista.some((x) => x.nome === n)) && (
        <p className="sutil">
          Quer um ponto de partida? <button className="botao mini" onClick={() => chamar("POST", "/skills/exemplos", undefined, "Skills de exemplo na mesa")}>Trazer as skills de exemplo</button>
          {" "}Bola de Fogo, Mísseis Mágicos, Curar Ferimentos, golpes de guerreiro e golpes de monstro. Elas chegam sem dono; edite à vontade.
        </p>
      )}
      {propostas.length > 0 && (
        <section className="propostas">
          <h3>💡 Propostas dos jogadores <span className="sutil">{propostas.length}</span></h3>
          <ul className="lista-itens">
            {propostas.map((s) => <PropostaSkill key={s.id} s={s} mesa={mesa} chamar={chamar} aoAjustar={() => setEditando(s)} />)}
          </ul>
        </section>
      )}
      <button className="botao principal" onClick={() => setEditando(novaSkill())}>Novo ataque ou magia</button>
      {lista.length === 0 && <p className="sutil">Nenhuma skill ainda. Crie do zero ou traga as de exemplo; ao criar, a tela compara o dano com o que costuma funcionar no 5e para o nível.</p>}
      {lista.length > 0 && <CampoBusca valor={busca} aoMudar={setBusca} placeholder="Buscar: nome, fogo, cura, truque, quem tem…" total={lista.length} achados={achadas.length} />}
      {busca && achadas.length === 0 && <NadaAchado busca={busca} />}
      <ul className="lista-itens">
        {achadas.map((s) => (
          <li key={s.id} className="skill-na-lista">
            <span className="skill-lista-icone" aria-hidden><IconeSkill s={s} tamanho={34} /></span>
            <div className="item-texto">
              <strong>{s.nome} <span className="sutil">· {custoDnd(s, true)}</span> <ChipEquilibrio s={s} mesa={mesa} modelos={mesa.modelos ?? []} /></strong>
              <span className="sutil">{descreverDnd(s)}</span>
            </div>
            <div className="item-botoes"><button onClick={() => setEditando(s)}>Editar</button></div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Uma proposta de skill de jogador, para o mestre aprovar, ajustar ou recusar. */
export function PropostaSkill({ s, mesa, chamar, aoAjustar }: { s: Skill; mesa: Mesa; chamar: Chamar; aoAjustar: () => void }) {
  const [recusando, setRecusando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const para = mesa.personagens.find((p) => p.id === s.propostaPara);
  const quem = mesa.jogadores.find((j) => j.id === s.propostaPor);
  const aviso = resumoEquilibrio(s, nivelDoGrupo(mesa), "heroi", (mesa.modelos ?? []).map((m) => ({ id: m.id, level: m.level, vidaMax: m.calc?.vidaMax ?? 10 + 6 * m.level })));
  return (
    <li className="proposta">
      <div className="item-texto">
        <strong>{s.nome} <span className="sutil">· {custoDnd(s, true)}</span></strong>
        <span className="sutil">{quem?.nome ?? "Um jogador"} propôs para {para?.nome ?? "?"} · {descreverDnd(s)}</span>
        {s.historia && <em>{s.historia}</em>}
        {aviso && <span className={`aviso-equilibrio ${aviso.nivel}`}>{aviso.nivel === "ok" ? "✓ " : "⚠ "}{aviso.texto}</span>}
      </div>
      {recusando ? (
        <form className="linha" onSubmit={async (e) => {
          e.preventDefault();
          await chamar("DELETE", `/skills/${s.id}/proposta?motivo=${encodeURIComponent(motivo)}`, undefined, "Proposta recusada");
        }}>
          <input autoFocus value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={200} placeholder="Por quê? (opcional, só quem propôs vê)" aria-label="Motivo" />
          <button type="submit" className="botao mini perigo">Recusar</button>
          <button type="button" className="botao mini" onClick={() => setRecusando(false)}>Voltar</button>
        </form>
      ) : (
        <div className="item-botoes">
          <button className="principal" onClick={() => chamar("POST", `/skills/${s.id}/aprovar`, undefined, `${para?.nome ?? "O personagem"} aprendeu ${s.nome}`)}>Aprovar</button>
          <button onClick={aoAjustar} title="Abre o construtor; salve e depois aprove">Ajustar</button>
          <button onClick={() => setRecusando(true)}>Recusar</button>
        </div>
      )}
    </li>
  );
}
