import { useState } from "react";
import type { Personagem, Skill } from "../../tipos";
import { custoDnd, descreverDnd, espacosLivres, propostasDeSkill, sinal, skillsDoSistema, usosLivres } from "../../jogo/dnd";
import { NOME_ATR } from "../../jogo/dnd";
import { IconeSkill } from "../BarraAcoes";
import { FormSkill, novaSkill } from "../mestre/FormSkill";
import type { Ficha } from "./tipos";

/** As skills do personagem que existem na mesa, na ordem da ficha. */
export function skillsDe(f: Ficha): Skill[] {
  const validas = skillsDoSistema(f.mesa);
  return f.p.skillIds.map((id) => validas.find((s) => s.id === id)).filter((s): s is Skill => !!s);
}

/** Usos que restam, ou o custo quando a skill não tem limite por descanso. */
export function usosTexto(p: Personagem, s: Skill) {
  return (s.usosPorDescanso ?? 0) > 0
    ? `${usosLivres(p, s)}/${s.usosPorDescanso} até o descanso ${s.voltaNoDescanso === "longo" ? "longo" : "curto"}`
    : custoDnd(s);
}

/**
 * Ataques e magias na aba principal: os ícones em grade (como a bolsa; clicar mostra o detalhe no cartão do meio),
 * os espaços de magia de quem conjura e as propostas ao mestre.
 */
export function SkillsFicha({ f, escolhida, aoEscolher }: { f: Ficha; escolhida?: number; aoEscolher: (id: number) => void }) {
  const { mesa, p, mestre, podeMexer, chamar } = f;
  const skills = skillsDe(f);
  const [propondo, setPropondo] = useState(false);
  const podePropor = !!mesa.jogadoresPropoem && podeMexer && !mestre && !p.npc;
  const minhasPropostas = propostasDeSkill(mesa).filter((s) => s.propostaPara === p.id);
  const d = p.dnd, c = p.dnd2;
  const conjura = d.espacos.some((n) => n > 0);
  const vazias = (4 - (skills.length % 4)) % 4;

  return (
    <section className="ficha-skills-grade-bloco" aria-label="Ataques e magias">
      <div className="ficha-bolsa-topo">
        <h3>⚔️ Ataques e magias</h3>
        <span className="sutil">{skills.length}/9</span>
      </div>
      {skills.length === 0 && <p className="sutil">Nenhuma skill ainda. Livros de habilidade da bolsa ensinam novas{podePropor ? ", ou proponha uma ao mestre" : ""}.</p>}
      <div className="ficha-bolsa-grade">
        {skills.map((s) => {
          const usos = (s.usosPorDescanso ?? 0) > 0 ? usosLivres(p, s) : null;
          return (
            <button key={s.id} type="button" className={`ficha-slot cheio skill ${usos === 0 ? "gasta" : ""} ${escolhida === s.id ? "escolhido" : ""}`}
              onClick={() => aoEscolher(s.id)} title={`${s.nome} · ${usosTexto(p, s)}`} aria-label={`${s.nome}, ${usosTexto(p, s)}`}>
              <IconeSkill s={s} tamanho={30} />
              {usos !== null && <span className="ficha-qtd">{usos}</span>}
            </button>
          );
        })}
        {skills.length > 0 && Array.from({ length: vazias }, (_, k) => <span key={`v${k}`} className="ficha-slot vazio" aria-hidden />)}
      </div>

      {conjura && (
        <div className="ficha-magia-mini">
          <span title={`Atributo de magia: ${NOME_ATR[d.atributoMagia]}`}>✨ CD <strong>{c.cd}</strong> · acerto <strong>{sinal(c.acertoMagia)}</strong></span>
          <div className="espacos-leitura" aria-label="Espaços de magia">
            {d.espacos.map((n, i) => n > 0 && (
              <span key={i} className="espaco-nivel" title={`Nível ${i + 1}: ${espacosLivres(p, i + 1)} de ${n} livres`}>
                <small>{i + 1}º</small>
                {Array.from({ length: n }, (_, k) => (
                  <button key={k} type="button" className={`espaco ${k < n - d.espacosUsados[i] ? "livre" : ""}`} disabled={!mestre}
                    onClick={() => chamar("POST", `/personagens/${p.id}/espacos`, { nivel: i + 1, mudanca: k < n - d.espacosUsados[i] ? 1 : -1 })}
                    aria-label={k < n - d.espacosUsados[i] ? "Livre (mestre: clique para gastar)" : "Gasto (mestre: clique para devolver)"} />
                ))}
              </span>
            ))}
          </div>
        </div>
      )}

      {minhasPropostas.length > 0 && (
        <ul className="ficha-skills propostas-minhas">
          {minhasPropostas.map((s) => (
            <li key={s.id}>
              <span className="skill-icone" aria-hidden>💡</span>
              <span><strong>{s.nome}</strong> <span className="ficha-skill-pa">esperando o mestre</span><small>{descreverDnd(s)}</small></span>
              {podeMexer && !mestre && <button className="link" onClick={() => chamar("DELETE", `/skills/${s.id}/proposta`, undefined, "Proposta retirada")}>Retirar</button>}
            </li>
          ))}
        </ul>
      )}
      {podePropor && <button className="botao" onClick={() => setPropondo(true)}>💡 Propor uma skill ao mestre</button>}

      {propondo && (
        <div className="modal-fundo" onClick={(e) => { e.stopPropagation(); setPropondo(false); }}>
          <div className="modal modal-largo proposta-janela" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <p className="sutil">Monte a skill do jeito que imaginou. Ela vai para o mestre, que aprova, ajusta ou recusa. Até lá, ninguém usa.</p>
            <FormSkill inicial={novaSkill()} chamar={chamar} aoFechar={() => setPropondo(false)} lim={mesa.limites} efeitos={mesa.efeitos} modelos={[]} mesa={mesa}
              titulo={`Propor uma skill para ${p.nome}`} textoBotao="Enviar ao mestre"
              aoSalvar={(sk) => chamar("POST", "/skills/propor", { personagemId: p.id, skill: sk }, "Proposta enviada ao mestre")} />
          </div>
        </div>
      )}
    </section>
  );
}
