import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Consumivel, ItemInventario, Mesa, Personagem, Pos, Skill } from "../tipos";
import type { Cena } from "../jogo/efeitos";
import { chanceArma, chanceSkill } from "../jogo/chance";
import type { Ping } from "../estado";
import { alcancaveis, area, chave, corpo, distanciaCorpos, linhaDeVisao, maisPerto, melhorPar, tamanhoDe, validarMira } from "../jogo/grade";
import { fundoCss, fundoProprio } from "../jogo/fundos";
import { comArma } from "../jogo/dnd";
import { Token } from "./Token";
import { useAndando } from "../jogo/andar";
import { imagemDaPose, useEfeitos } from "../jogo/efeitos";
import { DefsCenario, OBJETOS_DO_MESTRE, OBJETOS_NO_CHAO, ObjetoDeCima, ObjetoEmPe, Saquinho, vizinhos } from "./Cenario";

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

/** Achatamento vertical da vista inclinada (1 = de cima girado; menor = mais deitado). */
const K = 0.56;
const R2 = Math.SQRT2;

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
      style={{ left: c.pos.x * tamanho, top: c.pos.y * tamanho, width: tamanho, height: tamanho, ["--atraso" as string]: `${c.atraso}ms` }} />
  ));
  /** O projétil anda em pixels da tela: cada vista passa sua conta de casa → tela. */
  const projetil = (tela: (x: number, y: number) => { X: number; Y: number }) => {
    const pr = cena.projetil;
    if (!pr) return null;
    const a = tela(pr.de.x, pr.de.y), b = tela(pr.para.x, pr.para.y);
    const ang = Math.atan2(b.Y - a.Y, b.X - a.X);
    return (
      <div key={pr.chave} className={`projetil elem-${pr.elemento}`}
        style={{ left: a.X, top: a.Y, ["--px" as string]: `${b.X - a.X}px`, ["--py" as string]: `${b.Y - a.Y}px`,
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
    if (!posAtor || !ator) return { casas, dica };
    const tAtor = tamanhoDe(ator);

    if (modo.tipo === "mover" && estadoAtor) {
      const inimigos = new Set<string>(), ocupadas = new Set<string>();
      for (const o of vivos) {
        if (o.id === ator.id || o.vidaAtual <= 0) continue;
        for (const c of corpo({ x: o.x!, y: o.y! }, tamanhoDe(o))) {
          ocupadas.add(chave(c.x, c.y));
          if (o.npc !== ator.npc) inimigos.add(chave(c.x, c.y));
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
        if (c !== undefined && c > 0) dica = `${c} de movimento${c < gratis ? ` · sobram ${gratis - c}` : ""}`;
      }
    }

    if (modo.tipo === "atacar") {
      // D&D: herói caído também pode ser atacado (cada golpe é uma falha no teste contra a morte)
      const atacavel = (o: Personagem) => o.npc !== ator.npc && (o.vidaAtual > 0 || !!o.dnd2?.caido);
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
    return { casas, dica };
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
  const barraVida = (p: Personagem) => {
    if (p.vidaAtual <= 0) return null;
    const f = Math.max(0, Math.min(1, p.vidaAtual / Math.max(1, p.calc.vidaMax)));
    return (
      <span className={`token-vida ${f > 0.5 ? "" : f > 0.25 ? "meia" : "pouca"}`} title={`${p.vidaAtual}/${p.calc.vidaMax} HP`}>
        <i style={{ width: `${f * 100}%` }} />
      </span>
    );
  };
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
  const clima = mapa.clima ? <div className={`clima clima-${mapa.clima}`} /> : null;
  return {
    mapa, andando, px, py, cena, emCena, efeitoCasas, projetil, numeroDe, hover, setHover, pintando, pincel, vivos, saques, porCasa,
    previa, casaDoEvento, largura, altura, atualId, mudarHover, clicar, comecarPintura, terminarPintura, apontar, estadoDe,
    objetos, barraVida, condicoesDe, chao, clima,
  };
}

export function Tabuleiro(props: Props) {
  const { mesa, modo, selecionadoId, corAnel, overlay, vista, pings, giroAnim } = props;
  const angGiro = useAnguloGiro(giroAnim);
  const caixa = useRef<HTMLDivElement>(null);
  const [tamanho, setTamanho] = useState(48);
  const { mapa, andando, px, py, cena, emCena, efeitoCasas, projetil, numeroDe, hover, previa, casaDoEvento, largura, altura, atualId,
    mudarHover, setHover, clicar, comecarPintura, terminarPintura, apontar, barraVida, condicoesDe, chao, clima, vivos, saques, objetos } =
    useMiolo(props, tamanho);
  // calcula o tamanho da casa para o tabuleiro caber no espaço
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const medir = () => {
      const w = el.clientWidth - 24, h = el.clientHeight - 24;
      const soma = mapa.largura + mapa.altura;
      const t = vista === "inclinada"
        // inclinada: a largura vira (L+A)/√2 casas e a altura K vezes isso, mais a cabeça dos bonecos do fundo
        ? Math.min((w * R2) / soma, ((h - 10) * R2) / (K * soma + 1.6 * R2))
        : Math.min(w / mapa.largura, h / mapa.altura);
      setTamanho(Math.max(vista === "inclinada" ? 20 : 26, Math.min(84, Math.floor(t))));
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mapa.largura, mapa.altura, vista]);

  // ======================================================== vista de cima
  if (vista === "cima") {
    return (
      <div className="tabuleiro-caixa" ref={caixa}>
        <div className={`tabuleiro modo-${modo.tipo} ${angGiro ? "girando" : ""}`}
          style={{ width: largura, height: altura, background: fundoProprio(mapa.imagemFundo) ? "#1a1714" : fundoCss(mapa.imagemFundo, tamanho), ...(angGiro ? { transform: `rotate(${angGiro}deg)`, ["--giro" as string]: `${-angGiro}deg` } : {}) }}>
          <DefsCenario />
          {chao}
          {efeitoCasas}
          {vivos.map((p) => {
            const at = cena.atores[p.id];
            const t = tamanhoDe(p); // criatura grande ocupa t×t casas
            const ec = emCena(p, (at?.dx ?? 0) * tamanho * 0.38, (at?.dy ?? 0) * tamanho * 0.38);
            return (
            <div key={p.id} className={`token-lugar ${t > 1 ? `grande t${t}` : ""} ${p.vidaAtual <= 0 ? "no-chao" : ""} ${andando[p.id] ? (andando[p.id].passo ? "andando passo" : "andando") : ""} ${ec.cls}`}
              style={{ left: px(p) * tamanho, top: py(p) * tamanho, width: tamanho * t, height: tamanho * t, zIndex: p.vidaAtual > 0 ? 10 + Math.round(py(p) + t - 1) + (at ? 30 : 0) : 2, ...ec.estilo }}
              title={`${p.nome} — ${p.vidaAtual}/${p.calc.vidaMax} HP`}>
              <Token p={p} tamanho={tamanho * t} cor={corAnel(p)} ativo={p.id === atualId} selecionado={p.id === selecionadoId} imagem={ec.imagem} />
              {barraVida(p)}
              {condicoesDe(p.id) && <span className="token-cond">{condicoesDe(p.id)}</span>}
              {tamanho >= 40 && <span className="token-nome">{p.nome}</span>}
            </div>
            );
          })}
          {cena.numeros.map((n) => {
            const p = mesa.personagens.find((x) => x.id === n.alvoId);
            if (!p || p.x === null || p.y === null) return null;
            return <div key={n.chave} className="numero-lugar" style={{ left: (p.x + tamanhoDe(p) / 2) * tamanho, top: (p.y - 0.45) * tamanho }}>{numeroDe(n)}</div>;
          })}
          {projetil((x, y) => ({ X: (x + 0.5) * tamanho, Y: (y + 0.2) * tamanho }))}
          {clima}
          {pings.filter((pg) => pg.onde === "tabuleiro").map((pg) => (
            <div key={pg.id} className="ping" style={{ left: (pg.x + 0.5) * tamanho, top: (pg.y + 0.5) * tamanho, ["--cor-ping" as string]: pg.cor }}><span>{pg.nome}</span></div>
          ))}
          <div className="tabuleiro-captura"
            onMouseMove={(e) => mudarHover(casaDoEvento(e))}
            onMouseLeave={() => { setHover(null); terminarPintura(); }}
            onMouseDown={(e) => comecarPintura(casaDoEvento(e), e)}
            onMouseUp={terminarPintura}
            onContextMenu={(e) => apontar(casaDoEvento(e), e)}
            onClick={(e) => (e.altKey ? apontar(casaDoEvento(e), e) : clicar(casaDoEvento(e)))} />
          {hover && previa.dica && (
            <div className="tabuleiro-dica" style={{ left: hover.x * tamanho + tamanho / 2, top: hover.y * tamanho - 6 }}>{previa.dica}</div>
          )}
          {overlay}
        </div>
      </div>
    );
  }

  // ======================================================== vista inclinada
  // O chão é o mesmo tabuleiro, girado 45° e achatado (só transformação 2D).
  // Bonecos e pedras ficam numa camada por cima, em pé, posicionados pela
  // mesma conta; o clique faz a conta ao contrário para achar a casa.
  const larguraTela = ((largura + altura) / R2);
  const alturaChao = K * larguraTela;
  const folgaTopo = tamanho * 1.6;
  // ângulo do chão na tela: 45° normalmente; durante o giro do mapa ele passa pelos ângulos do meio
  const teta = ((45 + angGiro) * Math.PI) / 180, cosT = Math.cos(teta), senT = Math.sin(teta);
  const projetar = (px: number, py: number) => {
    const dx = px - largura / 2, dy = py - altura / 2;
    return { X: larguraTela / 2 + dx * cosT - dy * senT, Y: folgaTopo + alturaChao / 2 + K * (dx * senT + dy * cosT) };
  };
  const centro = (x: number, y: number) => projetar((x + 0.5) * tamanho, (y + 0.5) * tamanho);
  const casaDaTela = (e: React.MouseEvent): Pos | null => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const rx = e.clientX - r.left - larguraTela / 2, ry = (e.clientY - r.top - folgaTopo - alturaChao / 2) / K;
    const px = rx * cosT + ry * senT + largura / 2, py = -rx * senT + ry * cosT + altura / 2;
    const x = Math.floor(px / tamanho), y = Math.floor(py / tamanho);
    return x >= 0 && y >= 0 && x < mapa.largura && y < mapa.altura ? { x, y } : null;
  };

  const ladoLosango = tamanho * R2;            // largura de uma casa na tela
  const larguraBoneco = tamanho * 1.35;

  return (
    <div className="tabuleiro-caixa" ref={caixa}>
      <div className={`tabuleiro-iso modo-${modo.tipo}`} style={{ width: larguraTela, height: folgaTopo + alturaChao + tamanho * 0.4 }}>
        <DefsCenario />
        <div className="tabuleiro plano-iso"
          style={{
            width: largura, height: altura, background: fundoProprio(mapa.imagemFundo) ? "#1a1714" : fundoCss(mapa.imagemFundo, tamanho),
            left: larguraTela / 2 - largura / 2, top: folgaTopo + alturaChao / 2 - altura / 2,
            transform: `scaleY(${K}) rotate(${45 + angGiro}deg)`,
          }}>
          {chao}
          {efeitoCasas}
        </div>
        {clima}

        {saques.map((s) => {
          const c = centro(s.x, s.y);
          return <Saquinho key={`saque${s.id}`} tamanho={tamanho} left={c.X} top={c.Y} z={10 + (s.x + s.y) * 2} emPe />;
        })}
        {/* cenário em pé (o arbusto fica na frente de quem está dentro dele) */}
        {objetos.filter(({ o }) => !OBJETOS_NO_CHAO.has(o.tipo)).map(({ o, viz }) => {
          const c = centro(o.x, o.y);
          return <ObjetoEmPe key={chave(o.x, o.y)} o={o} viz={viz} s={tamanho} hw={ladoLosango / 2} hh={(ladoLosango / 2) * K}
            X={c.X} Y={c.Y} z={(o.tipo === "arbusto" ? 12 : 10) + (o.x + o.y) * 2} />;
        })}

        {/* bonecos em pé */}
        {vivos.map((p) => {
          const t = tamanhoDe(p); // criatura grande: o boneco fica no meio do corpo e cresce junto
          const c = centro(px(p) + (t - 1) / 2, py(p) + (t - 1) / 2);
          const lb = larguraBoneco * (t > 1 ? t * 0.85 : 1);
          const vivo = p.vidaAtual > 0;
          const a = andando[p.id];
          const at = cena.atores[p.id];
          const bote = tamanho * 0.38;
          const ec = emCena(p, at ? ((at.dx - at.dy) / R2) * bote : 0, at ? ((K * (at.dx + at.dy)) / R2) * bote : 0);
          return (
            <div key={p.id} className={`token-iso ${t > 1 ? `grande t${t}` : ""} ${vivo ? "" : "no-chao"} ${a ? (a.passo ? "andando passo" : "andando") : ""} ${ec.cls}`}
              style={{ left: c.X - lb / 2, top: c.Y - lb * 1.2 * (103 / 120), width: lb, zIndex: vivo ? 11 + Math.round(px(p) + py(p) + 2 * (t - 1)) * 2 + (a || at ? 1 : 0) : 9, ...ec.estilo }}
              title={`${p.nome} — ${p.vidaAtual}/${p.calc.vidaMax} HP`}
              onMouseEnter={() => mudarHover({ x: p.x!, y: p.y! })}
              onContextMenu={(e) => apontar({ x: p.x!, y: p.y! }, e)}
              onClick={(e) => { e.stopPropagation(); if (e.altKey) apontar({ x: p.x!, y: p.y! }, e); else clicar({ x: p.x!, y: p.y! }); }}>
              <Token p={p} tamanho={lb} cor={corAnel(p)} ativo={p.id === atualId} selecionado={p.id === selecionadoId} semAjuste imagem={ec.imagem} />
              {barraVida(p)}
              {condicoesDe(p.id) && <span className="token-cond">{condicoesDe(p.id)}</span>}
              {tamanho >= 30 && <span className="token-nome">{p.nome}</span>}
            </div>
          );
        })}

        <div className="tabuleiro-captura"
          onMouseMove={(e) => mudarHover(casaDaTela(e))}
          onMouseLeave={() => { setHover(null); terminarPintura(); }}
          onMouseDown={(e) => comecarPintura(casaDaTela(e), e)}
          onMouseUp={terminarPintura}
          onContextMenu={(e) => apontar(casaDaTela(e), e)}
          onClick={(e) => (e.altKey ? apontar(casaDaTela(e), e) : clicar(casaDaTela(e)))} />
        {projetil((x, y) => { const c = centro(x, y); return { X: c.X, Y: c.Y - tamanho * 0.6 }; })}
        {cena.numeros.map((n) => {
          const p = mesa.personagens.find((x) => x.id === n.alvoId);
          if (!p || p.x === null || p.y === null) return null;
          const t = tamanhoDe(p);
          const c = centro(p.x + (t - 1) / 2, p.y + (t - 1) / 2);
          return <div key={n.chave} className="numero-lugar" style={{ left: c.X, top: c.Y - tamanho * (t > 1 ? 1.2 * t : 1.55) }}>{numeroDe(n)}</div>;
        })}
        {pings.filter((pg) => pg.onde === "tabuleiro").map((pg) => {
          const c = centro(pg.x, pg.y);
          return <div key={pg.id} className="ping" style={{ left: c.X, top: c.Y, ["--cor-ping" as string]: pg.cor }}><span>{pg.nome}</span></div>;
        })}

        {hover && previa.dica && (() => {
          const c = centro(hover.x, hover.y);
          return <div className="tabuleiro-dica" style={{ left: c.X, top: c.Y - tamanho * 1.25 }}>{previa.dica}</div>;
        })()}
        {overlay}
      </div>
    </div>
  );
}
