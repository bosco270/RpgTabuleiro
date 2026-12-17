import type { AtributoDnd, EstadoCombatente, FichaDnd, Mesa, Personagem, Skill } from "../tipos";
import { DICA_ATR, LIM_DND, MATRIZ_PADRAO, NOME_ATR, SEIS, SIGLA, avaliarFicha, espacosLivres, espacosPara, mod, nivelDoGrupo, referenciaInimigo, sinal, vidaSugerida } from "../jogo/dnd";

type Chamar = (metodo: string, caminho: string, corpo?: unknown, ok?: string) => Promise<boolean>;

export const fichaDndPadrao = (): FichaDnd => ({
  for: 10, des: 10, con: 10, int: 10, sab: 10, car: 10, vidaMax: 10, ca: 10, deslocamento: 6, atributoMagia: "Int",
  resistencias: [], espacos: [0, 0, 0, 0, 0, 0, 0, 0, 0], espacosUsados: [0, 0, 0, 0, 0, 0, 0, 0, 0],
  dadoVida: 8, dadosVidaUsados: 0, sucessos: 0, falhas: 0, estabilizado: false, morto: false,
});

const chave = (a: AtributoDnd) => a.toLowerCase() as "for";
const prof = (nivel: number) => 2 + Math.floor((Math.min(20, Math.max(1, nivel)) - 1) / 4);

// =================================================================== regras da mesa (aba Mesa)

export function SecaoSistema({ mesa, chamar }: { mesa: Mesa; chamar: Chamar }) {
  return (
    <section className="secao-sistema">
      <h3>Regras: D&amp;D</h3>
      <p className="sutil">
        d20 contra a CA, ação, ação bônus e reação, espaços de magia e testes contra a morte.
        Mecânica inspirada no SRD 5.1 da Wizards of the Coast (CC-BY 4.0), e a maestria de armas no SRD 5.2.1 (CC-BY 4.0);
        as skills de exemplo usam nomes e números dele, com textos nossos.
      </p>
      <div className="sorte-suave">
        <label>Sorte suave
          <select value={mesa.sorteSuave ?? ""} onChange={(e) => chamar("PUT", "/sorte-suave", { modo: e.target.value })}>
            <option value="">Desligada (D&amp;D normal)</option>
            <option value="herois">Só para os heróis</option>
            <option value="todos">Para todos</option>
          </select>
        </label>
        <p className="sutil">Para quem está começando: nenhum dado de dano ou de cura rola menos que a metade (um d8 dá no mínimo 4).
          O d20 continua livre: errar e acertar não mudam. Na crônica, o dado que subiu aparece como 2↑4.</p>
      </div>
      <label className="check">
        <input type="checkbox" checked={mesa.maestriaArmas !== false} onChange={(e) => chamar("PUT", "/maestria", { ativa: e.target.checked })} />
        Maestria de armas
      </label>
      <p className="sutil">Cada arma tem um efeito ao acertar: o cajado derruba, a clava grande empurra, a espada longa enfraquece,
        a espada grande machuca de raspão mesmo errando... Quem empunha a arma usa. Escolha a maestria no editor de cada arma.
        Regra de 2024 (SRD 5.2.1, CC-BY 4.0).</p>
    </section>
  );
}

// =================================================================== ficha D&D (formulário do mestre)

