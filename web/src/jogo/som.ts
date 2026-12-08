// =============================================================
//  SONS
//  1. Sons gravados (CC0) em public/sons/: cada evento tem 2 a 4
//     variações, sorteadas a cada vez para não cansar o ouvido.
//     A lista fica em public/sons/sons.json; para trocar um som,
//     troque o arquivo (ou acrescente mais na lista).
//  2. Se o arquivo não carregou (ou ainda está carregando), toca a
//     "receita" sintetizada com a Web Audio API, como antes.
//  Efeitos e ambiente têm volumes separados.
// =============================================================
import type { Animacao, EntradaLog, Pos } from "../tipos";

const CHAVE = "rpg-tabuleiro:som";
const cfg = (() => {
  const padrao = { ligado: true, volume: 0.6, volumeAmbiente: 0.5 };
  try { return { ...padrao, ...JSON.parse(localStorage.getItem(CHAVE) ?? "{}") }; }
  catch { return padrao; }
})();

let ctx: AudioContext | null = null;
let saida: GainNode;
/** O ambiente (chuva, taverna...) tem o seu próprio volume. */
let saidaAmb: GainNode;
let ruidoBuf: AudioBuffer;

// ------------------------------------------------------------ sons gravados

const amostras = new Map<string, AudioBuffer[]>();
const ultimaVariacao = new Map<string, number>();
let carregando = false;

async function carregarAmostras(c: AudioContext) {
  if (carregando) return;
  carregando = true;
  try {
    const lista: Record<string, string[]> = await (await fetch("/sons/sons.json")).json();
    await Promise.all(Object.entries(lista).map(async ([evento, arquivos]) => {
      const bufs = (await Promise.all(arquivos.map(async (a) => {
        try { return await c.decodeAudioData(await (await fetch(`/sons/${a}`)).arrayBuffer()); }
        catch { return null; }
      }))).filter((b): b is AudioBuffer => !!b);
      if (bufs.length) amostras.set(evento, bufs);
    }));
  } catch { /* sem arquivos: fica só o sintetizado */ }
}

interface OpAmostra { vol?: number; quando?: number; tom?: number; filtro?: { tipo: BiquadFilterType; freq: number } }

/** Toca uma variação sorteada do evento. Falso se não tem gravação (aí quem chamou usa a receita). */
function amostra(evento: string, o: OpAmostra = {}): boolean {
  const bufs = amostras.get(evento);
  const c = iniciar();
  if (!c || !bufs?.length) return false;
  // sorteia sem repetir a última
  let i = Math.floor(Math.random() * bufs.length);
  if (bufs.length > 1 && i === ultimaVariacao.get(evento)) i = (i + 1) % bufs.length;
  ultimaVariacao.set(evento, i);
  const t = c.currentTime + (o.quando ?? 0);
  const src = c.createBufferSource();
  src.buffer = bufs[i];
  src.playbackRate.value = (o.tom ?? 1) * r(0.94, 1.06); // cada golpe um pouquinho diferente
  const g = c.createGain();
  g.gain.value = (o.vol ?? 0.8) * r(0.88, 1);
  let no: AudioNode = src;
  if (o.filtro) { const f = c.createBiquadFilter(); f.type = o.filtro.tipo; f.frequency.value = o.filtro.freq; src.connect(f); no = f; }
  no.connect(g).connect(saida);
  src.start(t);
  return true;
}

function iniciar(): AudioContext | null {
  if (!cfg.ligado) return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    saida = ctx.createGain();
    saida.gain.value = cfg.volume;
    saidaAmb = ctx.createGain();
    saidaAmb.gain.value = cfg.volumeAmbiente;
    saidaAmb.connect(ctx.destination);
    void carregarAmostras(ctx);
    // um pouco de "sala" (reverb) para não soar seco
    const sala = ctx.createConvolver();
    sala.buffer = impulso(ctx, 1.4, 3);
    const molhado = ctx.createGain();
    molhado.gain.value = 0.18;
    saida.connect(ctx.destination);
    saida.connect(sala).connect(molhado).connect(ctx.destination);
    ruidoBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = ruidoBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

// o navegador só libera o áudio depois de um clique ou tecla
if (typeof window !== "undefined") {
  const liberar = () => iniciar();
  window.addEventListener("pointerdown", liberar, { once: true });
  window.addEventListener("keydown", liberar, { once: true });
}

function impulso(c: AudioContext, seg: number, queda: number) {
  const n = Math.floor(c.sampleRate * seg);
  const b = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, queda);
  }
  return b;
}

