import { EnviarImagemItem, IconeItem } from "./ImagemItem";
import { comprimirImagem } from "../jogo/comprimir";
import { densidadeNevoa } from "./Tabuleiro";
import { useState } from "react";
import { CampoBusca, NadaAchado, casaBusca } from "./Busca";
import type { Atributo, AtributoDnd, Consumivel, Mesa } from "../tipos";
import type { Modo } from "./Tabuleiro";
import { chamar as chamarApi } from "../api";
import { ConfirmarDigitando } from "./ConfirmarDigitando";
import { AMBIENTES } from "../jogo/som";
import { resumoConsumivel } from "./JanelaMochila";
import { Retrato } from "./Token";
import { abrirResumo } from "./ResumoCombate";
import { SecaoSistema } from "./Dnd";
import { SecaoNotas } from "./Caderno";
import { SecaoLados } from "./Lados";
import { SEIS, avaliarConsumivel, custoDnd, skillsDoSistema } from "../jogo/dnd";

type Chamar = (metodo: string, caminho: string, corpo?: unknown, ok?: string) => Promise<boolean>;

// ===================================================================== COMBATE

export function AbaCombate({ mesa, chamar }: { mesa: Mesa; chamar: Chamar }) {
  const ativo = mesa.combate?.ativo;
  const noTabuleiro = mesa.personagens.filter((p) => p.x !== null && p.vidaAtual > 0);
  const herois = mesa.personagens.filter((p) => !p.npc);
  const [atr, setAtr] = useState<Atributo>("Des");
  const [dif, setDif] = useState(13);
  const [motivo, setMotivo] = useState("");
  const [quem, setQuem] = useState<number[]>([]);
  const [condAlvo, setCondAlvo] = useState<number | "">("");
  const [cond, setCond] = useState("envenenado");
  const [turnosCond, setTurnosCond] = useState(0);          // 0 = a duração de sempre da condição
  const [condFalha, setCondFalha] = useState("");            // teste: condição em quem falha
  const [turnosFalha, setTurnosFalha] = useState(0);
  const lutando = mesa.combate?.ativo ? mesa.combate.ordem.map((id) => mesa.personagens.find((p) => p.id === id)).filter(Boolean) : [];

  return (
    <div className="aba form">
      {ativo ? (
        <>
          <p>Rodada {mesa.combate!.rodada}. Na vez de um NPC, você joga por ele pela barra de baixo.</p>
          <button className="botao perigo" onClick={() => chamar("POST", "/combate/encerrar", undefined, "Combate encerrado")}>Encerrar combate</button>
          <p className="sutil">Errou um clique? <strong>↩️ Desfazer</strong> (canto do tabuleiro ou Ctrl+Z) volta as últimas ações de combate.</p>
        </>
      ) : (
        <>
          <p>Entram no combate todos os personagens vivos que estão no tabuleiro ({noTabuleiro.length} agora). A iniciativa é rolada na hora.</p>
          <button className="botao principal" disabled={noTabuleiro.length < 2} onClick={() => chamar("POST", "/combate/iniciar", undefined, "Combate iniciado")}>Iniciar combate</button>
          <button className="botao" onClick={() => chamar("POST", "/descanso-curto", undefined, "Descanso curto")} title="Os usos de descanso curto voltam para todos; cada herói gasta dados de vida para se curar">Descanso curto</button>
            <button className="botao" onClick={() => chamar("POST", "/descansar", undefined, "Descanso longo")} title="Vale para todo mundo vivo, inimigos e NPCs também: vida cheia, espaços de magia e todos os usos de volta">Descanso longo</button>
          {mesa.resumo && <button className="botao" onClick={abrirResumo}>📊 Ver resumo do último combate</button>}
          {(mesa.mapa.saques?.length ?? 0) > 0 && (
            <button className="botao" onClick={() => confirm("Tirar do mapa todos os saquinhos que ninguém pegou?") && chamar("DELETE", "/mapa/saques", undefined, "Saques removidos")}>
              💰 Recolher {mesa.mapa.saques!.length} saque{mesa.mapa.saques!.length > 1 ? "s" : ""} do chão
            </button>
          )}
        </>
      )}

      <SecaoLados mesa={mesa} chamar={chamar} />

      <h3>Tempo de turno</h3>
      <div className="linha">
        <select value={mesa.tempoTurno} onChange={(e) => chamar("PUT", "/tempo-turno", { segundos: Number(e.target.value) })} aria-label="Tempo de turno">
          <option value={0}>Sem limite</option>
          {[30, 60, 90, 120, 180, 300].map((s) => <option key={s} value={s}>{s < 60 ? `${s} segundos` : `${s / 60} minuto${s > 60 ? "s" : ""}`}</option>)}
        </select>
        <span className="sutil">Quando acaba, a vez passa sozinha.</span>
      </div>

      <h3>Pedir teste de atributo</h3>
      <p className="sutil">Rola d20 + modificador contra a CD. 20 natural sempre passa, 1 natural sempre falha.</p>
      <div className="linha">
        <label>Atributo
          <select value={atr} onChange={(e) => setAtr(e.target.value as Atributo)}>{SEIS.map((a) => <option key={a} value={a}>{a.toUpperCase()}</option>)}</select>
        </label>
        <label>Dificuldade
          <select value={dif} onChange={(e) => setDif(Number(e.target.value))}>
            <option value={10}>CD 10 · fácil</option><option value={15}>CD 15 · média</option><option value={20}>CD 20 · difícil</option><option value={25}>CD 25 · quase impossível</option>
          </select>
        </label>
      </div>
      <label>Motivo<input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Pular o abismo" maxLength={120} /></label>
      <fieldset className="skills-check">
        <legend>Quem rola <span className="sutil">(nenhum marcado = todos os heróis)</span></legend>
        {herois.map((h) => (
          <label key={h.id} className="check"><input type="checkbox" checked={quem.includes(h.id)}
            onChange={(e) => setQuem(e.target.checked ? [...quem, h.id] : quem.filter((x) => x !== h.id))} />{h.nome}</label>
        ))}
      </fieldset>
      {ativo ? (
        <div className="linha">
          <label>Se falhar
            <select value={condFalha} onChange={(e) => { setCondFalha(e.target.value); setTurnosFalha(0); }}>
              <option value="">Nada acontece</option>
              {Object.entries(mesa.efeitos.condicoes).filter(([, c]) => c.ruim).map(([id, c]) => <option key={id} value={id}>{c.emoji} {c.nome}</option>)}
            </select>
          </label>
          {condFalha && <TurnosCondicao valor={turnosFalha} padrao={mesa.efeitos.condicoes[condFalha]?.turnos ?? 1} aoMudar={setTurnosFalha} />}
        </div>
      ) : <p className="sutil">Durante o combate dá para escolher uma condição para quem falhar (atordoado, envenenado...).</p>}
      <button className="botao principal" onClick={async () => {
        if (await chamar("POST", "/testes", { atributo: atr, dificuldade: dif, motivo, personagemIds: quem, condicao: ativo && condFalha ? condFalha : null, turnos: turnosFalha }, "Teste pedido")) {
          setMotivo(""); setQuem([]);
        }
      }}>Pedir teste</button>

      {ativo && (
        <>
          <h3>Aplicar condição</h3>
          <div className="linha">
            <select value={condAlvo} onChange={(e) => setCondAlvo(e.target.value ? Number(e.target.value) : "")} aria-label="Em quem">
              <option value="">Em quem…</option>
              {lutando.map((p) => <option key={p!.id} value={p!.id}>{p!.nome}</option>)}
            </select>
            <select value={cond} onChange={(e) => { setCond(e.target.value); setTurnosCond(0); }} aria-label="Condição">
              {Object.entries(mesa.efeitos.condicoes).map(([id, c]) => <option key={id} value={id}>{c.emoji} {c.nome}</option>)}
              <option value="nenhuma">🌿 Tirar todas</option>
            </select>
            {cond !== "nenhuma" && <TurnosCondicao valor={turnosCond} padrao={mesa.efeitos.condicoes[cond]?.turnos ?? 1} aoMudar={setTurnosCond} />}
            <button className="botao" disabled={condAlvo === ""} onClick={() => chamar("POST", `/personagens/${condAlvo}/condicao`, { tipo: cond, turnos: turnosCond > 0 ? turnosCond : null })}>Aplicar</button>
          </div>
        </>
      )}
    </div>
  );
}