export function CamposFichaDnd({ f, setF, nivel, npc, mesa, comArmadura }: { f: FichaDnd; setF: (f: FichaDnd) => void; nivel: number; npc: boolean; mesa: Mesa; comArmadura?: boolean }) {
  const muda = <K extends keyof FichaDnd>(k: K, v: FichaDnd[K]) => setF({ ...f, [k]: v });
  const p = prof(nivel);
  const grupo = nivelDoGrupo(mesa);
  const ref = referenciaInimigo(grupo);
  const conj = f.conjurador ?? "manual";
  // fora do manual, o que vale é a tabela do nível (o servidor recalcula ao salvar)
  const espacos = conj === "manual" ? f.espacos : espacosPara(conj, nivel);
  const avisos = avaliarFicha({ ...f, espacos }, nivel, npc, grupo, comArmadura);
  const extras = f.ataquesExtras ?? 0;
  const ataquesAgora = 1 + [5, 11, 20].slice(0, extras).filter((n) => nivel >= n).length;
  const vs = vidaSugerida(f.dadoVida, nivel, f.con);
  // matriz padrão: o maior valor de agora recebe 15, o segundo 14... (mantém a ideia de quem é bom em quê)
  const usarMatriz = () => {
    const ordem = SEIS.map((a, i) => ({ a, v: f[chave(a)], i })).sort((x, y) => y.v - x.v || x.i - y.i);
    const novo = { ...f };
    ordem.forEach(({ a }, k) => { novo[chave(a)] = MATRIZ_PADRAO[k]; });
    setF(novo);
  };
  return (
    <>
      <fieldset className="atributos atributos-dnd">
        <legend>Atributos <span className="sutil">10 é uma pessoa comum · proficiência {sinal(p)} no nível {nivel}</span></legend>
        {SEIS.map((a) => {
          const v = f[chave(a)];
          return (
            <label key={a} title={`${NOME_ATR[a]}: ${DICA_ATR[a]}`}>{SIGLA[a]}
              <span className="stepper">
                <button type="button" onClick={() => muda(chave(a), Math.max(1, v - 1))} aria-label={`Diminuir ${NOME_ATR[a]}`}>−</button>
                <output>{v}</output>
                <button type="button" disabled={v >= 30} onClick={() => muda(chave(a), v + 1)} aria-label={`Aumentar ${NOME_ATR[a]}`}>+</button>
              </span>
              <span className="mod-dnd">{sinal(mod(v))}</span>
            </label>
          );
        })}
      </fieldset>
      <p className="sutil">
        Herói comum começa com 15, 14, 13, 12, 10 e 8 espalhados pelos atributos.{" "}
        {!npc && <button type="button" className="botao mini" onClick={usarMatriz} title="O maior atributo de agora vira 15, o segundo 14, e assim por diante">Usar a matriz padrão</button>}
      </p>

      <div className="linha linha-dnd">
        <label>Vida máxima<input type="number" min={1} max={999} value={f.vidaMax} onChange={(e) => muda("vidaMax", Number(e.target.value))} /></label>
        <label title="Sem a armadura equipada: ela soma em cima">CA<input type="number" min={1} max={30} value={f.ca} onChange={(e) => muda("ca", Number(e.target.value))} /></label>
        <label title="6 casas = 30 pés">Deslocamento<input type="number" min={0} max={20} value={f.deslocamento} onChange={(e) => muda("deslocamento", Number(e.target.value))} /></label>
        <label>Dado de vida
          <select value={f.dadoVida} onChange={(e) => muda("dadoVida", Number(e.target.value))}>
            {[6, 8, 10, 12].map((d) => <option key={d} value={d}>d{d}</option>)}
          </select>
        </label>
      </div>
      <p className="sutil">
        Sugestão de vida no nível {nivel}: d{f.dadoVida} cheio no 1º nível e a média depois, mais CON em cada nível ≈{" "}
        <strong>{f.dadoVida + (nivel - 1) * (f.dadoVida / 2 + 1) + nivel * mod(f.con)}</strong>.
        CA sem armadura costuma ser 10 + DES ({10 + mod(f.des)}).
        {npc && <> Para um inimigo à altura do grupo: CA {ref.ca}, vida {ref.vida}, acerto {ref.acerto}, dano {ref.dano}.</>}{" "}
        {f.vidaMax !== vs && <button type="button" className="botao mini" onClick={() => muda("vidaMax", vs)}>Usar vida {vs}</button>}
      </p>
      {avisos.map((a, i) => <p key={i} className={`aviso-equilibrio ${a.nivel}`}>{a.nivel === "ok" ? "✓ " : "⚠ "}{a.texto}</p>)}

      <fieldset className="progressao-dnd">
        <legend>Progressão <span className="sutil">(como o personagem cresce; as skills continuam livres)</span></legend>
        <label title="Quem luta com arma costuma ganhar um 2º ataque por ação no nível 5">Ataque extra
          <select value={extras} onChange={(e) => muda("ataquesExtras", Number(e.target.value))}>
            <option value={0}>Nenhum (1 ataque por ação)</option>
            <option value={1}>+1 ataque no nível 5</option>
            <option value={2}>+1 no nível 5 e +1 no 11</option>
            <option value={3}>+1 no nível 5, no 11 e no 20</option>
          </select>
        </label>
        <span className="sutil">Agora: {ataquesAgora} ataque{ataquesAgora > 1 ? "s" : ""} por ação. No 5e, quem luta com arma costuma ter o primeiro (+1 no 5); só o combatente puro chega aos outros.</span>
      </fieldset>

      <fieldset className="resist-dnd">
        <legend>Testes de resistência proficientes <span className="sutil">(soma {sinal(p)})</span></legend>
        {SEIS.map((a) => (
          <label key={a} className="check">
            <input type="checkbox" checked={f.resistencias.includes(a)}
              onChange={(e) => muda("resistencias", e.target.checked ? [...f.resistencias, a] : f.resistencias.filter((x) => x !== a))} />
            {SIGLA[a]}
          </label>
        ))}
      </fieldset>

      <fieldset className="magia-dnd">
        <legend>Magia</legend>
        <label>Atributo de magia
          <select value={f.atributoMagia} onChange={(e) => muda("atributoMagia", e.target.value as AtributoDnd)}>
            {SEIS.map((a) => <option key={a} value={a}>{NOME_ATR[a]}</option>)}
          </select>
        </label>
        <span className="sutil">CD {8 + p + mod(f[chave(f.atributoMagia)])} · acerto de magia {sinal(p + mod(f[chave(f.atributoMagia)]))}</span>
        <label title="Fora do 'escritos à mão', os espaços acompanham o nível sozinhos">Espaços de magia
          <select value={conj} onChange={(e) => {
            const c = e.target.value as NonNullable<FichaDnd["conjurador"]>;
            setF({ ...f, conjurador: c, espacos: c === "manual" ? f.espacos : espacosPara(c, nivel) });
          }}>
            <option value="completo">Conjurador completo (desde o nível 1, até magia de 9º)</option>
            <option value="meio">Meio conjurador (começa no nível 2, até magia de 5º)</option>
            <option value="nenhum">Sem magia (golpes com usos por descanso)</option>
            <option value="manual">Escritos à mão</option>
          </select>
        </label>
        <div className="espacos-edit" aria-label="Espaços de magia por nível">
          {espacos.map((n, i) => (
            <label key={i} title={`Espaços de magia de nível ${i + 1}`}>{i + 1}º
              <input type="number" min={0} max={9} value={n} disabled={conj !== "manual"}
                onChange={(e) => muda("espacos", f.espacos.map((x, j) => (j === i ? Math.max(0, Math.min(9, Number(e.target.value))) : x)))} />
            </label>
          ))}
        </div>
        {conj !== "manual" && <p className="sutil">Os espaços seguem o nível sozinhos: ao subir de nível, os novos aparecem na hora.</p>}
      </fieldset>
    </>
  );
}

