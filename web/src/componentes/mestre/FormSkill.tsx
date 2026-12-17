import { EnviarImagemItem } from "../ImagemItem";
import { FORMAS_VISUAL, estiloDaCor } from "../../jogo/visual";
import { Projetil } from "../Projetil";
import { useEffect, useRef, useState } from "react";
import type { Atributo, BuffEm, Mesa, Personagem, Skill } from "../../tipos";
import { area, chave, distancia } from "../../jogo/grade";
import { NOMES_SONS, tocarEntrada } from "../../jogo/som";
import { CamposSkillDnd } from "../Dnd";
import { LIM_DND, NOME_ATR, SEIS } from "../../jogo/dnd";
import { ALCANCE_TABULEIRO } from "../../jogo/equilibrioDicas";
import { type Chamar } from "./chamar";
import { AjudaEquilibrio, ChipEquilibrio } from "./AjudaEquilibrio";

/** Faces de dado que o mestre pode escolher. */
const FACES = [1, 2, 3, 4, 5, 6, 8, 10, 12];

export const novaSkill = (): Skill => ({
  id: 0, nome: "", historia: "", categoria: "Dano", formato: "Alvo", alcance: 1, tamanhoArea: 1,
  quantidade: 1, faces: 10, atributo: "Int", afeta: "Inimigos", duracaoBuff: 2, som: "", condicao: "", superficie: "",
  sistema: "dnd", uso: "acao", nivelMagia: 0, teste: "ataque", resistencia: "Des", metadeSePassar: true,
});

/** Desenho pequeno mostrando o formato da skill. */
export function PreviaForma({ s }: { s: Skill }) {
  const tam = 9;
  const mapa = { largura: tam, altura: tam, imagemFundo: null, obstaculos: [], clima: "", nevoa: false, reveladas: [], superficies: [] };
  const forma = s.categoria === "Teleporte" || s.categoria === "Invocacao" ? { ...s, formato: "Alvo" as const } : s;
  // a hitbox é desenhada olhando para cima, com quem usa no meio
  const origem = forma.formato === "Livre" ? { x: 4, y: 4 } : { x: 1, y: 4 };
  const alvo = forma.formato === "Livre" ? { x: 4, y: 0 }
    : forma.formato === "Linha" || forma.formato === "Cone" ? { x: 2, y: 4 }
    : { x: Math.min(tam - 2, origem.x + Math.max(0, Math.min(s.alcance, 5))), y: 4 };
  const atingidas = new Set(area(mapa, forma, origem, alvo).map((c) => chave(c.x, c.y)));
  return (
    <div className="previa-forma" aria-hidden="true">
      {Array.from({ length: tam * tam }, (_, i) => {
        const x = i % tam, y = Math.floor(i / tam);
        const cls = x === origem.x && y === origem.y ? "origem" : atingidas.has(chave(x, y)) ? `atingida cat-${s.categoria}` : "";
        return <span key={i} className={cls} />;
      })}
    </div>
  );
}

/**
 * Hitbox desenhada: quem usa fica no meio, olhando para cima. Clique ou arraste para pintar as
 * casas que a skill atinge. Na hora de usar, o desenho gira para o lado em que o jogador mirar.
 */
