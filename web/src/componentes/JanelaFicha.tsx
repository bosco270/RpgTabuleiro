import { useEffect, useRef, useState } from "react";
import type { Consumivel, ItemInventario, Mesa, Personagem, Skill } from "../tipos";
import { Retrato } from "./Token";
import { Mochila } from "./JanelaMochila";
import { IconeSkill } from "./BarraAcoes";
import { ResumoFichaDnd } from "./Dnd";
import { custoDnd, descreverDnd, propostasDeSkill, skillsDoSistema, usosLivres } from "../jogo/dnd";
import { FormSkill, novaSkill } from "./mestre/FormSkill";
import { AparenciaNaFicha } from "./AparenciaNaFicha";

type Chamar = (metodo: string, caminho: string, corpo?: unknown, ok?: string) => Promise<boolean>;

/**
 * A ficha do personagem, como num jogo: retrato, atributos (com os pontos para distribuir),
 * skills, condições e a mochila com o equipamento. O que só o mestre mexe aparece só para ele.
 */
export function JanelaFicha({ mesa, p, cor, mestre, podeMexer, emCombate, chamar, aoImagem, aoUsar, aoFechar }: {
  mesa: Mesa; p: Personagem; cor: string; mestre: boolean;
  /** Dono do personagem (ou o mestre). */
  podeMexer: boolean;
  emCombate: boolean;
  chamar: Chamar;
  aoImagem?: () => void;
  aoUsar: (item: ItemInventario, c: Consumivel) => void;
  aoFechar: () => void;
}) {
  // Esc fecha. O ouvinte fica fixo (com a função mais nova num ref): se ele fosse trocado a cada
  // desenho, outro atalho que redesenha a tela no mesmo aperto faria este nunca ser chamado.
  const fechar = useRef(aoFechar);
  fechar.current = aoFechar;
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") fechar.current(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);

  const est = mesa.combate?.ativo ? mesa.combate.estados[String(p.id)] : undefined;
  const validas = skillsDoSistema(mesa);
  const skills = p.skillIds.map((id) => validas.find((s) => s.id === id)).filter((s): s is Skill => !!s);
  const xpFracao = Math.min(1, p.xp / Math.max(1, p.calc.xpProximo));
  // propostas de skill: o jogador monta no construtor e o mestre aprova
  const [propondo, setPropondo] = useState(false);
  const podePropor = !!mesa.jogadoresPropoem && podeMexer && !mestre && !p.npc;
  const minhasPropostas = propostasDeSkill(mesa).filter((s) => s.propostaPara === p.id);

  return (
    <div className="modal-fundo" onClick={aoFechar}>
      <div className="modal ficha-janela" role="dialog" aria-modal="true" aria-labelledby="ficha-titulo" onClick={(e) => e.stopPropagation()}
        style={{ ["--cor-ficha" as string]: cor }}>
        <button className="ficha-fechar" onClick={aoFechar} aria-label="Fechar a ficha">✕</button>

        <section className="ficha-coluna">
          <header className="ficha-cabeca">
            <div className="ficha-retrato-grande">
              <Retrato p={p} cor={cor} tamanho={112} sufixo="ficha" />
              {aoImagem && <button className="link" onClick={aoImagem}>Trocar imagem</button>}
            </div>
            <div>
              <h2 id="ficha-titulo">{p.nome}</h2>
              <p className="ficha-sub">Nível {p.level}{p.classe ? ` · ${p.classe}` : ""}{p.npc ? " · NPC" : ""}</p>
              {!p.npc && p.calc.xpProximo > 0 && (
                <div className="ficha-xp" title={`${p.xp} de ${p.calc.xpProximo} XP`}>
                  <span className="xp-barra"><span style={{ width: `${xpFracao * 100}%` }} /></span>
                  <small>{p.xp}/{p.calc.xpProximo} XP para o nível {p.level + 1}</small>
                </div>
              )}
            </div>
          </header>

          <dl className="ficha-numeros">
            <div><dt>Vida</dt><dd>{p.vidaAtual}<small>/{p.calc.vidaMax}</small></dd></div>
            <div><dt>CA</dt><dd>{p.dnd2.ca}</dd></div>
            <div><dt>Anda</dt><dd>{p.dnd.deslocamento}<small> casas</small></dd></div>
          </dl>
          <ResumoFichaDnd p={p} mestre={mestre} chamar={chamar} podeDistribuir={podeMexer && !emCombate} />

          <div className="ficha-bloco">
            <h3>Ataques e magias <span className="sutil">{skills.length}/9</span></h3>
            {skills.length === 0 && <p className="sutil">Nenhuma skill ainda. Livros de habilidade da mochila ensinam novas{podePropor ? ", ou proponha uma ao mestre" : ""}.</p>}
            <ul className="ficha-skills">
              {skills.map((s) => (
                <li key={s.id}>
                  <span className="skill-icone" aria-hidden><IconeSkill s={s} tamanho={22} /></span>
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
                    <span><strong>{s.nome}</strong> <span className="ficha-skill-pa">esperando o mestre</span>
                      <small>{descreverDnd(s)}</small>
                    </span>
                    {podeMexer && !mestre && <button className="link" onClick={() => chamar("DELETE", `/skills/${s.id}/proposta`, undefined, "Proposta retirada")}>Retirar</button>}
                  </li>
                ))}
              </ul>
            )}
            {podePropor && <button className="botao" onClick={() => setPropondo(true)}>💡 Propor uma skill ao mestre</button>}
          </div>

          {est && (est.condicoes.length > 0 || est.buffs.length > 0) && (
            <div className="ficha-bloco">
              <h3>Efeitos agora</h3>
              <div className="ficha-buffs">
                {est.condicoes.map((c, i) => {
                  const d = mesa.efeitos.condicoes[c.tipo];
                  return <span key={`c${i}`} title={d?.descricao}>{d?.emoji} {d?.nome ?? c.tipo} · {c.turnos}t</span>;
                })}
                {est.buffs.map((b, i) => <span key={`b${i}`} title={`por ${b.aplicadoPor}`}>{b.nome} {b.valor > 0 ? "+" : ""}{b.valor} {b.atributo.toUpperCase()} · {b.turnosRestantes}t</span>)}
              </div>
            </div>
          )}

          <AparenciaNaFicha p={p} podeMexer={podeMexer} chamar={chamar} />

          {p.historia && (
            <div className="ficha-bloco">
              <h3>História</h3>
              <p className="ficha-historia">{p.historia}</p>
            </div>
          )}
        </section>

        <section className="ficha-coluna ficha-coluna-mochila" aria-label="Mochila">
          <h3 className="ficha-mochila-titulo">🎒 Mochila</h3>
          <Mochila mesa={mesa} p={p} mestre={mestre} podeMexer={podeMexer} emCombate={emCombate} chamar={chamar} aoUsar={aoUsar} aoFechar={aoFechar} />
        </section>
      </div>
      {propondo && (
        <div className="modal-fundo" onClick={(e) => { e.stopPropagation(); setPropondo(false); }}>
          <div className="modal modal-largo proposta-janela" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <p className="sutil">Monte a skill do jeito que imaginou. Ela vai para o mestre, que aprova, ajusta ou recusa. Até lá, ninguém usa.</p>
            <FormSkill inicial={novaSkill()}
              chamar={chamar} aoFechar={() => setPropondo(false)} lim={mesa.limites} efeitos={mesa.efeitos} modelos={[]}
              titulo={`Propor uma skill para ${p.nome}`} textoBotao="Enviar ao mestre"
              aoSalvar={(sk) => chamar("POST", "/skills/propor", { personagemId: p.id, skill: sk }, "Proposta enviada ao mestre")} />
          </div>
        </div>
      )}
    </div>
  );
}
