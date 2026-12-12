import { useState } from "react";
import type { Arquetipo, AtributoDnd, Mesa, Personagem } from "../tipos";
import { MATRIZ_PADRAO, NOME_ATR, SEIS, SIGLA, espacosPara, mod, vidaSugerida } from "../jogo/dnd";
import { resumoItem } from "../jogo/itens";
import { CampoBusca, NadaAchado, casaBusca } from "./Busca";

type Chamar = (metodo: string, caminho: string, corpo?: unknown, ok?: string) => Promise<boolean>;

const NOME_CONJ: Record<Arquetipo["conjurador"], string> = {
  completo: "Conjurador completo", meio: "Meio conjurador", nenhum: "Sem magia", manual: "Espaços escritos à mão",
};
const NOME_EXTRA = ["Sem ataque extra", "Ataque extra no 5", "Ataque extra no 5 e no 11", "Ataque extra no 5, 11 e 20"];

const novoArquetipo = (): Arquetipo => ({
  id: 0, nome: "", descricao: "", dadoVida: 8, resistencias: [], prioridade: [...SEIS], atributoMagia: "Int",
  conjurador: "nenhum", ataquesExtras: 0, deslocamento: 6, armaId: null, armaduraId: null, secundariaId: null,
});

/** Uma linha curta do que o arquétipo traz. */
export function resumoArquetipo(a: Arquetipo) {
  return [`d${a.dadoVida}`, NOME_CONJ[a.conjurador], a.ataquesExtras ? NOME_EXTRA[a.ataquesExtras] : "",
    `foco ${a.prioridade.slice(0, 2).map((x) => SIGLA[x]).join(" e ")}`].filter(Boolean).join(" · ");
}

/**
 * Aplica um arquétipo no personagem que está sendo editado (só no formulário: nada é salvo até clicar em Salvar).
 * comAtributos: também põe a matriz padrão na ordem de prioridade e a vida sugerida.
 */
export function aplicarArquetipo(p: Personagem, a: Arquetipo, mesa: Mesa, comAtributos: boolean): Personagem {
  const f = { ...p.dnd };
  f.dadoVida = a.dadoVida;
  f.resistencias = [...a.resistencias];
  f.atributoMagia = a.atributoMagia;
  f.conjurador = a.conjurador;
  f.ataquesExtras = a.ataquesExtras;
  f.deslocamento = a.deslocamento;
  if (a.conjurador !== "manual") f.espacos = espacosPara(a.conjurador, p.level);
  if (comAtributos) {
    a.prioridade.forEach((atr, i) => { f[atr.toLowerCase() as "for"] = MATRIZ_PADRAO[i] ?? 8; });
    f.ca = 10 + mod(f.des);
    f.vidaMax = vidaSugerida(f.dadoVida, p.level, f.con);
  }
  const existe = (id: number | null) => (id && mesa.equipamentos.some((e) => e.id === id) ? id : null);
  return {
    ...p, dnd: f,
    armaId: existe(a.armaId) ?? p.armaId,
    armaduraId: existe(a.armaduraId) ?? p.armaduraId,
    secundariaId: existe(a.secundariaId) ?? p.secundariaId,
  };
}

