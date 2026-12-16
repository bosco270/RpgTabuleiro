import { IconeSkill } from "./BarraAcoes";
import { comprimirImagem } from "../jogo/comprimir";
import { EnviarImagemItem } from "./ImagemItem";
import { AbaSessao } from "./Sessao";
import { FORMAS_VISUAL, estiloDaCor } from "../jogo/visual";
import { Projetil } from "./Projetil";
import { todosOsLados } from "../jogo/lados";
import { useEffect, useRef, useState } from "react";
import type { Atributo, Mesa, Personagem, Skill } from "../tipos";
import type { Modo } from "./Tabuleiro";
import { CLASSES, Retrato } from "./Token";
import { MiniaturaSvg } from "./Miniatura";
import { FUNDOS, fundoCss } from "../jogo/fundos";
import { area, chave, distancia } from "../jogo/grade";
import { NOMES_SONS, tocarEntrada } from "../jogo/som";
import { resumoItem } from "../jogo/itens";
import { CamposFichaDnd, CamposSkillDnd, fichaDndPadrao } from "./Dnd";
import { AbaItensDnd } from "./ItensDnd";
import { AbaArquetipos, EscolherArquetipo } from "./Arquetipos";
import { CampoBusca, NadaAchado, casaBusca } from "./Busca";
import { ALCANCE_TABULEIRO, LIM_DND, NOME_ATR, SEIS, avaliarMagia, custoDnd, descreverDnd, propostasDeSkill, skillsDoSistema } from "../jogo/dnd";
import { AbaAoVivo, AbaBestiario, AbaCombate, AbaMesa, ExtrasMapa, ListaConsumiveis, SecaoMapasSalvos, SecaoEncontros } from "./PainelMestreExtras";

type Chamar = (metodo: string, caminho: string, corpo?: unknown, ok?: string) => Promise<boolean>;
export type Aba = "sessao" | "combate" | "aovivo" | "personagens" | "arquetipos" | "skills" | "itens" | "bestiario" | "encontros" | "mapa" | "mesa";
export type ModoMesa = "preparar" | "jogar";

/** As seções de cada modo, na ordem do menu (ícone, nome, para que serve). */
export const SECOES: Record<ModoMesa, [Aba, string, string, string][]> = {
  preparar: [
    ["sessao", "📋", "Sessão", "Checklist do que falta, notas fixadas e o que está pronto para a próxima sessão"],
    ["personagens", "👥", "Personagens", "Heróis e NPCs da mesa"],
    ["arquetipos", "🧭", "Arquétipos", "Modelos opcionais para montar personagens"],
    ["bestiario", "🐺", "Bestiário", "Modelos de monstros e encontros prontos"],
    ["encontros", "🗡️", "Encontros", "Lutas prontas: mapa e inimigos para carregar de uma vez"],
    ["skills", "✨", "Skills", "Magias, golpes e habilidades"],
    ["itens", "🎒", "Itens", "Armas, armaduras, amuletos e consumíveis"],
    ["mapa", "🗺️", "Mapa", "Mapas salvos, tamanho, fundo, cenário, clima e névoa"],
    ["mesa", "📒", "Mesa", "Anotações, backup e biblioteca"],
  ],
  jogar: [
    ["sessao", "📋", "Sessão", "Checklist, notas fixadas, onde o grupo está, lutas prontas, baú e NPC rápido"],
    ["combate", "⚔️", "Combate", "Iniciativa, tempo, testes e condições"],
    ["aovivo", "🎭", "Ao vivo", "Revelar, som, clima, névoa e anotações"],
    ["personagens", "👥", "Personagens", "Fichas, vida e posição"],
    ["encontros", "🗡️", "Encontros", "Carregar uma luta pronta"],
  ],
};

const FACES = [1, 2, 3, 4, 5, 6, 8, 10, 12];

/**
 * O painel do mestre. Em "preparar" é a tela de montar a aventura (menu lateral + formulário);
 * em "jogar" é uma gaveta só com o que se usa durante a sessão.
 */