export function EditorHitbox({ casas, raio, max, categoria, aoMudar }: {
  casas: { x: number; y: number }[]; raio: number; max: number; categoria: string; aoMudar: (c: { x: number; y: number }[]) => void;
}) {
  const lado = raio * 2 + 1;
  const tem = (x: number, y: number) => casas.some((c) => c.x === x && c.y === y);
  const pintando = useRef<null | boolean>(null); // true pinta, false apaga, enquanto o botão está apertado
  const aplicar = (x: number, y: number, pintar: boolean) => {
    if (x === 0 && y === 0) return;
    const ja = tem(x, y);
    if (pintar && !ja && casas.length < max) aoMudar([...casas, { x, y }]);
    if (!pintar && ja) aoMudar(casas.filter((c) => !(c.x === x && c.y === y)));
  };
  useEffect(() => {
    const solta = () => { pintando.current = null; };
    window.addEventListener("pointerup", solta);
    return () => window.removeEventListener("pointerup", solta);
  }, []);
  const espelhar = () => {
    const todas = [...casas];
    for (const c of casas) if (!todas.some((q) => q.x === -c.x && q.y === c.y)) todas.push({ x: -c.x, y: c.y });
    aoMudar(todas.slice(0, max));
  };
  return (
    <fieldset className="editor-hitbox">
      <legend>Hitbox: pinte as casas que a skill acerta</legend>
      <div className="editor-hitbox-corpo">
        <div className="editor-hitbox-grade" style={{ gridTemplateColumns: `repeat(${lado}, 1fr)` }}
          role="grid" aria-label={`Hitbox com ${casas.length} casas`} onPointerLeave={() => { /* continua pintando ao voltar */ }}>
          {Array.from({ length: lado * lado }, (_, i) => {
            const x = (i % lado) - raio, y = Math.floor(i / lado) - raio;
            const centro = x === 0 && y === 0;
            const marcada = tem(x, y);
            return (
              <button type="button" key={i} role="gridcell" aria-pressed={marcada}
                aria-label={centro ? "Quem usa a skill" : `${x === 0 ? "" : x > 0 ? `${x} à direita` : `${-x} à esquerda`} ${y === 0 ? "" : y < 0 ? `${-y} à frente` : `${y} atrás`}`}
                className={centro ? "centro" : marcada ? `marcada cat-${categoria}` : ""}
                onPointerDown={(e) => { e.preventDefault(); if (centro) return; pintando.current = !marcada; aplicar(x, y, !marcada); }}
                onPointerEnter={() => { if (pintando.current !== null) aplicar(x, y, pintando.current); }}
                onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); aplicar(x, y, !marcada); } }}>
                {centro ? "▲" : ""}
              </button>
            );
          })}
        </div>
        <div className="editor-hitbox-lado">
          <p><strong>{casas.length}</strong>/{max} casas</p>
          <p className="sutil">O ▲ é quem usa, olhando para a frente. Na hora de usar, o desenho gira para o lado da mira (frente, direita, trás ou esquerda). Pedras e muros bloqueiam as casas atrás deles.</p>
          <div className="linha">
            <button type="button" className="botao" onClick={espelhar} title="Copia o lado esquerdo para o direito e vice-versa">Espelhar</button>
            <button type="button" className="botao" onClick={() => aoMudar([])}>Limpar</button>
          </div>
        </div>
      </div>
    </fieldset>
  );
}