/** Por quantos turnos a condição dura; "padrão" usa a duração de sempre dela. */
function TurnosCondicao({ valor, padrao, aoMudar }: { valor: number; padrao: number; aoMudar: (v: number) => void }) {
  return (
    <label>Por quanto tempo
      <select value={valor} onChange={(e) => aoMudar(Number(e.target.value))}>
        <option value={0}>Padrão ({padrao} turno{padrao === 1 ? "" : "s"})</option>
        {[1, 2, 3, 4, 5, 6, 8, 10].map((t) => <option key={t} value={t}>{t} turno{t === 1 ? "" : "s"}</option>)}
      </select>
    </label>
  );
}

// ===================================================================== BESTIÁRIO E ENCONTROS

export function AbaBestiario({ mesa, chamar }: { mesa: Mesa; chamar: Chamar }) {
  const [qtd, setQtd] = useState<Record<number, number>>({});
  const [busca, setBusca] = useState("");
  const todosModelos = mesa.modelos ?? [];
  const nomesTam = ["", "medio", "grande", "enorme", "imenso"];
  const modelos = todosModelos.filter((m) => casaBusca(busca, m.nome, m.classe, m.historia, nomesTam[m.tamanho ?? 1], `nivel ${m.level}`));
  return (
    <div className="aba form">
      <h3>Bestiário</h3>
      <p className="sutil">Salve um NPC como modelo (botão "Modelo" na aba Personagens) e invoque quantos quiser.</p>
      {todosModelos.length === 0 && <p className="sutil">Nenhum modelo ainda.</p>}
      {todosModelos.length > 0 && <CampoBusca valor={busca} aoMudar={setBusca} placeholder="Buscar monstro: nome, grande, morto-vivo…" total={todosModelos.length} achados={modelos.length} />}
      {busca && modelos.length === 0 && <NadaAchado busca={busca} />}
      <ul className="lista-itens">
        {modelos.map((m) => (
          <li key={m.id}>
            <Retrato p={m} cor={m.cor} tamanho={30} sufixo="b" />
            <div className="item-texto">
              <strong>{m.nome}</strong>
              <span className="sutil">{`nível ${m.level}${(m.tamanho ?? 1) > 1 ? ` · ${["", "", "Grande", "Enorme", "Imenso"][m.tamanho!]} ${m.tamanho}×${m.tamanho}` : ""} · ${m.dnd.vidaMax} HP · CA ${m.dnd2?.ca ?? m.dnd.ca} · FOR ${m.dnd.for} DES ${m.dnd.des} CON ${m.dnd.con} · ${m.calc.xpRecompensa} XP`}</span>
            </div>
            <div className="item-botoes">
              <input type="number" min={1} max={12} value={qtd[m.id] ?? 1} onChange={(e) => setQtd({ ...qtd, [m.id]: Number(e.target.value) })} aria-label="Quantos" />
              <button onClick={() => chamar("POST", `/modelos/${m.id}/invocar`, { quantidade: qtd[m.id] ?? 1 }, "Invocados")}>Invocar</button>
              <button onClick={() => confirm(`Apagar o modelo ${m.nome}?`) && chamar("DELETE", `/modelos/${m.id}`)}>Apagar</button>
            </div>
          </li>
        ))}
      </ul>

      <SecaoEncontros mesa={mesa} chamar={chamar} />
    </div>
  );
}

