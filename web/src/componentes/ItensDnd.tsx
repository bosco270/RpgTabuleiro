import { EnviarImagemItem, IconeItem } from "./ImagemItem";
import { useState } from "react";
import { CampoBusca, NadaAchado, casaBusca } from "./Busca";
import type { Equipamento, Mesa, PropriedadeArma, Raridade } from "../tipos";
import { resumoItem, NOME_PROP, NOME_RARIDADE, MAESTRIAS } from "../jogo/itens";
import { FAIXA_ARMADURA, avaliarArma, avaliarArmadura, avaliarItemMagico, nivelDoGrupo, type Aviso } from "../jogo/dnd";

type Chamar = (metodo: string, caminho: string, corpo?: unknown, ok?: string) => Promise<boolean>;

const TIPOS: [Equipamento["tipo"], string, string][] = [
  ["Arma", "Arma", "Vai na mão. Dado de dano e propriedades."],
  ["Armadura", "Armadura", "Dá a CA: leve, média ou pesada."],
  ["Escudo", "Escudo", "Ocupa a outra mão: +2 na CA."],
  ["Amuleto", "Item mágico", "Anel, amuleto, capa, botas... Até 3 sintonizados."],
];
const PROPS: [PropriedadeArma, string][] = [
  ["acuidade", "Usa FOR ou DES, o que for melhor (adaga, rapieira)"],
  ["leve", "Pequena: dá para lutar com uma em cada mão"],
  ["pesada", "Grande e lenta (machadão, espada grande)"],
  ["duasMaos", "Precisa das duas mãos: sem escudo"],
  ["alcance", "Acerta a 2 casas (lança longa, alabarda)"],
];
const FACES = [2, 3, 4, 6, 8, 10, 12];

export const novoItemDnd = (tipo: Equipamento["tipo"] = "Arma"): Equipamento => ({
  id: 0, nome: "", descricao: "", tipo, quantidade: 1, faces: 8, alcance: 1, atributo: "For", armadura: tipo === "Escudo" ? 2 : 0,
  bonusFor: 0, bonusDes: 0, bonusCon: 0, bonusInt: 0, bonusSab: 0, bonusCar: 0,
  propriedades: [], bonusMagico: 0, tipoArmadura: tipo === "Armadura" ? "leve" : "", caBase: 11, raridade: "comum", sintonizacao: false, bonusCa: 0, bonusResistencia: 0,
});

