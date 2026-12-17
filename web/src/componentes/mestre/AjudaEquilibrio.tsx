import { useMemo, useState } from "react";
import type { Mesa, Personagem, Skill } from "../../tipos";
import { NOME_VEREDITO, analisar, type Para } from "../../jogo/equilibrio";
import { alertas, parecidas, sugestoes } from "../../jogo/equilibrioDicas";
import { nivelDoGrupo, skillsDoSistema } from "../../jogo/dnd";

// Régua em escala logarítmica: metade e o dobro ficam à mesma distância do "na medida".
const MIN = 0.3, MAX = 3;
const pos = (r: number) => Math.max(0, Math.min(100, ((Math.log(r) - Math.log(MIN)) / (Math.log(MAX) - Math.log(MIN))) * 100));
const ZONAS: [string, number, number][] = [["fraco", MIN, 0.55], ["ok", 0.55, 1.3], ["forte", 1.3, 1.75], ["muito-forte", 1.75, MAX]];

/** Quem usa a skill: se só NPCs têm, é golpe de monstro (a régua aceita mais força). */
function quemUsa(s: Skill, mesa?: Mesa): Para {
  if (!mesa || !s.id || s.proposta) return "heroi";
  const donos = mesa.personagens.filter((p) => p.skillIds.includes(s.id));
  return donos.length > 0 && donos.every((p) => p.npc) ? "monstro" : "heroi";
}

const modelosDe = (lista: Personagem[]) => lista.map((m) => ({ id: m.id, level: m.level, vidaMax: m.calc?.vidaMax ?? 10 + 6 * m.level }));

/**
 * A ajuda de equilíbrio do construtor: quanto a skill vale, comparado com o que o 5e costuma dar pelo mesmo
 * limite, de onde vem esse valor, o que costuma quebrar o jogo e mudanças já testadas para chegar na medida.
 * Só aconselha: o mestre decide.
 */