// ------------------------------------------------------------ peças básicas

interface OpTom { tipo?: OscillatorType; vol?: number; fim?: number; ataque?: number; quando?: number; filtro?: number; amb?: boolean }

function tom(freq: number, dur: number, o: OpTom = {}) {
  const c = iniciar(); if (!c) return;
  const t = c.currentTime + (o.quando ?? 0);
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = o.tipo ?? "sine";
  osc.frequency.setValueAtTime(freq, t);
  if (o.fim) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.fim), t + dur);
  const ataque = o.ataque ?? 0.005;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.vol ?? 0.2, t + ataque);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let no: AudioNode = osc;
  if (o.filtro) { const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = o.filtro; osc.connect(f); no = f; }
  no.connect(g).connect(o.amb ? saidaAmb : saida);
  osc.start(t); osc.stop(t + dur + 0.05);
}

interface OpRuido { vol?: number; tipo?: BiquadFilterType; freq?: number; fim?: number; q?: number; ataque?: number; quando?: number; amb?: boolean }

function ruido(dur: number, o: OpRuido = {}) {
  const c = iniciar(); if (!c) return;
  const t = c.currentTime + (o.quando ?? 0);
  const src = c.createBufferSource();
  src.buffer = ruidoBuf;
  const f = c.createBiquadFilter();
  f.type = o.tipo ?? "bandpass";
  f.frequency.setValueAtTime(o.freq ?? 1000, t);
  if (o.fim) f.frequency.exponentialRampToValueAtTime(o.fim, t + dur);
  f.Q.value = o.q ?? 1;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.vol ?? 0.3, t + (o.ataque ?? 0.004));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(o.amb ? saidaAmb : saida);
  src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
}

const r = (a: number, b: number) => a + Math.random() * (b - a);

// ------------------------------------------------------------ receitas

