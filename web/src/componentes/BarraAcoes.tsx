import { useEffect } from "react";
import type { Mesa, Personagem, Skill } from "../tipos";
import type { Modo } from "./Tabuleiro";
import { Retrato } from "./Token";
import { BotoesVantagem, EspacosResumo, EstadoTurnoDnd, TestesMorte } from "./Dnd";
import { descreverDnd, ehDnd, motivoMagiaDnd, skillsDoSistema, usosLivres } from "../jogo/dnd";

type Chamar = (metodo: string, caminho: string, corpo?: unknown, ok?: string) => Promise<boolean>;

const ICONE_CAT: Record<string, string> = { Dano: "🔥", Cura: "✨", Buff: "🛡️", Teleporte: "🌀", Invocacao: "🐾" };
const ICONE_SOM: Record<string, string> = {
  fogo: "🔥", gelo: "❄️", raio: "⚡", flecha: "🏹", corte: "⚔️", impacto: "🔨", sombra: "🌑", veneno: "☠️", luz: "☀️",
};
export const iconeSkill = (s: Skill) => s.categoria !== "Dano" ? ICONE_CAT[s.categoria]
  : ICONE_SOM[s.som || (s.atributo === "Int" ? "raio" : s.atributo === "Des" ? "flecha" : "impacto")];

export function descreverSkill(s: Skill, modelos?: Personagem[] | null) {
  if (s.categoria === "Invocacao") {
    const cria = modelos?.find((x) => x.id === s.modeloId)?.nome ?? s.modeloNome ?? (s.quantidade > 1 ? "criaturas" : "criatura");
    return `chama ${s.quantidade}× ${cria} a até ${s.alcance} casas · ${s.duracaoBuff ? `${s.duracaoBuff} turnos` : "até o fim da luta"}${s.recarga ? ` · recarga ${s.recarga}` : ""}`;
  }
  const forma = s.categoria === "Teleporte" ? `até ${s.alcance} casas`
    : s.formato === "Alvo" ? (s.alcance === 0 ? "em si" : `alvo a ${s.alcance}`)
    : s.formato === "Raio" ? `raio ${s.tamanhoArea}, a ${s.alcance}`
    : s.formato === "Linha" ? `linha de ${s.alcance}`
    : s.formato === "Livre" ? `desenho de ${s.hitbox?.length ?? 0} casas` : `cone de ${s.tamanhoArea}`;
  const efeito = s.categoria === "Buff" ? `${s.quantidade > 0 ? "+" : ""}${s.quantidade} ${s.atributo.toUpperCase()} por ${s.duracaoBuff}t`
    : s.categoria === "Teleporte" ? "teleporte" : `${s.quantidade}d${s.faces} + ${s.atributo.toUpperCase()}`;
  const extra = [s.condicao && `causa ${s.condicao}`, s.superficie && `deixa ${s.superficie} no chão${s.duracaoSuperficie ? ` por ${s.duracaoSuperficie}r` : ""}`].filter(Boolean).join(" · ");
  return `${efeito} · ${forma}${s.recarga ? ` · recarga ${s.recarga}` : ""}${extra ? ` · ${extra}` : ""}`;
}

