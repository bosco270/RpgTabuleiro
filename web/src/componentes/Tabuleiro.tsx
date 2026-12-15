import { estiloDaCor, formaDoProjetil } from "../jogo/visual";
import { aliados } from "../jogo/lados";
// =============================================================
//  O miolo do tabuleiro: o que o tabuleiro (pixi/TabuleiroPixi.tsx) precisa saber
//  e mostrar, sem se importar com o desenho: quem está onde, prévias de alcance e
//  área, mouse, pincel do mestre, névoa e o chão (fundo, grade, superfícies).
// =============================================================
import { useLayoutEffect, useMemo, useState } from "react";
import type { Consumivel, ItemInventario, Mesa, Personagem, Pos, Skill } from "../tipos";
import type { Cena } from "../jogo/efeitos";
import { chanceArma, chanceSkill } from "../jogo/chance";
import type { Ping } from "../estado";
import { alcancaveis, area, caminhoAte, chave, corpo, distanciaCorpos, linhaDeVisao, maisPerto, melhorPar, tamanhoDe, validarMira } from "../jogo/grade";
import { fundoCss, fundoProprio } from "../jogo/fundos";
import { comArma } from "../jogo/dnd";
import { useAndando } from "../jogo/andar";
import { imagemDaPose, useEfeitos } from "../jogo/efeitos";
import { OBJETOS_DO_MESTRE, OBJETOS_NO_CHAO, ObjetoDeCima, Saquinho, vizinhos } from "./Cenario";

export type Modo =
  | { tipo: "nada" }
  | { tipo: "mover" }
  | { tipo: "atacar"; secundaria?: boolean }
  | { tipo: "skill"; skill: Skill }
  | { tipo: "posicionar"; personagemId: number }
  | { tipo: "objeto"; objeto: string }
  | { tipo: "item"; item: ItemInventario; consumivel: Consumivel }
  | { tipo: "nevoa"; revelar: boolean }
  | { tipo: "superficie"; superficie: string };

/** Um consumível mira como se fosse uma skill (alvo único ou explosão). */
export function itemComoSkill(c: Consumivel): Skill {
  return {
    id: -c.id, nome: c.nome, historia: c.descricao, categoria: c.efeito === "Dano" ? "Dano" : c.efeito === "Buff" ? "Buff" : "Cura",
    formato: c.raio > 0 ? "Raio" : "Alvo", alcance: c.alcance, tamanhoArea: c.raio, quantidade: c.quantidade, faces: c.faces,
    atributo: c.atributo, afeta: "Todos", duracaoBuff: c.duracao, som: "", condicao: c.condicao, superficie: c.superficie,
  };
}

export interface Props {
  mesa: Mesa;
  modo: Modo;
  ator: Personagem | null;
  selecionadoId: number | null;
  corAnel: (p: Personagem) => string;
  aoClicarCasa: (pos: Pos, personagem: Personagem | null) => void;
  overlay?: React.ReactNode;
  vista: "cima" | "inclinada";
  mestre: boolean;
  /** Os dados ainda estão rolando: as animações de ação esperam. */
  segurar?: boolean;
  /** O mapa acabou de girar 90° para esse lado (1 = horário): a tela mostra o giro acontecendo. */
  giroAnim?: { lado: 1 | -1; chave: number } | null;
  pings: Ping[];
  aoApontar: (pos: Pos) => void;
  /** Pincel do mestre (névoa, superfícies): todas as casas pintadas num arrasto. */
  aoPintar: (casas: Pos[]) => void;
}

const COR_SKILL: Record<string, string> = { Dano: "area-dano", Cura: "area-cura", Buff: "area-buff", Teleporte: "area-teleporte", Invocacao: "area-invocar" };

/**
 * Ângulo extra da tela enquanto o mapa gira. Os dados já chegam girados; a tela começa
 * mostrando a posição antiga (−90° para o lado do giro) e volta a 0° em meio segundo,
 * então dá para ver o tabuleiro virando em vez de os bonecos pularem de lugar.
 */