/** As receitas sintetizadas (usadas quando não há gravação). */
const sint = {
  /** Dados chacoalhando na mão. */
  chacoalhar(seg: number) {
    let t = 0;
    while (t < seg) {
      ruido(0.03, { tipo: "bandpass", freq: r(2200, 4800), q: 3, vol: r(0.08, 0.2), quando: t });
      tom(r(900, 1700), 0.03, { tipo: "triangle", vol: 0.03, quando: t });
      t += r(0.035, 0.085);
    }
  },
  /** Dados caindo e quicando na mesa. */
  quicar(qtd: number) {
    for (let d = 0; d < Math.min(qtd, 5); d++) {
      const base = d * r(0.02, 0.05);
      for (let k = 0; k < 3; k++) {
        const q = base + k * (0.08 + k * 0.045);
        const v = 0.32 * Math.pow(0.5, k);
        ruido(0.04, { tipo: "bandpass", freq: r(1600, 2600), q: 2, vol: v, quando: q });
        tom(r(150, 210), 0.06, { fim: 80, vol: v * 0.8, quando: q });
      }
    }
  },
  corte() {
    ruido(0.22, { tipo: "bandpass", freq: 3600, fim: 500, q: 1.4, vol: 0.45 });
    tom(150, 0.12, { fim: 60, vol: 0.4, quando: 0.15 });
    ruido(0.08, { tipo: "lowpass", freq: 900, vol: 0.35, quando: 0.15 });
  },
  impacto() {
    tom(150, 0.3, { fim: 42, vol: 0.75 });
    tom(72, 0.35, { tipo: "triangle", vol: 0.3 });
    ruido(0.14, { tipo: "lowpass", freq: 1000, vol: 0.55 });
  },
  flecha() {
    ruido(0.2, { tipo: "bandpass", freq: 6000, fim: 1800, q: 2, vol: 0.28 });
    tom(280, 0.09, { tipo: "triangle", fim: 110, vol: 0.38, quando: 0.2 });
    ruido(0.05, { tipo: "lowpass", freq: 700, vol: 0.3, quando: 0.2 });
  },
  fogo() {
    ruido(1.0, { tipo: "lowpass", freq: 300, fim: 2600, vol: 0.55, ataque: 0.12 });
    ruido(0.7, { tipo: "bandpass", freq: 900, fim: 300, q: 0.7, vol: 0.35, quando: 0.25 });
    tom(65, 0.9, { tipo: "sawtooth", fim: 38, vol: 0.22, filtro: 220 });
  },
  gelo() {
    tom(2600, 0.45, { fim: 1100, vol: 0.12 });
    for (let i = 0; i < 6; i++) tom(r(2800, 5200), 0.18, { tipo: "triangle", vol: 0.06, quando: 0.05 + i * 0.06 });
    ruido(0.5, { tipo: "highpass", freq: 6000, vol: 0.12 });
  },
  raio() {
    tom(320, 0.28, { tipo: "sawtooth", fim: 1400, vol: 0.12, filtro: 3000 });
    ruido(0.3, { tipo: "bandpass", freq: 1500, fim: 5000, q: 4, vol: 0.25 });
    tom(110, 0.25, { fim: 50, vol: 0.4, quando: 0.25 });
  },
  sombra() {
    tom(220, 0.7, { fim: 100, vol: 0.22 });
    tom(233, 0.7, { fim: 106, vol: 0.18 });
    ruido(0.7, { tipo: "lowpass", freq: 350, vol: 0.25, ataque: 0.15 });
  },
  veneno() {
    for (let i = 0; i < 7; i++) { const f = r(260, 520); tom(f, 0.07, { fim: f * 1.8, vol: 0.12, quando: i * 0.07 }); }
  },
  luz() {
    [880, 1320, 1760, 2640].forEach((f, i) => tom(f, 0.6, { tipo: "triangle", vol: 0.08, quando: i * 0.05 }));
    ruido(0.4, { tipo: "highpass", freq: 7000, vol: 0.06 });
  },
  cura() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tom(f, 0.7, { vol: 0.13, quando: i * 0.08, ataque: 0.02 }));
    ruido(0.6, { tipo: "highpass", freq: 7500, vol: 0.05, ataque: 0.2 });
  },
  buff() {
    [392, 494, 587, 784].forEach((f, i) => tom(f, 0.45, { tipo: "triangle", vol: 0.12, quando: i * 0.07 }));
    [392, 587, 784].forEach((f) => tom(f, 0.8, { vol: 0.06, quando: 0.3, ataque: 0.05 }));
  },
  maldicao() {
    [440, 415, 349, 330].forEach((f, i) => tom(f, 0.4, { tipo: "sawtooth", vol: 0.07, quando: i * 0.1, filtro: 1200 }));
  },
  teleporte() {
    tom(300, 0.35, { fim: 1600, vol: 0.16 });
    tom(1600, 0.3, { fim: 260, vol: 0.14, quando: 0.33 });
    ruido(0.6, { tipo: "bandpass", freq: 2000, fim: 400, q: 6, vol: 0.12 });
  },
  passos(n = 3) {
    for (let i = 0; i < n; i++) {
      ruido(0.06, { tipo: "lowpass", freq: 500, vol: 0.28, quando: i * 0.16 });
      tom(95, 0.06, { fim: 60, vol: 0.22, quando: i * 0.16 });
    }
  },
  aparo() {
    [1180, 1663, 2231, 2953, 3721].forEach((f) => tom(f, 0.7, { vol: 0.07 }));
    ruido(0.05, { tipo: "highpass", freq: 3000, vol: 0.3 });
  },
  critico() {
    tom(1568, 0.5, { tipo: "triangle", vol: 0.12, quando: 0.05 });
    tom(2093, 0.6, { tipo: "triangle", vol: 0.1, quando: 0.12 });
    tom(60, 0.4, { fim: 35, vol: 0.5 });
  },
  morte() {
    tom(220, 1.0, { tipo: "sawtooth", fim: 50, vol: 0.18, filtro: 700 });
    ruido(0.5, { tipo: "lowpass", freq: 400, vol: 0.3, quando: 0.1 });
  },
  vitoria() {
    const n: [number, number, number][] = [[523, 0, 0.16], [659, 0.16, 0.16], [784, 0.32, 0.16], [1047, 0.48, 0.7]];
    n.forEach(([f, q, d]) => { tom(f, d, { tipo: "triangle", vol: 0.16, quando: q }); tom(f / 2, d, { tipo: "square", vol: 0.03, quando: q, filtro: 1500 }); });
    [523, 659, 784].forEach((f) => tom(f, 1.2, { vol: 0.06, quando: 0.48, ataque: 0.05 }));
  },
  derrota() {
    [[392, 0], [370, 0.35], [349, 0.7], [262, 1.05]].forEach(([f, q], i) => tom(f, i === 3 ? 1.2 : 0.4, { tipo: "triangle", vol: 0.14, quando: q }));
  },
  gongo() {
    [110, 164, 231, 298, 413].forEach((f, i) => tom(f, 2.2 - i * 0.3, { vol: 0.12 - i * 0.015, ataque: 0.01 }));
  },
  sinoSuaVez() {
    tom(880, 0.7, { vol: 0.2 });
    tom(1175, 0.9, { vol: 0.18, quando: 0.18 });
    tom(1760, 0.6, { vol: 0.05, quando: 0.18 });
  },
  tique() { tom(660, 0.08, { vol: 0.05 }); },
  fala() { tom(700, 0.06, { fim: 950, vol: 0.06 }); },
  pagina() { ruido(0.3, { tipo: "bandpass", freq: 1800, fim: 900, q: 0.8, vol: 0.12, ataque: 0.05 }); },
  erro() { tom(140, 0.16, { tipo: "square", vol: 0.06, filtro: 600 }); },
  moeda() { tom(1568, 0.09, { vol: 0.09 }); tom(2093, 0.16, { vol: 0.08, quando: 0.07 }); tom(2637, 0.2, { vol: 0.05, quando: 0.15 }); },
  ping() { tom(1320, 0.18, { vol: 0.1 }); tom(1760, 0.22, { vol: 0.08, quando: 0.09 }); },

};

