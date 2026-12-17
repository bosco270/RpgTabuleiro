import { EnviarImagemItem, IconeItem } from "../ImagemItem";
import { useState } from "react";
import { casaBusca } from "../Busca";
import type { Atributo, AtributoDnd, Consumivel, Mesa } from "../../tipos";
import { resumoConsumivel } from "../../jogo/itens";
import { SEIS, avaliarConsumivel, custoDnd, skillsDoSistema } from "../../jogo/dnd";
import type { Chamar } from "./chamar";

export const novoConsumivel = (): Consumivel => ({
  id: 0, nome: "", descricao: "", efeito: "Cura", quantidade: 2, faces: 4, alcance: 0, raio: 0, atributo: "For", valor: 2, duracao: 2,
  condicao: "", superficie: "", uso: "acao",
});

export function ListaConsumiveis({ mesa, chamar, busca = "" }: { mesa: Mesa; chamar: Chamar; busca?: string }) {
  const [editando, setEditando] = useState<Consumivel | null>(null);
  if (editando) return <FormConsumivel mesa={mesa} inicial={editando} chamar={chamar} aoFechar={() => setEditando(null)} />;
  return (
    <section>
      <h3>Consumíveis <button className="link" onClick={() => setEditando(novoConsumivel())}>+ novo</button></h3>
      <ul className="lista-itens">
        {mesa.consumiveis.filter((c) => casaBusca(busca, c.nome, c.descricao, c.efeito, c.efeito === "Livro" ? "livro" : c.efeito === "Pergaminho" ? "pergaminho" : "consumivel pocao")).map((c) => (
          <li key={c.id}>
            <IconeItem c={c} tamanho={32} />
            <div className="item-texto"><strong>{c.nome}</strong><span className="sutil">{resumoConsumivel(c, mesa.skills)}</span></div>
            <div className="item-botoes"><button onClick={() => setEditando(c)}>Editar</button></div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function FormConsumivel({ mesa, inicial, chamar, aoFechar }: { mesa: Mesa; inicial: Consumivel; chamar: Chamar; aoFechar: () => void }) {
  const [c, setC] = useState(inicial);
  const muda = <K extends keyof Consumivel>(k: K, v: Consumivel[K]) => setC((a) => ({ ...a, [k]: v }));
  const novo = inicial.id === 0;
  const avisos = avaliarConsumivel(c);
  const magias = skillsDoSistema(mesa);
  return (
    <form className="aba form" onSubmit={async (e) => {
      e.preventDefault();
      const ok = novo ? await chamar("POST", "/consumiveis", c, "Criado") : await chamar("PUT", `/consumiveis/${c.id}`, c, "Salvo");
      if (ok) aoFechar();
    }}>
      <h3>{novo ? "Novo consumível" : `Editar ${inicial.nome}`}</h3>
      <label>Nome<input value={c.nome} onChange={(e) => muda("nome", e.target.value)} required maxLength={40} /></label>
      <label>Descrição<textarea rows={2} value={c.descricao} onChange={(e) => muda("descricao", e.target.value)} maxLength={500} /></label>
      <EnviarImagemItem mesaId={mesa.id} tipo="consumivel" item={c} chamar={chamar} aoMudar={(url) => muda("imagem", url)} />
      <fieldset className="segmentos">
        <legend>O que faz</legend>
        {([["Cura", "Cura"], ["Dano", "Dano"], ["Buff", "Buff"], ["Remedio", "Remédio"], ["Pergaminho", "Pergaminho"], ["Livro", "Livro (ensina)"]] as const).map(([id, nome]) => (
          <button type="button" key={id} className={c.efeito === id ? "ativo" : ""} onClick={() => muda("efeito", id)}>{nome}</button>
        ))}
      </fieldset>
      {c.efeito === "Livro" && (
        <>
          <label>Ensina a skill
            <select value={c.skillId ?? ""} onChange={(e) => muda("skillId", e.target.value ? Number(e.target.value) : null)} required>
              <option value="">Escolha…</option>
              {magias.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </label>
          <p className="sutil">O personagem lê fora do combate, aprende a skill e o livro some. Dá para pôr na mochila de um inimigo como saque.</p>
        </>
      )}
      {c.efeito === "Pergaminho" && (
        <>
          <div className="linha">
            <label>Magia escrita
              <select value={c.skillId ?? ""} onChange={(e) => muda("skillId", e.target.value ? Number(e.target.value) : null)} required>
                <option value="">Escolha…</option>
                {magias.map((s) => <option key={s.id} value={s.id}>{s.nome} ({custoDnd(s)})</option>)}
              </select>
            </label>
            <label>Gasta<select value={c.uso ?? "acao"} onChange={(e) => muda("uso", e.target.value as "acao" | "bonus")}><option value="acao">Ação</option><option value="bonus">Ação bônus</option></select></label>
          </div>
          <p className="sutil">Lido no combate, lança a magia uma vez, com o alcance e a área dela, sem gastar espaço e sem precisar conhecer. Depois some. Pergaminho de magia de nível alto é raríssimo.</p>
        </>
      )}
      {c.efeito !== "Livro" && c.efeito !== "Pergaminho" && <>
      <div className="linha">
        {(c.efeito === "Cura" || c.efeito === "Dano") && (
          <label>Dados
            <span className="dados-escolha">
              <input type="number" min={1} max={20} value={c.quantidade} onChange={(e) => muda("quantidade", Number(e.target.value))} aria-label="Quantidade" />
              <span>d</span>
              <select value={c.faces} onChange={(e) => muda("faces", Number(e.target.value))} aria-label="Faces">{[2, 3, 4, 6, 8, 10, 12].map((f) => <option key={f} value={f}>{f}</option>)}</select>
              <span>+</span>
              <input type="number" min={0} max={30} value={c.bonusFixo ?? 0} onChange={(e) => muda("bonusFixo", Number(e.target.value))} aria-label="Bônus fixo" />
            </span>
          </label>
        )}
        {c.efeito === "Buff" && (
          <>
            <label>Atributo<select value={c.atributo} onChange={(e) => muda("atributo", e.target.value as Atributo)}>{SEIS.map((a) => <option key={a} value={a}>{a.toUpperCase()}</option>)}</select></label>
            <label>Valor<input type="number" min={-4} max={4} value={c.valor} onChange={(e) => muda("valor", Number(e.target.value))} /></label>
            <label>Turnos<input type="number" min={1} max={5} value={c.duracao} onChange={(e) => muda("duracao", Number(e.target.value))} /></label>
          </>
        )}
        <label>Alcance (0 = em si)<input type="number" min={0} max={30} value={c.alcance} onChange={(e) => muda("alcance", Number(e.target.value))} /></label>
        <label>Raio<input type="number" min={0} max={4} value={c.raio} onChange={(e) => muda("raio", Number(e.target.value))} /></label>
        <label>Gasta<select value={c.uso ?? "acao"} onChange={(e) => muda("uso", e.target.value as "acao" | "bonus")}><option value="acao">Ação</option><option value="bonus">Ação bônus</option></select></label>
      </div>
      {c.efeito === "Dano" && (
        <div className="linha">
          <label title="0 = acerta direto, sem teste">CD da resistência<input type="number" min={0} max={25} value={c.cd ?? 0} onChange={(e) => muda("cd", Number(e.target.value))} /></label>
          {(c.cd ?? 0) > 0 && <>
            <label>Resistência de
              <select value={c.resistencia ?? "Des"} onChange={(e) => muda("resistencia", e.target.value as AtributoDnd)}>
                {SEIS.map((a) => <option key={a} value={a}>{a.toUpperCase()}</option>)}
              </select>
            </label>
            <label className="check"><input type="checkbox" checked={c.metadeSePassar ?? true} onChange={(e) => muda("metadeSePassar", e.target.checked)} />Quem passa leva metade</label>
          </>}
        </div>
      )}
      <div className="linha">
        <label>Condição
          <select value={c.condicao} onChange={(e) => muda("condicao", e.target.value)}>
            <option value="">Nenhuma</option>
            {Object.entries(mesa.efeitos.condicoes).map(([id, x]) => <option key={id} value={id}>{x.emoji} {x.nome}</option>)}
          </select>
        </label>
        <label>Deixa no chão
          <select value={c.superficie} onChange={(e) => muda("superficie", e.target.value)}>
            <option value="">Nada</option>
            {Object.entries(mesa.efeitos.superficies).map(([id, x]) => <option key={id} value={id}>{x.emoji} {x.nome}</option>)}
          </select>
        </label>
      </div>
      </>}
      <p className="previa">{resumoConsumivel(c, mesa.skills)}</p>
      {avisos.map((a, i) => <p key={i} className={`aviso-equilibrio ${a.nivel}`}>{a.nivel === "ok" ? "✓ " : "⚠ "}{a.texto}</p>)}
      <div className="form-botoes">
        <button className="botao principal">{novo ? "Criar" : "Salvar"}</button>
        <button type="button" className="botao" onClick={aoFechar}>Cancelar</button>
        {!novo && <button type="button" className="botao perigo" onClick={async () => { if (confirm(`Apagar ${inicial.nome}? Some das mochilas também.`) && await chamar("DELETE", `/consumiveis/${inicial.id}`)) aoFechar(); }}>Apagar</button>}
      </div>
    </form>
  );
}

// ------------------------------------------------------------ mapas salvos
