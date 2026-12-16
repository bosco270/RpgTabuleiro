import { comprimirImagem } from "../../jogo/comprimir";
import { useState } from "react";
import type { Mesa } from "../../tipos";
import type { Modo } from "../Tabuleiro";
import { chamar as chamarApi } from "../../api";
import { ConfirmarDigitando } from "../ConfirmarDigitando";
import { AMBIENTES } from "../../jogo/som";
import { SecaoSistema } from "../Dnd";
import { SecaoNotas } from "../Caderno";
import type { Chamar } from "./chamar";
import { ExtrasMapa } from "./Mapa";

/** Revelar uma carta, imagem ou bilhete em tela cheia. */
export function SecaoRevelar({ mesa, chamar }: { mesa: Mesa; chamar: Chamar }) {
  const [titulo, setTitulo] = useState("");
  const [texto, setTexto] = useState("");
  const [imagem, setImagem] = useState<string | null>(null);
  const [para, setPara] = useState<number[]>([]);
  const [enviando, setEnviando] = useState(false);
  return (
    <section className="secao">
      <h3>Revelar agora</h3>
      <p className="sutil">Para improvisar: uma carta, um rosto, um lugar aparece em tela cheia. O que você preparou antes fica no 🗝 Baú, lá em cima.</p>
      <label>Título<input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="A carta do barão" maxLength={80} /></label>
      <label>Texto<textarea rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={4000} /></label>
      <label className="upload">
        {enviando ? "Enviando…" : imagem ? "Trocar imagem" : "Imagem (opcional)"}
        <input type="file" accept="image/*" onChange={async (e) => {
          const arq = e.target.files?.[0]; if (!arq) return;
          setEnviando(true);
          const fd = new FormData(); fd.append("imagem", await comprimirImagem(arq));
          try { setImagem((await chamarApi<{ url: string }>(mesa.id, "POST", "/upload", fd)).url); } catch (ex) { alert((ex as Error).message); }
          setEnviando(false);
        }} />
      </label>
      {imagem && <img className="previa-img" src={imagem} alt="" />}
      {mesa.jogadores.length > 0 && (
        <fieldset className="skills-check">
          <legend>Para quem <span className="sutil">(nenhum = todos)</span></legend>
          {mesa.jogadores.map((j) => (
            <label key={j.id} className="check"><input type="checkbox" checked={para.includes(j.id)}
              onChange={(e) => setPara(e.target.checked ? [...para, j.id] : para.filter((x) => x !== j.id))} />{j.nome}</label>
          ))}
        </fieldset>
      )}
      <div className="linha">
        <button className="botao principal" disabled={!titulo && !texto && !imagem} onClick={async () => {
          if (await chamar("POST", "/revelar", { titulo, texto, imagem, para }, "Revelado")) { setTitulo(""); setTexto(""); setImagem(null); setPara([]); }
        }}>Revelar</button>
        {mesa.revelacoes?.some((r) => r.aberta) && <button className="botao" onClick={() => chamar("DELETE", "/revelar")}>Fechar todas as abertas</button>}
      </div>
    </section>
  );
}

export function SecaoAmbiente({ mesa, chamar }: { mesa: Mesa; chamar: Chamar }) {
  return (
    <section className="secao">
      <h3>Som ambiente</h3>
      <div className="ambientes">
        {AMBIENTES.map(([id, nome]) => (
          <button key={id} className={`botao ${mesa.ambiente === id ? "principal" : ""}`} onClick={() => chamar("PUT", "/ambiente", { valor: id })}>{nome}</button>
        ))}
      </div>
      <p className="sutil">Toca para todos que estão com o som ligado.</p>
    </section>
  );
}