export function BarraAcoes({ mesa, ator, podeAgir, modo, setModo, aoPassar, aoAlerta, aoPosicionar, podePosicionar, cor, aoFicha, mestre, chamar }: {
  mesa: Mesa;
  /** Mestre: mostra os botões de vantagem/desvantagem (D&D). */
  mestre?: boolean;
  chamar?: Chamar;
  /** Abre a ficha completa (atributos, skills, mochila). */
  aoFicha?: () => void;
  cor: string;
  ator: Personagem | null;
  podeAgir: boolean;
  modo: Modo;
  setModo: (m: Modo) => void;
  aoPassar: () => void;
  /** Gasta 1 PA, fica em alerta e encerra o turno. */
  aoAlerta: () => void;
  aoPosicionar: () => void;
  podePosicionar: boolean;
}) {
  const est = ator && mesa.combate?.ativo ? mesa.combate.estados[String(ator.id)] : undefined;
  const dnd = ehDnd(mesa);
  const validas = skillsDoSistema(mesa);
  const skills = ator ? ator.skillIds.map((id) => validas.find((s) => s.id === id)).filter(Boolean) as Skill[] : [];
  const arma = ator ? mesa.equipamentos.find((e) => e.id === ator.armaId) : undefined;
  // ataque extra: a ação já foi gasta no 1º golpe, mas ainda sobram ataques dela
  const porAcao = ator?.dnd2?.ataquesPorAcao ?? 1;
  const sobraAtaque = !!est?.atacou && (est?.ataquesFeitos ?? 0) < porAcao;
  const podeAtacarDnd = !!est && (!est.acaoUsada || sobraAtaque);
  const livres = !ator ? 0 : ehDnd(mesa) ? ator.dnd2?.pontosLivres ?? 0 : ator.calc.pontosTotais !== null ? ator.calc.pontosTotais - ator.calc.pontosUsados : 0;

  const motivoSkill = (s: Skill): string | null => {
    if (!ator || !est) return "Fora de combate";
    if (dnd) return motivoMagiaDnd(mesa, ator, s);
    const rec = est.recargas[String(s.id)];
    if (rec) return `Recarregando (${rec})`;
    if (ator.paAtual < s.custoPa) return "PA insuficiente";
    if (est.skillsUsadas >= ator.calc.limiteSkills) return "Limite de skills no turno";
    return null;
  };

  // skill só em si mesmo (alcance 0, um alvo) não precisa de mira: usa na hora
  const escolherSkill = (s: Skill) => {
    if (ator && chamar && s.formato === "Alvo" && s.alcance === 0 && ator.x !== null && ator.y !== null)
      chamar("POST", "/combate/skill", { personagemId: ator.id, skillId: s.id, x: ator.x, y: ator.y });
    else setModo({ tipo: "skill", skill: s });
  };

  // atalhos: M mover, A atacar, 1-9 skills, P passar, Esc cancelar
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.target instanceof Element && e.target.closest("input, textarea, select"))) return;
      if (e.key === "Escape") return setModo({ tipo: "nada" });
      if (!podeAgir) return;
      const k = e.key.toLowerCase();
      if (k === "m") setModo({ tipo: "mover" });
      else if (k === "a" && !(dnd && !podeAtacarDnd)) setModo({ tipo: "atacar" });
      else if (k === "p") aoPassar();
      else if (k === "l" && ator && !dnd && ator.paAtual >= 1) aoAlerta();
      else if (k === "d" && dnd && est && !est.acaoUsada) chamar?.("POST", "/combate/disparada", { personagemId: ator!.id });
      else if ((k === "i" || k === "f") && aoFicha) aoFicha();
      else if (/^[1-9]$/.test(k)) {
        const s = skills[Number(k) - 1];
        if (s && !motivoSkill(s)) escolherSkill(s);
      }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  });

  if (!ator) {
    return (
      <footer className="barra barra-vazia">
        <p>Clique num personagem para ver a ficha.</p>
      </footer>
    );
  }

  const ativo = (t: Modo["tipo"], sid?: number) =>
    modo.tipo === t && (t !== "skill" || (modo.tipo === "skill" && modo.skill.id === sid));

  return (
    <footer className="barra">
      <div className="ficha ficha-compacta">
        <button className="ficha-retrato-botao" onClick={aoFicha} disabled={!aoFicha} title="Abrir a ficha (F)">
          <Retrato p={ator} cor={cor} tamanho={56} sufixo="f" />
        </button>
        <div className="ficha-info">
          <div className="ficha-nome">{ator.nome}<span className="ficha-level">nível {ator.level}</span></div>
          <div className="barra-vida" title={`${ator.vidaAtual}/${ator.calc.vidaMax} de vida`}>
            <div style={{ width: `${(100 * ator.vidaAtual) / Math.max(1, ator.calc.vidaMax)}%` }} />
            <span>{ator.vidaAtual}/{ator.calc.vidaMax}</span>
          </div>
          {dnd ? (
            est ? <EstadoTurnoDnd est={est} /> : ator.dnd2 ? <div className="turno-dnd"><span className="sutil">CA {ator.dnd2.ca} · acerto {ator.dnd2.acertoArma >= 0 ? "+" : ""}{ator.dnd2.acertoArma}</span></div> : null
          ) : (
          <div className="pa-linha" title="Pontos de ação">
            {Array.from({ length: ator.calc.paMax }, (_, i) => (
              <span key={i} className={`pa-gema ${i < ator.paAtual ? "cheia" : ""}`} />
            ))}
            <span className="pa-texto">{ator.paAtual} PA</span>
            {est && <span className="mov-texto" title="Casas que ainda anda de graça">👣 {est.movimentoRestante}</span>}
          </div>
          )}
          {dnd && <EspacosResumo p={ator} />}
          {dnd && ator.dnd2?.caido && <TestesMorte f={ator.dnd} />}
          {dnd && mestre && chamar && mesa.combate?.ativo && <BotoesVantagem p={ator} est={est} chamar={chamar} />}
          {aoFicha && (
            <button className="botao-ficha" onClick={aoFicha} title="Atributos, skills, equipamento e mochila (F)">
              📜 Ficha{livres > 0 && <span className="ficha-aviso" title={`${livres} ponto${livres > 1 ? "s" : ""} para distribuir`}>+{livres}</span>}
              <kbd>F</kbd>
            </button>
          )}
        </div>
      </div>

      <div className="acoes">
        {podeAgir ? (
          <>
            <button className={`acao ${ativo("mover") ? "ligada" : ""}`} onClick={() => setModo(ativo("mover") ? { tipo: "nada" } : { tipo: "mover" })}>
              <span className="acao-icone">👣</span><span className="acao-nome">Mover</span><span className="acao-tecla">M</span>
            </button>
            <button className={`acao ${ativo("atacar") && !(modo.tipo === "atacar" && modo.secundaria) ? "ligada" : ""}`} disabled={dnd ? !podeAtacarDnd : ator.paAtual < 2}
              onClick={() => setModo(ativo("atacar") ? { tipo: "nada" } : { tipo: "atacar" })}
              title={dnd
                ? `${arma?.nome ?? "Punhos"}: d20 ${ator.dnd2 ? (ator.dnd2.acertoArma >= 0 ? "+" : "") + ator.dnd2.acertoArma : ""} contra a CA; dano ${arma ? `${arma.quantidade}d${arma.faces}` : "1"} + ${arma?.atributo === "Des" ? "DES" : "FOR"}, alcance ${arma?.alcance ?? 1}. Gasta a ação${porAcao > 1 ? ` (${porAcao} ataques por ação; dá para andar entre eles)` : ""}.`
                : arma ? `${arma.nome}: ${arma.quantidade}d${arma.faces} + ${arma.atributo.toUpperCase()}, alcance ${arma.alcance}` : "Punhos: 1d3 + FOR"}>
              <span className="acao-icone">⚔️</span><span className="acao-nome">Atacar</span><span className="acao-custo">{dnd ? (porAcao > 1 ? `● ${Math.max(0, porAcao - (est?.ataquesFeitos ?? 0))}/${porAcao}` : "●") : 2}</span><span className="acao-tecla">A</span>
            </button>
            {dnd && est && (() => {
              // duas armas leves: depois do ataque, a outra mão ataca com a ação bônus
              const segunda = mesa.equipamentos.find((e) => e.id === ator.secundariaId);
              const pode = !!arma?.propriedades?.includes("leve") && segunda?.tipo === "Arma" && !!segunda.propriedades?.includes("leve");
              if (!pode) return null;
              const ligada = modo.tipo === "atacar" && !!modo.secundaria;
              return (
                <button className={`acao ${ligada ? "ligada" : ""}`} disabled={!est.atacou || est.bonusUsada}
                  title={!est.atacou ? "Primeiro ataque com a ação" : `Ataca com ${segunda!.nome} (ação bônus, sem somar o atributo no dano)`}
                  onClick={() => setModo(ligada ? { tipo: "nada" } : { tipo: "atacar", secundaria: true })}>
                  <span className="acao-icone">🗡️</span><span className="acao-nome">Outra mão</span><span className="acao-custo">▲</span>
                </button>
              );
            })()}
            {skills.map((s, i) => {
              const motivo = motivoSkill(s);
              const rec = est?.recargas[String(s.id)];
              return (
                <button key={s.id} className={`acao acao-skill cat-${s.categoria} ${ativo("skill", s.id) ? "ligada" : ""}`} disabled={!!motivo}
                  onClick={() => (ativo("skill", s.id) ? setModo({ tipo: "nada" }) : escolherSkill(s))}
                  title={`${s.nome}\n${dnd ? descreverDnd(s) : descreverSkill(s, mesa.modelos)}\n\n${s.historia}${motivo ? `\n\n⚠ ${motivo}` : ""}`}>
                  <span className="acao-icone">{iconeSkill(s)}</span>
                  <span className="acao-nome">{s.nome}</span>
                  <span className="acao-custo">{dnd ? (s.uso === "bonus" ? "▲" : "●") + ((s.usosPorDescanso ?? 0) > 0 ? ` ${usosLivres(ator, s)}/${s.usosPorDescanso}` : (s.nivelMagia ?? 0) > 0 ? ` ${s.nivelMagia}º` : "") : s.custoPa}</span>
                  {rec ? <span className="acao-recarga" title="Turnos até recarregar">⟳{rec}</span> : null}
                  {i < 9 && <span className="acao-tecla">{i + 1}</span>}
                </button>
              );
            })}
            {aoFicha && ator.inventario.some((i) => i.tipo === "consumivel") && (
              <button className={`acao ${modo.tipo === "item" ? "ligada" : ""}`} onClick={aoFicha} title="Usar um consumível da mochila">
                <span className="acao-icone">🧪</span><span className="acao-nome">Itens</span><span className="acao-tecla">I</span>
              </button>
            )}
            {dnd ? (
              <button className="acao" disabled={!est || est.acaoUsada} onClick={() => chamar?.("POST", "/combate/disparada", { personagemId: ator.id })}
                title="Disparada: gasta a ação para andar o deslocamento de novo.">
                <span className="acao-icone">💨</span><span className="acao-nome">Disparada</span><span className="acao-custo">●</span><span className="acao-tecla">D</span>
              </button>
            ) : (
            <button className="acao" onClick={aoAlerta} disabled={ator.paAtual < 1}
              title="Gasta 1 PA e encerra o turno. Até a próxima vez dele, ataca com a arma o primeiro inimigo que sair do lado dele (corpo a corpo) ou que se mexer dentro do alcance (arco, cajado).">
              <span className="acao-icone">🛡️</span><span className="acao-nome">Alerta</span><span className="acao-custo">1</span><span className="acao-tecla">L</span>
            </button>
            )}
            <button className="acao acao-passar" onClick={aoPassar}>
              <span className="acao-icone">⏳</span><span className="acao-nome">Passar turno</span><span className="acao-tecla">P</span>
            </button>
          </>
        ) : (
          <div className="acoes-info">
            {mesa.combate?.ativo
              ? <p>Aguardando a vez de {ator.nome}.</p>
              : <>
                  <p>{ator.historia || "Sem história ainda."}</p>
                  {podePosicionar && (
                    <button className={`acao ${modo.tipo === "posicionar" ? "ligada" : ""}`} onClick={aoPosicionar}>
                      <span className="acao-icone">✋</span><span className="acao-nome">{modo.tipo === "posicionar" ? "Clique numa casa" : "Mudar de lugar"}</span>
                    </button>
                  )}
                </>}
          </div>
        )}
      </div>
    </footer>
  );
}