// =================================================================== ficha D&D (só leitura, na ficha do personagem)

/** Espaços de magia que sobram, em uma linha curta (para a barra de ações). */
export function EspacosResumo({ p }: { p: Personagem }) {
  const niveis = p.dnd.espacos.map((n, i) => ({ n, i })).filter((x) => x.n > 0);
  if (!niveis.length) return null;
  return (
    <div className="espacos-barra" title="Espaços de magia: quantos sobram de cada nível (voltam no descanso longo)">
      <span aria-hidden>✨</span>
      {niveis.map(({ n, i }) => {
        const livres = espacosLivres(p, i + 1);
        return (
          <span key={i} className={`espacos-nivel ${livres === 0 ? "vazio" : ""}`}>
            <small>{i + 1}º</small>
            {Array.from({ length: n }, (_, k) => <i key={k} className={k < livres ? "livre" : ""} />)}
          </span>
        );
      })}
    </div>
  );
}

export function ResumoFichaDnd({ p, mestre, chamar, podeDistribuir }: { p: Personagem; mestre: boolean; chamar?: Chamar; podeDistribuir?: boolean }) {
  const c = p.dnd2;
  if (!c) return null;
  const f = p.dnd;
  const livres = c.pontosLivres ?? 0;
  return (
    <section className="resumo-dnd">
      {livres > 0 && (
        <p className={`ficha-pontos ${podeDistribuir ? "" : "travado"}`}>
          {livres} ponto{livres > 1 ? "s" : ""} de atributo {podeDistribuir ? "para distribuir: clique no + do atributo" : "(distribua fora do combate)"}
          <small> · ganha 2 nos níveis 4, 8, 12, 16 e 19; máximo 20 em cada</small>
        </p>
      )}
      <div className="atributos-dnd-leitura">
        {SEIS.map((a) => (
          <div key={a} className="atr-dnd" title={`${NOME_ATR[a]}: ${DICA_ATR[a]}\nResistência ${sinal(c.resist[a])}${f.resistencias.includes(a) ? " (proficiente)" : ""}`}>
            <span>{SIGLA[a]}</span><strong>{sinal(c.mods[a])}</strong><small>{f[chave(a)]}</small>
            {livres > 0 && podeDistribuir && (
              <button type="button" className="mais-ponto" disabled={f[chave(a)] >= 20} aria-label={`Pôr 1 ponto em ${NOME_ATR[a]}`}
                title={f[chave(a)] >= 20 ? "Já está em 20" : `+1 em ${NOME_ATR[a]} (${f[chave(a)]} → ${f[chave(a)] + 1})`}
                onClick={() => chamar?.("POST", `/personagens/${p.id}/atributo`, { atributo: a })}>+</button>
            )}
          </div>
        ))}
      </div>
      <p className="numeros-dnd">
        <span title="Classe de Armadura: o d20 do atacante precisa chegar nisso">🛡️ CA <b>{c.ca}</b></span>
        <span title="Bônus no d20 do ataque com a arma">⚔️ Acerto <b>{sinal(c.acertoArma)}</b></span>
        <span title="Dificuldade para resistir às magias dele">✨ CD <b>{c.cd}</b></span>
        <span>Proficiência <b>{sinal(c.prof)}</b></span>
        <span>Iniciativa <b>{sinal(c.iniciativa)}</b></span>
        <span>👣 <b>{f.deslocamento}</b> casas</span>
      </p>
      {f.espacos.some((n) => n > 0) && (
        <div className="espacos-leitura" aria-label="Espaços de magia">
          <span className="sutil">Espaços de magia</span>
          {f.espacos.map((n, i) => n > 0 && (
            <span key={i} className="espaco-nivel" title={`Nível ${i + 1}: ${espacosLivres(p, i + 1)} de ${n} livres`}>
              <small>{i + 1}º</small>
              {Array.from({ length: n }, (_, k) => (
                <button key={k} type="button" className={`espaco ${k < n - f.espacosUsados[i] ? "livre" : ""}`} disabled={!mestre}
                  onClick={() => chamar?.("POST", `/personagens/${p.id}/espacos`, { nivel: i + 1, mudanca: k < n - f.espacosUsados[i] ? 1 : -1 })}
                  aria-label={k < n - f.espacosUsados[i] ? "Livre (mestre: clique para gastar)" : "Gasto (mestre: clique para devolver)"} />
              ))}
            </span>
          ))}
        </div>
      )}
      {c.caido && <TestesMorte f={f} />}
    </section>
  );
}

