// =============================================================
//  Painel da sessão (aba "Sessão" do mestre, nos dois modos):
//  o checklist, as notas fixadas, onde o grupo está com as lutas
//  prontas, o que espera no baú e o gerador de NPC. É um resumo:
//  cada parte leva para a aba onde se mexe de verdade.
// =============================================================
import { useMemo } from "react";
import type { Mesa } from "../tipos";
import { checklist, type Destino } from "../jogo/checklist";
import { GeradorNpc } from "./GeradorNpc";

type Chamar = (metodo: string, caminho: string, corpo?: unknown, ok?: string) => Promise<boolean>;

const abrirBau = () => window.dispatchEvent(new Event("abrirBau"));

export function AbaSessao({ mesa, chamar, irPara, preparando }: {
  mesa: Mesa; chamar: Chamar; irPara: (aba: Exclude<Destino, "bau">) => void; preparando: boolean;
}) {
  const itens = useMemo(() => checklist(mesa), [mesa]);
  const faltas = itens.filter((i) => i.nivel === "falta").length;
  const fixadas = (mesa.topicos ?? []).flatMap((t) => t.notas.filter((n) => n.fixada).map((n) => ({ ...n, topico: t.nome })));
  const caminho = mesa.jornada.caminho;
  const lugar = caminho[caminho.length - 1];
  const prep = mesa.jornada.tabuleiro;
  const encontros = mesa.encontros ?? [];
  const bau = mesa.bau ?? [];
  const guardados = bau.filter((e) => e.revelacoes.length === 0);
  const nomeItem = (tipo?: string | null, id?: number | null) =>
    !id ? null : (tipo === "consumivel" ? mesa.consumiveis : mesa.equipamentos).find((x) => x.id === id)?.nome ?? null;
  const ir = (d: Destino) => (d === "bau" ? abrirBau() : irPara(d));
  // anotações moram em "Ao vivo" quando joga e em "Mesa" quando prepara
  const abaNotas = preparando ? "mesa" : "aovivo";

  const carregarEncontro = (id: number, nome: string) =>
    confirm(`Carregar "${nome}"? Os NPCs que estão no tabuleiro saem.`) && chamar("POST", `/encontros/${id}/carregar`, undefined, "Encontro carregado");

  return (
    <div className="aba form aba-sessao">
      <section className="sessao-bloco">
        <h3>✅ Checklist {itens.length > 0 && <span className="sutil">· {faltas ? `${faltas} falta${faltas > 1 ? "m" : ""}, ` : ""}{itens.length - faltas} dica{itens.length - faltas === 1 ? "" : "s"}</span>}</h3>
        {itens.length === 0 ? <p className="sessao-pronto">Tudo pronto para jogar.</p> : (
          <ul className="checklist">
            {itens.map((i) => (
              <li key={i.chave} className={i.nivel}>
                <span className="checklist-icone" aria-label={i.nivel === "falta" ? "Falta" : "Dica"}>{i.nivel === "falta" ? "⚠" : "💡"}</span>
                <span className="checklist-texto">{i.texto}</span>
                {i.onde && <button type="button" className="link" onClick={() => ir(i.onde!)}>{i.onde === "bau" ? "Abrir o baú" : "Ir"}</button>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="sessao-bloco">
        <h3>📌 Notas fixadas</h3>
        {fixadas.length === 0 ? (
          <p className="sutil">Fixe até 3 notas do caderno (📌 no ⤢ Expandir) e elas aparecem aqui durante o jogo.</p>
        ) : fixadas.map((n) => (
          <article key={n.id} className="nota-fixada">
            <h4>{n.titulo} <span className="sutil">· {n.topico}</span></h4>
            <div className="nota-fixada-texto">{n.texto || <span className="sutil">(vazia)</span>}</div>
          </article>
        ))}
        <button type="button" className="link" onClick={() => irPara(abaNotas)}>Abrir o caderno</button>
      </section>

      <section className="sessao-bloco">
        <h3>📍 Onde o grupo está</h3>
        <p>{caminho.length ? caminho.map((c) => c.nome).join(" › ") : `No mapa do mundo${mesa.jornada.mundo ? ` (${mesa.jornada.mundo})` : ""}`}</p>
        {lugar && prep && (
          <div className="linha sessao-preparado">
            <span>Preparado para {lugar.nome}: <strong>{prep.nome ?? (prep.tipo === "encontro" ? "encontro" : "mapa")}</strong></span>
            <button type="button" className="botao" onClick={() => prep.tipo === "encontro"
              ? carregarEncontro(prep.id, prep.nome ?? "encontro")
              : chamar("POST", `/mapas/${prep.id}/carregar`, undefined, "Mapa aberto")}>Carregar</button>
          </div>
        )}
        {encontros.length > 0 && (
          <>
            <h4>Lutas prontas</h4>
            <ul className="sessao-lista">
              {encontros.slice(0, 6).map((e) => (
                <li key={e.id}>
                  <span>{e.nome} <span className="sutil">· {e.inimigos} inimigo{e.inimigos === 1 ? "" : "s"}{e.temSaque ? " · 💰" : ""}</span></span>
                  <button type="button" className="link" onClick={() => carregarEncontro(e.id, e.nome)}>Carregar</button>
                </li>
              ))}
            </ul>
            {encontros.length > 6 && <button type="button" className="link" onClick={() => irPara("encontros")}>Ver os {encontros.length}</button>}
          </>
        )}
      </section>

      <section className="sessao-bloco">
        <h3>🎁 No baú</h3>
        {guardados.length === 0 ? <p className="sutil">Nada esperando para ser revelado.</p> : (
          <ul className="sessao-lista">
            {guardados.slice(0, 8).map((e) => {
              const item = nomeItem(e.itemTipo, e.itemId);
              return <li key={e.id}><span>{item ? "🎁 " : "🎬 "}{e.titulo}{item && <span className="sutil"> · {item}</span>}</span></li>;
            })}
          </ul>
        )}
        <button type="button" className="link" onClick={abrirBau}>Abrir o baú</button>
      </section>

      <details className="sessao-bloco sessao-npc">
        <summary><h3>🎲 NPC rápido</h3></summary>
        <GeradorNpc chamar={chamar} />
      </details>
    </div>
  );
}
