import { Loja } from "./componentes/Loja";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { chamar, lembrarMesa, lerIdentidade, salvarIdentidade } from "./api";
import { useMesa } from "./estado";
import type { EntradaLog, Personagem, Pos } from "./tipos";
import { som, tocarAmbiente, tocarEntrada } from "./jogo/som";
import { Jornada } from "./componentes/Jornada";
import { JanelaFicha } from "./componentes/JanelaFicha";
import { Diario, MesaInfo, Wiki } from "./componentes/Lateral";
import { FaixaPedidos, JanelaRevelacao, Relogio } from "./componentes/Avisos";
import { Bau } from "./componentes/Bau";
import { CriarPersonagem } from "./componentes/CriarPersonagem";
import { type AbrirPrompts, JanelaPrompts } from "./componentes/PromptMapa";
import { Inicio } from "./componentes/Inicio";
import type { Modo } from "./componentes/Tabuleiro";
import { Log } from "./componentes/Log";
import { BarraAcoes } from "./componentes/BarraAcoes";
import { Iniciativa } from "./componentes/Iniciativa";
import { PainelMestre } from "./componentes/PainelMestre";
import { Entrar } from "./componentes/Entrar";
import { RolagemAnimada } from "./componentes/Dados";
import { JanelaImagem } from "./componentes/JanelaImagem";
import { AnuncioTurno } from "./componentes/AnuncioTurno";
import { ResumoDoCombate, abrirResumo } from "./componentes/ResumoCombate";
import { PaletaComandos, type Comando } from "./componentes/PaletaComandos";
import { SECOES, type Aba, type ModoMesa } from "./componentes/PainelMestre";
import { promptBonequinho } from "./jogo/imagem";
import { useAnimando } from "./jogo/efeitos";
import { motivoMagiaDnd, skillsDoSistema } from "./jogo/dnd";
import { desgirarAncora, desgirarPos, girarMesa, girarPings, type Giro } from "./jogo/girar";
import { Guia, type SecaoGuia } from "./componentes/Guia";

/** O tabuleiro (PixiJS). Só baixa quando a mesa abre o tabuleiro, para a tela inicial abrir leve. */
const Tabuleiro = lazy(() => import("./pixi/TabuleiroPixi"));

/** Para onde aponta o topo original do mapa na tela (graus, horário a partir de cima). */
function anguloNorte(voltas: number, vista: "cima" | "inclinada") {
  if (vista === "cima") return voltas * 90;
  // na vista inclinada o chão está girado 45° e achatado: projeta a direção "para cima" do mapa girado
  const g = ((voltas % 4) + 4) % 4, a = (g * Math.PI) / 2;
  const vx = Math.sin(a), vy = -Math.cos(a), c = Math.SQRT1_2;
  const X = vx * c - vy * c, Y = 0.56 * (vx * c + vy * c);
  return (Math.atan2(X, -Y) * 180) / Math.PI + 360 * Math.floor(voltas / 4);
}

export default function App() {
  const m = location.pathname.match(/^\/mesa\/([a-z0-9]+)/i);
  if (!m) return <Inicio />;
  return <MesaTela mesaId={m[1].toLowerCase()} />;
}

interface Aviso { id: number; texto: string; tipo: "erro" | "ok" }