export function TestesMorte({ f }: { f: FichaDnd }) {
  return (
    <div className="testes-morte" title="Na vez dele, rola d20: 10 ou mais é sucesso. 3 sucessos estabiliza, 3 falhas morre. Uma cura levanta.">
      {f.estabilizado ? <span>🩹 Estabilizado</span> : <>
        <span>💀 Caído</span>
        <span className="tm-linha">✔ {[0, 1, 2].map((i) => <i key={i} className={i < f.sucessos ? "cheio ok" : ""} />)}</span>
        <span className="tm-linha">✘ {[0, 1, 2].map((i) => <i key={i} className={i < f.falhas ? "cheio ruim" : ""} />)}</span>
      </>}
    </div>
  );
}

// =================================================================== turno D&D (barra de ações)

export function EstadoTurnoDnd({ est }: { est: EstadoCombatente }) {
  return (
    <div className="turno-dnd" aria-label="O que ainda tem neste turno">
      <span className={`tdnd ${est.acaoUsada ? "gasta" : ""}`} title="Ação: atacar, magia, item, disparada">● Ação</span>
      <span className={`tdnd bonus ${est.bonusUsada ? "gasta" : ""}`} title="Ação bônus: magias rápidas">▲ Bônus</span>
      <span className={`tdnd reacao ${est.reacaoUsada ? "gasta" : ""}`} title="Reação: ataque de oportunidade (automático) fora da vez">↺ Reação</span>
      <span className="mov-texto" title="Casas que ainda anda">👣 {est.movimentoRestante}</span>
      {est.proximaRolagem && <span className={`tdnd vant ${est.proximaRolagem}`}>{est.proximaRolagem === "vantagem" ? "⬆ vantagem" : "⬇ desvantagem"}</span>}
    </div>
  );
}