/** Encontros salvos: o mapa e os inimigos de uma luta pronta. Aparece no Bestiário e na seção Encontros. */
export function SecaoEncontros({ mesa, chamar, titulo = true }: { mesa: Mesa; chamar: Chamar; titulo?: boolean }) {
  const [nomeEncontro, setNomeEncontro] = useState("");
  const encontros = mesa.encontros ?? [];
  return (
    <section className="secao-encontros">
        {titulo && <h3>Encontros salvos</h3>}
        <p className="sutil">Guarda o mapa (tamanho, fundo, pedras, superfícies) e os inimigos que estão no tabuleiro agora. Carregar troca o mapa e os inimigos; os heróis ficam.</p>
        <div className="linha">
          <input value={nomeEncontro} onChange={(e) => setNomeEncontro(e.target.value)} placeholder="Emboscada na ponte" maxLength={60} aria-label="Nome do encontro" />
          <button className="botao principal" onClick={async () => { if (await chamar("POST", "/encontros", { nome: nomeEncontro }, "Encontro salvo")) setNomeEncontro(""); }}>Salvar o atual</button>
        </div>
        <ul className="lista-itens">
          {encontros.map((e) => (
            <li key={e.id}>
              <div className="item-texto"><strong>{e.nome}</strong><span className="sutil">{e.largura}×{e.altura} · {e.inimigos} inimigo{e.inimigos === 1 ? "" : "s"}</span></div>
              <div className="item-botoes">
                <button onClick={() => confirm(`Carregar "${e.nome}"? Os NPCs que estão no tabuleiro saem.`) && chamar("POST", `/encontros/${e.id}/carregar`, undefined, "Encontro carregado")}>Carregar</button>
                <button onClick={() => confirm(`Apagar "${e.nome}"?`) && chamar("DELETE", `/encontros/${e.id}`)}>Apagar</button>
              </div>
            </li>
          ))}
        </ul>
      {encontros.length === 0 && <p className="sutil">Nenhum encontro salvo ainda. Monte a luta no tabuleiro (mapa e inimigos) e clique em "Salvar o atual".</p>}
    </section>
  );
}

