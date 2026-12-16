import { todosOsLados } from "../../jogo/lados";
import { useState } from "react";
import type { Mesa, Personagem } from "../../tipos";
import type { Modo } from "../Tabuleiro";
import { CLASSES, Retrato } from "../Token";
import { MiniaturaSvg } from "../Miniatura";
import { resumoItem } from "../../jogo/itens";
import { CamposFichaDnd, fichaDndPadrao } from "../Dnd";
import { EscolherArquetipo } from "../Arquetipos";
import { CampoBusca, NadaAchado, casaBusca } from "../Busca";
import { custoDnd, descreverDnd, skillsDoSistema } from "../../jogo/dnd";
import { type Chamar } from "./chamar";

export const novoPersonagem = (): Personagem => ({
  id: 0, nome: "", classe: "guerreiro", cor: "#c0392b", npc: true, jogadorId: null, historia: "", imagem: null, level: 1, xp: 0, ouro: 0, inventario: [],
  vidaAtual: 0, x: null, y: null,
  armaId: null, armaduraId: null, amuletoId: null, skillIds: [], dnd: fichaDndPadrao(),
  dnd2: {} as Personagem["dnd2"], calc: {} as Personagem["calc"],
});

export function AbaPersonagens({ mesa, chamar, setModo, abrirImagem, abrirMochila }: {
  mesa: Mesa; chamar: Chamar; setModo: (m: Modo) => void; abrirImagem: (id: number) => void; abrirMochila: (id: number) => void;
}) {
  const [editando, setEditando] = useState<Personagem | null>(null);
  const [busca, setBusca] = useState("");
  if (editando) return <FormPersonagem mesa={mesa} inicial={editando} chamar={chamar} aoFechar={() => setEditando(null)} />;

  const jogadorDe = (p: Personagem) => mesa.jogadores.find((j) => j.id === p.jogadorId)?.nome;
  const achados = mesa.personagens.filter((p) => casaBusca(busca, p.nome, p.classe, jogadorDe(p), p.npc ? "npc inimigo" : "heroi", `nivel ${p.level}`));
  const grupos: [string, Personagem[]][] = [
    ["Heróis", achados.filter((p) => !p.npc)],
    ["NPCs e inimigos", achados.filter((p) => p.npc)],
  ];
  return (
    <div className="aba">
      <div className="lista-topo">
        <button className="botao principal" onClick={() => setEditando(novoPersonagem())}>Novo personagem</button>
        <CampoBusca valor={busca} aoMudar={setBusca} placeholder="Buscar personagem, jogador…" total={mesa.personagens.length} achados={achados.length} />
      </div>
      {busca && achados.length === 0 && <NadaAchado busca={busca} />}
      {grupos.filter(([, lista]) => !busca || lista.length > 0).map(([titulo, lista]) => (
        <section key={titulo}>
          <h3>{titulo}</h3>
          <ul className="lista-itens">
            {lista.map((p) => (
              <li key={p.id} className={p.vidaAtual <= 0 ? "caido" : ""}>
                <Retrato p={p} cor={p.jogadorId ? mesa.jogadores.find((j) => j.id === p.jogadorId)?.cor ?? p.cor : p.cor} tamanho={30} sufixo="l" />
                <div className="item-texto">
                  <strong>{p.nome}</strong>
                  <span className="sutil">nível {p.level} · {p.vidaAtual}/{p.calc.vidaMax} HP · {p.x === null ? "fora do tabuleiro" : `casa ${p.x + 1},${p.y! + 1}`}
                    {p.jogadorId ? ` · ${mesa.jogadores.find((j) => j.id === p.jogadorId)?.nome ?? ""}` : ""}</span>
                </div>
                <div className="item-botoes">
                  {p.level < mesa.limites.nivelMaximo && (
                    <button onClick={() => chamar("POST", `/personagens/${p.id}/nivel`, undefined, `${p.nome} subiu de nível`)} title="Sobe um nível: mais vida, e espaços de magia ou ataque extra pela progressão">+ Nível</button>
                  )}
                  <button onClick={() => setModo({ tipo: "posicionar", personagemId: p.id })} title="Clique depois numa casa do tabuleiro">Posicionar</button>
                  {p.x !== null && <button onClick={() => chamar("POST", `/personagens/${p.id}/posicao`, { x: null, y: null })}>Tirar</button>}
                  {p.vidaAtual <= 0 ? (
                    <button className="principal" onClick={() => chamar("POST", `/personagens/${p.id}/reviver`, undefined, `${p.nome} voltou com a vida cheia`)}
                      title="Volta com a vida cheia, sem condições e sem testes contra a morte">Reviver</button>
                  ) : p.vidaAtual < p.calc.vidaMax && (
                    <button onClick={() => chamar("POST", `/personagens/${p.id}/reviver`, undefined, `${p.nome} com a vida cheia`)} title="Vida cheia na hora">Vida cheia</button>
                  )}
                  <button onClick={() => abrirMochila(p.id)} title="Atributos, skills, equipamento e mochila">Ficha</button>
                  <button onClick={() => abrirImagem(p.id)} title="Imagem própria do bonequinho">Imagem</button>
                  {p.npc && <button onClick={() => chamar("POST", `/modelos/de/${p.id}`, undefined, "Salvo no bestiário")} title="Salvar no bestiário para invocar outros iguais">Modelo</button>}
                  <button onClick={() => setEditando(p)}>Editar</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Equipamento no D&D: as duas mãos, a armadura e os itens mágicos em uso (até 3 sintonizados). */
export function EquipDnd({ mesa, p, muda }: { mesa: Mesa; p: Personagem; muda: <K extends keyof Personagem>(k: K, v: Personagem[K]) => void }) {
  const eqs = mesa.equipamentos;
  const principal = eqs.find((e) => e.id === p.armaId);
  const duasMaos = !!principal?.propriedades?.includes("duasMaos");
  const magicos = p.magicosIds ?? [];
  const sint = magicos.filter((id) => eqs.find((e) => e.id === id)?.sintonizacao).length;
  return (
    <fieldset className="equip-dnd">
      <legend>Equipamento</legend>
      <div className="linha">
        <label>Mão principal
          <select value={p.armaId ?? ""} onChange={(e) => {
            const id = e.target.value ? Number(e.target.value) : null;
            muda("armaId", id);
            if (eqs.find((x) => x.id === id)?.propriedades?.includes("duasMaos")) muda("secundariaId", null);
          }}>
            <option value="">Punhos</option>
            {eqs.filter((e) => e.tipo === "Arma").map((e) => <option key={e.id} value={e.id}>{e.nome} ({resumoItem(e)})</option>)}
          </select>
        </label>
        <label>Outra mão
          <select value={p.secundariaId ?? ""} disabled={duasMaos} onChange={(e) => muda("secundariaId", e.target.value ? Number(e.target.value) : null)}>
            <option value="">{duasMaos ? "Ocupada (duas mãos)" : "Livre"}</option>
            {eqs.filter((e) => e.tipo === "Escudo" || (e.tipo === "Arma" && e.propriedades?.includes("leve"))).map((e) => (
              <option key={e.id} value={e.id}>{e.nome} ({resumoItem(e)})</option>
            ))}
          </select>
        </label>
        <label>Armadura
          <select value={p.armaduraId ?? ""} onChange={(e) => muda("armaduraId", e.target.value ? Number(e.target.value) : null)}>
            <option value="">Sem armadura (CA da ficha)</option>
            {eqs.filter((e) => e.tipo === "Armadura").map((e) => <option key={e.id} value={e.id}>{e.nome} ({resumoItem(e)})</option>)}
          </select>
        </label>
      </div>
      {eqs.some((e) => e.tipo === "Amuleto") && (
        <div className="magicos-check">
          <span className="sutil">Itens mágicos em uso · sintonizados {sint}/3</span>
          {eqs.filter((e) => e.tipo === "Amuleto").map((e) => {
            const marcado = magicos.includes(e.id);
            const bloqueado = !marcado && !!e.sintonizacao && sint >= 3;
            return (
              <label key={e.id} className="check" title={bloqueado ? "Já tem 3 itens sintonizados" : resumoItem(e)}>
                <input type="checkbox" checked={marcado} disabled={bloqueado}
                  onChange={(ev) => muda("magicosIds", ev.target.checked ? [...magicos, e.id] : magicos.filter((x) => x !== e.id))} />
                {e.nome} <span className="sutil">({resumoItem(e)})</span>
              </label>
            );
          })}
        </div>
      )}
      <p className="sutil">A CA vem da armadura (leve soma a DES, média até +2, pesada não soma), mais escudo e itens mágicos. Sem armadura, vale a CA da ficha.</p>
    </fieldset>
  );
}

/** Tamanhos do D&D: casas de lado, nome e exemplos. */
export const TAMANHOS: [number, string, string][] = [
  [1, "Médio", "Pequeno ou médio: gente, goblin, lobo"],
  [2, "Grande", "Grande: ogro, urso, cavalo, aranha gigante"],
  [3, "Enorme", "Enorme: gigante, dragão jovem, elemental"],
  [4, "Imenso", "Imenso: dragão ancião, kraken, titã"],
];

export function FormPersonagem({ mesa, inicial, chamar, aoFechar }: { mesa: Mesa; inicial: Personagem; chamar: Chamar; aoFechar: () => void }) {
  const [p, setP] = useState<Personagem>({ ...inicial, skillIds: [...inicial.skillIds] });
  const muda = <K extends keyof Personagem>(k: K, v: Personagem[K]) => setP((a) => ({ ...a, [k]: v }));
  const novo = inicial.id === 0;

  const salvar = async () => {
    let ok = novo ? await chamar("POST", "/personagens", p, "Personagem criado") : await chamar("PUT", `/personagens/${p.id}`, p);
    // a ficha D&D tem o próprio caminho (para editar sem mexer no que é do jogo, como espaços gastos)
    if (ok && !novo) ok = await chamar("PUT", `/personagens/${p.id}/dnd`, p.dnd ?? fichaDndPadrao(), "Personagem salvo");
    if (ok) aoFechar();
  };

  return (
    <form className="aba form" onSubmit={(e) => { e.preventDefault(); salvar(); }}>
      <h3>{novo ? "Novo personagem" : `Editar ${inicial.nome}`}</h3>
      <label>Nome<input value={p.nome} onChange={(e) => muda("nome", e.target.value)} required maxLength={40} /></label>

      <fieldset className="escolha-classe">
        <legend>Bonequinho</legend>
        {CLASSES.map((c) => (
          <button type="button" key={c.id} className={p.classe === c.id ? "ativo" : ""} onClick={() => muda("classe", c.id)} title={c.nome}>
            <MiniaturaSvg classe={c.id} cor={p.cor} tamanho={38} id={`ec-${c.id}`} />
            <span>{c.nome}</span>
          </button>
        ))}
      </fieldset>

      <div className="linha">
        <label>Cor<input type="color" value={p.cor} onChange={(e) => muda("cor", e.target.value)} /></label>
        <label className="check"><input type="checkbox" checked={p.npc} onChange={(e) => muda("npc", e.target.checked)} />NPC (você controla)</label>
        <label title="Mesmo lado = aliados. Um NPC no lado Heróis luta com o grupo.">Lado no combate
          <select value={p.lado ?? ""} onChange={(e) => muda("lado", e.target.value || null)}>
            <option value="">Padrão ({p.npc ? "Inimigos" : "Heróis"})</option>
            {todosOsLados(mesa).filter((l) => l.id !== (p.npc ? "inimigos" : "herois")).map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}
          </select>
        </label>
        <label>Nível
          <select value={p.level} onChange={(e) => muda("level", Number(e.target.value))}>
            {Array.from({ length: mesa.limites.nivelMaximo }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
          </select>
        </label>
      </div>

      <fieldset className="tamanho-criatura">
        <legend>Tamanho <span className="sutil">(quantas casas ocupa no tabuleiro)</span></legend>
        {TAMANHOS.map(([t, nome, ex]) => (
          <button type="button" key={t} className={(p.tamanho ?? 1) === t ? "ativo" : ""} aria-pressed={(p.tamanho ?? 1) === t}
            onClick={() => muda("tamanho", t)} title={ex}>
            <span className="tamanho-grade" style={{ ["--t" as string]: t }} aria-hidden>
              {Array.from({ length: 16 }, (_, i) => <i key={i} className={i % 4 < t && Math.floor(i / 4) < t ? "pintada" : ""} />)}
            </span>
            <strong>{nome}</strong>
            <span className="sutil">{t}×{t}</span>
          </button>
        ))}
        <p className="sutil">{TAMANHOS.find(([t]) => t === (p.tamanho ?? 1))?.[2]}. Criatura grande só anda onde o corpo inteiro cabe, e é atingida por qualquer casa dele.</p>
      </fieldset>

      {!p.npc && (
        <label>Jogador
          <select value={p.jogadorId ?? ""} onChange={(e) => muda("jogadorId", e.target.value ? Number(e.target.value) : null)}>
            <option value="">Livre (um jogador escolhe ao entrar)</option>
            {mesa.jogadores.map((j) => <option key={j.id} value={j.id}>{j.nome}</option>)}
          </select>
        </label>
      )}

      <EscolherArquetipo mesa={mesa} p={{ ...p, dnd: p.dnd ?? fichaDndPadrao() }} setP={setP} />
      <CamposFichaDnd f={p.dnd ?? fichaDndPadrao()} setF={(f) => muda("dnd", f)} nivel={p.level} npc={p.npc} mesa={mesa} comArmadura={!!p.armaduraId} />
      <EquipDnd mesa={mesa} p={p} muda={muda} />

      <fieldset className="skills-check">
        <legend>Ataques e magias</legend>
        {skillsDoSistema(mesa).length === 0 && <p className="sutil">Crie ataques e magias na aba Skills.</p>}
        {skillsDoSistema(mesa).map((s) => (
          <label key={s.id} className="check" title={descreverDnd(s)}>
            <input type="checkbox" checked={p.skillIds.includes(s.id)}
              onChange={(e) => muda("skillIds", e.target.checked ? [...p.skillIds, s.id] : p.skillIds.filter((x) => x !== s.id))} />
            {s.nome} <span className="sutil">({custoDnd(s)})</span>
          </label>
        ))}
      </fieldset>

      <label>História<textarea rows={3} value={p.historia} onChange={(e) => muda("historia", e.target.value)} maxLength={1000} /></label>

      <div className="form-botoes">
        <button type="submit" className="botao principal">{novo ? "Criar" : "Salvar"}</button>
        <button type="button" className="botao" onClick={aoFechar}>Cancelar</button>
        {!novo && <button type="button" className="botao perigo" onClick={async () => {
          if (confirm(`Apagar ${inicial.nome} para sempre?`) && await chamar("DELETE", `/personagens/${inicial.id}`, undefined, "Personagem apagado")) aoFechar();
        }}>Apagar</button>}
      </div>
    </form>
  );
}

// ======================================================================== skills