export function AjudaEquilibrio({ s, aplicar, mesa, modelos }: {
  s: Skill; aplicar: (m: Partial<Skill>) => void; mesa?: Mesa; modelos: Personagem[];
}) {
  const [nivel, setNivel] = useState(() => (mesa ? nivelDoGrupo(mesa) : 1));
  const [para, setPara] = useState<Para>(() => quemUsa(s, mesa));
  const [aberta, setAberta] = useState(false);
  const mods = useMemo(() => modelosDe(modelos), [modelos]);
  const a = useMemo(() => analisar(s, nivel, para, mods), [s, nivel, para, mods]);
  const dicas = useMemo(() => alertas(s, nivel, para, mods), [s, nivel, para, mods]);
  const sug = useMemo(() => sugestoes(s, nivel, para, mods), [s, nivel, para, mods]);
  const par = useMemo(() => (mesa ? parecidas(s, skillsDoSistema(mesa), nivel, para, mods) : []), [s, mesa, nivel, para, mods]);
  const classe = a.veredito.replace(" ", "-");
  const total = a.partes.reduce((t, p) => t + Math.max(0, p.valor), 0) || 1;

  return (
    <fieldset className={`ajuda-equilibrio ${classe}`}>
      <legend>⚖ Equilíbrio</legend>
      <div className="equilibrio-topo">
        <div className="equilibrio-veredito">
          <strong>{NOME_VEREDITO[a.veredito]}</strong>
          <span className="sutil">{a.limite}</span>
        </div>
        <div className="equilibrio-controles">
          <label title="O nível médio dos heróis da mesa. Mude para ver como a skill fica mais para a frente">Grupo nível
            <input type="number" min={1} max={20} value={nivel} onChange={(e) => setNivel(Math.max(1, Math.min(20, Number(e.target.value) || 1)))} />
          </label>
          <div className="segmentos mini" role="radiogroup" aria-label="Quem usa">
            <button type="button" role="radio" aria-checked={para === "heroi"} className={para === "heroi" ? "ativo" : ""} onClick={() => setPara("heroi")}>Herói</button>
            <button type="button" role="radio" aria-checked={para === "monstro"} className={para === "monstro" ? "ativo" : ""} onClick={() => setPara("monstro")}
              title="Golpe de monstro pode ser mais forte: o monstro aparece numa luta só e o grupo é maior">Monstro</button>
          </div>
        </div>
      </div>

      <div className="equilibrio-regua" role="meter" aria-valuemin={MIN} aria-valuemax={MAX} aria-valuenow={Number(a.razao.toFixed(2))}
        aria-valuetext={`${NOME_VEREDITO[a.veredito]}: vale ${a.razao.toFixed(1)} vezes o comum`}>
        {ZONAS.map(([z, de, ate]) => <span key={z} className={`zona ${z}`} style={{ left: `${pos(de)}%`, width: `${pos(ate) - pos(de)}%` }} />)}
        <span className="marca-comum" style={{ left: `${pos(1)}%` }} title="O comum no 5e" />
        <span className="ponteiro" style={{ left: `${pos(a.razao)}%` }} />
      </div>
      <div className="equilibrio-legenda sutil"><span>fraca</span><span>na medida</span><span>forte</span></div>
      <p className="equilibrio-resumo">{a.resumo} <span className="sutil">({a.razao >= 1 ? `${a.razao.toFixed(1).replace(".", ",")}×` : `${Math.round(a.razao * 100)}%`} do comum)</span></p>

      {dicas.length > 0 && (
        <ul className="equilibrio-dicas">
          {dicas.map((d, i) => <li key={i} className={d.nivel}>{d.nivel === "alto" ? "⚠" : d.nivel === "baixo" ? "↓" : "ℹ"} {d.texto}</li>)}
        </ul>
      )}

      {sug.length > 0 && (
        <div className="equilibrio-sugestoes">
          <strong>Para ficar na medida, uma destas basta:</strong>
          <ul>
            {sug.map((x, i) => (
              <li key={i}>
                <span>{x.texto} <span className="sutil">→ {NOME_VEREDITO[x.depois.veredito].toLowerCase()} ({x.depois.razao.toFixed(2).replace(".", ",")}×)</span></span>
                <button type="button" className="botao mini" onClick={() => aplicar(x.mudar)}>Aplicar</button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <button type="button" className="link equilibrio-mais" aria-expanded={aberta} onClick={() => setAberta((v) => !v)}>
        {aberta ? "▾" : "▸"} De onde vem o valor{par.length > 0 ? " e skills parecidas" : ""}
      </button>
      {aberta && (
        <div className="equilibrio-detalhe">
          <ul className="equilibrio-partes">
            {a.partes.map((p, i) => (
              <li key={i}>
                <span>{p.rotulo}</span>
                <span className="eq-barra"><span style={{ width: `${Math.max(2, (Math.max(0, p.valor) / total) * 100)}%` }} /></span>
                <span className="num">{p.valor >= 0 ? "" : "−"}{Math.abs(p.valor).toFixed(0)}</span>
              </li>
            ))}
            <li className="ref"><span>O comum para {a.limite}</span><span /><span className="num">{a.referencia.toFixed(0)}</span></li>
          </ul>
          {par.length > 0 && (
            <>
              <p className="sutil">Parecidas na mesa:</p>
              <ul className="equilibrio-parecidas">
                {par.map(({ s: x, a: ax }) => (
                  <li key={x.id}><strong>{x.nome}</strong> <span className={`chip-equilibrio ${ax.veredito.replace(" ", "-")}`}>{NOME_VEREDITO[ax.veredito]}</span> <span className="sutil">{ax.resumo}</span></li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      <p className="sutil equilibrio-nota">Conta de média, feita para um grupo típico, com o 5e de régua. Só aconselha: o mestre decide.</p>
    </fieldset>
  );
}

/** O veredito curto, para o canto do construtor. */
export function ChipEquilibrio({ s, mesa, modelos }: { s: Skill; mesa?: Mesa; modelos: Personagem[] }) {
  const a = analisar(s, mesa ? nivelDoGrupo(mesa) : 1, quemUsa(s, mesa), modelosDe(modelos));
  return <span className={`chip-equilibrio ${a.veredito.replace(" ", "-")}`} title={a.resumo}>{NOME_VEREDITO[a.veredito]}</span>;
}