export function FormSkill({ inicial, chamar, aoFechar, lim: limBase, efeitos, modelos, aoSalvar, titulo, textoBotao, mesaId, mesa }: {
  inicial: Skill; chamar: Chamar; aoFechar: () => void; lim: Mesa["limites"]; efeitos: Mesa["efeitos"]; modelos: Personagem[];
  /** Com a mesa, o mestre pode subir o ícone da skill (só depois de salva). */
  mesaId?: string;
  /** Com a mesa, a ajuda de equilíbrio usa o nível do grupo e compara com as skills dela. */
  mesa?: Mesa;
  /** Troca o salvar normal (ex.: jogador propondo uma skill). */
  aoSalvar?: (s: Skill) => Promise<boolean>;
  titulo?: string; textoBotao?: string;
}) {
  const lim = { ...limBase, ...LIM_DND };
  const [s, setS] = useState<Skill>(inicial);
  const muda = <K extends keyof Skill>(k: K, v: Skill[K]) => setS((a) => ({ ...a, [k]: v }));
  const novo = inicial.id === 0;
  const ehBuff = s.categoria === "Buff", ehInvoca = s.categoria === "Invocacao";
  const ehTele = s.categoria === "Teleporte" || ehInvoca; // os dois miram numa casa livre

  const salvar = async () => {
    if (ehInvoca && !s.modeloId) { alert("Escolha qual criatura do bestiário aparece."); return; }
    const ok = aoSalvar ? await aoSalvar(s) : novo ? await chamar("POST", "/skills", s, "Skill criada") : await chamar("PUT", `/skills/${s.id}`, s, "Skill salva");
    if (ok) aoFechar();
  };

  return (
    <form className="aba form" onSubmit={(e) => { e.preventDefault(); salvar(); }}>
      <h3>{titulo ?? (novo ? "Novo ataque ou magia" : `Editar ${inicial.nome}`)}</h3>
      <label>Nome<input value={s.nome} onChange={(e) => muda("nome", e.target.value)} required maxLength={40} /></label>
      <label>A historinha<textarea rows={2} value={s.historia} onChange={(e) => muda("historia", e.target.value)} maxLength={1000}
        placeholder="De onde vem esse poder? Como ele parece quando é usado?" /></label>

      <fieldset className="segmentos">
        <legend>O que faz</legend>
        {([["Dano", "Dano"], ["Cura", "Cura"], ["Buff", "Buff"], ["Teleporte", "Teleporte"], ["Invocacao", "Invocação"]] as const).map(([c, nome]) => (
          <button type="button" key={c} className={s.categoria === c ? "ativo" : ""} onClick={() => setS((a) => ({
            ...a, categoria: c,
            afeta: c === "Dano" ? "Inimigos" : c === "Teleporte" || c === "Invocacao" ? a.afeta : "Aliados",
            faces: c === "Buff" || c === "Invocacao" ? 1 : a.faces === 1 ? 6 : a.faces,
            quantidade: c === "Invocacao" ? 1 : a.categoria === "Invocacao" ? 2 : a.quantidade,
            duracaoBuff: c === "Invocacao" ? 3 : a.duracaoBuff,
            alcance: c === "Invocacao" ? Math.max(1, Math.min(a.alcance, 3)) : a.alcance,
            modeloId: c === "Invocacao" ? a.modeloId ?? modelos[0]?.id ?? null : a.modeloId,
            condicao: c === "Invocacao" || c === "Teleporte" ? "" : a.condicao, superficie: c === "Invocacao" || c === "Teleporte" ? "" : a.superficie,
          }))}>{nome}</button>
        ))}
      </fieldset>

      {!ehTele && (
        <fieldset className="segmentos">
          <legend>Formato</legend>
          {([["Alvo", "Um alvo"], ["Raio", "Explosão"], ["Linha", "Linha"], ["Cone", "Cone"], ["Livre", "Desenhar"]] as const).map(([f, nome]) => (
            <button type="button" key={f} className={s.formato === f ? "ativo" : ""} onClick={() => setS((a) => ({
              ...a, formato: f,
              tamanhoArea: f === "Cone" ? Math.min(lim.skillConeMax, Math.max(3, a.tamanhoArea)) : f === "Raio" ? Math.max(1, Math.min(a.tamanhoArea, 2)) : a.tamanhoArea,
              alcance: f === "Linha" || f === "Raio" ? Math.max(4, a.alcance) : a.alcance,
              hitbox: f === "Livre" && !(a.hitbox?.length) ? [{ x: 0, y: -1 }, { x: -1, y: -1 }, { x: 1, y: -1 }] : a.hitbox,
            }))}>{nome}</button>
          ))}
        </fieldset>
      )}
      {!ehTele && s.formato === "Livre" && (
        <EditorHitbox casas={s.hitbox ?? []} raio={5} max={25} categoria={s.categoria}
          aoMudar={(h) => setS((a) => ({ ...a, hitbox: h, alcance: h.reduce((m, o) => Math.max(m, distancia({ x: 0, y: 0 }, o)), 0) }))} />
      )}

      <div className="skill-desenho">
        <PreviaForma s={s} />
        <div className="skill-custo"><strong>{(s.usosPorDescanso ?? 0) > 0 ? `${s.usosPorDescanso}×` : (s.nivelMagia ?? 0) === 0 ? "∞" : `${s.nivelMagia}º`}</strong><span>{(s.usosPorDescanso ?? 0) > 0 ? `por descanso ${s.voltaNoDescanso === "longo" ? "longo" : "curto"}` : (s.nivelMagia ?? 0) === 0 ? "truque" : "espaço"}</span>
            <p className="sutil">{s.uso === "bonus" ? "Gasta a ação bônus." : "Gasta a ação."}</p>
            <ChipEquilibrio s={s} mesa={mesa} modelos={modelos} /></div>
      </div>

      <div className="linha">
{!(s.formato === "Livre" && !ehTele) && !(s.usaArma && s.categoria === "Dano" && s.formato === "Alvo") && (
                <label title={`Escala no tabuleiro: ${ALCANCE_TABULEIRO}`}>{s.formato === "Linha" && !ehTele ? "Comprimento" : "Alcance"}
          <input type="number" min={0} max={lim.skillAlcanceMax} value={s.alcance} onChange={(e) => muda("alcance", Math.min(lim.skillAlcanceMax, Number(e.target.value)))} /></label>
        )}
        {!ehTele && (s.formato === "Raio" || s.formato === "Cone") && (
          <label>{s.formato === "Raio" ? "Raio" : "Tamanho do cone"}
            <input type="number" min={s.formato === "Cone" ? 1 : 0} max={s.formato === "Cone" ? lim.skillConeMax : lim.skillRaioMax} value={s.tamanhoArea}
              onChange={(e) => muda("tamanhoArea", Math.min(s.formato === "Cone" ? lim.skillConeMax : lim.skillRaioMax, Number(e.target.value)))} /></label>
        )}
      </div>

      {ehInvoca && (
        <>
          {modelos.length === 0 ? (
            <p className="aviso">O bestiário está vazio. Salve um NPC como modelo (botão "Modelo" na aba Personagens) para ele poder ser invocado.</p>
          ) : (
            <div className="linha">
              <label>Criatura (do bestiário)
                <select value={s.modeloId ?? ""} onChange={(e) => muda("modeloId", Number(e.target.value))} required>
                  {!s.modeloId && <option value="">Escolha…</option>}
                  {modelos.map((mo) => <option key={mo.id} value={mo.id}>{mo.nome} · nível {mo.level} · {mo.calc?.vidaMax ?? "?"} HP</option>)}
                </select>
              </label>
              <label>Quantas (até 3)
                <input type="number" min={1} max={3} value={s.quantidade} onChange={(e) => muda("quantidade", Math.max(1, Math.min(3, Number(e.target.value))))} /></label>
              <label>Fica quantos turnos
                <input type="number" min={0} max={lim.buffDuracaoMax} value={s.duracaoBuff} onChange={(e) => muda("duracaoBuff", Math.max(0, Math.min(lim.buffDuracaoMax, Number(e.target.value))))} />
              </label>
            </div>
          )}
          <p className="sutil">A criatura entra do lado de quem chamou, é controlada pelo mesmo jogador e joga logo depois dele.
            Some quando o tempo acaba (0 = até o fim do combate), quando cai ou quando quem chamou cai. Não dá XP.</p>
        </>
      )}

      {!ehTele && (
        <div className="linha">
          {ehBuff && (
            <label title="Como no 5e: CA (Escudo da Fé), acerto (arma mágica), dano extra nos golpes (Fúria) ou um atributo">O buff mexe em
              <select value={s.buffEm ?? ""} onChange={(e) => {
                const em = e.target.value as BuffEm;
                setS((a) => ({ ...a, buffEm: em, ...(em === "dano" ? { quantidade: Math.max(1, a.quantidade), faces: 4 } : { faces: 1 }) }));
              }}>
                <option value="">Um atributo</option>
                <option value="ca">CA (defesa)</option>
                <option value="acerto">Acerto dos ataques</option>
                <option value="dano">Dano extra nos golpes</option>
              </select>
            </label>
          )}
          {ehBuff && s.buffEm === "dano" ? (
            <label title="Soma em cada golpe com arma (ou que soma o atributo) que acertar. 1 face = valor fixo">Dano extra
              <span className="dados-escolha">
                <input type="number" min={1} max={lim.buffValorMax} value={s.quantidade} onChange={(e) => muda("quantidade", Math.max(1, Math.min(lim.buffValorMax, Number(e.target.value) || 1)))} aria-label="Quantidade" />
                <span>d</span>
                <select value={s.faces} onChange={(e) => muda("faces", Number(e.target.value))} aria-label="Faces">
                  {[1, 4, 6, 8].map((f) => <option key={f} value={f}>{f === 1 ? "1 (fixo)" : f}</option>)}
                </select>
              </span>
            </label>
          ) : ehBuff ? (
            <label title="0 = não mexe em nada: a skill só deixa a condição escolhida abaixo (Bênção, Invisibilidade)">Valor do buff (±{lim.buffValorMax}, 0 = só a condição)<input type="number" min={-lim.buffValorMax} max={lim.buffValorMax} value={s.quantidade}
              onChange={(e) => muda("quantidade", Math.max(-lim.buffValorMax, Math.min(lim.buffValorMax, Number(e.target.value) || 0)))} /></label>
          ) : s.usaArma && s.categoria === "Dano" ? (
            <p className="sutil">Dado, atributo e alcance: os da arma que estiver na mão na hora (sem arma, punhos).</p>
          ) : (
            <label>Dados
              <span className="dados-escolha">
                <input type="number" min={1} max={lim.skillDadosMax} value={s.quantidade} onChange={(e) => muda("quantidade", Math.min(lim.skillDadosMax, Number(e.target.value)))} aria-label="Quantidade de dados" />
                <span>d</span>
                <select value={s.faces} onChange={(e) => muda("faces", Number(e.target.value))} aria-label="Faces">
                  {FACES.filter((f) => f > 1 && f <= lim.skillFacesMax).map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
              </span>
            </label>
          )}
          {!(s.usaArma && s.categoria === "Dano") && !(ehBuff && s.buffEm) && <label>{ehBuff ? "Atributo buffado" : "Atributo (dano)"}
            <select value={s.atributo} onChange={(e) => muda("atributo", e.target.value as Atributo)}>
              {SEIS.map((a) => <option key={a} value={a}>{NOME_ATR[a]}</option>)}
            </select>
          </label>}
          {ehBuff && <label>Duração<input type="number" min={1} max={lim.buffDuracaoMax} value={s.duracaoBuff} onChange={(e) => muda("duracaoBuff", Math.min(lim.buffDuracaoMax, Number(e.target.value)))} /></label>}
          <label>Atinge
            <select value={s.afeta} onChange={(e) => {
              const v = e.target.value as Skill["afeta"];
              setS((a) => ({ ...a, afeta: v, ...(v === "Proprio" ? { formato: "Alvo" as const, alcance: 0, tamanhoArea: 0 } : {}) }));
            }}>
              <option value="Inimigos">Só inimigos</option>
              <option value="Aliados">Só aliados</option>
              <option value="Todos">Todo mundo na área</option>
              <option value="Proprio">Só em si mesmo</option>
            </select>
          </label>
        </div>
      )}

      <CamposSkillDnd s={s} muda={muda} />

      {(s.categoria === "Dano" || s.categoria === "Cura" || s.categoria === "Buff") && (
        // duas linhas iguais: o que fica em quem foi atingido e o que fica no chão, cada um com a sua duração ao lado
        <fieldset className="efeitos-skill">
          <legend>Depois do golpe</legend>
          <div className="efeito-linha">
            <label>Condição nos atingidos
              <select value={s.condicao} onChange={(e) => muda("condicao", e.target.value)}>
                <option value="">Nenhuma</option>
                {Object.entries(efeitos.condicoes).map(([id, c]) => <option key={id} value={id}>{c.emoji} {c.nome}</option>)}
              </select>
            </label>
            {s.condicao && s.categoria !== "Buff" && (
              <label>Dura (turnos)
                <input type="number" min={0} max={10} value={s.duracaoCondicao ?? 0}
                  onChange={(e) => muda("duracaoCondicao", Math.max(0, Math.min(10, Number(e.target.value) || 0)))} />
              </label>
            )}
            {s.condicao && (
              <p className="sutil efeito-nota">{efeitos.condicoes[s.condicao]?.descricao}{" "}
                {s.categoria === "Buff" ? `Dura o mesmo que o buff (${s.duracaoBuff}t).`
                  : `0 turnos = o padrão (${efeitos.condicoes[s.condicao]?.turnos ?? 1}t).`}</p>
            )}
          </div>
          {s.categoria !== "Buff" && (
            <div className="efeito-linha">
              <label>Deixa no chão
                <select value={s.superficie} onChange={(e) => muda("superficie", e.target.value)}>
                  <option value="">Nada</option>
                  {Object.entries(efeitos.superficies).map(([id, c]) => <option key={id} value={id}>{c.emoji} {c.nome}</option>)}
                </select>
              </label>
              {s.superficie && (
                <label>Fica (rodadas)
                  <input type="number" min={0} max={10} value={s.duracaoSuperficie ?? 0}
                    onChange={(e) => muda("duracaoSuperficie", Math.max(0, Math.min(10, Number(e.target.value))))} />
                </label>
              )}
              {s.superficie && efeitos.superficies[s.superficie] && (() => {
                const sup = efeitos.superficies[s.superficie];
                const padrao = sup.rodadas;
                const partes = [
                  sup.dificil ? "terreno difícil (cada casa custa o dobro de movimento)" : "",
                  sup.condicao ? `deixa ${efeitos.condicoes[sup.condicao]?.nome.toLowerCase() ?? sup.condicao} quem passa por cima ou começa o turno nela` : "",
                ].filter(Boolean);
                return <p className="sutil efeito-nota">{partes.length ? `No chão: ${partes.join("; ")}.` : "Sozinha não faz nada: reage com gelo, raio e fogo."}
                  {" "}0 rodadas = o padrão ({padrao > 0 ? `${padrao} rodadas` : "até alguém apagar"}).</p>;
              })()}
            </div>
          )}
        </fieldset>
      )}

      {s.categoria === "Cura" && (
        <fieldset className="efeitos-skill">
          <legend>O que a cura faz</legend>
          <div className="efeito-linha">
            <label>Efeito
              <select value={s.modoCura ?? ""} onChange={(e) => muda("modoCura", e.target.value as Skill["modoCura"])}>
                <option value="">Cura vida (levanta quem caiu)</option>
                <option value="escudo">Escudo: vida temporária</option>
                <option value="limpar">Tira as condições ruins</option>
                <option value="reviver">Revive quem morreu</option>
              </select>
            </label>
            <p className="sutil efeito-nota">{
              s.modoCura === "escudo" ? "Os dados viram um escudo que apanha antes da vida até o fim da luta. Escudo não soma: fica o maior."
              : s.modoCura === "limpar" ? "Tira envenenado, queimando, lento, preso, amaldiçoado e as outras ruins. Os dados não contam."
              : s.modoCura === "reviver" ? "Mire em quem morreu (do mesmo lado): ele volta com a vida dos dados."
              : "Cura a vida pelos dados; herói caído levanta."}</p>
          </div>
        </fieldset>
      )}

      {s.categoria === "Dano" && (
        <fieldset className="efeitos-skill">
          <legend>Efeitos extras</legend>
          <div className="efeitos-extras">
            <label title="Parte do dano causado volta como cura para quem usou (Toque Vampírico)">Roubo de vida
              <select value={s.rouboVida ?? 0} onChange={(e) => muda("rouboVida", Number(e.target.value))}>
                <option value={0}>Nenhum</option><option value={25}>25% do dano</option><option value={50}>Metade do dano</option><option value={100}>Todo o dano</option>
              </select>
            </label>
            <label title="Positivo empurra para longe de quem usou; negativo puxa para perto (Onda Trovejante, Chicote de Espinhos)">Empurra / puxa
              <select value={s.empurrar ?? 0} onChange={(e) => muda("empurrar", Number(e.target.value))}>
                {[-4, -3, -2, -1].map((n) => <option key={n} value={n}>Puxa {-n} casa{n < -1 ? "s" : ""}</option>)}
                <option value={0}>Nada</option>
                {[1, 2, 3, 4].map((n) => <option key={n} value={n}>Empurra {n} casa{n > 1 ? "s" : ""}</option>)}
              </select>
            </label>
            {s.formato === "Alvo" && (
              <label title="Os dados de todos os projéteis rolam juntos e cada um fica com o seu; com ataque, cada um rola o próprio acerto (Mísseis Mágicos: 3 dardos de 1d4)">Projéteis
                <input type="number" min={1} max={10} value={s.projeteis ?? 1} onChange={(e) => muda("projeteis", Math.max(1, Math.min(10, Number(e.target.value) || 1)))} />
              </label>
            )}
          </div>
          {s.formato === "Alvo" && (s.projeteis ?? 1) > 1 && (
            <label className="check" title="Começa pelo da mira e segue pelos inimigos mais perto dela, dentro do alcance">
              <input type="checkbox" checked={!!s.espalhar} onChange={(e) => muda("espalhar", e.target.checked)} />Espalhar pelos inimigos perto da mira
            </label>
          )}
          {s.formato === "Alvo" && (s.projeteis ?? 1) > 1 && <p className="sutil efeito-nota">Os dados acima valem para cada projétil.</p>}
        </fieldset>
      )}

      {s.categoria === "Dano" && (
        <div className="linha">
          <label title="O elemento escolhe o som, o efeito na casa e o que voa até o alvo">Elemento (efeito e som)
            <select value={s.som} onChange={(e) => muda("som", e.target.value)}>
              {NOMES_SONS.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
            </select>
          </label>
          <button type="button" className="botao" onClick={() => tocarEntrada({
            id: 0, rodada: 0, tipo: "acao", texto: "", autor: null, cor: null, rolagens: [], quando: "",
            som: s.som || (s.atributo === "Int" ? "raio" : s.atributo === "Des" ? "flecha" : "impacto"),
          }, false)}>Ouvir</button>
        </div>
      )}

      <AjudaEquilibrio s={s} mesa={mesa} modelos={modelos} aplicar={(m) => setS((a) => ({ ...a, ...m }))} />

      {s.categoria !== "Invocacao" && <VisualSkill s={s} muda={muda} />}
      {mesaId && !aoSalvar && <EnviarImagemItem mesaId={mesaId} tipo="skill" item={s} chamar={chamar} aoMudar={(url) => muda("imagem", url)} />}

      <div className="form-botoes">
        <button type="submit" className="botao principal">{textoBotao ?? (novo ? "Criar" : "Salvar")}</button>
        <button type="button" className="botao" onClick={aoFechar}>Cancelar</button>
        {!novo && !aoSalvar && <button type="button" className="botao perigo" onClick={async () => {
          if (confirm(`Apagar a skill ${inicial.nome}? Ela sai de todos os personagens.`) && await chamar("DELETE", `/skills/${inicial.id}`, undefined, "Skill apagada")) aoFechar();
        }}>Apagar</button>}
      </div>
    </form>
  );
}

/** Cor própria e o que voa até o alvo, com uma prévia que roda o efeito numa faixa de 3 casas. */
export function VisualSkill({ s, muda }: { s: Skill; muda: <K extends keyof Skill>(k: K, v: Skill[K]) => void }) {
  const [vez, setVez] = useState(0);
  const elemento = s.categoria === "Dano" ? s.som || (s.atributo === "Int" ? "raio" : s.atributo === "Des" ? "flecha" : "impacto")
    : s.categoria === "Cura" ? "cura" : s.categoria === "Buff" ? "buff" : s.categoria === "Teleporte" ? "teleporte" : "arcano";
  const n = s.categoria === "Dano" && s.formato === "Alvo" ? Math.max(1, s.projeteis ?? 1) : 1;
  const forma = s.visualForma ?? (n > 1 ? "dardo" : "");
  const voa = forma ? forma !== "nenhum" : ["flecha", "fogo", "gelo", "raio", "sombra", "veneno", "luz"].includes(elemento);
  const casa = 46, voo = forma === "meteoro" ? 430 : forma === "feixe" ? 300 : forma === "onda" ? 320 : 320, passo = 110;
  const chega = voa ? voo + (n - 1) * passo : 0;
  return (
    <fieldset className="visual-skill">
      <legend>Efeito visual</legend>
      <div className="linha">
        <label className="check" title="Sem cor própria, o efeito usa a cor do elemento">
          <input type="checkbox" checked={!!s.visualCor} onChange={(e) => muda("visualCor", e.target.checked ? "#3a1a4a" : null)} />Cor própria
        </label>
        {s.visualCor && <input type="color" value={s.visualCor} onChange={(e) => muda("visualCor", e.target.value)} aria-label="Cor do efeito" />}
        <label>O que voa
          <select value={s.visualForma ?? ""} onChange={(e) => muda("visualForma", e.target.value || null)}>
            {FORMAS_VISUAL.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
          </select>
        </label>
        <button type="button" className="botao" onClick={() => setVez((v) => v + 1)}>▶ Ver</button>
      </div>
      <div className="previa-efeito" style={{ width: casa * 3, height: casa * (forma === "meteoro" ? 3 : 1) }} aria-hidden>
        {vez > 0 && (
          <div key={vez} className="previa-efeito-cena" style={{ top: forma === "meteoro" ? casa * 2 : 0 }}>
            {voa && Array.from({ length: n }, (_, i) => (
              <Projetil key={i} de={{ X: casa / 2, Y: casa / 2 }} para={{ X: casa * 2.5, Y: casa / 2 }} elemento={elemento}
                forma={forma || null} cor={s.visualCor} ms={voo} tam={casa} atraso={i * passo} />
            ))}
            <div className={`efeito-casa elem-${elemento} efeito-centro`}
              style={{ left: casa * 2, top: 0, width: casa, height: casa, ["--atraso" as string]: `${chega}ms`, ...estiloDaCor(s.visualCor) }} />
          </div>
        )}
      </div>
      <p className="sutil">A cor pinta o efeito do elemento (fogo + preto = fogo negro). O som continua o do elemento.</p>
    </fieldset>
  );
}

// ========================================================================= itens