export function PainelMestre({ mesa, chamar, modo, setModo, aberto, aoFechar, abrirImagem, abrirMochila, modoMesa, aba, setAba, irPara }: {
  mesa: Mesa; chamar: Chamar; modo: Modo; setModo: (m: Modo) => void; aberto: boolean; aoFechar: () => void;
  abrirImagem: (personagemId: number) => void;
  abrirMochila: (personagemId: number) => void;
  modoMesa: ModoMesa;
  aba: Aba;
  setAba: (a: Aba) => void;
  /** Vai para uma aba, trocando para "preparar" se ela só existe lá (skills, mapa...). */
  irPara: (a: Aba) => void;
}) {
  // arquétipos são do D&D
  const secoes = SECOES[modoMesa];
  const atual = secoes.find(([id]) => id === aba) ?? secoes[0];
  if (!aberto && modoMesa === "jogar") return null;
  return (
    <aside className={`painel-mestre painel-${modoMesa}`} aria-label={modoMesa === "preparar" ? "Preparar a aventura" : "Ferramentas do mestre"}>
      <nav className="abas" role="tablist" aria-orientation={modoMesa === "preparar" ? "vertical" : "horizontal"}>
        {secoes.map(([id, icone, nome, dica]) => (
          <button key={id} role="tab" aria-selected={atual[0] === id} className={atual[0] === id ? "ativa" : ""} onClick={() => setAba(id)} title={dica}>
            <span className="aba-icone" aria-hidden>{icone}</span><span className="aba-nome">{nome}</span>
          </button>
        ))}
        {modoMesa === "jogar" && <button className="fechar" onClick={aoFechar} aria-label="Fechar painel" title="Fechar">✕</button>}
      </nav>
      <div className="painel-corpo">
        {modoMesa === "preparar" && (
          <header className="painel-cabeca"><h2>{atual[2]}</h2><p className="sutil">{atual[3]}</p></header>
        )}
        {atual[0] === "sessao" && <AbaSessao mesa={mesa} chamar={chamar} irPara={irPara} preparando={modoMesa === "preparar"} />}
        {atual[0] === "combate" && <AbaCombate mesa={mesa} chamar={chamar} />}
        {atual[0] === "aovivo" && <AbaAoVivo mesa={mesa} chamar={chamar} modo={modo} setModo={setModo} />}
        {atual[0] === "personagens" && <AbaPersonagens mesa={mesa} chamar={chamar} setModo={setModo} abrirImagem={abrirImagem} abrirMochila={abrirMochila} />}
        {atual[0] === "arquetipos" && <AbaArquetipos mesa={mesa} chamar={chamar} />}
        {atual[0] === "skills" && <AbaSkills mesa={mesa} chamar={chamar} />}
        {atual[0] === "itens" && <AbaItens mesa={mesa} chamar={chamar} />}
        {atual[0] === "mapa" && <AbaMapa mesa={mesa} chamar={chamar} modo={modo} setModo={setModo} />}
        {atual[0] === "bestiario" && <AbaBestiario mesa={mesa} chamar={chamar} />}
        {atual[0] === "encontros" && (
          <div className="aba form">
            <SecaoEncontros mesa={mesa} chamar={chamar} titulo={false} />
          </div>
        )}
        {atual[0] === "mesa" && <AbaMesa mesa={mesa} chamar={chamar} />}
      </div>
    </aside>
  );
}

// =================================================================== personagens

const novoPersonagem = (): Personagem => ({
  id: 0, nome: "", classe: "guerreiro", cor: "#c0392b", npc: true, jogadorId: null, historia: "", imagem: null, level: 1, xp: 0, ouro: 0, inventario: [],
  vidaAtual: 0, x: null, y: null,
  armaId: null, armaduraId: null, amuletoId: null, skillIds: [], dnd: fichaDndPadrao(),
  dnd2: {} as Personagem["dnd2"], calc: {} as Personagem["calc"],
});

