import { useState } from "react";
import type { Skill } from "../../tipos";
import { custoDnd, descreverDnd, espacosLivres, propostasDeSkill, sinal, skillsDoSistema, usosLivres } from "../../jogo/dnd";
import { NOME_ATR } from "../../jogo/dnd";
import { IconeSkill } from "../BarraAcoes";
import { FormSkill, novaSkill } from "../mestre/FormSkill";
import type { Ficha } from "./tipos";

/** Ataques e magias: as skills com os usos, os espaços de magia e as propostas ao mestre. */
export function AbaAtaques({ mesa, p, mestre, podeMexer, chamar }: Ficha) {
  const validas = skillsDoSistema(mesa);
  const skills = p.skillIds.map((id) => validas.find((s) => s.id === id)).filter((s): s is Skill => !!s);
  const [propondo, setPropondo] = useState(false);
  const podePropor = !!mesa.jogadoresPropoem && podeMexer && !mestre && !p.npc;
  const minhasPropostas = propostasDeSkill(mesa).filter((s) => s.propostaPara === p.id);
  const f = p.dnd, c = p.dnd2;
  const conjura = f.espacos.some((n) => n > 0);

  return (
    <div className="ficha-aba-ataques">
      {conjura && (
        <section className="ficha-bloco ficha-magia">
          <h3>Magia</h3>
          <dl className="ficha-stats ficha-stats-linha">
            <div><dt>Atributo</dt><dd>{NOME_ATR[f.atributoMagia]}</dd></div>
            <div title="Dificuldade para resistir às magias dele"><dt>CD</dt><dd>{c.cd}</dd></div>
            <div title="Bônus no d20 do ataque de magia"><dt>Acerto</dt><dd>{sinal(c.acertoMagia)}</dd></div>
          </dl>
          <div className="espacos-leitura" aria-label="Espaços de magia">
            <span className="sutil">Espaços de magia</span>
            {f.espacos.map((n, i) => n > 0 && (
              <span key={i} className="espaco-nivel" title={`Nível ${i + 1}: ${espacosLivres(p, i + 1)} de ${n} livres`}>
                <small>{i + 1}º</small>
                {Array.from({ length: n }, (_, k) => (
                  <button key={k} type="button" className={`espaco ${k < n - f.espacosUsados[i] ? "livre" : ""}`} disabled={!mestre}
                    onClick={() => chamar("POST", `/personagens/${p.id}/espacos`, { nivel: i + 1, mudanca: k < n - f.espacosUsados[i] ? 1 : -1 })}
                    aria-label={k < n - f.espacosUsados[i] ? "Livre (mestre: clique para gastar)" : "Gasto (mestre: clique para devolver)"} />
                ))}
              </span>
            ))}
          </div>
        </section>
      )}

      <section className="ficha-bloco">
        <h3>Ataques e magias <span className="sutil">{skills.length}/9</span></h3>
        {skills.length === 0 && <p className="sutil">Nenhuma skill ainda. Livros de habilidade da bolsa ensinam novas{podePropor ? ", ou proponha uma ao mestre" : ""}.</p>}
        <ul className="ficha-skills">
          {skills.map((s) => (
            <li key={s.id}>
              <span className="skill-icone" aria-hidden><IconeSkill s={s} tamanho={26} /></span>
              <span><strong>{s.nome}</strong> <span className="ficha-skill-pa">{(s.usosPorDescanso ?? 0) > 0 ? `${usosLivres(p, s)}/${s.usosPorDescanso} até o descanso ${s.voltaNoDescanso === "longo" ? "longo" : "curto"}` : custoDnd(s)}</span>
                <small>{descreverDnd(s)}</small>
                {s.historia && <em>{s.historia}</em>}
              </span>
            </li>
          ))}
        </ul>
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
      </section>

      {propondo && (
        <div className="modal-fundo" onClick={(e) => { e.stopPropagation(); setPropondo(false); }}>
          <div className="modal modal-largo proposta-janela" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <p className="sutil">Monte a skill do jeito que imaginou. Ela vai para o mestre, que aprova, ajusta ou recusa. Até lá, ninguém usa.</p>
            <FormSkill inicial={novaSkill()} chamar={chamar} aoFechar={() => setPropondo(false)} lim={mesa.limites} efeitos={mesa.efeitos} modelos={[]}
              titulo={`Propor uma skill para ${p.nome}`} textoBotao="Enviar ao mestre"
              aoSalvar={(sk) => chamar("POST", "/skills/propor", { personagemId: p.id, skill: sk }, "Proposta enviada ao mestre")} />
          </div>
        </div>
      )}
    </div>
  );
}
