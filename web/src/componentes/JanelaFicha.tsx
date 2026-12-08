import { useEffect, useRef, useState } from "react";
import type { Consumivel, ItemInventario, Mesa, Personagem, Skill } from "../tipos";
import { Retrato } from "./Token";
import { Mochila } from "./JanelaMochila";
import { descreverSkill, iconeSkill } from "./BarraAcoes";
import { ResumoFichaDnd } from "./Dnd";
import { custoDnd, descreverDnd, propostasDeSkill, skillsDoSistema, usosLivres } from "../jogo/dnd";
import { FormSkill, novaSkill } from "./PainelMestre";

type Chamar = (metodo: string, caminho: string, corpo?: unknown, ok?: string) => Promise<boolean>;

const ATRIBUTOS: { id: "for" | "des" | "con" | "int"; nome: string; faz: string }[] = [
  { id: "for", nome: "Força", faz: "Vida e o dano de armas de força." },
  { id: "des", nome: "Destreza", faz: "Iniciativa, movimento, PA por turno e armas de mira." },
  { id: "con", nome: "Constituição", faz: "Vida, armadura, PA máximo e chance de aparar." },
  { id: "int", nome: "Inteligência", faz: "PA máximo, PA por turno e o poder das magias." },
];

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
  const dnd = mesa.sistema === "dnd";
  const validas = skillsDoSistema(mesa);
  const skills = p.skillIds.map((id) => validas.find((s) => s.id === id)).filter((s): s is Skill => !!s);
  const livres = mesa.sistema !== "dnd" && p.calc.pontosTotais !== null ? p.calc.pontosTotais - p.calc.pontosUsados : 0;
  const distribuir = podeMexer && !emCombate && livres > 0;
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

          {mesa.sistema === "dnd" ? (
            <>
              <dl className="ficha-numeros">
                <div><dt>Vida</dt><dd>{p.vidaAtual}<small>/{p.calc.vidaMax}</small></dd></div>
                <div><dt>CA</dt><dd>{p.dnd2?.ca ?? p.dnd.ca}</dd></div>
                <div><dt>Anda</dt><dd>{p.dnd.deslocamento}<small> casas</small></dd></div>
              </dl>
              <ResumoFichaDnd p={p} mestre={mestre} chamar={chamar} podeDistribuir={podeMexer && !emCombate} />
            </>
          ) : (<>
          <dl className="ficha-numeros">
            <div><dt>Vida</dt><dd>{p.vidaAtual}<small>/{p.calc.vidaMax}</small></dd></div>
            <div><dt>PA</dt><dd>{p.paAtual}<small>/{p.calc.paMax}</small></dd><span className="sutil">+{p.calc.paRegen} por turno</span></div>
            <div><dt>Anda</dt><dd>{p.calc.movimento}<small> casas</small></dd></div>
            <div><dt>Armadura</dt><dd>{p.calc.armadura}</dd>{p.calc.chanceAparo > 0 && <span className="sutil">{p.calc.chanceAparo}% de aparar</span>}</div>
          </dl>

          <div className="ficha-bloco">
            <h3>Atributos
              {livres > 0 && <span className={`ficha-pontos ${distribuir ? "" : "travado"}`}>
                {livres} ponto{livres > 1 ? "s" : ""} {distribuir ? "para distribuir" : emCombate ? "(depois do combate)" : "livre" + (livres > 1 ? "s" : "")}
              </span>}
            </h3>
            <ul className="ficha-atributos-lista">
              {ATRIBUTOS.map((a) => {
                const base = p[a.id], efetivo = p.calc[a.id];
                const pode = distribuir && base < p.calc.tetoAtributo;
                const nomeApi = (a.id.charAt(0).toUpperCase() + a.id.slice(1)) as "For" | "Des" | "Con" | "Int";
                return (
                  <li key={a.id}>
                    <span className="attr-nome">{a.nome}<small>{a.faz}</small></span>
                    <span className={`attr-valor ${efetivo !== base ? "alterado" : ""}`}
                      title={efetivo !== base ? `base ${base}, ${efetivo > base ? "+" : ""}${efetivo - base} de itens e efeitos` : `máximo no nível ${p.level}: ${p.calc.tetoAtributo}`}>
                      {efetivo}
                      {efetivo !== base && <small>{efetivo > base ? "+" : ""}{efetivo - base}</small>}
                    </span>
                    {distribuir && (
                      <button className="mais-ponto" disabled={!pode} aria-label={`Aumentar ${a.nome}`}
                        title={pode ? `Pôr 1 ponto em ${a.nome}` : `${a.nome} já está no máximo do nível (${p.calc.tetoAtributo})`}
                        onClick={() => chamar("POST", `/personagens/${p.id}/atributo`, { atributo: nomeApi })}>+</button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
          </>)}

          <div className="ficha-bloco">
            <h3>{dnd ? "Ataques e magias" : "Skills"} <span className="sutil">{skills.length}/9{dnd ? "" : ` · ${p.calc.limiteSkills} por turno`}</span></h3>
            {skills.length === 0 && <p className="sutil">Nenhuma skill ainda. Livros de habilidade da mochila ensinam novas{podePropor ? ", ou proponha uma ao mestre" : ""}.</p>}
            <ul className="ficha-skills">
              {skills.map((s) => (
                <li key={s.id}>
                  <span className="skill-icone" aria-hidden>{iconeSkill(s)}</span>
                  <span><strong>{s.nome}</strong> <span className="ficha-skill-pa">{dnd ? ((s.usosPorDescanso ?? 0) > 0 ? `${usosLivres(p, s)}/${s.usosPorDescanso} até o descanso ${s.voltaNoDescanso === "longo" ? "longo" : "curto"}` : custoDnd(s)) : `${s.custoPa} PA`}</span>
                    <small>{dnd ? descreverDnd(s) : descreverSkill(s, mesa.modelos)}</small>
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
                      <small>{dnd ? descreverDnd(s) : descreverSkill(s, mesa.modelos)}</small>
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
            <FormSkill inicial={dnd ? { ...novaSkill(), sistema: "dnd", uso: "acao", nivelMagia: 0, teste: "ataque", resistencia: "Des", metadeSePassar: true, quantidade: 1, faces: 10 } : novaSkill()}
              chamar={chamar} aoFechar={() => setPropondo(false)} lim={mesa.limites} efeitos={mesa.efeitos} modelos={[]} dnd={dnd}
              titulo={`Propor uma skill para ${p.nome}`} textoBotao="Enviar ao mestre"
              aoSalvar={(sk) => chamar("POST", "/skills/propor", { personagemId: p.id, skill: sk }, "Proposta enviada ao mestre")} />
          </div>
        </div>
      )}
    </div>
  );
}