/** Densidade da névoa com os nomes de hoje (aceita os antigos). */
export function densidadeNevoa(m: { nevoaDensidade?: string }): "fraca" | "media" | "forte" {
  const d = m.nevoaDensidade;
  return d === "fraca" || d === "fina" ? "fraca" : d === "forte" || d === "densa" ? "forte" : "media";
}

export function useAnguloGiro(anim?: { lado: 1 | -1; chave: number } | null) {
  const [ang, setAng] = useState(0);
  // useLayoutEffect: o ângulo inicial (-90°) entra antes de a tela ser pintada. Com useEffect, saía um quadro
  // com o mapa já na posição final e só depois ele voltava para começar a girar (a "piscada" antes do giro).
  useLayoutEffect(() => {
    if (!anim) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const de = -90 * anim.lado, inicio = performance.now(), dur = 520;
    let quadro = 0;
    const tick = (agora: number) => {
      const f = Math.min(1, Math.max(0, (agora - inicio) / dur));
      const e = f < 0.5 ? 4 * f * f * f : 1 - Math.pow(-2 * f + 2, 3) / 2; // começa e termina devagar
      setAng(de * (1 - e));
      if (f < 1) quadro = requestAnimationFrame(tick);
    };
    setAng(de);
    quadro = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(quadro); setAng(0); };
  }, [anim?.chave]); // eslint-disable-line react-hooks/exhaustive-deps
  return ang;
}

/**
 * O miolo do tabuleiro, igual nas duas formas de desenhar (a de sempre e a nova em PixiJS):
 * quem está onde, a vida "na tela", as prévias de alcance e área, os eventos do mouse e o chão.
 * `tamanho` = pixels de uma casa no desenho do chão.
 */