function AbaPersonagens({ mesa, chamar, setModo, abrirImagem, abrirMochila }: {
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
function EquipDnd({ mesa, p, muda }: { mesa: Mesa; p: Personagem; muda: <K extends keyof Personagem>(k: K, v: Personagem[K]) => void }) {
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
const TAMANHOS: [number, string, string][] = [
  [1, "Médio", "Pequeno ou médio: gente, goblin, lobo"],
  [2, "Grande", "Grande: ogro, urso, cavalo, aranha gigante"],
  [3, "Enorme", "Enorme: gigante, dragão jovem, elemental"],
  [4, "Imenso", "Imenso: dragão ancião, kraken, titã"],
];

function FormPersonagem({ mesa, inicial, chamar, aoFechar }: { mesa: Mesa; inicial: Personagem; chamar: Chamar; aoFechar: () => void }) {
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

export const novaSkill = (): Skill => ({
  id: 0, nome: "", historia: "", categoria: "Dano", formato: "Alvo", alcance: 1, tamanhoArea: 1,
  quantidade: 1, faces: 10, atributo: "Int", afeta: "Inimigos", duracaoBuff: 2, som: "", condicao: "", superficie: "",
  sistema: "dnd", uso: "acao", nivelMagia: 0, teste: "ataque", resistencia: "Des", metadeSePassar: true,
});

/** Algumas das skills de exemplo do D&D: se faltar alguma, a seção oferece trazer. */
const FALTAM_EXEMPLOS = ["Bola de Fogo", "Mísseis Mágicos", "Curar Ferimentos", "Golpe Poderoso", "Fuga Ágil", "Ímpeto"];

function AbaSkills({ mesa, chamar }: { mesa: Mesa; chamar: Chamar }) {
  const [editando, setEditando] = useState<Skill | null>(null);
  const [busca, setBusca] = useState("");
  if (editando) return <FormSkill inicial={editando} chamar={chamar} aoFechar={() => setEditando(null)} lim={mesa.limites} efeitos={mesa.efeitos} modelos={mesa.modelos ?? []} mesaId={mesa.id} />;
  const lista = skillsDoSistema(mesa);
  // procura no nome, na história, no que ela faz (dano, cura, área, condição...) e em quem tem
  const quemTem = (s: Skill) => mesa.personagens.filter((p) => p.skillIds.includes(s.id)).map((p) => p.nome).join(" ");
  const achadas = lista.filter((s) => casaBusca(busca, s.nome, s.historia, s.categoria, s.condicao, s.superficie, descreverDnd(s), custoDnd(s, true), quemTem(s)));
  const propostas = propostasDeSkill(mesa);
  return (
    <div className="aba">
      {!FALTAM_EXEMPLOS.every((n) => lista.some((x) => x.nome === n)) && (
        <p className="sutil">
          Quer um ponto de partida? <button className="botao mini" onClick={() => chamar("POST", "/skills/exemplos", undefined, "Skills de exemplo na mesa")}>Trazer as skills de exemplo</button>
          {" "}Bola de Fogo, Mísseis Mágicos, Curar Ferimentos, golpes de guerreiro e golpes de monstro. Elas chegam sem dono; edite à vontade.
        </p>
      )}
      {propostas.length > 0 && (
        <section className="propostas">
          <h3>💡 Propostas dos jogadores <span className="sutil">{propostas.length}</span></h3>
          <ul className="lista-itens">
            {propostas.map((s) => <PropostaSkill key={s.id} s={s} mesa={mesa} chamar={chamar} aoAjustar={() => setEditando(s)} />)}
          </ul>
        </section>
      )}
      <button className="botao principal" onClick={() => setEditando(novaSkill())}>Novo ataque ou magia</button>
      {lista.length === 0 && <p className="sutil">Nenhuma skill ainda. Crie do zero ou traga as de exemplo; ao criar, a tela compara o dano com o que costuma funcionar no 5e para o nível.</p>}
      {lista.length > 0 && <CampoBusca valor={busca} aoMudar={setBusca} placeholder="Buscar: nome, fogo, cura, truque, quem tem…" total={lista.length} achados={achadas.length} />}
      {busca && achadas.length === 0 && <NadaAchado busca={busca} />}
      <ul className="lista-itens">
        {achadas.map((s) => (
          <li key={s.id} className="skill-na-lista">
            <span className="skill-lista-icone" aria-hidden><IconeSkill s={s} tamanho={34} /></span>
            <div className="item-texto">
              <strong>{s.nome} <span className="sutil">· {custoDnd(s, true)}</span></strong>
              <span className="sutil">{descreverDnd(s)}</span>
            </div>
            <div className="item-botoes"><button onClick={() => setEditando(s)}>Editar</button></div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Uma proposta de skill de jogador, para o mestre aprovar, ajustar ou recusar. */
function PropostaSkill({ s, mesa, chamar, aoAjustar }: { s: Skill; mesa: Mesa; chamar: Chamar; aoAjustar: () => void }) {
  const [recusando, setRecusando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const para = mesa.personagens.find((p) => p.id === s.propostaPara);
  const quem = mesa.jogadores.find((j) => j.id === s.propostaPor);
  const aviso = avaliarMagia(s);
  return (
    <li className="proposta">
      <div className="item-texto">
        <strong>{s.nome} <span className="sutil">· {custoDnd(s, true)}</span></strong>
        <span className="sutil">{quem?.nome ?? "Um jogador"} propôs para {para?.nome ?? "?"} · {descreverDnd(s)}</span>
        {s.historia && <em>{s.historia}</em>}
        {aviso && <span className={`aviso-equilibrio ${aviso.nivel}`}>{aviso.nivel === "ok" ? "✓ " : "⚠ "}{aviso.texto}</span>}
      </div>
      {recusando ? (
        <form className="linha" onSubmit={async (e) => {
          e.preventDefault();
          await chamar("DELETE", `/skills/${s.id}/proposta?motivo=${encodeURIComponent(motivo)}`, undefined, "Proposta recusada");
        }}>
          <input autoFocus value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={200} placeholder="Por quê? (opcional, só quem propôs vê)" aria-label="Motivo" />
          <button type="submit" className="botao mini perigo">Recusar</button>
          <button type="button" className="botao mini" onClick={() => setRecusando(false)}>Voltar</button>
        </form>
      ) : (
        <div className="item-botoes">
          <button className="principal" onClick={() => chamar("POST", `/skills/${s.id}/aprovar`, undefined, `${para?.nome ?? "O personagem"} aprendeu ${s.nome}`)}>Aprovar</button>
          <button onClick={aoAjustar} title="Abre o construtor; salve e depois aprove">Ajustar</button>
          <button onClick={() => setRecusando(true)}>Recusar</button>
        </div>
      )}
    </li>
  );
}

/** Desenho pequeno mostrando o formato da skill. */
function PreviaForma({ s }: { s: Skill }) {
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
function EditorHitbox({ casas, raio, max, categoria, aoMudar }: {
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

export function FormSkill({ inicial, chamar, aoFechar, lim: limBase, efeitos, modelos, aoSalvar, titulo, textoBotao, mesaId }: {
  inicial: Skill; chamar: Chamar; aoFechar: () => void; lim: Mesa["limites"]; efeitos: Mesa["efeitos"]; modelos: Personagem[];
  /** Com a mesa, o mestre pode subir o ícone da skill (só depois de salva). */
  mesaId?: string;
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
            <p className="sutil">{s.uso === "bonus" ? "Gasta a ação bônus." : "Gasta a ação."}</p></div>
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
          {ehBuff ? (
            <label title="0 = não mexe no atributo: a skill só deixa a condição escolhida abaixo (Bênção, Invisibilidade)">Valor do buff (±{lim.buffValorMax}, 0 = só a condição)<input type="number" min={-lim.buffValorMax} max={lim.buffValorMax} value={s.quantidade}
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
          {!(s.usaArma && s.categoria === "Dano") && <label>{ehBuff ? "Atributo buffado" : "Atributo (dano)"}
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
function VisualSkill({ s, muda }: { s: Skill; muda: <K extends keyof Skill>(k: K, v: Skill[K]) => void }) {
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

function AbaItens({ mesa, chamar }: { mesa: Mesa; chamar: Chamar }) {
  return <AbaItensDnd mesa={mesa} chamar={chamar} rodape={(busca) => <ListaConsumiveis mesa={mesa} chamar={chamar} busca={busca} />} />;
}

// ========================================================================== mapa

function AbaMapa({ mesa, chamar, modo, setModo }: { mesa: Mesa; chamar: Chamar; modo: Modo; setModo: (m: Modo) => void }) {
  const [larg, setLarg] = useState(mesa.mapa.largura);
  const [alt, setAlt] = useState(mesa.mapa.altura);
  const [enviando, setEnviando] = useState(false);
  const minL = 18, minA = 12;
  const mudarFundo = (imagemFundo: string | null) => chamar("PUT", "/mapa", { largura: mesa.mapa.largura, altura: mesa.mapa.altura, imagemFundo });

  return (
    <div className="aba form">
      <SecaoMapasSalvos mesa={mesa} chamar={chamar} />
      <h3>Tamanho</h3>
      <div className="linha">
        <label>Colunas<input type="number" min={minL} max={40} value={larg} onChange={(e) => setLarg(Number(e.target.value))} /></label>
        <label>Linhas<input type="number" min={minA} max={40} value={alt} onChange={(e) => setAlt(Number(e.target.value))} /></label>
        <button type="button" className="botao" onClick={() => chamar("PUT", "/mapa", { largura: Math.max(minL, larg), altura: Math.max(minA, alt), imagemFundo: mesa.mapa.imagemFundo }, "Tabuleiro redimensionado")}>Aplicar</button>
      </div>
      {(
        <p className="sutil">
          Cada um anda 6 casas (12 com a Disparada). Mínimo {minL}×{minA}: os grupos começam a uns 2 turnos de distância
          e sobra espaço para flanquear. Bom para jogar: 24×16. Para salas pequenas, monte paredes dentro do mapa.
          {(larg < minL || alt < minA) && <strong> Abaixo do mínimo: vai ficar {Math.max(minL, larg)}×{Math.max(minA, alt)}.</strong>}
        </p>
      )}

      <h3>Fundo</h3>
      <div className="fundos">
        {FUNDOS.map((f) => (
          <button type="button" key={f.id} className={mesa.mapa.imagemFundo === `preset:${f.id}` ? "ativo" : ""}
            style={{ background: fundoCss(`preset:${f.id}`, 14) }} onClick={() => mudarFundo(`preset:${f.id}`)}>
            <span>{f.nome}</span>
          </button>
        ))}
      </div>
      <label className="upload">
        {enviando ? "Enviando…" : "Enviar imagem própria (PNG, JPG, WEBP)"}
        <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={enviando} onChange={async (e) => {
          const arq = e.target.files?.[0];
          if (!arq) return;
          setEnviando(true);
          const fd = new FormData();
          fd.append("imagem", await comprimirImagem(arq));
          await chamar("POST", "/mapa/fundo", fd, "Fundo trocado");
          setEnviando(false);
          e.target.value = "";
        }} />
      </label>
      <p className="sutil">Dica: uma imagem que já tem o desenho do lugar (deserto, masmorra) fica ótima; a grade é desenhada por cima.</p>

      <h3>Cenário</h3>
      <p className="sutil">Escolha um objeto e clique ou arraste no tabuleiro. Passe o mouse para ver o que cada um bloqueia.</p>
      <div className="paleta-objetos">
        {Object.entries(mesa.efeitos.objetos).map(([tipo, d]) => {
          const ativo = modo.tipo === "objeto" && modo.objeto === tipo;
          return (
            <button key={tipo} type="button" className={`botao ${ativo ? "principal" : ""}`} aria-pressed={ativo}
              title={d.descricao} onClick={() => setModo(ativo ? { tipo: "nada" } : { tipo: "objeto", objeto: tipo })}>
              <span aria-hidden>{d.emoji}</span> {d.nome}
              <small>{d.bloqueiaPasso ? (d.bloqueiaVisao ? "bloqueia tudo" : "dá pra mirar") : "dá pra entrar"}</small>
            </button>
          );
        })}
        <button type="button" className={`botao ${modo.tipo === "objeto" && !modo.objeto ? "principal" : ""}`}
          onClick={() => setModo(modo.tipo === "objeto" && !modo.objeto ? { tipo: "nada" } : { tipo: "objeto", objeto: "" })}>
          <span aria-hidden>🧽</span> Apagar<small>arraste por cima</small>
        </button>
      </div>
      <button type="button" className="botao perigo" onClick={() => confirm("Tirar todos os objetos do mapa?") && chamar("DELETE", "/mapa/obstaculos", undefined, "Cenário limpo")}>Limpar o cenário</button>
      <ExtrasMapa mesa={mesa} chamar={chamar} modo={modo} setModo={setModo} />
    </div>
  );
}
