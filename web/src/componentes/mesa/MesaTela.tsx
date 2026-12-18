import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { chamar } from "../../api";
import { useMesa } from "../../estado";
import type { Personagem, Pos } from "../../tipos";
import { som } from "../../jogo/som";
import { promptBonequinho } from "../../jogo/imagem";
import { useAnimando } from "../../jogo/efeitos";
import { desgirarAncora, desgirarPos, girarMesa, girarPings } from "../../jogo/girar";
import { Loja } from "../Loja";
import { Jornada } from "../Jornada";
import { FaixaPedidos, JanelaRevelacao, Relogio } from "../Avisos";
import { Bau } from "../Bau";
import { type AbrirPrompts, JanelaPrompts } from "../PromptMapa";
import { useConta } from "../Conta";
import type { Modo } from "../Tabuleiro";
import { BarraAcoes } from "../BarraAcoes";
import { Iniciativa } from "../Iniciativa";
import { PainelMestre, SECOES, type Aba, type ModoMesa } from "../PainelMestre";
import { RolagemAnimada } from "../Dados";
import { AnuncioTurno } from "../AnuncioTurno";
import { ResumoDoCombate } from "../ResumoCombate";
import { PaletaComandos } from "../PaletaComandos";
import { Guia, type SecaoGuia } from "../Guia";
import { usePreferencias } from "./usePreferencias";
import { useVistaGiro } from "./useVistaGiro";
import { useSonsDaMesa } from "./useSonsDaMesa";
import { useAtalhos } from "./useAtalhos";
import { Topo } from "./Topo";
import { CantoVista } from "./CantoVista";
import { LateralMesa } from "./LateralMesa";
import { AvisoModo } from "./AvisoModo";
import { JanelasPersonagem } from "./JanelasPersonagem";
import { montarComandos, type AbaLateral, type Cena } from "./comandos";

/** O tabuleiro (PixiJS). Só baixa quando a mesa abre o tabuleiro, para a tela inicial abrir leve. */
const Tabuleiro = lazy(() => import("../../pixi/TabuleiroPixi"));

interface Aviso { id: number; texto: string; tipo: "erro" | "ok" }