export function useMiolo(props: Props, tamanho: number) {
  const { mesa, modo, ator, aoClicarCasa, vista, mestre, aoApontar, aoPintar, segurar } = props;
  const { mapa } = mesa;
  // quem está andando agora aparece no meio do caminho
  const andando = useAndando(mesa.log);
  const px = (p: Personagem) => andando[p.id]?.x ?? p.x!;
  const py = (p: Personagem) => andando[p.id]?.y ?? p.y!;
  // golpes e magias: bote, pose, efeito nas casas e números subindo
  const cena = useEfeitos(mesa.log, !!segurar);
  /** Classes e variáveis do boneco durante uma ação (o deslocamento do bote vem em pixels da tela). */
  const emCena = (p: Personagem, bx: number, by: number) => {
    const at = cena.atores[p.id], hit = cena.atingidos[p.id];
    const cls = [at ? `age pose-${at.pose}` : "", hit ? `leva-${hit}` : ""].join(" ");
    // no chão: a pose "caído" se tiver; sem ela, o boneco tomba de lado (CSS)
    const noChao = p.vidaAtual <= 0;
    const chao = noChao ? (p.imagemCaido ? " com-caido" : " tomba") + (p.dnd2?.caido ? " caido" : " morto") : "";
    return { cls: cls + chao, estilo: at ? { ["--bote-x" as string]: `${bx}px`, ["--bote-y" as string]: `${by}px` } : {},
      imagem: at ? imagemDaPose(p, at.pose) : noChao && p.imagemCaido ? p.imagemCaido : undefined };
  };
  const efeitoCasas = cena.casas.map((c) => (
    <div key={c.chave} className={`efeito-casa elem-${c.elemento || "neutro"} ${c.centro ? "efeito-centro" : ""}`}
      style={{ left: c.pos.x * tamanho, top: c.pos.y * tamanho, width: tamanho, height: tamanho, ["--atraso" as string]: `${c.atraso}ms`, ...estiloDaCor(c.cor) }} />
  ));
  /** O projétil anda em pixels da tela: cada vista passa sua conta de casa → tela. */
  const projetil = (tela: (x: number, y: number) => { X: number; Y: number }) => {
    const pr = cena.projetil;
    if (!pr) return null;
    const a = tela(pr.de.x, pr.de.y), b = tela(pr.para.x, pr.para.y);
    const ang = Math.atan2(b.Y - a.Y, b.X - a.X);
    return (
      <div key={pr.chave} className={`projetil elem-${pr.elemento} forma-${formaDoProjetil(pr.elemento, pr.forma)}`}
        style={{ ...estiloDaCor(pr.cor), left: a.X, top: a.Y, ["--px" as string]: `${b.X - a.X}px`, ["--py" as string]: `${b.Y - a.Y}px`,
          ["--ang" as string]: `${ang}rad`, ["--tam" as string]: `${tamanho}px`, animationDuration: `${pr.ms}ms` }}>
        <span />
      </div>
    );
  };
  const numeroDe = (n: Cena["numeros"][number]) => (
    <span className={`numero-flutua ${n.valor > 0 ? "cura" : n.valor < 0 ? "dano" : ""}`}>
      {n.valor > 0 ? `+${n.valor}` : n.valor < 0 ? n.valor : ""}
      {n.rotulo && <small className={`rotulo-${n.rotulo}`}>{n.valor ? ` ${n.rotulo}` : n.rotulo === "errou" ? "Errou!" : "Resistiu"}</small>}
    </span>
  );
  const [hover, setHover] = useState<Pos | null>(null);
  const [pintando, setPintando] = useState<Pos[] | null>(null);
  const pincel = modo.tipo === "nevoa" || modo.tipo === "superficie" || modo.tipo === "objeto";


  // quem ainda vai levar o golpe aparece com a vida de antes (não cai antes da hora)
  const vivos = useMemo(() => mesa.personagens.filter((p) => p.x !== null && p.y !== null).map((p) => {
    const d = cena.aindaNao[p.id];
    return d ? { ...p, vidaAtual: Math.max(0, p.vidaAtual - d) } : p;
  }), [mesa.personagens, cena.aindaNao]);
  // o saquinho de quem ainda não caiu na tela também espera
  const saquesEscondidos = useMemo(() => new Set(vivos.filter((p) => cena.aindaNao[p.id] && p.vidaAtual > 0
    && (mesa.personagens.find((x) => x.id === p.id)?.vidaAtual ?? 1) <= 0).map((p) => chave(p.x!, p.y!))), [vivos, cena.aindaNao, mesa.personagens]);
  const saques = (mapa.saques ?? []).filter((s) => !saquesEscondidos.has(chave(s.x, s.y)));
  // quem está em cada casa (criatura grande responde por todas as casas do corpo)
  const porCasa = useMemo(() => {
    const m = new Map<string, Personagem>();
    for (const p of vivos)
      for (const c of corpo({ x: p.x!, y: p.y! }, tamanhoDe(p)))
        if (p.vidaAtual > 0 || !m.has(chave(c.x, c.y))) m.set(chave(c.x, c.y), p);
    return m;
  }, [vivos]);

  const estadoAtor = ator && mesa.combate?.ativo ? mesa.combate.estados[String(ator.id)] : undefined;
  const posAtor: Pos | null = ator && ator.x !== null && ator.y !== null ? { x: ator.x, y: ator.y } : null;

  // ---------------------------------------------------------------- prévias
  const previa = useMemo(() => {
    const casas = new Map<string, string>(); // chave -> classe css
    let dica: string | null = null;
    /** Mover: por onde ele vai passar até a casa do mouse (o tabuleiro desenha a trilha). */
    let caminho: Pos[] | null = null;
    if (!posAtor || !ator) return { casas, dica, caminho };
    const tAtor = tamanhoDe(ator);

    if (modo.tipo === "mover" && estadoAtor) {
      const inimigos = new Set<string>(), ocupadas = new Set<string>();
      for (const o of vivos) {
        if (o.id === ator.id || o.vidaAtual <= 0) continue;
        for (const c of corpo({ x: o.x!, y: o.y! }, tamanhoDe(o))) {
          ocupadas.add(chave(c.x, c.y));
          if (!aliados(o, ator)) inimigos.add(chave(c.x, c.y));
        }
      }
      const gratis = estadoAtor.movimentoRestante;
      // só o movimento do turno (a Disparada soma mais); a lama conta em dobro
      // criatura grande: as casas marcadas são onde a ponta de cima à esquerda pode parar
      const custos = alcancaveis(mapa, posAtor, inimigos, ocupadas, gratis, tAtor);
      for (const [k, c] of custos) if (c > 0) casas.set(k, "alc-gratis");
      if (hover) {
        const c = custos.get(chave(hover.x, hover.y));
        // mostra o corpo inteiro onde ele vai parar
        if (c !== undefined && c > 0 && tAtor > 1) for (const k of corpo(hover, tAtor)) casas.set(chave(k.x, k.y), "alvo-valido");
        if (c !== undefined && c > 0) {
          dica = `${c} de movimento${c < gratis ? ` · sobram ${gratis - c}` : ""}`;
          caminho = caminhoAte(mapa, posAtor, hover, inimigos, ocupadas, gratis, tAtor);
        }
      }
    }

    if (modo.tipo === "atacar") {
      // D&D: herói caído também pode ser atacado (cada golpe é uma falha no teste contra a morte)
      const atacavel = (o: Personagem) => !aliados(o, ator) && (o.vidaAtual > 0 || !!o.dnd2?.caido);
      const arma = mesa.equipamentos.find((e) => e.id === ator.armaId);
      const alc = arma?.alcance ?? 1;
      // corpo grande: o alcance conta de qualquer casa do corpo
      for (let x = posAtor.x - alc; x <= posAtor.x + tAtor - 1 + alc; x++)
        for (let y = posAtor.y - alc; y <= posAtor.y + tAtor - 1 + alc; y++) {
          if (x < 0 || y < 0 || x >= mapa.largura || y >= mapa.altura) continue;
          if (distanciaCorpos(posAtor, tAtor, { x, y }, 1) > alc || porCasa.get(chave(x, y))?.id === ator.id) continue;
          if (!linhaDeVisao(mapa, maisPerto(posAtor, tAtor, { x, y }), { x, y })) continue;
          const alvo = porCasa.get(chave(x, y));
          casas.set(chave(x, y), alvo && atacavel(alvo) ? "alvo-valido" : "alc-ataque");
        }
      if (hover) {
        const alvo = porCasa.get(chave(hover.x, hover.y));
        if (alvo && atacavel(alvo)) {
          const par = melhorPar(mapa, posAtor, tAtor, { x: alvo.x!, y: alvo.y! }, tamanhoDe(alvo));
          const d = par.dist;
          const caido = alvo.vidaAtual <= 0 ? (d <= 1 ? " (caído: vantagem, e acertar de perto é crítico)" : " (caído: vantagem)") : "";
          const chance = chanceArma(mesa, ator, alvo);
          dica = d > alc ? `Fora de alcance (${d}/${alc})` : !par.visao ? "Sem visão"
            : `Atacar ${alvo.nome}${chance ? ` · 🎯 ${chance}` : ""}${caido}`;
        }
      }
    }

    if (modo.tipo === "skill" || modo.tipo === "item") {
      // pergaminho mira como a magia escrita nele
      const s = modo.tipo === "skill" ? comArma(mesa, ator, modo.skill)
        : modo.consumivel.efeito === "Pergaminho" ? mesa.skills.find((x) => x.id === modo.consumivel.skillId) ?? itemComoSkill(modo.consumivel)
        : itemComoSkill(modo.consumivel);
      const forma = s.categoria === "Teleporte" || s.categoria === "Invocacao" ? { ...s, formato: "Alvo" as const } : s;
      // corpo grande: a skill sai da casa do corpo mais perto da mira
      const de = (c: Pos) => maisPerto(posAtor, tAtor, c);
      if (forma.formato === "Alvo" || forma.formato === "Raio") {
        for (let x = posAtor.x - s.alcance; x <= posAtor.x + tAtor - 1 + s.alcance; x++)
          for (let y = posAtor.y - s.alcance; y <= posAtor.y + tAtor - 1 + s.alcance; y++)
            if (validarMira(mapa, forma, de({ x, y }), { x, y }) === null) casas.set(chave(x, y), "alc-skill");
      }
      if (hover) {
        const erro = validarMira(mapa, forma, de(hover), hover);
        if (erro) dica = erro;
        else {
          // teleporte de criatura grande: mostra o corpo inteiro onde ela reaparece
          const casasArea = s.categoria === "Teleporte" && tAtor > 1 ? corpo(hover, tAtor) : area(mapa, forma, de(hover), hover);
          for (const c of casasArea) casas.set(chave(c.x, c.y), COR_SKILL[s.categoria]);
          const atingidos = [...new Map(casasArea.map((c) => porCasa.get(chave(c.x, c.y))).filter((p): p is Personagem => !!p).map((p) => [p.id, p])).values()];
          const chance = chanceSkill(mesa, ator, s, atingidos);
          dica = chance ? `${s.nome} · 🎯 ${chance}` : s.nome;
        }
      }
    }
    return { casas, dica, caminho };
  }, [modo, hover, ator, posAtor?.x, posAtor?.y, estadoAtor, mapa, porCasa, vivos, mesa.equipamentos]);


  // ---------------------------------------------------------------- eventos
  const casaDoEvento = (e: React.MouseEvent): Pos | null => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = Math.floor((e.clientX - r.left) / tamanho), y = Math.floor((e.clientY - r.top) / tamanho);
    return x >= 0 && y >= 0 && x < mapa.largura && y < mapa.altura ? { x, y } : null;
  };

  const largura = mapa.largura * tamanho, altura = mapa.altura * tamanho;
  const atualId = mesa.combate?.ativo ? mesa.combate.atualId : null;
  const mudarHover = (c: Pos | null) => {
    setHover((h) => (c && h && c.x === h.x && c.y === h.y ? h : c));
    if (c && pintando && !pintando.some((p) => p.x === c.x && p.y === c.y)) setPintando([...pintando, c]);
  };
  const clicar = (c: Pos | null) => { if (c && !pincel) aoClicarCasa(c, porCasa.get(chave(c.x, c.y)) ?? null); };
  const comecarPintura = (c: Pos | null, e: React.MouseEvent) => { if (pincel && c && e.button === 0) setPintando([c]); };
  const terminarPintura = () => { if (pintando) { aoPintar(pintando); setPintando(null); } };
  const apontar = (c: Pos | null, e: React.MouseEvent) => { e.preventDefault(); if (c) aoApontar(c); };
  const visiveis = useMemo(() => new Set((mesa.visiveis ?? []).map((r) => chave(r.x, r.y))), [mesa.visiveis]);
  const estadoDe = (id: number) => mesa.combate?.ativo ? mesa.combate.estados[String(id)] : undefined;
  const objetos = useMemo(() => mapa.obstaculos.map((o) => ({ o, viz: vizinhos(mapa, o) })), [mapa.obstaculos]);
  /** Barra de vida em cima do boneco: verde, amarela, vermelha. */
  /** Ids das condições (envenenado, queimando...): o tabuleiro desenha cada uma no corpo do boneco. */
  const condicoesIds = (id: number) => (estadoDe(id)?.condicoes ?? []).map((c) => c.tipo);
  const condicoesDe = (id: number) => {
    const conds = (estadoDe(id)?.condicoes ?? []).map((c) => mesa.efeitos.condicoes[c.tipo]?.emoji ?? "•").join("");
    const p = mesa.personagens.find((x) => x.id === id);
    const tempo = p?.invocadoPor && p.invocacaoTurnos ? `🐾${p.invocacaoTurnos}` : p?.invocadoPor ? "🐾" : "";
    return conds + tempo;
  };

  /** O que fica desenhado "no chão" (igual nas duas vistas). */
  // a imagem de fundo é do mapa como o mestre montou: quando a tela gira, ela gira junto (as casas continuam batendo)
  const giroFundo = mapa.giro ?? 0;
  const fundoW = (giroFundo % 2 ? mapa.altura : mapa.largura) * tamanho, fundoH = (giroFundo % 2 ? mapa.largura : mapa.altura) * tamanho;
  const chao = (
    <>
      {fundoProprio(mapa.imagemFundo) && (
        <div className="tabuleiro-fundo" style={{
          width: fundoW, height: fundoH, left: (largura - fundoW) / 2, top: (altura - fundoH) / 2,
          background: fundoCss(mapa.imagemFundo, tamanho), transform: giroFundo ? `rotate(${giroFundo * 90}deg)` : undefined,
        }} />
      )}
      <div className={`tabuleiro-grade${modo.tipo === "nada" && !pincel ? " grade-quieta" : ""}`} style={{ backgroundSize: `${tamanho}px ${tamanho}px` }} />
      {objetos.filter(({ o }) => (vista === "cima" || OBJETOS_NO_CHAO.has(o.tipo)) && (mestre || !OBJETOS_DO_MESTRE.has(o.tipo))).map(({ o, viz }) => (
        <ObjetoDeCima key={chave(o.x, o.y)} o={o} viz={viz} tamanho={tamanho} left={o.x * tamanho} top={o.y * tamanho} />
      ))}
      {vista === "cima" && saques.map((s) => (
        <Saquinho key={`saque${s.id}`} tamanho={tamanho} left={(s.x + 0.5) * tamanho} top={(s.y + 0.62) * tamanho} />
      ))}
      {mapa.superficies.map((s) => (
        <div key={`s${s.x},${s.y}`} className={`sup sup-${s.tipo}`} style={{ left: s.x * tamanho, top: s.y * tamanho, width: tamanho, height: tamanho }}
          title={mesa.efeitos.superficies[s.tipo]?.nome} />
      ))}
      {[...previa.casas].map(([k, cls]) => {
        const [x, y] = k.split(",").map(Number);
        return <div key={k} className={`casa-marca ${cls}`} style={{ left: x * tamanho, top: y * tamanho, width: tamanho, height: tamanho }} />;
      })}
      {hover && modo.tipo !== "nada" && (
        <div className="casa-hover" style={{ left: hover.x * tamanho, top: hover.y * tamanho, width: tamanho, height: tamanho }} />
      )}
      {pintando?.map((c) => (
        <div key={`p${c.x},${c.y}`} className="casa-pintando" style={{ left: c.x * tamanho, top: c.y * tamanho, width: tamanho, height: tamanho }} />
      ))}
      {mapa.nevoa && Array.from({ length: mapa.largura * mapa.altura }, (_, i) => {
        const x = i % mapa.largura, y = Math.floor(i / mapa.largura), k = chave(x, y);
        if (visiveis.has(k)) return null;
        return <div key={`n${i}`} className={`nevoa nevoa-${densidadeNevoa(mapa)} ${mestre ? "nevoa-mestre" : ""}`} style={{ left: x * tamanho, top: y * tamanho, width: tamanho, height: tamanho }} />;
      })}
    </>
  );
  return {
    mapa, andando, px, py, cena, emCena, efeitoCasas, projetil, numeroDe, hover, setHover, pintando, pincel, vivos, saques, porCasa,
    previa, casaDoEvento, largura, altura, atualId, mudarHover, clicar, comecarPintura, terminarPintura, apontar, estadoDe,
    objetos, condicoesDe, condicoesIds, chao,
  };
}