function MesaTela({ mesaId }: { mesaId: string }) {
  // link do mestre: /mesa/abc#mestre=CODIGO → guarda e limpa da barra de endereço
  useState(() => {
    const h = location.hash.match(/mestre=([a-f0-9]+)/i);
    if (h) {
      salvarIdentidade(mesaId, { ...lerIdentidade(mesaId), mestre: h[1] });
      history.replaceState(null, "", location.pathname);
    }
    return null;
  });

  const { mesa, papel, jogadorId, conectado, erro, novasRolagens, consumirRolagem, atualizarIdentidade, reentrar, pings, apontar } = useMesa(mesaId);
  const [somLigado, setSomLigado] = useState(som.ligado);
  // versão do Windows: quem abriu em "localhost" ganha o endereço da rede no convite (os amigos não entram por localhost)
  const [origemRede, setOrigemRede] = useState<string | null>(null);
  useEffect(() => {
    if (!["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)) return;
    fetch("/api/rede").then((r) => r.json()).then((d: { porta: number; enderecos: string[] }) => {
      if (!d.porta || d.enderecos.length === 0) return;
      const ip = d.enderecos.find((e) => /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(e)) ?? d.enderecos[0];
      setOrigemRede(`http://${ip}:${d.porta}`);
    }).catch(() => {});
  }, []);
  const [volume, setVolume] = useState(som.volume);
  const [volumeAmb, setVolumeAmb] = useState(som.volumeAmbiente);
  const [cena, setCena] = useState<"tabuleiro" | "jornada" | "loja">("tabuleiro");
  const [abaLateral, setAbaLateral] = useState<"cronica" | "diario" | "wiki" | "mesa">("cronica");
  const [mochilaDe, setMochilaDe] = useState<number | null>(null);
  const [criando, setCriando] = useState(false);
  // o herói que o jogador acabou de criar: a ficha abre assim que ele chega na mesa
  const [fichaDoNovo, setFichaDoNovo] = useState<string | null>(null);
  const [ajustes, setAjustes] = useState(false);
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
  const abrirGuia = (s?: SecaoGuia) => {
    setGuia(s ?? (papel === "mestre" ? "mestre" : papel === "jogador" ? "jogador" : "comecar"));
    setConvidarGuia(false);
    try { localStorage.setItem("rpg-tabuleiro:guia-visto", "sim"); } catch { /* sem storage */ }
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
  // Ctrl+K (ou /) abre a paleta de comandos em qualquer tela
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const emCampo = e.target instanceof Element && e.target.closest("input, textarea, select");
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPaleta((v) => !v); }
      else if (e.key === "/" && !emCampo) { e.preventDefault(); setPaleta(true); }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);
  const [janelaEntrar, setJanelaEntrar] = useState<boolean | null>(null);
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [imagemDe, setImagemDe] = useState<number | null>(null);
  const [vista, setVista] = useState<"cima" | "inclinada">(() => (localStorage.getItem("rpg-tabuleiro:vista") === "inclinada" ? "inclinada" : "cima"));
  const usarVista = (v: "cima" | "inclinada") => {
    setVista(v);
    try { localStorage.setItem("rpg-tabuleiro:vista", v); } catch { /* ignora */ }
  };
  const trocarVista = () => usarVista(vista === "cima" ? "inclinada" : "cima");
  // giro do mapa (só a tela de cada um; 0 a 3 vezes 90°)
  const [giro, setGiro] = useState<Giro>(() => (Number(localStorage.getItem("rpg-tabuleiro:giro")) % 4) as Giro || 0);
  // o giro acontece na tela (animação) e a rosa dos ventos acompanha; "voltas" não zera para a rosa girar sempre pelo caminho curto
  const [giroAnim, setGiroAnim] = useState<{ lado: 1 | -1; chave: number } | null>(null);
  const [voltas, setVoltas] = useState<number>(giro);
  const girarPara = useCallback((lado: 1 | -1) => {
    setGiro((g) => {
      const n = (((g + lado) % 4) + 4) % 4 as Giro;
      try { localStorage.setItem("rpg-tabuleiro:giro", String(n)); } catch { /* ignora */ }
      return n;
    });
    setVoltas((v) => v + lado);
    setGiroAnim({ lado, chave: Date.now() });
  }, []);
  // Ctrl+Z: o mestre desfaz a última ação de combate
  const podeDesfazer = papel === "mestre" && (mesa?.desfazer?.quantos ?? 0) > 0;
  useEffect(() => {
    if (!podeDesfazer) return;
    const tecla = (e: KeyboardEvent) => {
      if ((e.target instanceof Element && e.target.closest("input, textarea, select"))) return;
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z") { e.preventDefault(); acao("POST", "/desfazer"); }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  });
  // V troca a vista em qualquer momento (fora de campos de texto)
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.target instanceof Element && e.target.closest("input, textarea, select")) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key.toLowerCase() === "q") girarPara(-1);
      if (e.key.toLowerCase() === "e") girarPara(1);
      if (e.key.toLowerCase() === "v") setVista((v) => {
        const nova = v === "cima" ? "inclinada" : "cima";
        try { localStorage.setItem("rpg-tabuleiro:vista", nova); } catch { /* ignora */ }
        return nova;
      });
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);
  const [tema, setTema] = useState(document.documentElement.dataset.tema ?? "noite");
  const trocarTema = () => {
    const t = tema === "noite" ? "pergaminho" : "noite";
    setTema(t);
    document.documentElement.dataset.tema = t;
    try { localStorage.setItem("rpg-tabuleiro:tema", t); } catch { /* ignora */ }
  };
  const [animar, setAnimar] = useState(() => localStorage.getItem("rpg-tabuleiro:animar") !== "nao");
  const [tremer, setTremer] = useState(() => { try { return localStorage.getItem("rpg-tabuleiro:tremer") !== "nao"; } catch { return true; } });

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

  useEffect(() => { if (mesa) lembrarMesa(mesa.id, mesa.nome, papel === "mestre"); }, [mesa?.id, mesa?.nome, papel]);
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
  // som ambiente escolhido pelo mestre
  useEffect(() => { tocarAmbiente(somLigado ? mesa?.ambiente ?? "" : ""); }, [mesa?.ambiente, somLigado]);
  useEffect(() => () => tocarAmbiente(""), []);
  // um "plim" quando alguém aponta no mapa
  const qtdPings = useRef(0);
  useEffect(() => { if (pings.length > qtdPings.current) som.ping(); qtdPings.current = pings.length; }, [pings.length]);

  const atualId = mesa?.combate?.ativo ? mesa.combate.atualId : null;
  const meus = useMemo(() => mesa?.personagens.filter((p) => papel === "mestre" || (jogadorId !== null && p.jogadorId === jogadorId)) ?? [], [mesa, papel, jogadorId]);
  // "Só os meus" na crônica: o jogador vê os dele; o mestre, os NPCs
  const meusNaCronica = useMemo(() => (mesa?.personagens ?? []).filter((p) => (papel === "mestre" ? p.npc : p.jogadorId !== null && p.jogadorId === jogadorId)).map((p) => p.id),
    [mesa?.personagens, papel, jogadorId]);
  const controla = useCallback((p: Personagem) => papel === "mestre" || (jogadorId !== null && p.jogadorId === jogadorId), [papel, jogadorId]);

  // quando muda o turno, a barra passa a mostrar quem está jogando
  useEffect(() => { setModo({ tipo: "nada" }); setSelecionadoId(null); }, [atualId]);

  // ---------------------------------------------------------------- sons
  // Entradas sem dado tocam na hora; as que vêm depois de uma rolagem
  // esperam os dados pararem (para o "morreu" não tocar antes do golpe).
  const ultimoSom = useRef<number | null>(null);
  const depoisDaRolagem = useRef(new Map<number, EntradaLog[]>());
  const nomesMeus = useMemo(() => new Set(papel === "jogador" ? meus.map((p) => p.nome) : []), [meus, papel]);
  // o chão de cada casa muda o som dos passos
  const mapaRef = useRef(mesa?.mapa);
  mapaRef.current = mesa?.mapa;
  const chaoDe = useCallback((p: Pos) => {
    const m = mapaRef.current;
    if (!m) return "";
    const obj = m.obstaculos.find((o) => o.x === p.x && o.y === p.y)?.tipo;
    const sup = m.superficies.find((o) => o.x === p.x && o.y === p.y)?.tipo;
    if (obj === "agua" || sup === "oleo" || sup === "veneno") return "agua";
    if (sup === "gelo") return "gelo";
    if (obj === "arbusto") return "mato";
    return m.imagemFundo === "masmorra" || m.imagemFundo === "taverna" ? "pedra" : "terra";
  }, []);
  const tocar = useCallback((e: EntradaLog) => tocarEntrada(e, !!e.autor && nomesMeus.has(e.autor), chaoDe), [nomesMeus, chaoDe]);
  const tocarEmFila = useCallback((lista: EntradaLog[], inicio = 0) => {
    lista.forEach((e, i) => setTimeout(() => tocar(e), inicio + i * 260));
  }, [tocar]);

  useEffect(() => {
    if (!mesa) return;
    const log = mesa.log;
    const ultimo = log.length ? log[log.length - 1].id : 0;
    if (ultimoSom.current === null) { ultimoSom.current = ultimo; return; }
    const novas = log.filter((e) => e.id > ultimoSom.current!);
    ultimoSom.current = ultimo;
    if (!novas.length) return;

    if (!animar) {
      // sem animação: chacoalha rapidinho e toca tudo em sequência
      let t = 0;
      for (const e of novas) {
        if (e.rolagens.length) {
          setTimeout(() => som.chacoalhar(0.25), t);
          setTimeout(() => som.quicar(e.rolagens.reduce((s, r) => s + r.finais.length, 0)), t + 260);
          t += 420;
        }
        setTimeout(() => tocar(e), t);
        t += 260;
      }
      return;
    }
    const agora: EntradaLog[] = [];
    let ancora: number | null = null;
    for (const e of novas) {
      if (e.rolagens.length) { ancora = e.id; depoisDaRolagem.current.set(e.id, []); }
      else if (ancora !== null) depoisDaRolagem.current.get(ancora)!.push(e);
      else agora.push(e);
    }
    tocarEmFila(agora);
  }, [mesa?.log, animar, tocar, tocarEmFila]);

  const aoAssentar = useCallback((e: EntradaLog) => {
    tocar(e);
    const depois = depoisDaRolagem.current.get(e.id) ?? [];
    depoisDaRolagem.current.delete(e.id);
    tocarEmFila(depois, 420);
  }, [tocar, tocarEmFila]);

  // os dados não animam se a pessoa desligou
  useEffect(() => { if (!animar && novasRolagens.length) consumirRolagem(); }, [animar, novasRolagens.length, consumirRolagem]);

  if (erro && !mesa) {
    return <main className="inicio"><h1>Mesa não encontrada</h1><p className="inicio-sub">{erro}</p><a className="botao" href="/">Voltar para o início</a></main>;
  }
  // golpe ainda acontecendo na tela: fim de combate e anúncio da vez esperam
  const animando = useAnimando();
  // o tabuleiro desenha a mesa girada; cliques voltam para as casas do jogo
  const mesaNaTela = useMemo(() => (mesa ? girarMesa(mesa, giro) : mesa), [mesa, giro]);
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
        if (await acao("POST", "/combate/atacar", { personagemId: ator.id, ...pos, secundaria: modo.tipo === "atacar" && !!modo.secundaria })) setModo({ tipo: "nada" });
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
  const trocarCena = (c: "tabuleiro" | "jornada" | "loja") => {
    setCena(c);
    // a loja é só uma aba de cada um: não muda a cena dos jogadores
    if (c !== "loja" && papel === "mestre" && mesa.cena !== c) acao("PUT", "/cena", { cena: c });
  };
  const mochila = mochilaDe !== null ? mesa.personagens.find((p) => p.id === mochilaDe) : undefined;

  const origemConvite = origemRede ?? location.origin;
  const copiar = async (texto: string, msg: string) => {
    try { await navigator.clipboard.writeText(texto); avisar(msg, "ok"); }
    catch { prompt("Copie o link:", texto); }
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

  /** Tudo o que dá para fazer pela paleta (Ctrl+K), conforme quem está olhando. */
  const montarComandos = (): Comando[] => {
    const c: Comando[] = [];
    const mestre = papel === "mestre";
    const combate = mesa.combate?.ativo;
    // sua vez
    if (podeAgir && ator) {
      const est = mesa.combate?.estados[String(ator.id)];
      c.push({ id: "mover", grupo: `Vez de ${ator.nome}`, nome: "Mover", atalho: "M", rodar: () => setModo({ tipo: "mover" }) });
      c.push({ id: "atacar", grupo: `Vez de ${ator.nome}`, nome: "Atacar", atalho: "A", rodar: () => setModo({ tipo: "atacar" }) });
      const validas = skillsDoSistema(mesa);
      ator.skillIds.map((id) => validas.find((s) => s.id === id)).forEach((s, i) => {
        if (!s) return;
        c.push({ id: `skill-${s.id}`, grupo: `Vez de ${ator.nome}`, nome: `Usar ${s.nome}`, atalho: i < 9 ? String(i + 1) : undefined, busca: "skill magia",
          indisponivel: motivoMagiaDnd(mesa, ator, s) ?? undefined,
          rodar: () => setModo({ tipo: "skill", skill: s }) });
      });
      c.push({ id: "disparada", grupo: `Vez de ${ator.nome}`, nome: "Disparada (gasta a ação, anda de novo)", atalho: "D", busca: "correr mover",
        indisponivel: est?.acaoUsada ? "ação já usada" : undefined, rodar: () => acao("POST", "/combate/disparada", { personagemId: ator.id }) });
      c.push({ id: "passar", grupo: `Vez de ${ator.nome}`, nome: "Passar o turno", atalho: "P", busca: "encerrar fim", rodar: () => acao("POST", "/combate/passar", { personagemId: ator.id }) });
    }
    // mestre
    if (mestre) {
      c.push({ id: "bau", grupo: "Mestre", nome: "Abrir o baú", busca: "evento cena segredo revelar play", rodar: () => setBauAberto(true) });
      c.push({ id: "modo-preparar", grupo: "Mestre", nome: "Ir para Preparar", busca: "montar criar editar", rodar: () => usarModoMesa("preparar") });
      c.push({ id: "modo-jogar", grupo: "Mestre", nome: "Ir para Jogar", busca: "sessao", rodar: () => usarModoMesa("jogar") });
      if (!combate) c.push({ id: "iniciar", grupo: "Mestre", nome: "Iniciar combate", busca: "luta iniciativa", rodar: () => { usarModoMesa("jogar"); acao("POST", "/combate/iniciar"); } });
      else c.push({ id: "encerrar", grupo: "Mestre", nome: "Encerrar combate", busca: "fim luta", rodar: () => acao("POST", "/combate/encerrar", undefined, "Combate encerrado") });
      if (mesa.desfazer?.quantos) c.push({ id: "desfazer", grupo: "Mestre", nome: `Desfazer: ${mesa.desfazer.ultima}`, atalho: "Ctrl+Z", rodar: () => acao("POST", "/desfazer") });
      if (!combate) {
        c.push({ id: "descanso-curto", grupo: "Mestre", nome: "Descanso curto (dados de vida e usos de descanso curto)", busca: "descansar curar recuperar", rodar: () => acao("POST", "/descanso-curto", undefined, "Descanso curto") });
        c.push({ id: "descansar", grupo: "Mestre", nome: "Descanso longo (todo mundo vivo, inimigos também: vida, espaços de magia e usos de volta)", busca: "descansar curar recuperar", rodar: () => acao("POST", "/descansar", undefined, "Descanso longo") });
      }
      if (mesa.resumo) c.push({ id: "resumo", grupo: "Mestre", nome: "Ver resumo do último combate", rodar: abrirResumo });
      c.push({ id: "link-mestre", grupo: "Mestre", nome: "Copiar o link do mestre", rodar: () => copiar(`${origemConvite}/mesa/${mesa.id}#mestre=${lerIdentidade(mesa.id).mestre}`, "Link do mestre copiado — não mande para os jogadores!") });
      for (const [m, rotulo] of [["preparar", "Preparar"], ["jogar", "Jogar"]] as const)
        for (const [id, icone, nome, dica] of SECOES[m])
          c.push({ id: `sec-${m}-${id}`, grupo: rotulo, nome: `${icone} ${nome}`, busca: `${dica} novo nova criar editar`, rodar: () => usarModoMesa(m, id) });
    }
    // personagens
    for (const p of mesa.personagens) {
      if (!mestre && p.npc) continue;
      if (controla(p) || !p.npc)
        c.push({ id: `ficha-${p.id}`, grupo: "Personagens", nome: `Ficha de ${p.nome}`, busca: "mochila atributos inventario", rodar: () => setMochilaDe(p.id) });
      if (p.x !== null && (mestre || controla(p)))
        c.push({ id: `sel-${p.id}`, grupo: "Personagens", nome: `Selecionar ${p.nome}`, busca: "achar mostrar", rodar: () => { setCena("tabuleiro"); setSelecionadoId(p.id); } });
    }
    // mesa e tela
    c.push({ id: "guia", grupo: "Mesa", nome: "Abrir o guia", busca: "ajuda como jogar tutorial manual", rodar: () => abrirGuia() });
    c.push({ id: "convite", grupo: "Mesa", nome: "Copiar convite", busca: "link chamar amigos", rodar: () => copiar(`${origemConvite}/mesa/${mesa.id}`, origemRede ? `Convite copiado com o endereço da rede (${origemRede}). Para VPN ou internet, veja a janela do programa.` : "Convite copiado") });
    c.push({ id: "cena-tab", grupo: "Mesa", nome: "Ver o tabuleiro", rodar: () => trocarCena("tabuleiro") });
    c.push({ id: "cena-jor", grupo: "Mesa", nome: "Ver a jornada", busca: "mapa mundo carroca", rodar: () => trocarCena("jornada") });
    for (const [id, nome] of [["cronica", "Crônica"], ["diario", "Diário"], ["wiki", "Wiki"], ["mesa", "Mesa (votação, agenda)"]] as const)
      c.push({ id: `lat-${id}`, grupo: "Mesa", nome: `Abrir ${nome}`, busca: "log", rodar: () => { if (preparando) usarModoMesa("jogar"); setAbaLateral(id); } });
    c.push({ id: "eu", grupo: "Mesa", nome: papel === "visitante" ? "Entrar na mesa" : "Meus dados (nome, cor, dados)", rodar: () => setJanelaEntrar(true) });
    c.push({ id: "vista", grupo: "Tela", nome: vista === "cima" ? "Vista normal (inclinada)" : "Vista precisão (de cima)", atalho: "V", rodar: trocarVista });
    c.push({ id: "tema", grupo: "Tela", nome: tema === "noite" ? "Tema Pergaminho" : "Tema Noite", busca: "cor escuro claro", rodar: trocarTema });
    c.push({ id: "som", grupo: "Tela", nome: somLigado ? "Desligar o som" : "Ligar o som", busca: "audio volume mudo", rodar: () => { const v = !somLigado; setSomLigado(v); som.configurar(v, volume); } });
    c.push({ id: "dados", grupo: "Tela", nome: animar ? "Dados sem animação" : "Dados animados", rodar: () => { const v = !animar; setAnimar(v); localStorage.setItem("rpg-tabuleiro:animar", v ? "sim" : "nao"); } });
    return c;
  };

  const mostrarEntrar = janelaEntrar ?? papel === "visitante";
  const rolagemAtual = animar ? novasRolagens[0] : undefined;
  const desgirar = (c: Pos) => (mesa ? desgirarPos(c, giro, mesa.mapa.largura, mesa.mapa.altura) : c);
  // mover, posicionar ou teleportar criatura grande: a casa clicada é a ponta do corpo na tela, que vira outra ponta no jogo
  const desgirarClique = (c: Pos) => {
    const quemId = modo.tipo === "posicionar" ? modo.personagemId
      : modo.tipo === "mover" || (modo.tipo === "skill" && modo.skill.categoria === "Teleporte") ? ator?.id : undefined;
    const t = quemId !== undefined ? mesa.personagens.find((p) => p.id === quemId)?.tamanho ?? 1 : 1;
    return desgirarAncora(c, t, giro, mesa.mapa.largura, mesa.mapa.altura);
  };

  return (
    <div className={`mesa ${preparando ? "modo-preparar com-painel" : painelAberto && papel === "mestre" ? "com-painel" : ""}`}>
      <header className="topo">
        <a href="/" className="topo-marca" title="Início">⬡</a>
        <h1>{mesa.nome}</h1>
        <span className={`papel papel-${papel}`}>{papel === "mestre" ? "Mestre" : papel === "jogador" ? mesa.jogadores.find((j) => j.id === jogadorId)?.nome : "Assistindo"}</span>
        <span className={`conexao ${conectado ? "on" : "off"}`} title={conectado ? "Conectado em tempo real" : "Reconectando…"} />
        {ehMinhaVez && <span className="sua-vez">Sua vez!</span>}
        {papel === "mestre" && (
          <div className="modo-mesa" role="radiogroup" aria-label="Modo do mestre">
            <button role="radio" aria-checked={modoMesa === "preparar"} className={modoMesa === "preparar" ? "ativo" : ""} onClick={() => usarModoMesa("preparar")}
              title="Montar a aventura: personagens, monstros, skills, itens e mapa">🛠 Preparar</button>
            <button role="radio" aria-checked={modoMesa === "jogar"} className={modoMesa === "jogar" ? "ativo" : ""} onClick={() => usarModoMesa("jogar")}
              title="Conduzir a sessão">⚔️ Jogar{mesa.combate?.ativo && modoMesa === "preparar" ? " •" : ""}</button>
          </div>
        )}
        {papel === "mestre" && (() => {
          const guardados = (mesa.bau ?? []).filter((e) => e.revelacoes.length === 0).length;
          return (
            <button className={`botao-bau ${bauAberto ? "aberto" : ""}`} aria-expanded={bauAberto} onClick={() => setBauAberto((v) => !v)}
              title="Cenas e segredos preparados, para revelar com um play">
              🗝 Baú{guardados > 0 && <span className="contador" aria-label={`${guardados} por revelar`}>{guardados}</span>}
            </button>
          );
        })()}
        <div className="topo-botoes">
          <button onClick={() => abrirGuia()} title="Como jogar, como mestrar e o que cada botão faz">📖 Guia</button>
          <button className="botao-paleta" onClick={() => setPaleta(true)} title="Procurar qualquer comando (Ctrl+K)">⌘ Comandos <kbd>Ctrl K</kbd></button>
          <button onClick={() => copiar(`${origemConvite}/mesa/${mesa.id}`, origemRede ? `Convite copiado com o endereço da rede (${origemRede}). Para VPN ou internet, veja a janela do programa.` : "Convite copiado")}>Copiar convite</button>
          {papel === "mestre" && (
            <button onClick={() => copiar(`${origemConvite}/mesa/${mesa.id}#mestre=${lerIdentidade(mesa.id).mestre}`, "Link do mestre copiado — não mande para os jogadores!")}
              title="Para abrir como mestre em outro aparelho">Link do mestre</button>
          )}
          <span className="controle-som">
            <button onClick={() => { const v = !somLigado; setSomLigado(v); som.configurar(v, volume); if (v) som.sinoSuaVez(); }}
              aria-pressed={somLigado} title={somLigado ? "Desligar som" : "Ligar som"}>{somLigado ? "🔊" : "🔇"}</button>
            {somLigado && <input type="range" min={0} max={1} step={0.05} value={volume} aria-label="Volume"
              onChange={(e) => { const v = Number(e.target.value); setVolume(v); som.configurar(true, v); }}
              onPointerUp={() => som.quicar(2)} />}
          </span>
          <span className="menu-ajustes">
            <button onClick={() => setAjustes((v) => !v)} aria-expanded={ajustes}>⚙ Ajustes</button>
            {ajustes && (
              <div className="ajustes-lista" onMouseLeave={() => setAjustes(false)}>
                <button onClick={() => { const v = !animar; setAnimar(v); localStorage.setItem("rpg-tabuleiro:animar", v ? "sim" : "nao"); }}>{animar ? "✓ Dados animados" : "Dados sem animação"}</button>
                <button onClick={() => { const v = !tremer; setTremer(v); try { localStorage.setItem("rpg-tabuleiro:tremer", v ? "sim" : "nao"); } catch { /* só não lembra */ } }}
                  title="A tela treme de leve num crítico ou numa explosão grande">{tremer ? "✓ Tela treme no crítico" : "Tela parada no crítico"}</button>
                <button onClick={trocarVista}>{vista === "cima" ? "Vista: precisão" : "Vista: normal"}</button>
                <button onClick={trocarTema}>{tema === "noite" ? "Tema: Noite" : "Tema: Pergaminho"}</button>
                <button onClick={() => { setAjustes(false); setPrompts({}); }}>✨ Prompts para IA</button>
                <label className="ajuste-volume">Efeitos
                  <input type="range" min={0} max={1} step={0.05} value={volume} aria-label="Volume dos efeitos"
                    onChange={(e) => { const v = Number(e.target.value); setVolume(v); som.configurar(true, v); setSomLigado(true); }}
                    onPointerUp={() => som.impacto()} />
                </label>
                <label className="ajuste-volume">Ambiente
                  <input type="range" min={0} max={1} step={0.05} value={volumeAmb} aria-label="Volume do som ambiente"
                    onChange={(e) => { const v = Number(e.target.value); setVolumeAmb(v); som.configurarAmbiente(v); }} />
                </label>
              </div>
            )}
          </span>
          <button onClick={() => setJanelaEntrar(true)}>{papel === "visitante" ? "Entrar na mesa" : papel === "mestre" ? "Meus dados" : "Meu lugar"}</button>
          {papel === "mestre" && !preparando && <button className={painelAberto ? "ligado" : ""} onClick={() => setPainelAberto((v) => !v)}>🧰 Ferramentas</button>}
        </div>
      </header>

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
          <JanelaPrompts mesa={mesa} papel={papel} meusIds={meus.map((p) => p.id)} inicial={prompts} aoFechar={() => setPrompts(null)}
            aoCopiarConvite={papel === "mestre" ? () => copiar(
              `⚔️ Bora jogar na mesa "${mesa.nome}"! Entre por aqui:\n${origemConvite}/mesa/${mesa.id}\n\n` +
              `🖼 Quer um bonequinho com a cara do seu personagem? Cole o texto abaixo numa IA de imagem (ChatGPT, Gemini, Copilot...), ` +
              `troque a última linha pelo seu personagem e depois envie a imagem pela sua ficha, no botão "Trocar imagem". ` +
              `Na mesa, o botão "📖 Guia" explica o resto.\n\n` +
              promptBonequinho(), "Convite com prompt copiado") : undefined} />
        )}
        {papel === "mestre" && bauAberto && <Bau mesa={mesa} chamar={acao} aoFechar={() => setBauAberto(false)} />}
        <FaixaPedidos mesa={mesa} papel={papel} jogadorId={jogadorId} meus={meus} chamar={acao} />
        {cena === "loja" ? (
          <Loja mesa={mesa} mestre={papel === "mestre"} meus={meus} chamar={acao} />
        ) : cena === "tabuleiro" ? (
          (() => {
            const propsTab = {
              vista, mesa: mesaNaTela!, modo, ator: ator && (mesaNaTela!.personagens.find((p) => p.id === ator.id) ?? ator),
              selecionadoId, corAnel,
              aoClicarCasa: (c: Pos, p: Personagem | null) => aoClicarCasa(desgirarClique(c), p && (mesa.personagens.find((x) => x.id === p.id) ?? p)),
              mestre: papel === "mestre", pings: girarPings(pings, giro, mesa.mapa), aoPintar: (casas: Pos[]) => aoPintar(casas.map(desgirar)), segurar: !!rolagemAtual,
              giroAnim,
              aoApontar: (c0: Pos) => { const c = desgirar(c0); apontar("tabuleiro", c.x, c.y, meuNome, minhaCor); },
              overlay: rolagemAtual && <RolagemAnimada key={rolagemAtual.id} entrada={rolagemAtual} aoTerminar={consumirRolagem}
                aoAssentar={aoAssentar} rapido={novasRolagens.length > 1} />,
            };
            return <Suspense fallback={<div className="tabuleiro-caixa"><p className="sutil">Carregando o tabuleiro…</p></div>}><Tabuleiro {...propsTab} /></Suspense>;
          })()
        ) : (
          <Jornada mesa={mesa} mestre={papel === "mestre"} chamar={acao} pings={pings}
            aoApontar={(x, y) => apontar("jornada", x, y, meuNome, minhaCor)}
            overlay={rolagemAtual && <RolagemAnimada key={rolagemAtual.id} entrada={rolagemAtual} aoTerminar={consumirRolagem}
              aoAssentar={aoAssentar} rapido={novasRolagens.length > 1} />} />
        )}
        {cena === "tabuleiro" && (
          <div className="canto-vista">
          <div className="girar-mapa" role="group" aria-label="Girar o mapa">
            <button onClick={() => girarPara(-1)} title="Girar o mapa para a esquerda (tecla Q)" aria-label="Girar para a esquerda">⟲</button>
            <button onClick={() => girarPara(1)} title="Girar o mapa para a direita (tecla E)" aria-label="Girar para a direita">⟳</button>
            <span className="rosa-giro" title={giro === 0 ? "O mapa está como o mestre montou" : "A seta aponta para onde era o topo do mapa"} aria-hidden>
              <span style={{ transform: `rotate(${anguloNorte(voltas, vista)}deg)` }}>▲<br />N</span>
            </span>
          </div>
          <button className={`troca-vista ${vista === "cima" ? "precisao" : ""}`} onClick={trocarVista}
            title={vista === "cima" ? "Voltar para a vista normal (tecla V)" : "Ver de cima, casa por casa (tecla V)"}>
            {vista === "cima" ? (
              <svg viewBox="0 0 20 14" width="20" height="14" aria-hidden><rect x="3" y="1" width="14" height="12" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M10 1v12M3 7h14" stroke="currentColor" strokeWidth="1" /></svg>
            ) : (
              <svg viewBox="0 0 20 14" width="20" height="14" aria-hidden><polygon points="10,1 19,7 10,13 1,7" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
            )}
            <span>{vista === "cima" ? "Precisão" : "Normal"}</span>
            <kbd>V</kbd>
          </button>
          </div>
        )}
        {cena === "tabuleiro" && papel === "mestre" && !preparando && mesa.desfazer && mesa.desfazer.quantos > 0 && (
          <button className="botao-desfazer" onClick={() => acao("POST", "/desfazer")}
            title={`Desfazer: ${mesa.desfazer.ultima}\n(dá para voltar ${mesa.desfazer.quantos} ação${mesa.desfazer.quantos > 1 ? "ões" : ""})`}>
            ↩️ Desfazer <span>{mesa.desfazer.ultima}</span> <kbd>Ctrl+Z</kbd>
          </button>
        )}
        <ResumoDoCombate mesa={mesa} mestre={papel === "mestre"} chamar={acao} esperar={!!rolagemAtual || animando} />
        {cena === "tabuleiro" && !preparando && <AnuncioTurno mesa={mesa} controla={controla} papel={papel} corAnel={corAnel} esperar={!!rolagemAtual || animando} />}
        {modo.tipo !== "nada" && (
          <div className="modo-aviso">
            {modo.tipo === "mover" && "Escolha para onde andar. Verde é onde o movimento deste turno alcança (lama conta em dobro)."}
            {modo.tipo === "atacar" && "Escolha um inimigo ao alcance."}
            {modo.tipo === "skill" && `${modo.skill.nome}: escolha ${modo.skill.formato === "Linha" || modo.skill.formato === "Cone" ? "a direção" : "o alvo"}.`}
            {modo.tipo === "posicionar" && "Clique na casa onde o personagem deve ficar."}
            {modo.tipo === "objeto" && (modo.objeto
              ? `${mesa.efeitos.objetos[modo.objeto]?.emoji} Clique ou arraste para pôr ${mesa.efeitos.objetos[modo.objeto]?.nome.toLowerCase()}. Clique de novo para tirar.`
              : "Arraste para apagar objetos.")}
            {modo.tipo === "item" && `${modo.consumivel.nome}: escolha o alvo.`}
            {modo.tipo === "nevoa" && (modo.revelar ? "Arraste para revelar casas." : "Arraste para esconder casas.")}
            {modo.tipo === "superficie" && (modo.superficie ? `Arraste para pintar ${mesa.efeitos.superficies[modo.superficie]?.nome.toLowerCase()}.` : "Arraste para apagar superfícies.")}
            <button onClick={() => setModo({ tipo: "nada" })}>Cancelar (Esc)</button>
          </div>
        )}
      </main>

      {!preparando && <aside className="lateral">
        <nav className="abas-lateral" role="tablist" aria-label="Painel">
          {([["cronica", "Crônica"], ["diario", "Diário"], ["wiki", "Wiki"], ["mesa", "Mesa"]] as const).map(([id, nome]) => (
            <button key={id} role="tab" aria-selected={abaLateral === id} className={abaLateral === id ? "ativa" : ""} onClick={() => setAbaLateral(id)}>
              {nome}{id === "mesa" && (mesa.votacao?.aberta || mesa.testes.length > 0) ? " •" : ""}
            </button>
          ))}
        </nav>
        {abaLateral === "cronica" && (
          <Log mesa={mesa} entradas={mesa.log} papel={papel} meus={meusNaCronica}
            aoLimpar={papel === "mestre" ? () => {
              if (confirm("Apagar a crônica para todo mundo? O que foi guardado no diário (📌) continua lá.")) acao("DELETE", "/log", undefined);
            } : undefined}
            aoFalar={async (t, o) => { await acao("POST", "/log/falar", { texto: t, ...o }); }}
            aoNarrar={async (t) => { await acao("POST", "/log/narrar", { texto: t }); }}
            aoRolar={async (expressao, motivo, secreto) => {
              await acao("POST", "/rolar", { expressao, motivo, secreto, personagemId: ator && controla(ator) ? ator.id : null });
            }}
            aoDestacar={(id) => acao("POST", "/diario/destacar", { entradaId: id }, "Mandado para o diário")} />
        )}
        {abaLateral === "diario" && <Diario mesa={mesa} papel={papel} chamar={acao} />}
        {abaLateral === "wiki" && <Wiki mesa={mesa} papel={papel} chamar={acao} />}
        {abaLateral === "mesa" && <MesaInfo mesa={mesa} papel={papel} jogadorId={jogadorId} chamar={acao} />}
      </aside>}

      {!preparando && <BarraAcoes mesa={mesa} ator={ator} cor={ator ? corAnel(ator) : "#888"} mestre={papel === "mestre"} chamar={acao}
        podeAgir={podeAgir} modo={modo} setModo={setModo}
        aoFicha={ator && (controla(ator) || !ator.npc) ? () => setMochilaDe(ator.id) : undefined}
        aoPassar={() => ator && acao("POST", "/combate/passar", { personagemId: ator.id })}
        podePosicionar={!!ator && controla(ator) && !mesa.combate?.ativo}
        aoPosicionar={() => ator && setModo(modo.tipo === "posicionar" ? { tipo: "nada" } : { tipo: "posicionar", personagemId: ator.id })} />}

      {paleta && <PaletaComandos comandos={montarComandos()} aoFechar={() => setPaleta(false)} />}
      {guia && <Guia inicial={guia} aoFechar={() => setGuia(null)} />}
      {convidarGuia && !guia && !mostrarEntrar && (
        <div className="convite-guia" role="status">
          <span>Primeira vez por aqui? O guia explica {papel === "mestre" ? "como montar a aventura e conduzir a sessão" : "como entrar, criar o bonequinho e jogar"}.</span>
          <button className="botao principal" onClick={() => abrirGuia()}>📖 Abrir o guia</button>
          <button className="botao" onClick={() => { setConvidarGuia(false); try { localStorage.setItem("rpg-tabuleiro:guia-visto", "sim"); } catch { /* sem storage */ } }}>Agora não</button>
        </div>
      )}

      {mostrarEntrar && (
        <Entrar mesa={mesa} papel={papel} jogadorId={jogadorId}
          aoFechar={() => setJanelaEntrar(false)}
          aoEntrar={async (nome, cor, skin) => {
            try {
              const r = await chamar<{ jogadorId: number; token: string }>(mesaId, "POST", "/entrar", { nome, cor, skin });
              salvarIdentidade(mesaId, { ...lerIdentidade(mesaId), jogadorToken: r.token, jogadorId: r.jogadorId });
              await atualizarIdentidade();
              await reentrar();
              setJanelaEntrar(true);
            } catch (e) { avisar((e as Error).message); }
          }}
          aoAtualizar={async (d) => { await acao("PUT", "/eu", d, "Salvo"); }}
          aoAssumir={async (pid) => { if (await acao("POST", `/personagens/${pid}/assumir`)) setJanelaEntrar(false); }}
          aoSoltar={async (pid) => { await acao("POST", `/personagens/${pid}/soltar`); }}
          aoCriar={papel === "jogador" ? () => { setJanelaEntrar(false); setCriando(true); } : undefined} />
      )}

      {criando && papel === "jogador" && (
        <CriarPersonagem mesa={mesa} cor={mesa.jogadores.find((j) => j.id === jogadorId)?.cor ?? "#3fa34d"}
          aoFechar={() => setCriando(false)}
          aoCriar={async (d) => {
            const ok = await acao("POST", "/personagens/meu", d, d.estilo ? `${d.nome} criado! O estilo foi para o mestre aprovar.` : `${d.nome} criado!`);
            if (ok) setFichaDoNovo(d.nome);
            return ok;
          }} />
      )}

      {mochila && (
        <JanelaFicha mesa={mesa} p={mochila} cor={corAnel(mochila)} mestre={papel === "mestre"} podeMexer={controla(mochila)}
          emCombate={!!mesa.combate?.ativo && mesa.combate.ordem.includes(mochila.id)} chamar={acao}
          aoImagem={controla(mochila) ? () => setImagemDe(mochila.id) : undefined}
          aoUsar={(item, c) => { setSelecionadoId(mochila.id === atualId ? null : mochila.id); setModo({ tipo: "item", item, consumivel: c }); }}
          aoFechar={() => setMochilaDe(null)} />
      )}
      {imagemDe !== null && mesa.personagens.some((p) => p.id === imagemDe) && (() => {
        const p = mesa.personagens.find((x) => x.id === imagemDe)!;
        return (
          <JanelaImagem p={p} cor={corAnel(p)} aoFechar={() => setImagemDe(null)}
            aoEnviar={async (blob, pose) => {
              const fd = new FormData();
              fd.append("imagem", blob, "bonequinho.png");
              return acao("POST", `/personagens/${p.id}/imagem${pose ? `?pose=${pose}` : ""}`, fd,
                pose ? `Pose de ${pose === "golpe" ? "golpe" : pose === "caido" ? "caído" : "magia"} salva` : "Bonequinho trocado");
            }}
            aoRemover={() => acao("DELETE", `/personagens/${p.id}/imagem`, undefined, "Voltou ao bonequinho padrão")} />
        );
      })()}


      <div className="avisos" aria-live="polite">
        {avisos.map((a) => <div key={a.id} className={`aviso-toast ${a.tipo}`}>{a.texto}</div>)}
      </div>
    </div>
  );
}