/** O fim da aba Mesa: apagar de vez, com "confirmar" digitado. */
export function SecaoApagarMesa({ mesa }: { mesa: Mesa }) {
  const [aberto, setAberto] = useState(false);
  return (
    <section className="secao zona-perigo">
      <h3>Apagar a mesa</h3>
      <p className="sutil">Apaga tudo desta mesa, para todos: heróis, mapas, crônica, anotações e imagens. Baixe o backup acima antes, se quiser guardar.</p>
      <button className="botao perigo" onClick={() => setAberto(true)}>Apagar esta mesa…</button>
      {aberto && (
        <ConfirmarDigitando titulo={`Apagar "${mesa.nome}"?`} botao="Apagar a mesa"
          texto="Os jogadores perdem o lugar e tudo some. Não dá para desfazer."
          aoFechar={() => setAberto(false)}
          aoConfirmar={async () => { await chamarApi(mesa.id, "DELETE", ""); location.href = "/"; }} />
      )}
    </section>
  );
}

/** Quem está na mesa, o convite e "tirar da mesa". */
export function SecaoJogadores({ mesa, chamar }: { mesa: Mesa; chamar: Chamar }) {
  const link = mesa.codigoConvite ? `${location.origin}/convite/${mesa.id}/${mesa.codigoConvite}` : "";
  const [copiado, setCopiado] = useState(false);
  const copiar = async () => {
    try { await navigator.clipboard.writeText(link); setCopiado(true); setTimeout(() => setCopiado(false), 2000); }
    catch { prompt("Copie o link:", link); }
  };
  return (
    <section className="secao">
      <h3>Jogadores da mesa</h3>
      {mesa.jogadores.length === 0 && <p className="sutil">Ninguém entrou ainda. Mande o convite.</p>}
      <ul className="lista-jogadores">
        {mesa.jogadores.map((j) => {
          const herois = mesa.personagens.filter((p) => p.jogadorId === j.id).map((p) => p.nome);
          return (
            <li key={j.id}>
              <span className="bolinha" style={{ background: j.cor }} aria-hidden />
              <strong>{j.nome}</strong>{herois.length > 0 && <span className="sutil"> · {herois.join(", ")}</span>}
              <button className="link perigo" onClick={() => confirm(`Tirar ${j.nome} da mesa? Os heróis ficam, sem jogador. Se o convite vazou, troque o link também, senão a pessoa pode voltar por ele.`)
                && chamar("POST", `/jogadores/${j.id}/remover`, undefined, `${j.nome} saiu da mesa`)}>tirar da mesa</button>
            </li>
          );
        })}
      </ul>
      <div className="linha">
        <button className="botao" onClick={copiar} disabled={!link}>{copiado ? "Copiado!" : "Copiar convite"}</button>
        <button className="botao" onClick={() => confirm("Trocar o link de convite? O link antigo para de funcionar. Quem já entrou continua na mesa.")
          && chamar("POST", "/convite", undefined, "Link novo criado. Copie e mande de novo.")}>Trocar o link</button>
      </div>
      <p className="sutil">Quem abre o convite entra só com o nome (ou com a conta, se tiver). Mande o link só para quem vai jogar.</p>
    </section>
  );
}

export function SecaoBackup({ mesa, chamar }: { mesa: Mesa; chamar: Chamar }) {
  const baixar = async (caminho: string, nome: string) => {
    const r = await fetch(`/api/mesas/${mesa.id}${caminho}`);
    if (!r.ok) return alert("Não consegui exportar.");
    const url = URL.createObjectURL(await r.blob());
    const a = document.createElement("a"); a.href = url; a.download = nome; a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <section className="secao">
      <h3>Backup e biblioteca</h3>
      <div className="linha">
        <button className="botao" onClick={() => baixar("/exportar", `mesa-${mesa.nome}.json`)}>Baixar backup da mesa</button>
        <button className="botao" onClick={() => baixar("/biblioteca", `biblioteca-${mesa.nome}.json`)}>Baixar biblioteca</button>
      </div>
      <label className="upload">
        Importar biblioteca (skills, itens, consumíveis e monstros de outra mesa)
        <input type="file" accept="application/json,.json" onChange={async (e) => {
          const arq = e.target.files?.[0]; if (!arq) return;
          try { await chamar("POST", "/biblioteca", JSON.parse(await arq.text()), "Biblioteca importada"); }
          catch { alert("Esse arquivo não é uma biblioteca."); }
          e.target.value = "";
        }} />
      </label>
      <p className="sutil">O backup da mesa inteira se restaura na tela inicial, em "Restaurar backup".</p>
    </section>
  );
}