// ===================================================================== CENA E MESA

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
function SecaoApagarMesa({ mesa }: { mesa: Mesa }) {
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

export function ExtrasMapa({ mesa, chamar, modo, setModo }: { mesa: Mesa; chamar: Chamar; modo: Modo; setModo: (m: Modo) => void }) {
  const climas: [string, string][] = [["", "Normal"], ["noite", "Noite"], ["crepusculo", "Entardecer"], ["chuva", "Chuva"], ["neblina", "Neblina"], ["neve", "Neve"]];
  return (
    <>
      <h3>Clima</h3>
      <div className="ambientes">
        {climas.map(([id, nome]) => (
          <button key={id} type="button" className={`botao ${mesa.mapa.clima === id ? "principal" : ""}`} onClick={() => chamar("PUT", "/mapa/clima", { clima: id })}>{nome}</button>
        ))}
      </div>

      <h3>Névoa de guerra</h3>
      <label className="check"><input type="checkbox" checked={mesa.mapa.nevoa} onChange={(e) => chamar("PUT", "/mapa/nevoa", { ativa: e.target.checked })} />
        Os heróis só enxergam em volta deles</label>
      {mesa.mapa.nevoa && (
        <>
          <div className="linha" role="group" aria-label="Densidade da névoa">
            {([["fraca", "Fraca", 8], ["media", "Média", 6], ["forte", "Forte", 4]] as const).map(([id, nome, casas]) => (
              <button key={id} type="button" className={`botao ${densidadeNevoa(mesa.mapa) === id ? "principal" : ""}`}
                title={`Os heróis enxergam ${casas} casas em volta`}
                onClick={() => chamar("PUT", "/mapa/nevoa", { ativa: true, densidade: id })}>{nome} · {casas} casas</button>
            ))}
          </div>
          <p className="sutil">
            O grupo divide a vista: o que um herói enxerga, todos enxergam. Paredes e árvores tapam. Quando ninguém mais
            vê um lugar, a névoa volta para ele.
          </p>
          <p className="sutil">Para deixar um lugar sempre à vista (uma sala que eles já conhecem, por exemplo):</p>
          <div className="linha">
            <button type="button" className={`botao ${modo.tipo === "nevoa" && modo.revelar ? "principal" : ""}`}
              onClick={() => setModo(modo.tipo === "nevoa" && modo.revelar ? { tipo: "nada" } : { tipo: "nevoa", revelar: true })}>Pincel: revelar</button>
            <button type="button" className={`botao ${modo.tipo === "nevoa" && !modo.revelar ? "principal" : ""}`}
              onClick={() => setModo(modo.tipo === "nevoa" && !modo.revelar ? { tipo: "nada" } : { tipo: "nevoa", revelar: false })}>Pincel: esconder</button>
          </div>
          <div className="linha">
            <button type="button" className="botao" onClick={() => chamar("POST", "/mapa/revelar-tudo", { ativa: true })}>Revelar tudo</button>
            <button type="button" className="botao" onClick={() => chamar("POST", "/mapa/revelar-tudo", { ativa: false })}>Esconder tudo</button>
          </div>
          <p className="sutil">Você vê através da névoa; os jogadores não veem os NPCs fora da vista dos heróis.</p>
        </>
      )}

      <h3>Superfícies</h3>
      <div className="ambientes">
        {Object.entries(mesa.efeitos.superficies).map(([id, s]) => (
          <button key={id} type="button" className={`botao ${modo.tipo === "superficie" && modo.superficie === id ? "principal" : ""}`}
            onClick={() => setModo(modo.tipo === "superficie" && modo.superficie === id ? { tipo: "nada" } : { tipo: "superficie", superficie: id })}>{s.emoji} {s.nome}</button>
        ))}
        <button type="button" className={`botao ${modo.tipo === "superficie" && modo.superficie === "" ? "principal" : ""}`}
          onClick={() => setModo(modo.tipo === "superficie" && modo.superficie === "" ? { tipo: "nada" } : { tipo: "superficie", superficie: "" })}>Borracha</button>
      </div>
      <button type="button" className="botao perigo" onClick={() => confirm("Limpar todas as superfícies?") && chamar("DELETE", "/mapa/superficies", undefined, "Superfícies limpas")}>Limpar superfícies</button>
      <p className="sutil">Fogo queima, óleo e gelo deixam lento, veneno envenena. Fogo em óleo explode; gelo em água congela; raio em água atordoa.</p>
    </>
  );
}

// ===================================================================== CONSUMÍVEIS

const novoConsumivel = (): Consumivel => ({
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

function FormConsumivel({ mesa, inicial, chamar, aoFechar }: { mesa: Mesa; inicial: Consumivel; chamar: Chamar; aoFechar: () => void }) {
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

const COR_OBJETO: Record<string, string> = {
  pedra: "#8a8378", arvore: "#2f6b2f", arbusto: "#5d9a45", agua: "#3a7bc0", buraco: "#111", muro: "#6b5a46",
  cerca: "#a07a4a", barril: "#8a5a2b",
};

/** Desenho pequeno do mapa (para reconhecer na lista). */
function MiniMapa({ mapa }: { mapa: Mesa["mapa"] }) {
  const k = 64 / Math.max(mapa.largura, mapa.altura);
  return (
    <svg className="mini-mapa" width={mapa.largura * k} height={mapa.altura * k} viewBox={`0 0 ${mapa.largura} ${mapa.altura}`} aria-hidden>
      <rect width={mapa.largura} height={mapa.altura} fill="#4b6b3a" />
      {mapa.superficies.map((s, i) => <rect key={`s${i}`} x={s.x} y={s.y} width={1} height={1} fill="#7aa7d6" opacity={0.6} />)}
      {mapa.obstaculos.map((o, i) => <rect key={i} x={o.x + 0.1} y={o.y + 0.1} width={0.8} height={0.8} fill={COR_OBJETO[o.tipo ?? "pedra"] ?? "#999"} />)}
    </svg>
  );
}

/**
 * Slots de mapas de batalha: guarda o cenário de agora com um nome e abre de novo quando quiser,
 * sem remontar tudo. Só o cenário (tamanho, fundo, objetos, clima); quem está no tabuleiro não vai junto.
 */
export function SecaoMapasSalvos({ mesa, chamar }: { mesa: Mesa; chamar: Chamar }) {
  const [nome, setNome] = useState("");
  const [renomeando, setRenomeando] = useState<number | null>(null);
  const [novoNome, setNovoNome] = useState("");
  const [confirmar, setConfirmar] = useState<string | null>(null); // "apagar:3", "abrir:3", "atualizar:3"
  const mapas = mesa.mapasSalvos ?? [];
  const emCombate = !!mesa.combate?.ativo;
  const pedir = (acao: string, f: () => void) => { if (confirmar === acao) { setConfirmar(null); f(); } else setConfirmar(acao); };

  return (
    <section className="mapas-salvos">
      <h3>Mapas salvos</h3>
      <form className="linha" onSubmit={async (e) => {
        e.preventDefault();
        if (await chamar("POST", "/mapas", { nome }, "Mapa guardado")) setNome("");
      }}>
        <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome (ex.: Ponte do rio)" maxLength={60} aria-label="Nome do mapa" />
        <button type="submit" className="botao">Guardar o mapa de agora</button>
      </form>
      {mapas.length === 0 && <p className="sutil">Monte o cenário e guarde aqui. Depois é só abrir de novo numa próxima batalha.</p>}
      <p className="sutil">Guarda só o cenário. Para guardar os inimigos junto, use "Encontros salvos" na aba Bestiário.</p>
      <ul className="lista-mapas">
        {mapas.map((s) => (
          <li key={s.id} onMouseLeave={() => setConfirmar((c) => (c?.endsWith(`:${s.id}`) ? null : c))}>
            <MiniMapa mapa={s.mapa} />
            <div className="mapa-info">
              {renomeando === s.id ? (
                <form onSubmit={async (e) => { e.preventDefault(); if (await chamar("PUT", `/mapas/${s.id}`, { nome: novoNome })) setRenomeando(null); }}>
                  <input autoFocus value={novoNome} onChange={(e) => setNovoNome(e.target.value)} maxLength={60} aria-label="Novo nome"
                    onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setRenomeando(null); } }} onBlur={() => setRenomeando(null)} />
                </form>
              ) : (
                <button type="button" className="mapa-nome" title="Clique para renomear" onClick={() => { setRenomeando(s.id); setNovoNome(s.nome); }}>{s.nome}</button>
              )}
              <span className="sutil">{s.mapa.largura}×{s.mapa.altura} · {s.mapa.obstaculos.length} objetos · {new Date(s.salvoEm).toLocaleDateString()}</span>
              <div className="mapa-botoes">
                <button type="button" className="botao mini principal" disabled={emCombate} title={emCombate ? "Encerre o combate antes de trocar de mapa" : "Troca o mapa da mesa por este"}
                  onClick={() => pedir(`abrir:${s.id}`, () => chamar("POST", `/mapas/${s.id}/carregar`, undefined, `Mapa "${s.nome}" aberto`))}>
                  {confirmar === `abrir:${s.id}` ? "Trocar o mapa atual?" : "Abrir"}
                </button>
                <button type="button" className="botao mini" title="Guarda o mapa de agora por cima deste"
                  onClick={() => pedir(`atualizar:${s.id}`, () => chamar("POST", `/mapas/${s.id}/atualizar`, undefined, "Mapa atualizado"))}>
                  {confirmar === `atualizar:${s.id}` ? "Substituir?" : "Atualizar"}
                </button>
                <button type="button" className="botao mini perigo"
                  onClick={() => pedir(`apagar:${s.id}`, () => chamar("DELETE", `/mapas/${s.id}`, undefined, "Mapa apagado"))}>
                  {confirmar === `apagar:${s.id}` ? "Apagar mesmo?" : "Apagar"}
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