/** No formulário do personagem: escolher um arquétipo e aplicar. */
export function EscolherArquetipo({ mesa, p, setP }: { mesa: Mesa; p: Personagem; setP: (p: Personagem) => void }) {
  const lista = mesa.arquetipos ?? [];
  const [id, setId] = useState<number | "">("");
  const [comAtributos, setComAtributos] = useState(true);
  const [aplicado, setAplicado] = useState<string | null>(null);
  if (lista.length === 0) return null;
  const a = lista.find((x) => x.id === id);
  return (
    <fieldset className="arquetipo-escolha">
      <legend>Começar por um arquétipo <span className="sutil">(opcional: preenche a ficha uma vez, depois mude o que quiser)</span></legend>
      <div className="linha">
        <select value={id} onChange={(e) => { setId(e.target.value ? Number(e.target.value) : ""); setAplicado(null); }} aria-label="Arquétipo">
          <option value="">Escolha…</option>
          {lista.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
        </select>
        <label className="check" title="Matriz padrão na ordem do arquétipo, CA sem armadura e vida sugerida para o nível">
          <input type="checkbox" checked={comAtributos} onChange={(e) => setComAtributos(e.target.checked)} />Também atributos e vida
        </label>
        <button type="button" className="botao" disabled={!a} onClick={() => { if (a) { setP(aplicarArquetipo(p, a, mesa, comAtributos)); setAplicado(a.nome); } }}>Aplicar</button>
      </div>
      {a && <p className="sutil">{resumoArquetipo(a)}. {a.descricao}</p>}
      {aplicado && <p className="aviso-equilibrio ok">✓ {aplicado} aplicado no formulário. Confira e clique em Salvar. As skills não mudam.</p>}
    </fieldset>
  );
}

// =================================================================== seção no Preparar

export function AbaArquetipos({ mesa, chamar }: { mesa: Mesa; chamar: Chamar }) {
  const [editando, setEditando] = useState<Arquetipo | null>(null);
  const [confirmar, setConfirmar] = useState<number | null>(null);
  const [busca, setBusca] = useState("");
  const propostas = (mesa.arquetipos ?? []).filter((a) => a.proposta);
  const todos = (mesa.arquetipos ?? []).filter((a) => !a.proposta);
  const lista = todos.filter((a) => casaBusca(busca, a.nome, a.descricao, resumoArquetipo(a)));
  if (editando) return <FormArquetipo mesa={mesa} inicial={editando} chamar={chamar} aoFechar={() => setEditando(null)} />;
  const faltaPadrao = ["Combatente", "Conjurador", "Especialista", "Híbrido"].some((n) => !todos.some((a) => a.nome === n));
  return (
    <div className="aba">
      <p className="sutil">
        Arquétipos são modelos de referência para montar personagens: dado de vida, atributos mais importantes, magia,
        ataque extra e equipamento sugerido. São opcionais: ninguém precisa ter um, e eles não decidem as skills de ninguém.
        Para usar, abra um personagem em Personagens → Editar e escolha "Começar por um arquétipo".
      </p>
      {propostas.length > 0 && (
        <>
          <h3>Estilos dos jogadores para aprovar</h3>
          <ul className="lista-itens lista-arquetipos">
            {propostas.map((a) => {
              const quem = mesa.jogadores.find((j) => j.id === a.propostaPor)?.nome ?? "um jogador";
              const heroi = mesa.personagens.find((p) => p.id === a.propostaPara)?.nome;
              return (
                <li key={a.id} className="proposta-arq">
                  <div>
                    <strong>{a.nome}<span className="selo-proposta">de {quem}{heroi ? ` · ${heroi}` : ""}</span></strong>
                    <span className="sutil">{resumoArquetipo(a)}</span>
                    {a.descricao && <small>{a.descricao}</small>}
                  </div>
                  <div className="botoes">
                    <button className="botao mini principal" onClick={() => chamar("POST", `/arquetipos/${a.id}/aprovar`, undefined, "Estilo aprovado")}>Aprovar</button>
                    <button className="botao mini" onClick={() => setEditando(a)} title="Ajuste antes de aprovar">Editar</button>
                    <button className="botao mini perigo" onClick={() => confirm(`Não aprovar o estilo "${a.nome}"?`) && chamar("POST", `/arquetipos/${a.id}/recusar`, undefined, "Estilo recusado")}>Recusar</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <div className="linha">
        <button className="botao principal" onClick={() => setEditando(novoArquetipo())}>Novo arquétipo</button>
        {faltaPadrao && <button className="botao" onClick={() => chamar("POST", "/arquetipos/padrao", undefined, "Arquétipos prontos de volta")}>Trazer os 4 prontos</button>}
      </div>
      {todos.length === 0 && <p className="sutil">Nenhum arquétipo ainda.</p>}
      {todos.length > 4 && <CampoBusca valor={busca} aoMudar={setBusca} placeholder="Buscar arquétipo…" total={todos.length} achados={lista.length} />}
      {busca && lista.length === 0 && <NadaAchado busca={busca} />}
      <ul className="lista-itens lista-arquetipos">
        {lista.map((a) => (
          <li key={a.id} onMouseLeave={() => setConfirmar((c) => (c === a.id ? null : c))}>
            <div>
              <strong>{a.nome}</strong>
              <span className="sutil">{resumoArquetipo(a)}</span>
              {a.descricao && <small>{a.descricao}</small>}
            </div>
            <div className="botoes">
              <button className="botao mini" onClick={() => setEditando(a)}>Editar</button>
              <button className="botao mini" onClick={() => chamar("POST", `/arquetipos/${a.id}/duplicar`, undefined, "Arquétipo duplicado")}>Duplicar</button>
              <button className="botao mini perigo" onClick={() => {
                if (confirmar !== a.id) { setConfirmar(a.id); return; }
                setConfirmar(null); chamar("DELETE", `/arquetipos/${a.id}`, undefined, "Arquétipo apagado");
              }}>{confirmar === a.id ? "Apagar mesmo?" : "Apagar"}</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function FormArquetipo({ mesa, inicial, chamar, aoFechar }: { mesa: Mesa; inicial: Arquetipo; chamar: Chamar; aoFechar: () => void }) {
  const [a, setA] = useState<Arquetipo>({ ...inicial, prioridade: [...inicial.prioridade], resistencias: [...inicial.resistencias] });
  const muda = <K extends keyof Arquetipo>(k: K, v: Arquetipo[K]) => setA((x) => ({ ...x, [k]: v }));
  const novo = inicial.id === 0;
  const subir = (i: number) => setA((x) => {
    if (i <= 0) return x;
    const pr = [...x.prioridade]; [pr[i - 1], pr[i]] = [pr[i], pr[i - 1]];
    return { ...x, prioridade: pr };
  });
  const armas = mesa.equipamentos.filter((e) => e.tipo === "Arma");
  const armaduras = mesa.equipamentos.filter((e) => e.tipo === "Armadura");
  const maoLivre = mesa.equipamentos.filter((e) => e.tipo === "Escudo" || (e.tipo === "Arma" && (e.propriedades ?? []).includes("leve")));
  // prévia: como fica um personagem de nível 1 e de nível 5
  const prev = (n: number) => {
    const con = MATRIZ_PADRAO[a.prioridade.indexOf("Con")] ?? 10;
    const esp = espacosPara(a.conjurador === "manual" ? "nenhum" : a.conjurador, n).filter((x) => x > 0);
    const ataques = 1 + [5, 11, 20].slice(0, a.ataquesExtras).filter((x) => n >= x).length;
    return `nível ${n}: vida ≈${vidaSugerida(a.dadoVida, n, con)}, ${ataques} ataque${ataques > 1 ? "s" : ""} por ação${esp.length ? `, espaços ${esp.join("/")}` : ""}`;
  };
  return (
    <form className="aba form" onSubmit={async (e) => {
      e.preventDefault();
      const ok = novo ? await chamar("POST", "/arquetipos", a, "Arquétipo criado") : await chamar("PUT", `/arquetipos/${a.id}`, a, "Arquétipo salvo");
      if (ok) aoFechar();
    }}>
      <h3>{novo ? "Novo arquétipo" : `Editar ${inicial.nome}`}</h3>
      <label>Nome<input value={a.nome} onChange={(e) => muda("nome", e.target.value)} required maxLength={40} placeholder="Ex.: Guardião, Lâmina sombria, Druida da colina" /></label>
      <label>Estilo de combate e ideia<textarea rows={3} maxLength={600} value={a.descricao} onChange={(e) => muda("descricao", e.target.value)}
        placeholder="Como ele luta, o que costuma carregar, que tipo de skill combina com ele." /></label>

      <fieldset className="prioridade-arquetipo">
        <legend>Atributos, do mais importante para o menos <span className="sutil">(a matriz padrão vai nessa ordem)</span></legend>
        <ol>
          {a.prioridade.map((atr, i) => (
            <li key={atr}>
              <span>{MATRIZ_PADRAO[i]}</span> <strong>{NOME_ATR[atr]}</strong>
              <button type="button" className="botao mini" disabled={i === 0} onClick={() => subir(i)} aria-label={`Subir ${NOME_ATR[atr]}`}>▲</button>
              <button type="button" className="botao mini" disabled={i === 5} onClick={() => subir(i + 1)} aria-label={`Descer ${NOME_ATR[atr]}`}>▼</button>
            </li>
          ))}
        </ol>
      </fieldset>

      <div className="linha">
        <label>Dado de vida
          <select value={a.dadoVida} onChange={(e) => muda("dadoVida", Number(e.target.value))}>
            {[6, 8, 10, 12].map((d) => <option key={d} value={d}>d{d}{d === 6 ? " (frágil)" : d === 12 ? " (muito robusto)" : ""}</option>)}
          </select>
        </label>
        <label>Deslocamento<input type="number" min={1} max={20} value={a.deslocamento} onChange={(e) => muda("deslocamento", Number(e.target.value))} /></label>
      </div>

      <fieldset className="resist-dnd">
        <legend>Resistências proficientes <span className="sutil">(no 5e, costumam ser duas)</span></legend>
        {SEIS.map((x) => (
          <label key={x} className="check">
            <input type="checkbox" checked={a.resistencias.includes(x)}
              onChange={(e) => muda("resistencias", e.target.checked ? [...a.resistencias, x] : a.resistencias.filter((y) => y !== x))} />
            {SIGLA[x]}
          </label>
        ))}
      </fieldset>

      <div className="linha">
        <label>Magia
          <select value={a.conjurador} onChange={(e) => muda("conjurador", e.target.value as Arquetipo["conjurador"])}>
            {(["completo", "meio", "nenhum", "manual"] as const).map((c) => <option key={c} value={c}>{NOME_CONJ[c]}</option>)}
          </select>
        </label>
        <label>Atributo de magia
          <select value={a.atributoMagia} onChange={(e) => muda("atributoMagia", e.target.value as AtributoDnd)}>
            {SEIS.map((x) => <option key={x} value={x}>{NOME_ATR[x]}</option>)}
          </select>
        </label>
        <label>Ataque extra
          <select value={a.ataquesExtras} onChange={(e) => muda("ataquesExtras", Number(e.target.value))}>
            {NOME_EXTRA.map((n, i) => <option key={i} value={i}>{n}</option>)}
          </select>
        </label>
      </div>

      <fieldset>
        <legend>Equipamento sugerido <span className="sutil">(opcional)</span></legend>
        <div className="linha">
          {([["Arma", "armaId", armas], ["Armadura", "armaduraId", armaduras], ["Outra mão", "secundariaId", maoLivre]] as const).map(([rot, k, itens]) => (
            <label key={k}>{rot}
              <select value={a[k] ?? ""} onChange={(e) => muda(k, e.target.value ? Number(e.target.value) : null)}>
                <option value="">Não mexe</option>
                {itens.map((e) => <option key={e.id} value={e.id}>{e.nome} ({resumoItem(e)})</option>)}
              </select>
            </label>
          ))}
        </div>
      </fieldset>

      <p className="previa">{prev(1)} · {prev(5)}</p>
      <div className="form-botoes">
        <button type="submit" className="botao principal">{novo ? "Criar arquétipo" : "Salvar"}</button>
        <button type="button" className="botao" onClick={aoFechar}>Cancelar</button>
      </div>
    </form>
  );
}