/** Jogar: o que o mestre mexe durante a sessão, fora do combate em si. */
export function AbaAoVivo({ mesa, chamar, modo, setModo }: { mesa: Mesa; chamar: Chamar; modo: Modo; setModo: (m: Modo) => void }) {
  return (
    <div className="aba form">
      <SecaoRevelar mesa={mesa} chamar={chamar} />
      <SecaoAmbiente mesa={mesa} chamar={chamar} />
      <ExtrasMapa mesa={mesa} chamar={chamar} modo={modo} setModo={setModo} />
      <SecaoNotas mesa={mesa} chamar={chamar} linhas={6} />
    </div>
  );
}

/** Preparar: anotações, backup e biblioteca. */
export function AbaMesa({ mesa, chamar }: { mesa: Mesa; chamar: Chamar }) {
  return (
    <div className="aba form">
      <SecaoSistema mesa={mesa} chamar={chamar} />
      <section className="secao-propostas">
        <h3>Personagens dos jogadores</h3>
        <label className="check">
          <input type="checkbox" checked={mesa.jogadoresCriam !== false} onChange={(e) => chamar("PUT", "/criacao", { ligado: e.target.checked })} />
          Jogadores podem criar o próprio herói pelo convite
        </label>
        <p className="sutil">Nome, aparência, arquétipo, atributos pela matriz padrão (15, 14, 13, 12, 10, 8), equipamento e até 2 truques e 2 habilidades,
          no nível 1. Cada jogador cria até 2. O herói nasce fora do tabuleiro: você posiciona e ajusta a ficha como quiser.</p>
        <p className="sutil">O jogador só escolhe o que estiver liberado. Cada arma, armadura, escudo e skill tem a caixinha
          "Jogadores podem escolher na criação" ({mesa.equipamentos.filter((e) => e.naCriacao).length} itens e {mesa.skills.filter((s) => s.naCriacao && !s.proposta).length} skills liberados agora).</p>
        <div className="linha">
          <button className="botao" onClick={() => chamar("PUT", "/criacao/tudo", { ligado: true }, "Tudo liberado na criação")}>Liberar tudo</button>
          <button className="botao" onClick={() => confirm("Tirar todos os itens e skills da criação de personagem?") && chamar("PUT", "/criacao/tudo", { ligado: false }, "Nada liberado na criação")}>Tirar tudo</button>
        </div>
      </section>
      <section className="secao-propostas">
        <h3>Skills dos jogadores</h3>
        <label className="check">
          <input type="checkbox" checked={!!mesa.jogadoresPropoem} onChange={(e) => chamar("PUT", "/propostas", { ligado: e.target.checked })} />
          Jogadores podem propor skills para os próprios personagens
        </label>
        <p className="sutil">Eles montam no mesmo construtor, pela ficha, com a mesma ajuda de equilíbrio. A proposta chega em Preparar → Skills,
          e você aprova, ajusta ou recusa. Até lá, ninguém usa. Cada jogador pode ter até 3 propostas esperando.</p>
      </section>
      <SecaoJogadores mesa={mesa} chamar={chamar} />
      <SecaoNotas mesa={mesa} chamar={chamar} linhas={14} />
      <SecaoBackup mesa={mesa} chamar={chamar} />
      <SecaoApagarMesa mesa={mesa} />
    </div>
  );
}

// ===================================================================== MAPA: clima, névoa e superfícies