/** Botões do mestre: vantagem/desvantagem na próxima rolagem de alguém. */
export function BotoesVantagem({ p, est, chamar }: { p: Personagem; est?: EstadoCombatente; chamar: Chamar }) {
  const atual = est?.proximaRolagem ?? "";
  const dar = (t: string) => chamar("POST", `/personagens/${p.id}/vantagem`, { tipo: atual === t ? "" : t });
  return (
    <div className="botoes-vantagem" role="group" aria-label="Próxima rolagem">
      <button type="button" className={atual === "vantagem" ? "ligado" : ""} onClick={() => dar("vantagem")} title="Rola 2d20 e fica com o maior">⬆ Vantagem</button>
      <button type="button" className={atual === "desvantagem" ? "ligado" : ""} onClick={() => dar("desvantagem")} title="Rola 2d20 e fica com o menor">⬇ Desvantagem</button>
    </div>
  );
}

// =================================================================== construtor de magia/ataque D&D

export function CamposSkillDnd({ s, muda }: { s: Skill; muda: <K extends keyof Skill>(k: K, v: Skill[K]) => void }) {
  const dano = s.categoria === "Dano";
  // buff que pega inimigo (debuff, medo, cegueira): pode pedir teste de resistência
  const debuff = s.categoria === "Buff" && (s.afeta === "Inimigos" || s.afeta === "Todos");
  return (
    <fieldset className="skill-dnd">
      <legend>Regras do jogo</legend>
      <div className="linha">
        <label title="O que limita o uso: à vontade, um espaço de magia ou algumas vezes por descanso">Limite
          <select value={(s.usosPorDescanso ?? 0) > 0 ? "usos" : String(s.nivelMagia ?? 0)} onChange={(e) => {
            if (e.target.value === "usos") { muda("nivelMagia", 0); muda("usosPorDescanso", 1); if (!s.voltaNoDescanso) muda("voltaNoDescanso", "curto"); }
            else { muda("usosPorDescanso", 0); muda("nivelMagia", Number(e.target.value)); }
          }}>
            <option value="0">Truque (à vontade)</option>
            {Array.from({ length: 9 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}º nível (gasta espaço)</option>)}
            <option value="usos">Usos por descanso</option>
          </select>
        </label>
        {(s.usosPorDescanso ?? 0) > 0 && (
          <>
            <label>Usos
              <input type="number" min={1} max={LIM_DND.usos} value={s.usosPorDescanso}
                onChange={(e) => muda("usosPorDescanso", Math.max(1, Math.min(LIM_DND.usos, Number(e.target.value) || 1)))} />
            </label>
            <label>Voltam no
              <select value={s.voltaNoDescanso ?? "curto"} onChange={(e) => muda("voltaNoDescanso", e.target.value as "curto" | "longo")}>
                <option value="curto">Descanso curto</option>
                <option value="longo">Descanso longo</option>
              </select>
            </label>
          </>
        )}
        <label className="check" title="Como no 5e: quem usa mantém só uma por vez, e tomar dano pede um teste de CON para não perder o efeito">
          <input type="checkbox" checked={!!s.concentracao} onChange={(e) => muda("concentracao", e.target.checked)} /> Exige concentração
        </label>
        <label>Gasta
          <select value={s.uso ?? "acao"} onChange={(e) => muda("uso", e.target.value as "acao" | "bonus")}>
            <option value="acao">Ação</option>
            <option value="bonus">Ação bônus</option>
          </select>
        </label>
        {dano && (
          <label>Como acerta
            <select value={s.teste ?? "ataque"} onChange={(e) => muda("teste", e.target.value as Skill["teste"])}>
              <option value="ataque">Ataque contra a CA</option>
              <option value="resistencia">O alvo rola resistência</option>
              <option value="nenhum">Acerta sempre</option>
            </select>
          </label>
        )}
      </div>
      {dano && (s.teste ?? "ataque") === "ataque" && (
        <div className="linha">
          <label title="Golpe habilidoso rola dois d20 e fica com o maior; golpe imprudente fica com o menor (compensa com dano maior)">Rolagem
            <select value={s.rolagem ?? ""} onChange={(e) => muda("rolagem", e.target.value as Skill["rolagem"])}>
              <option value="">Normal</option>
              <option value="vantagem">Com vantagem (golpe habilidoso)</option>
              <option value="desvantagem">Com desvantagem (golpe imprudente)</option>
            </select>
          </label>
        </div>
      )}
      {debuff && (
        <div className="linha">
          <label title="Como no 5e (Perdição, Causar Medo): cada inimigo atingido rola d20 + o atributo contra a CD de quem usou. Quem passa escapa do valor e da condição. Aliado nunca rola.">O inimigo resiste?
            <select value={s.teste === "resistencia" ? "resistencia" : "nenhum"} onChange={(e) => muda("teste", e.target.value as Skill["teste"])}>
              <option value="nenhum">Não: pega direto</option>
              <option value="resistencia">Rola resistência</option>
            </select>
          </label>
          {s.teste === "resistencia" && (
            <label>Resistência de
              <select value={s.resistencia ?? "Sab"} onChange={(e) => muda("resistencia", e.target.value as AtributoDnd)}>
                {SEIS.map((a) => <option key={a} value={a}>{NOME_ATR[a]}</option>)}
              </select>
            </label>
          )}
        </div>
      )}
      {dano && s.teste === "resistencia" && (
        <div className="linha">
          <label>Resistência de
            <select value={s.resistencia ?? "Des"} onChange={(e) => muda("resistencia", e.target.value as AtributoDnd)}>
              {SEIS.map((a) => <option key={a} value={a}>{NOME_ATR[a]}</option>)}
            </select>
          </label>
          <label className="check"><input type="checkbox" checked={s.metadeSePassar ?? true} onChange={(e) => muda("metadeSePassar", e.target.checked)} />Quem passa leva metade</label>
        </div>
      )}
      {dano && (
        <label className="check" title="O dado, o atributo (FOR, ou DES em arco e acuidade), o bônus mágico e, num alvo só, o alcance vêm da arma que estiver na mão. Trocou de arma, a skill acompanha.">
          <input type="checkbox" checked={!!s.usaArma} onChange={(e) => { muda("usaArma", e.target.checked); if (e.target.checked) muda("somaModificador", true); }} />Usar a arma equipada (dado, atributo e alcance da arma)
        </label>
      )}
      <label className="check" title="Aparece na lista de skills iniciais quando um jogador cria o próprio herói pelo convite">
        <input type="checkbox" checked={!!s.naCriacao} onChange={(e) => muda("naCriacao", e.target.checked)} />Jogadores podem escolher na criação do personagem
      </label>
      {dano && !s.usaArma && (
        <label className="check" title="Como num ataque com arma: soma o modificador do atributo escolhido no dano">
          <input type="checkbox" checked={!!s.somaModificador} onChange={(e) => muda("somaModificador", e.target.checked)} />Golpe: usa o atributo acima no acerto, na CD e no dano (como uma arma)
        </label>
      )}
      <p className="sutil">
        {dano && s.teste === "resistencia" ? "Bom para áreas: cada alvo rola d20 + atributo contra a CD de quem usou. " : ""}
        {dano && (s.teste ?? "ataque") === "ataque" ? "Bom para um alvo só: rola d20 + acerto de magia contra a CA. 20 natural é crítico. " : ""}
        {(s.usosPorDescanso ?? 0) > 0 ? "Usos por descanso: bom para golpes de guerreiro. Descanso curto devolve os usos \"curto\"; o longo devolve todos. " : ""}
        A cura soma o modificador do atributo de magia de quem usa.
      </p>
    </fieldset>
  );
}