/** Lista de equipamentos no D&D, separada por tipo. */
export function AbaItensDnd({ mesa, chamar, rodape }: { mesa: Mesa; chamar: Chamar; rodape: (busca: string) => React.ReactNode }) {
  const [editando, setEditando] = useState<Equipamento | null>(null);
  const [busca, setBusca] = useState("");
  if (editando) return <FormItemDnd mesa={mesa} inicial={editando} chamar={chamar} aoFechar={() => setEditando(null)} />;
  // procura no nome, na descrição e no resumo (dado, propriedades, raridade, bônus...)
  const casa = (e: Equipamento) => casaBusca(busca, e.nome, e.descricao, e.tipo === "Amuleto" ? "item magico amuleto" : e.tipo, resumoItem(e));
  const achados = mesa.equipamentos.filter(casa);
  const total = mesa.equipamentos.length + mesa.consumiveis.length;
  const achadosCons = mesa.consumiveis.filter((c) => casaBusca(busca, c.nome, c.descricao, c.efeito, c.efeito === "Livro" ? "livro" : c.efeito === "Pergaminho" ? "pergaminho" : "consumivel pocao"));
  return (
    <div className="aba">
      <div className="lista-topo">
        <button className="botao principal" onClick={() => setEditando(novoItemDnd())}>Novo equipamento</button>
        <CampoBusca valor={busca} aoMudar={setBusca} placeholder="Buscar: nome, espada, leve, raro, poção…" total={total} achados={achados.length + achadosCons.length} />
      </div>
      {busca && achados.length + achadosCons.length === 0 && <NadaAchado busca={busca} />}
      {TIPOS.filter(([t]) => !busca || achados.some((e) => e.tipo === t)).map(([t, nome]) => (
        <section key={t}>
          <h3>{t === "Amuleto" ? "Itens mágicos" : `${nome}s`}</h3>
          <ul className="lista-itens">
            {achados.filter((e) => e.tipo === t).map((e) => (
              <li key={e.id}>
                <IconeItem e={e} tamanho={32} />
                <div className="item-texto"><strong>{e.nome}</strong><span className="sutil">{resumoItem(e)}</span></div>
                <div className="item-botoes"><button onClick={() => setEditando(e)}>Editar</button></div>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {(!busca || achadosCons.length > 0) && rodape(busca)}
    </div>
  );
}

function ListaAvisos({ avisos }: { avisos: Aviso[] }) {
  return <>{avisos.map((a, i) => <p key={i} className={`aviso-equilibrio ${a.nivel}`}>{a.nivel === "ok" ? "✓ " : "⚠ "}{a.texto}</p>)}</>;
}

function FormItemDnd({ mesa, inicial, chamar, aoFechar }: { mesa: Mesa; inicial: Equipamento; chamar: Chamar; aoFechar: () => void }) {
  const [e, setE] = useState<Equipamento>({ ...novoItemDnd(inicial.tipo), ...inicial });
  const muda = <K extends keyof Equipamento>(k: K, v: Equipamento[K]) => setE((a) => ({ ...a, [k]: v }));
  const novo = inicial.id === 0;
  const nivel = nivelDoGrupo(mesa);
  const props = e.propriedades ?? [];
  const avisos = e.tipo === "Arma" ? avaliarArma(e, nivel) : e.tipo === "Amuleto" ? avaliarItemMagico(e) : avaliarArmadura(e, nivel);
  const salvar = async () => {
    const ok = novo ? await chamar("POST", "/equipamentos", e, "Item criado") : await chamar("PUT", `/equipamentos/${e.id}`, e, "Item salvo");
    if (ok) aoFechar();
  };
  const trocarTipo = (t: Equipamento["tipo"]) => setE((a) => ({
    ...a, tipo: t,
    armadura: t === "Escudo" ? 2 : 0,
    tipoArmadura: t === "Armadura" ? (a.tipoArmadura || "leve") : "",
    caBase: t === "Armadura" ? (a.caBase || 11) : a.caBase,
  }));
  const alternarProp = (p: PropriedadeArma, ligar: boolean) => setE((a) => {
    let lista = (a.propriedades ?? []).filter((x) => x !== p);
    if (ligar) lista = [...lista, p];
    if (ligar && p === "leve") lista = lista.filter((x) => x !== "pesada");
    if (ligar && p === "pesada") lista = lista.filter((x) => x !== "leve");
    return { ...a, propriedades: lista, alcance: p === "alcance" ? (ligar ? 2 : 1) : a.alcance };
  });

  return (
    <form className="aba form" onSubmit={(ev) => { ev.preventDefault(); salvar(); }}>
      <h3>{novo ? "Novo equipamento" : `Editar ${inicial.nome}`}</h3>
      <label>Nome<input value={e.nome} onChange={(ev) => muda("nome", ev.target.value)} required maxLength={40} /></label>
      <fieldset className="segmentos">
        <legend>Tipo</legend>
        {TIPOS.map(([t, nome, dica]) => (
          <button type="button" key={t} title={dica} className={e.tipo === t ? "ativo" : ""} onClick={() => trocarTipo(t)}>{nome}</button>
        ))}
      </fieldset>
      <label>Descrição<textarea rows={2} value={e.descricao} onChange={(ev) => muda("descricao", ev.target.value)} maxLength={500} /></label>
      <EnviarImagemItem mesaId={mesa.id} tipo="equipamento" item={e} chamar={chamar} aoMudar={(url) => muda("imagem", url)} />

      {e.tipo === "Arma" && (
        <>
          <div className="linha">
            <label>Dano
              <span className="dados-escolha">
                <input type="number" min={1} max={4} value={e.quantidade} onChange={(ev) => muda("quantidade", Math.max(1, Math.min(4, Number(ev.target.value))))} aria-label="Quantidade de dados" />
                <span>d</span>
                <select value={e.faces} onChange={(ev) => muda("faces", Number(ev.target.value))} aria-label="Faces">
                  {FACES.map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
              </span>
            </label>
            <label>Tipo de ataque
              <select value={e.alcance > 2 ? "distancia" : "perto"} onChange={(ev) => setE((a) => ({
                ...a, alcance: ev.target.value === "distancia" ? 16 : (a.propriedades?.includes("alcance") ? 2 : 1),
                atributo: ev.target.value === "distancia" ? "Des" : "For",
              }))}>
                <option value="perto">Corpo a corpo (FOR)</option>
                <option value="distancia">À distância (DES)</option>
              </select>
            </label>
            {e.alcance > 2 && (
              <label title="Arco curto 16 casas (80 pés), arco longo 30, besta leve 16, funda 6">Alcance (casas)
                <input type="number" min={3} max={30} value={e.alcance} onChange={(ev) => muda("alcance", Math.max(3, Math.min(30, Number(ev.target.value))))} />
              </label>
            )}
            <label>Mágica
              <select value={e.bonusMagico ?? 0} onChange={(ev) => muda("bonusMagico", Number(ev.target.value))}>
                {[0, 1, 2, 3].map((b) => <option key={b} value={b}>{b ? `+${b}` : "comum"}</option>)}
              </select>
            </label>
          </div>
          <label>Maestria <span className="sutil">(o efeito da arma ao acertar)</span>
            <select value={e.maestria ?? ""} onChange={(ev) => muda("maestria", ev.target.value || null)}>
              <option value="">Nenhuma</option>
              {Object.entries(MAESTRIAS).map(([id, mm]) => <option key={id} value={id}>{mm.emoji} {mm.nome} — {mm.resumo}</option>)}
            </select>
          </label>
          {mesa.maestriaArmas === false && <p className="sutil">A maestria de armas está desligada nesta mesa (Preparar → Mesa → Regras).</p>}
          <fieldset className="props-arma">
            <legend>Propriedades</legend>
            {PROPS.map(([p, dica]) => (
              <label key={p} className="check" title={dica}>
                <input type="checkbox" checked={props.includes(p)} onChange={(ev) => alternarProp(p, ev.target.checked)} />
                {NOME_PROP[p]} <span className="sutil">— {dica}</span>
              </label>
            ))}
          </fieldset>
        </>
      )}

      {e.tipo === "Armadura" && (
        <div className="linha">
          <label>Tipo
            <select value={e.tipoArmadura || "leve"} onChange={(ev) => {
              const t = ev.target.value as "leve" | "media" | "pesada";
              setE((a) => ({ ...a, tipoArmadura: t, caBase: Math.max(FAIXA_ARMADURA[t][0], Math.min(FAIXA_ARMADURA[t][1], a.caBase ?? 11)) }));
            }}>
              <option value="leve">Leve (soma a DES)</option>
              <option value="media">Média (DES até +2)</option>
              <option value="pesada">Pesada (sem DES)</option>
            </select>
          </label>
          <label>CA base<input type="number" min={10} max={20} value={e.caBase ?? 11} onChange={(ev) => muda("caBase", Number(ev.target.value))} /></label>
          <label>Mágica
            <select value={e.bonusMagico ?? 0} onChange={(ev) => muda("bonusMagico", Number(ev.target.value))}>
              {[0, 1, 2, 3].map((b) => <option key={b} value={b}>{b ? `+${b}` : "comum"}</option>)}
            </select>
          </label>
        </div>
      )}

      {e.tipo === "Escudo" && (
        <div className="linha">
          <label>Soma na CA<input type="number" min={1} max={3} value={e.armadura || 2} onChange={(ev) => muda("armadura", Number(ev.target.value))} /></label>
          <label>Mágico
            <select value={e.bonusMagico ?? 0} onChange={(ev) => muda("bonusMagico", Number(ev.target.value))}>
              {[0, 1, 2, 3].map((b) => <option key={b} value={b}>{b ? `+${b}` : "comum"}</option>)}
            </select>
          </label>
        </div>
      )}

      {(e.tipo === "Arma" || e.tipo === "Armadura" || e.tipo === "Escudo") && (
        <label className="check" title="Aparece na lista de equipamento inicial quando um jogador cria o próprio herói pelo convite">
          <input type="checkbox" checked={!!e.naCriacao} onChange={(ev) => muda("naCriacao", ev.target.checked)} />Jogadores podem escolher na criação do personagem
        </label>
      )}

      {e.tipo === "Amuleto" && (
        <>
          <div className="linha">
            <label>Raridade
              <select value={e.raridade ?? "comum"} onChange={(ev) => muda("raridade", ev.target.value as Raridade)}>
                {Object.entries(NOME_RARIDADE).map(([id, n]) => <option key={id} value={id}>{n}</option>)}
              </select>
            </label>
            <label className="check" title="Cada personagem usa no máximo 3 itens que pedem sintonização">
              <input type="checkbox" checked={!!e.sintonizacao} onChange={(ev) => muda("sintonizacao", ev.target.checked)} />Pede sintonização
            </label>
          </div>
          <div className="linha">
            <label>Bônus na CA<input type="number" min={0} max={3} value={e.bonusCa ?? 0} onChange={(ev) => muda("bonusCa", Number(ev.target.value))} /></label>
            <label title="Soma em todos os testes de resistência">Bônus nas resistências<input type="number" min={0} max={3} value={e.bonusResistencia ?? 0} onChange={(ev) => muda("bonusResistencia", Number(ev.target.value))} /></label>
          </div>
        </>
      )}

      {(e.tipo === "Amuleto" || e.tipo === "Armadura") && (
        <fieldset className="atributos">
          <legend>Bônus de atributo <span className="sutil">(soma no valor: +2 = +1 no modificador)</span></legend>
          {(["bonusFor", "bonusDes", "bonusCon", "bonusInt", "bonusSab", "bonusCar"] as const).map((k) => (
            <label key={k}>{k.slice(5).toUpperCase()}
              <input type="number" min={-3} max={3} value={e[k] ?? 0}
                onChange={(ev) => muda(k, Math.max(-3, Math.min(3, Number(ev.target.value))))} />
            </label>
          ))}
        </fieldset>
      )}

      <p className="previa">{resumoItem(e)}</p>
      <ListaAvisos avisos={avisos} />

      <div className="form-botoes">
        <button type="submit" className="botao principal">{novo ? "Criar" : "Salvar"}</button>
        <button type="button" className="botao" onClick={aoFechar}>Cancelar</button>
        {!novo && <button type="button" className="botao perigo" onClick={async () => {
          if (confirm(`Apagar ${inicial.nome}? Quem estiver usando fica sem.`) && await chamar("DELETE", `/equipamentos/${inicial.id}`, undefined, "Item apagado")) aoFechar();
        }}>Apagar</button>}
      </div>
    </form>
  );
}