/** Evento gravado ou, se não tiver, a receita. */
const ou = (evento: string, receita: () => void, o?: OpAmostra) => () => { if (!amostra(evento, o)) receita(); };

export const som = {
  ...sint,
  corte: ou("corte", sint.corte),
  impacto: ou("impacto", sint.impacto),
  flecha: ou("flecha", sint.flecha),
  fogo: ou("fogo", sint.fogo),
  gelo: ou("gelo", sint.gelo),
  raio: ou("raio", sint.raio, { vol: 0.7 }),
  sombra: ou("sombra", sint.sombra),
  veneno: ou("veneno", sint.veneno),
  luz: ou("luz", sint.luz),
  cura: ou("cura", sint.cura),
  buff: ou("buff", sint.buff, { vol: 0.6 }),
  maldicao: ou("maldicao", sint.maldicao),
  teleporte: ou("teleporte", sint.teleporte),
  aparo: ou("aparo", sint.aparo, { vol: 0.55 }),
  critico: ou("critico", sint.critico, { vol: 0.7 }),
  morte: ou("morte", sint.morte),
  vitoria: ou("vitoria", sint.vitoria),
  derrota: ou("derrota", sint.derrota),
  gongo: ou("gongo", sint.gongo, { vol: 0.6 }),
  sinoSuaVez: ou("sua-vez", sint.sinoSuaVez, { vol: 0.6 }),
  tique: ou("vez", sint.tique, { vol: 0.3 }),
  pagina: ou("pagina", sint.pagina, { vol: 0.6 }),
  moeda: ou("moeda", sint.moeda, { vol: 0.7 }),
  ping: ou("ping", sint.ping, { vol: 0.6 }),
  /** Passos no ritmo do boneco andando, com o som do chão de cada casa. */
  passos(n = 3, chaoDe?: (i: number) => string, porCasa = 0.19) {
    for (let i = 0; i < Math.min(n, 8); i++) {
      const chao = chaoDe?.(i) ?? "";
      const quando = i * porCasa + 0.05;
      if (chao === "agua" && amostra("passo-agua", { vol: 0.45, quando })) continue;
      if (chao === "gelo" && amostra("passo-gelo", { vol: 0.4, quando, tom: 1.2 })) continue;
      if (chao === "mato" && amostra("passo-mato", { vol: 0.5, quando })) continue;
      // terra e pedra: o mesmo passo, mais abafado na terra
      const ok = amostra("passo", { vol: 0.5, quando, tom: chao === "pedra" ? 1.15 : 0.95,
        filtro: chao === "pedra" ? undefined : { tipo: "lowpass", freq: 2200 } });
      if (!ok) { sint.passos(1); }
    }
  },
  // ---------------------------------------------------------- controles
  get ligado() { return cfg.ligado as boolean; },
  get volume() { return cfg.volume as number; },
  get volumeAmbiente() { return cfg.volumeAmbiente as number; },
  configurarAmbiente(volume: number) {
    cfg.volumeAmbiente = volume;
    try { localStorage.setItem(CHAVE, JSON.stringify(cfg)); } catch { /* ignora */ }
    if (ctx) saidaAmb.gain.value = volume;
  },
  configurar(ligado: boolean, volume: number) {
    cfg.ligado = ligado; cfg.volume = volume;
    try { localStorage.setItem(CHAVE, JSON.stringify(cfg)); } catch { /* ignora */ }
    if (ctx) { saida.gain.value = ligado ? volume : 0; saidaAmb.gain.value = ligado ? cfg.volumeAmbiente : 0; }
    if (ligado) iniciar();
    if (!ligado) { pararAmbiente?.(); pararAmbiente = null; }
    else if (ambienteAtual) { const a = ambienteAtual; ambienteAtual = ""; tocarAmbiente(a); }
  },
};