/** A mesa aberta: topo, painel do mestre, palco (tabuleiro, jornada ou loja), lateral, barra de ações e janelas. */
export function MesaTela({ mesaId }: { mesaId: string }) {
  const { conta } = useConta();
  const { mesa, papel, jogadorId, conectado, erro, novasRolagens, consumirRolagem, pings, apontar } = useMesa(mesaId);
  const pref = usePreferencias();
  const { vista, trocarVista, giro, giroAnim, voltas, girarPara } = useVistaGiro();
  const [cena, setCena] = useState<Cena>("tabuleiro");
  const [abaLateral, setAbaLateral] = useState<AbaLateral>("cronica");
  const [mochilaDe, setMochilaDe] = useState<number | null>(null);
  const [criando, setCriando] = useState(false);
  // o herói que o jogador acabou de criar: a ficha abre assim que ele chega na mesa
  const [fichaDoNovo, setFichaDoNovo] = useState<string | null>(null);
  /** Janela de prompts para IA aberta (e em qual aba), ou null. */
  const [prompts, setPrompts] = useState<AbrirPrompts | null>(null);
  useEffect(() => {
    const abrir = (e: Event) => setPrompts((e as CustomEvent<AbrirPrompts>).detail ?? {});
    window.addEventListener("abrirPrompts", abrir);
    return () => window.removeEventListener("abrirPrompts", abrir);
  }, []);
  const [modo, setModo] = useState<Modo>({ tipo: "nada" });
  const [selecionadoId, setSelecionadoId] = useState<number | null>(null);
  const [painelAberto, setPainelAberto] = useState(false);
  const [bauAberto, setBauAberto] = useState(false);
  // a loja fechou (ou nunca abriu para este jogador): volta para o tabuleiro
  useEffect(() => { if (cena === "loja" && !mesa?.loja) setCena("tabuleiro"); }, [cena, mesa?.loja]);
  // o painel da sessão (e o checklist) abrem o baú por evento, sem passar estado por tudo
  useEffect(() => {
    const abrir = () => setBauAberto(true);
    window.addEventListener("abrirBau", abrir);
    return () => window.removeEventListener("abrirBau", abrir);
  }, []);
  // mestre: Preparar (montar a aventura) × Jogar (sessão). Cada aparelho lembra o seu.
  const [modoMesa, setModoMesa] = useState<ModoMesa>(() => (localStorage.getItem(`rpg-tabuleiro:${mesaId}:modo`) === "preparar" ? "preparar" : "jogar"));
  const [abaMestre, setAbaMestre] = useState<Aba>(() => (localStorage.getItem(`rpg-tabuleiro:${mesaId}:modo`) === "preparar" ? "personagens" : "combate"));
  const [paleta, setPaleta] = useState(false);
  // guia: null = fechado. Na primeira visita deste navegador, um aviso convida a abrir.
  const [guia, setGuia] = useState<SecaoGuia | null>(null);
  const [convidarGuia, setConvidarGuia] = useState(() => { try { return !localStorage.getItem("rpg-tabuleiro:guia-visto"); } catch { return false; } });
  const guiaVisto = () => {
    setConvidarGuia(false);
    try { localStorage.setItem("rpg-tabuleiro:guia-visto", "sim"); } catch { /* sem storage */ }
  };
  const abrirGuia = (s?: SecaoGuia) => {
    setGuia(s ?? (papel === "mestre" ? "mestre" : papel === "jogador" ? "jogador" : "comecar"));
    guiaVisto();
  };
  // combate começou com o mestre preparando: vai para Jogar
  const combateAtivo = !!mesa?.combate?.ativo;
  const combateAntes = useRef(combateAtivo);
  useEffect(() => {
    if (combateAtivo && !combateAntes.current && modoMesa === "preparar") {
      setModoMesa("jogar"); setAbaMestre("combate");
      try { localStorage.setItem(`rpg-tabuleiro:${mesaId}:modo`, "jogar"); } catch { /* ignora */ }
    }
    combateAntes.current = combateAtivo;
  }, [combateAtivo, modoMesa, mesaId]);
  const [janelaEntrar, setJanelaEntrar] = useState(false);
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [imagemDe, setImagemDe] = useState<number | null>(null);

  const avisar = useCallback((texto: string, tipo: Aviso["tipo"] = "erro") => {
    const id = Date.now() + Math.random();
    setAvisos((a) => [...a.slice(-3), { id, texto, tipo }]);
    setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== id)), tipo === "erro" ? 4500 : 2200);
    if (tipo === "erro") som.erro();
  }, []);

  const acao = useCallback(async (metodo: string, caminho: string, corpo?: unknown, ok?: string) => {
    try {
      await chamar(mesaId, metodo, caminho, corpo);
      if (ok) avisar(ok, "ok");
      return true;
    } catch (e) { avisar((e as Error).message); return false; }
  }, [mesaId, avisar]);

  useAtalhos(setPaleta, papel === "mestre" && (mesa?.desfazer?.quantos ?? 0) > 0, () => acao("POST", "/desfazer"));

  useEffect(() => { if (papel === "mestre") setPainelAberto(true); }, [papel]);
  // todo mundo acompanha a cena que o mestre escolheu (dá para espiar a outra)
  useEffect(() => { if (mesa?.cena) setCena(mesa.cena); }, [mesa?.cena]);
  useEffect(() => {
    if (!fichaDoNovo || !mesa) return;
    const p = mesa.personagens.find((x) => x.nome === fichaDoNovo && x.criadoPor === jogadorId);
    if (p) { setMochilaDe(p.id); setFichaDoNovo(null); }
  }, [mesa, fichaDoNovo, jogadorId]);
  // o mestre entrou ou saiu de um lugar da jornada: todo mundo vai junto, mesmo quem estava olhando o tabuleiro
  useEffect(() => { if (mesa?.cena === "jornada") setCena("jornada"); }, [mesa?.jornada.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const atualId = mesa?.combate?.ativo ? mesa.combate.atualId : null;
  const meus = useMemo(() => mesa?.personagens.filter((p) => papel === "mestre" || (jogadorId !== null && p.jogadorId === jogadorId)) ?? [], [mesa, papel, jogadorId]);
  // "Só os meus" na crônica: o jogador vê os dele; o mestre, os NPCs
  const meusNaCronica = useMemo(() => (mesa?.personagens ?? []).filter((p) => (papel === "mestre" ? p.npc : p.jogadorId !== null && p.jogadorId === jogadorId)).map((p) => p.id),
    [mesa?.personagens, papel, jogadorId]);
  const controla = useCallback((p: Personagem) => papel === "mestre" || (jogadorId !== null && p.jogadorId === jogadorId), [papel, jogadorId]);

  // jogador que chega sem herói (acabou de entrar pelo convite): abre "Meu lugar" uma vez, para escolher ou criar
  const ofereceuLugar = useRef(false);
  useEffect(() => {
    if (ofereceuLugar.current || !mesa || papel !== "jogador" || jogadorId === null) return;
    ofereceuLugar.current = true;
    if (!mesa.personagens.some((p) => p.jogadorId === jogadorId)) setJanelaEntrar(true);
  }, [mesa, papel, jogadorId]);

  // quando muda o turno, a barra passa a mostrar quem está jogando
  useEffect(() => { setModo({ tipo: "nada" }); setSelecionadoId(null); }, [atualId]);

  const aoAssentar = useSonsDaMesa({ mesa, papel, meus, animar: pref.animar, somLigado: pref.somLigado, quantosPings: pings.length, novasRolagens, consumirRolagem });

  // golpe ainda acontecendo na tela: fim de combate e anúncio da vez esperam
  const animando = useAnimando();
  // o tabuleiro desenha a mesa girada; cliques voltam para as casas do jogo
  const mesaNaTela = useMemo(() => (mesa ? girarMesa(mesa, giro) : mesa), [mesa, giro]);
  // (os hooks ficam todos antes dos "return" abaixo: o React exige a mesma quantidade em toda renderização)
  if (erro && !mesa) {
    return <main className="inicio"><h1>{erro.includes("apagou") ? "Mesa apagada" : "Mesa não encontrada"}</h1><p className="inicio-sub">{erro}</p><a className="botao" href="/">Voltar para o início</a></main>;
  }
  if (!mesa) return <main className="carregando"><p>Abrindo a mesa…</p></main>;

  const selecionado = mesa.personagens.find((p) => p.id === selecionadoId) ?? null;
  const atual = mesa.personagens.find((p) => p.id === atualId) ?? null;
  const ator = selecionado ?? atual ?? (papel === "jogador" ? meus[0] ?? null : null);
  const podeAgir = !!ator && ator.id === atualId && controla(ator);
  const ehMinhaVez = !!atual && controla(atual) && papel === "jogador";

  const corAnel = (p: Personagem) =>
    p.jogadorId ? mesa.jogadores.find((j) => j.id === p.jogadorId)?.cor ?? p.cor : p.cor;

  const aoClicarCasa = async (pos: Pos, pers: Personagem | null) => {
    switch (modo.tipo) {
      case "posicionar":
        if (await acao("POST", `/personagens/${modo.personagemId}/posicao`, pos)) setModo({ tipo: "nada" });
        return;
      case "mover":
        if (!ator) return;
        if (await acao("POST", "/combate/mover", { personagemId: ator.id, ...pos })) setModo({ tipo: "nada" });
        return;
      case "atacar":
        if (!ator) return;
        if (await acao("POST", "/combate/atacar", { personagemId: ator.id, ...pos, secundaria: !!modo.secundaria })) setModo({ tipo: "nada" });
        return;
      case "skill":
        if (!ator) return;
        if (await acao("POST", "/combate/skill", { personagemId: ator.id, skillId: modo.skill.id, ...pos })) setModo({ tipo: "nada" });
        return;
      case "item":
        if (!ator) return;
        if (await acao("POST", "/usar-item", { personagemId: ator.id, itemId: modo.item.id, ...pos })) setModo({ tipo: "nada" });
        return;
      default:
        if (pers) setSelecionadoId(pers.id === atualId ? null : pers.id);
        else setSelecionadoId(null);
    }
  };

  const aoPintar = async (casas: Pos[]) => {
    if (modo.tipo === "nevoa") await acao("POST", "/mapa/revelar", { casas, revelar: modo.revelar });
    else if (modo.tipo === "superficie") for (const c of casas) await acao("POST", "/mapa/superficie", { ...c, tipo: modo.superficie });
    else if (modo.tipo === "objeto") {
      // um clique só numa casa que já tem esse mesmo objeto: tira
      const so = casas.length === 1 ? mesa.mapa.obstaculos.find((o) => o.x === casas[0].x && o.y === casas[0].y) : undefined;
      await acao("POST", "/mapa/objetos", { casas, tipo: so && so.tipo === modo.objeto ? "" : modo.objeto });
    }
  };
  const eu = mesa.jogadores.find((j) => j.id === jogadorId);
  const meuNome = papel === "mestre" ? "Mestre" : eu?.nome ?? "Alguém";
  const minhaCor = papel === "mestre" ? "#e9b949" : eu?.cor ?? "#ffffff";
  const trocarCena = (c: Cena) => {
    setCena(c);
    // a loja é só uma aba de cada um: não muda a cena dos jogadores
    if (c !== "loja" && papel === "mestre" && mesa.cena !== c) acao("PUT", "/cena", { cena: c });
  };

  // convite: só o mestre recebe o código; quem abre o link entra com a própria conta
  const linkConvite = mesa.codigoConvite ? `${location.origin}/convite/${mesa.id}/${mesa.codigoConvite}` : null;
  const copiar = async (texto: string, msg: string) => {
    try { await navigator.clipboard.writeText(texto); avisar(msg, "ok"); }
    catch { prompt("Copie o link:", texto); }
  };
  const copiarConvite = () => linkConvite && copiar(linkConvite, "Convite copiado. Quem abrir o link entra com a própria conta.");
  const trocarConvite = async () => {
    if (!confirm("Trocar o link de convite? O link antigo para de funcionar. Quem já entrou continua na mesa.")) return;
    await acao("POST", "/convite", undefined, "Link novo criado. Copie e mande de novo.");
  };

  const preparando = papel === "mestre" && modoMesa === "preparar";
  const usarModoMesa = (m: ModoMesa, aba?: Aba) => {
    setModoMesa(m);
    try { localStorage.setItem(`rpg-tabuleiro:${mesa.id}:modo`, m); } catch { /* ignora */ }
    const destino = aba ?? (SECOES[m].some(([id]) => id === abaMestre) ? abaMestre : SECOES[m][0][0]);
    setAbaMestre(destino);
    setModo({ tipo: "nada" });
    if (m === "jogar" && aba) setPainelAberto(true);
  };

  const rolagemAtual = pref.animar ? novasRolagens[0] : undefined;
  const rolagem = rolagemAtual && <RolagemAnimada key={rolagemAtual.id} entrada={rolagemAtual} aoTerminar={consumirRolagem}
    aoAssentar={aoAssentar} rapido={novasRolagens.length > 1} />;
  const desgirar = (c: Pos) => desgirarPos(c, giro, mesa.mapa.largura, mesa.mapa.altura);
  // mover, posicionar ou teleportar criatura grande: a casa clicada é a ponta do corpo na tela, que vira outra ponta no jogo
  const desgirarClique = (c: Pos) => {
    const quemId = modo.tipo === "posicionar" ? modo.personagemId
      : modo.tipo === "mover" || (modo.tipo === "skill" && modo.skill.categoria === "Teleporte") ? ator?.id : undefined;
    const t = quemId !== undefined ? mesa.personagens.find((p) => p.id === quemId)?.tamanho ?? 1 : 1;
    return desgirarAncora(c, t, giro, mesa.mapa.largura, mesa.mapa.altura);
  };

  return (
    <div className={`mesa ${preparando ? "modo-preparar com-painel" : painelAberto && papel === "mestre" ? "com-painel" : ""}`}>
      <Topo mesa={mesa} papel={papel} jogadorId={jogadorId} conectado={conectado} ehMinhaVez={ehMinhaVez} convidado={!!conta?.convidado}
        modoMesa={modoMesa} usarModoMesa={(m) => usarModoMesa(m)} preparando={preparando}
        bauAberto={bauAberto} alternarBau={() => setBauAberto((v) => !v)} painelAberto={painelAberto} alternarPainel={() => setPainelAberto((v) => !v)}
        abrirGuia={() => abrirGuia()} abrirPaleta={() => setPaleta(true)} abrirPrompts={() => setPrompts({})} abrirMeusDados={() => setJanelaEntrar(true)}
        copiarConvite={copiarConvite} pref={pref} vista={vista} trocarVista={trocarVista} />

      {papel === "mestre" && (
        <PainelMestre mesa={mesa} chamar={acao} modo={modo} setModo={setModo} aberto={painelAberto} aoFechar={() => setPainelAberto(false)}
          abrirImagem={setImagemDe} abrirMochila={setMochilaDe} modoMesa={modoMesa} aba={abaMestre} setAba={setAbaMestre}
          irPara={(a) => usarModoMesa(SECOES[modoMesa].some(([id]) => id === a) ? modoMesa : "preparar", a)} />
      )}

      <main className="palco">
        <div className="palco-topo">
          <nav className="cenas" role="tablist" aria-label="Cena">
            <button role="tab" aria-selected={cena === "tabuleiro"} className={cena === "tabuleiro" ? "ativa" : ""} onClick={() => trocarCena("tabuleiro")}>⚔️ Tabuleiro</button>
            <button role="tab" aria-selected={cena === "jornada"} className={cena === "jornada" ? "ativa" : ""} onClick={() => trocarCena("jornada")}>🗺️ Jornada</button>
            {(papel === "mestre" || mesa.loja?.aberta) && (
              <button role="tab" aria-selected={cena === "loja"} className={`${cena === "loja" ? "ativa" : ""} ${papel === "mestre" && !mesa.loja?.aberta ? "aba-fechada" : ""}`}
                onClick={() => trocarCena("loja")} title={papel === "mestre" ? (mesa.loja?.aberta ? "Loja aberta para os jogadores" : "Loja fechada: só você vê esta aba") : "Comprar com o ouro do herói"}>
                🛒 {mesa.loja?.nome && mesa.loja.nome !== "Loja" ? mesa.loja.nome : "Loja"}
              </button>
            )}
          </nav>
          {cena === "tabuleiro" && !preparando && <Iniciativa mesa={mesa} corAnel={corAnel} aoSelecionar={(p) => setSelecionadoId(p.id === atualId ? null : p.id)} />}
          <Relogio mesa={mesa} />
        </div>
        <JanelaRevelacao mesa={mesa} papel={papel} jogadorId={jogadorId} chamar={acao} />
        {prompts && (
          <JanelaPrompts mesa={mesa} papel={papel} meusIds={meus.map((p) => p.id)} inicial={prompts} chamar={acao} aoFechar={() => setPrompts(null)}
            aoCopiarConvite={papel === "mestre" ? () => copiar(
              `⚔️ Bora jogar na mesa "${mesa.nome}"! Entre por aqui (crie sua conta, é rapidinho):\n${linkConvite}\n\n` +
              `🖼 Quer um bonequinho com a cara do seu personagem? Cole o texto abaixo numa IA de imagem (ChatGPT, Gemini, Copilot...), ` +
              `preencha o que está entre [colchetes] no fim e depois envie a imagem pela sua ficha, no botão "Trocar imagem". ` +
              `Prefere desenhar ou encomendar a arte de alguém? Vale também: o jogo aceita qualquer imagem. ` +
              `Na mesa, o botão "📖 Guia" explica o resto.\n\n` +
              promptBonequinho(), "Convite com prompt copiado") : undefined} />
        )}
        {papel === "mestre" && bauAberto && <Bau mesa={mesa} chamar={acao} aoFechar={() => setBauAberto(false)} />}
        <FaixaPedidos mesa={mesa} papel={papel} jogadorId={jogadorId} meus={meus} chamar={acao} />
        {cena === "loja" ? (
          <Loja mesa={mesa} mestre={papel === "mestre"} meus={meus} chamar={acao} />
        ) : cena === "tabuleiro" ? (
          <Suspense fallback={<div className="tabuleiro-caixa"><p className="sutil">Carregando o tabuleiro…</p></div>}>
            <Tabuleiro vista={vista} mesa={mesaNaTela!} modo={modo} ator={ator && (mesaNaTela!.personagens.find((p) => p.id === ator.id) ?? ator)}
              selecionadoId={selecionadoId} corAnel={corAnel}
              aoClicarCasa={(c: Pos, p: Personagem | null) => aoClicarCasa(desgirarClique(c), p && (mesa.personagens.find((x) => x.id === p.id) ?? p))}
              mestre={papel === "mestre"} pings={girarPings(pings, giro, mesa.mapa)} aoPintar={(casas: Pos[]) => aoPintar(casas.map(desgirar))} segurar={!!rolagemAtual}
              giroAnim={giroAnim}
              aoApontar={(c0: Pos) => { const c = desgirar(c0); apontar("tabuleiro", c.x, c.y, meuNome, minhaCor); }}
              overlay={rolagem} />
          </Suspense>
        ) : (
          <Jornada mesa={mesa} mestre={papel === "mestre"} chamar={acao} pings={pings}
            aoApontar={(x, y) => apontar("jornada", x, y, meuNome, minhaCor)} overlay={rolagem} />
        )}
        {cena === "tabuleiro" && <CantoVista vista={vista} giro={giro} voltas={voltas} girarPara={girarPara} trocarVista={trocarVista} />}
        {cena === "tabuleiro" && papel === "mestre" && !preparando && mesa.desfazer && mesa.desfazer.quantos > 0 && (
          <button className="botao-desfazer" onClick={() => acao("POST", "/desfazer")}
            title={`Desfazer: ${mesa.desfazer.ultima}\n(dá para voltar ${mesa.desfazer.quantos} ação${mesa.desfazer.quantos > 1 ? "ões" : ""})`}>
            ↩️ Desfazer <span>{mesa.desfazer.ultima}</span> <kbd>Ctrl+Z</kbd>
          </button>
        )}
        <ResumoDoCombate mesa={mesa} mestre={papel === "mestre"} chamar={acao} esperar={!!rolagemAtual || animando} />
        {cena === "tabuleiro" && !preparando && <AnuncioTurno mesa={mesa} controla={controla} papel={papel} corAnel={corAnel} esperar={!!rolagemAtual || animando} />}
        <AvisoModo mesa={mesa} modo={modo} cancelar={() => setModo({ tipo: "nada" })} />
      </main>

      {!preparando && <LateralMesa mesa={mesa} papel={papel} jogadorId={jogadorId} aba={abaLateral} setAba={setAbaLateral}
        meusNaCronica={meusNaCronica} ator={ator} controla={controla} acao={acao} />}

      {!preparando && <BarraAcoes mesa={mesa} ator={ator} cor={ator ? corAnel(ator) : "#888"} mestre={papel === "mestre"} chamar={acao}
        podeAgir={podeAgir} modo={modo} setModo={setModo}
        aoFicha={ator && (controla(ator) || !ator.npc) ? () => setMochilaDe(ator.id) : undefined}
        aoPassar={() => ator && acao("POST", "/combate/passar", { personagemId: ator.id })}
        podePosicionar={!!ator && controla(ator) && !mesa.combate?.ativo}
        aoPosicionar={() => ator && setModo(modo.tipo === "posicionar" ? { tipo: "nada" } : { tipo: "posicionar", personagemId: ator.id })} />}

      {paleta && <PaletaComandos aoFechar={() => setPaleta(false)} comandos={montarComandos({
        mesa, papel, ator, podeAgir, preparando, vista, pref, acao, controla, setModo, setBauAberto, usarModoMesa, copiarConvite, trocarConvite,
        setMochilaDe, setCena, setSelecionadoId, abrirGuia: () => abrirGuia(), trocarCena, setAbaLateral, setJanelaEntrar, trocarVista })} />}
      {guia && <Guia inicial={guia} aoFechar={() => setGuia(null)} />}
      {convidarGuia && !guia && !janelaEntrar && (
        <div className="convite-guia" role="status">
          <span>Primeira vez por aqui? O guia explica {papel === "mestre" ? "como montar a aventura e conduzir a sessão" : "como entrar, criar o bonequinho e jogar"}.</span>
          <button className="botao principal" onClick={() => abrirGuia()}>📖 Abrir o guia</button>
          <button className="botao" onClick={guiaVisto}>Agora não</button>
        </div>
      )}

      <JanelasPersonagem mesa={mesa} papel={papel} jogadorId={jogadorId} atualId={atualId} acao={acao} corAnel={corAnel} controla={controla}
        meusDados={janelaEntrar} setMeusDados={setJanelaEntrar} criando={criando} setCriando={setCriando} aoCriado={setFichaDoNovo}
        mochilaDe={mochilaDe} setMochilaDe={setMochilaDe} imagemDe={imagemDe} setImagemDe={setImagemDe}
        setSelecionadoId={setSelecionadoId} setModo={setModo} />

      <div className="avisos" aria-live="polite">
        {avisos.map((a) => <div key={a.id} className={`aviso-toast ${a.tipo}`}>{a.texto}</div>)}
      </div>
    </div>
  );
}