// ------------------------------------------------------------ ambiente
// Sons de fundo em loop (chuva, fogueira...). O mestre escolhe e toca
// para a mesa toda, bem baixinho, por baixo dos outros sons.

let ambienteAtual = "";
let pararAmbiente: (() => void) | null = null;

function ruidoContinuo(c: AudioContext, filtro: BiquadFilterType, freq: number, q: number, vol: number) {
  const src = c.createBufferSource();
  src.buffer = ruidoBuf; src.loop = true;
  const f = c.createBiquadFilter(); f.type = filtro; f.frequency.value = freq; f.Q.value = q;
  const g = c.createGain(); g.gain.value = 0;
  g.gain.linearRampToValueAtTime(vol, c.currentTime + 2.5); // entra devagar
  src.connect(f).connect(g).connect(saidaAmb);
  src.start();
  return { src, f, g };
}

export function tocarAmbiente(tipo: string) {
  if (tipo === ambienteAtual && pararAmbiente) return;
  pararAmbiente?.(); pararAmbiente = null; ambienteAtual = tipo;
  if (!tipo || !cfg.ligado) return;
  const c = iniciar(); if (!c) return;
  const fontes: { src: AudioBufferSourceNode; g: GainNode }[] = [];
  const timers: number[] = [];
  const aCada = (min: number, max: number, f: () => void) => {
    const agenda = () => { timers.push(window.setTimeout(() => { if (cfg.ligado) f(); agenda(); }, r(min, max))); };
    agenda();
  };
  switch (tipo) {
    case "chuva":
      fontes.push(ruidoContinuo(c, "highpass", 1400, 0.5, 0.06), ruidoContinuo(c, "lowpass", 500, 0.7, 0.05));
      aCada(80, 260, () => tom(r(1800, 3800), 0.04, { vol: 0.015, amb: true }));
      break;
    case "vento": {
      const v = ruidoContinuo(c, "bandpass", 500, 1.2, 0.09);
      fontes.push(v);
      const lfo = c.createOscillator(); const ganho = c.createGain();
      lfo.frequency.value = 0.12; ganho.gain.value = 280; lfo.connect(ganho).connect(v.f.frequency); lfo.start();
      fontes.push({ src: lfo as unknown as AudioBufferSourceNode, g: ganho });
      break;
    }
    case "fogueira":
      fontes.push(ruidoContinuo(c, "lowpass", 450, 0.6, 0.06));
      aCada(60, 420, () => ruido(0.02, { tipo: "bandpass", freq: r(1500, 4000), q: 4, vol: r(0.03, 0.09), amb: true }));
      break;
    case "taverna":
      fontes.push(ruidoContinuo(c, "bandpass", 420, 0.8, 0.05));
      aCada(1800, 5000, () => { const n = [262, 294, 330, 392, 440, 523][Math.floor(r(0, 6))]; tom(n, 0.6, { tipo: "triangle", vol: 0.025, amb: true }); });
      aCada(4000, 9000, () => { tom(r(2500, 3200), 0.25, { vol: 0.02, amb: true }); tom(r(3300, 4000), 0.2, { vol: 0.015, quando: 0.03, amb: true }); });
      break;
    case "floresta":
      fontes.push(ruidoContinuo(c, "bandpass", 700, 0.6, 0.035));
      aCada(1200, 3500, () => { const f = r(2200, 3800); for (let i = 0; i < 3; i++) tom(f, 0.08, { fim: f * 1.3, vol: 0.02, quando: i * 0.11 }); });
      break;
    case "masmorra": {
      const o1 = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain();
      o1.frequency.value = 55; o2.frequency.value = 55.7; g.gain.value = 0;
      g.gain.linearRampToValueAtTime(0.035, c.currentTime + 3);
      o1.connect(g); o2.connect(g); g.connect(saidaAmb); o1.start(); o2.start();
      fontes.push({ src: o1 as unknown as AudioBufferSourceNode, g }, { src: o2 as unknown as AudioBufferSourceNode, g });
      aCada(2500, 7000, () => tom(r(900, 1500), 0.25, { fim: 500, vol: 0.03 }));
      break;
    }
  }
  pararAmbiente = () => {
    timers.forEach(clearTimeout);
    const agora = c.currentTime;
    for (const f of fontes) {
      try { f.g.gain.cancelScheduledValues(agora); f.g.gain.setValueAtTime(f.g.gain.value, agora); f.g.gain.linearRampToValueAtTime(0, agora + 1.2); } catch { /* ignora */ }
      setTimeout(() => { try { f.src.stop(); } catch { /* já parou */ } }, 1400);
    }
  };
}

const ELEMENTOS: Record<string, () => void> = {
  corte: som.corte, impacto: som.impacto, flecha: som.flecha, fogo: som.fogo, gelo: som.gelo,
  raio: som.raio, sombra: som.sombra, veneno: som.veneno, luz: som.luz,
};

/** Toca o som que combina com uma entrada da crônica. */
// ------------------------------------------------------------ ações animadas
// Quando o tabuleiro está na tela, o som do golpe acompanha a animação:
// o "vush" sai junto com o bote e o impacto toca quando o efeito chega.

let tabuleirosNaTela = 0;
/** O tabuleiro avisa quando aparece e some (os sons das ações passam a seguir a animação). */
export function tabuleiroNaTela(entrou: boolean) { tabuleirosNaTela += entrou ? 1 : -1; }
const animacaoToca = () => tabuleirosNaTela > 0 && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const GOLPES = new Set(["", "corte", "impacto"]);

// "caiu!", saque e vitória da mesma ação esperam o golpe chegar (quem toca é a animação)
const esperandoGolpe = new Set<number>();
export function marcarParaDepois(id: number) { esperandoGolpe.add(id); }
export function tocarDepoisDaAnimacao(e: EntradaLog) {
  esperandoGolpe.delete(e.id);
  if (!cfg.ligado) return;
  if (e.som === "morte") som.morte();
  else if (e.som === "moeda") som.moeda();
  else if (e.som === "vitoria") som.vitoria();
  else if (e.som === "derrota") som.derrota();
}

export function somDaAcao(a: Animacao, fase: "soltar" | "impacto") {
  if (!cfg.ligado) return;
  const el = a.elemento;
  if (fase === "soltar") {
    if (el === "flecha") { if (!amostra("flecha-sai", { vol: 0.6 })) sint.flecha(); }
    else if (a.pose === "golpe" && GOLPES.has(el)) amostra("golpe", { vol: 0.55 });
    else amostra("conjurar", { vol: 0.45 });
    return;
  }
  const toque = ELEMENTOS[el] ?? (el === "cura" ? som.cura : el === "buff" ? som.buff : el === "maldicao" ? som.maldicao
    : el === "teleporte" ? som.teleporte : null);
  toque?.();
  const levou = Object.values(a.vida).some((v) => v < 0);
  if (levou && !a.aparou.length) amostra("dor", { vol: 0.35, quando: 0.06 });
  if (a.aparou.length) setTimeout(som.aparo, 60);
  if (a.critico) som.critico();
}

/**
 * Toca o som que combina com uma entrada da crônica.
 * @param chao tipo de chão de uma casa (terra, pedra, agua, mato, gelo), para os passos.
 */
export function tocarEntrada(e: EntradaLog, minhaVez: boolean, chao?: (p: Pos) => string) {
  if (!cfg.ligado) return;
  // a animação do tabuleiro cuida do som desta ação
  if (e.animacao && animacaoToca()) return;
  if (esperandoGolpe.has(e.id)) return;
  const el = ELEMENTOS[e.som];
  if (el) {
    el();
    if (e.rolagens.some((r) => r.rotulo.startsWith("Aparo"))) setTimeout(som.aparo, 180);
    if (e.rolagens[0]?.critico) som.critico();
    return;
  }
  switch (e.som) {
    case "cura": return som.cura();
    case "buff": return som.buff();
    case "maldicao": return som.maldicao();
    case "teleporte": return som.teleporte();
    case "passos": {
      const cam = e.caminho ?? [];
      if (cam.length < 2) return som.passos(3);
      const passos = cam.length - 1;
      // mesmo ritmo do boneco andando (jogo/andar.ts)
      return som.passos(passos, (i) => (chao ? chao(cam[i + 1]) : ""), Math.min(190, 1600 / passos) / 1000);
    }
    case "morte": return som.morte();
    case "vitoria": return som.vitoria();
    case "derrota": return som.derrota();
    case "rodada": return som.gongo();
    case "inicio": som.gongo(); return som.impacto();
    case "vez": return minhaVez ? som.sinoSuaVez() : som.tique();
    case "fala": return som.fala();
    case "pagina": return som.pagina();
    case "moeda": return som.moeda();
  }
}

export const NOMES_SONS: [string, string][] = [
  ["", "Automático"], ["fogo", "Fogo"], ["gelo", "Gelo"], ["raio", "Raio arcano"], ["flecha", "Flecha"],
  ["corte", "Corte"], ["impacto", "Impacto"], ["sombra", "Sombra"], ["veneno", "Veneno"], ["luz", "Luz"],
];

export const AMBIENTES: [string, string][] = [
  ["", "Silêncio"], ["chuva", "Chuva"], ["vento", "Vento"], ["fogueira", "Fogueira"], ["taverna", "Taverna"], ["floresta", "Floresta"], ["masmorra", "Masmorra"],
];
