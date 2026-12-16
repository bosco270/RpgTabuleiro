import { comprimirImagem } from "../jogo/comprimir";
import { AbaSessao } from "./Sessao";
import { useState } from "react";
import type { Mesa } from "../tipos";
import type { Modo } from "./Tabuleiro";
import { FUNDOS, fundoCss } from "../jogo/fundos";
import { AbaItensDnd } from "./ItensDnd";
import { AbaArquetipos } from "./Arquetipos";
import { AbaAoVivo, AbaMesa } from "./mestre/Mesa";
import { AbaBestiario, SecaoEncontros } from "./mestre/Bestiario";
import { AbaCombate } from "./mestre/Combate";
import { ExtrasMapa, SecaoMapasSalvos } from "./mestre/Mapa";
import { ListaConsumiveis } from "./mestre/Consumiveis";
import { type Chamar } from "./mestre/chamar";
import { AbaPersonagens } from "./mestre/Personagens";
import { AbaSkills } from "./mestre/Skills";

export type Aba = "sessao" | "combate" | "aovivo" | "personagens" | "arquetipos" | "skills" | "itens" | "bestiario" | "encontros" | "mapa" | "mesa";
export type ModoMesa = "preparar" | "jogar";

/** As seções de cada modo, na ordem do menu (ícone, nome, para que serve). */
export const SECOES: Record<ModoMesa, [Aba, string, string, string][]> = {
  preparar: [
    ["sessao", "📋", "Sessão", "Checklist do que falta, notas fixadas e o que está pronto para a próxima sessão"],
    ["personagens", "👥", "Personagens", "Heróis e NPCs da mesa"],
    ["arquetipos", "🧭", "Arquétipos", "Modelos opcionais para montar personagens"],
    ["bestiario", "🐺", "Bestiário", "Modelos de monstros e encontros prontos"],
    ["encontros", "🗡️", "Encontros", "Lutas prontas: mapa e inimigos para carregar de uma vez"],
    ["skills", "✨", "Skills", "Magias, golpes e habilidades"],
    ["itens", "🎒", "Itens", "Armas, armaduras, amuletos e consumíveis"],
    ["mapa", "🗺️", "Mapa", "Mapas salvos, tamanho, fundo, cenário, clima e névoa"],
    ["mesa", "📒", "Mesa", "Anotações, backup e biblioteca"],
  ],
  jogar: [
    ["sessao", "📋", "Sessão", "Checklist, notas fixadas, onde o grupo está, lutas prontas, baú e NPC rápido"],
    ["combate", "⚔️", "Combate", "Iniciativa, tempo, testes e condições"],
    ["aovivo", "🎭", "Ao vivo", "Revelar, som, clima, névoa e anotações"],
    ["personagens", "👥", "Personagens", "Fichas, vida e posição"],
    ["encontros", "🗡️", "Encontros", "Carregar uma luta pronta"],
  ],
};

/**
 * O painel do mestre. Em "preparar" é a tela de montar a aventura (menu lateral + formulário);
 * em "jogar" é uma gaveta só com o que se usa durante a sessão.
 */
export function PainelMestre({ mesa, chamar, modo, setModo, aberto, aoFechar, abrirImagem, abrirMochila, modoMesa, aba, setAba, irPara }: {
  mesa: Mesa; chamar: Chamar; modo: Modo; setModo: (m: Modo) => void; aberto: boolean; aoFechar: () => void;
  abrirImagem: (personagemId: number) => void;
  abrirMochila: (personagemId: number) => void;
  modoMesa: ModoMesa;
  aba: Aba;
  setAba: (a: Aba) => void;
  /** Vai para uma aba, trocando para "preparar" se ela só existe lá (skills, mapa...). */
  irPara: (a: Aba) => void;
}) {
  // arquétipos são do D&D
  const secoes = SECOES[modoMesa];
  const atual = secoes.find(([id]) => id === aba) ?? secoes[0];
  if (!aberto && modoMesa === "jogar") return null;
  return (
    <aside className={`painel-mestre painel-${modoMesa}`} aria-label={modoMesa === "preparar" ? "Preparar a aventura" : "Ferramentas do mestre"}>
      <nav className="abas" role="tablist" aria-orientation={modoMesa === "preparar" ? "vertical" : "horizontal"}>
        {secoes.map(([id, icone, nome, dica]) => (
          <button key={id} role="tab" aria-selected={atual[0] === id} className={atual[0] === id ? "ativa" : ""} onClick={() => setAba(id)} title={dica}>
            <span className="aba-icone" aria-hidden>{icone}</span><span className="aba-nome">{nome}</span>
          </button>
        ))}
        {modoMesa === "jogar" && <button className="fechar" onClick={aoFechar} aria-label="Fechar painel" title="Fechar">✕</button>}
      </nav>
      <div className="painel-corpo">
        {modoMesa === "preparar" && (
          <header className="painel-cabeca"><h2>{atual[2]}</h2><p className="sutil">{atual[3]}</p></header>
        )}
        {atual[0] === "sessao" && <AbaSessao mesa={mesa} chamar={chamar} irPara={irPara} preparando={modoMesa === "preparar"} />}
        {atual[0] === "combate" && <AbaCombate mesa={mesa} chamar={chamar} />}
        {atual[0] === "aovivo" && <AbaAoVivo mesa={mesa} chamar={chamar} modo={modo} setModo={setModo} />}
        {atual[0] === "personagens" && <AbaPersonagens mesa={mesa} chamar={chamar} setModo={setModo} abrirImagem={abrirImagem} abrirMochila={abrirMochila} />}
        {atual[0] === "arquetipos" && <AbaArquetipos mesa={mesa} chamar={chamar} />}
        {atual[0] === "skills" && <AbaSkills mesa={mesa} chamar={chamar} />}
        {atual[0] === "itens" && <AbaItens mesa={mesa} chamar={chamar} />}
        {atual[0] === "mapa" && <AbaMapa mesa={mesa} chamar={chamar} modo={modo} setModo={setModo} />}
        {atual[0] === "bestiario" && <AbaBestiario mesa={mesa} chamar={chamar} />}
        {atual[0] === "encontros" && (
          <div className="aba form">
            <SecaoEncontros mesa={mesa} chamar={chamar} titulo={false} />
          </div>
        )}
        {atual[0] === "mesa" && <AbaMesa mesa={mesa} chamar={chamar} />}
      </div>
    </aside>
  );
}

// =================================================================== personagens









function AbaItens({ mesa, chamar }: { mesa: Mesa; chamar: Chamar }) {
  return <AbaItensDnd mesa={mesa} chamar={chamar} rodape={(busca) => <ListaConsumiveis mesa={mesa} chamar={chamar} busca={busca} />} />;
}

// ========================================================================== mapa

function AbaMapa({ mesa, chamar, modo, setModo }: { mesa: Mesa; chamar: Chamar; modo: Modo; setModo: (m: Modo) => void }) {
  const [larg, setLarg] = useState(mesa.mapa.largura);
  const [alt, setAlt] = useState(mesa.mapa.altura);
  const [enviando, setEnviando] = useState(false);
  const minL = 18, minA = 12;
  const mudarFundo = (imagemFundo: string | null) => chamar("PUT", "/mapa", { largura: mesa.mapa.largura, altura: mesa.mapa.altura, imagemFundo });

  return (
    <div className="aba form">
      <SecaoMapasSalvos mesa={mesa} chamar={chamar} />
      <h3>Tamanho</h3>
      <div className="linha">
        <label>Colunas<input type="number" min={minL} max={40} value={larg} onChange={(e) => setLarg(Number(e.target.value))} /></label>
        <label>Linhas<input type="number" min={minA} max={40} value={alt} onChange={(e) => setAlt(Number(e.target.value))} /></label>
        <button type="button" className="botao" onClick={() => chamar("PUT", "/mapa", { largura: Math.max(minL, larg), altura: Math.max(minA, alt), imagemFundo: mesa.mapa.imagemFundo }, "Tabuleiro redimensionado")}>Aplicar</button>
      </div>
      {(
        <p className="sutil">
          Cada um anda 6 casas (12 com a Disparada). Mínimo {minL}×{minA}: os grupos começam a uns 2 turnos de distância
          e sobra espaço para flanquear. Bom para jogar: 24×16. Para salas pequenas, monte paredes dentro do mapa.
          {(larg < minL || alt < minA) && <strong> Abaixo do mínimo: vai ficar {Math.max(minL, larg)}×{Math.max(minA, alt)}.</strong>}
        </p>
      )}

      <h3>Fundo</h3>
      <div className="fundos">
        {FUNDOS.map((f) => (
          <button type="button" key={f.id} className={mesa.mapa.imagemFundo === `preset:${f.id}` ? "ativo" : ""}
            style={{ background: fundoCss(`preset:${f.id}`, 14) }} onClick={() => mudarFundo(`preset:${f.id}`)}>
            <span>{f.nome}</span>
          </button>
        ))}
      </div>
      <label className="upload">
        {enviando ? "Enviando…" : "Enviar imagem própria (PNG, JPG, WEBP)"}
        <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={enviando} onChange={async (e) => {
          const arq = e.target.files?.[0];
          if (!arq) return;
          setEnviando(true);
          const fd = new FormData();
          fd.append("imagem", await comprimirImagem(arq));
          await chamar("POST", "/mapa/fundo", fd, "Fundo trocado");
          setEnviando(false);
          e.target.value = "";
        }} />
      </label>
      <p className="sutil">Dica: uma imagem que já tem o desenho do lugar (deserto, masmorra) fica ótima; a grade é desenhada por cima.</p>

      <h3>Cenário</h3>
      <p className="sutil">Escolha um objeto e clique ou arraste no tabuleiro. Passe o mouse para ver o que cada um bloqueia.</p>
      <div className="paleta-objetos">
        {Object.entries(mesa.efeitos.objetos).map(([tipo, d]) => {
          const ativo = modo.tipo === "objeto" && modo.objeto === tipo;
          return (
            <button key={tipo} type="button" className={`botao ${ativo ? "principal" : ""}`} aria-pressed={ativo}
              title={d.descricao} onClick={() => setModo(ativo ? { tipo: "nada" } : { tipo: "objeto", objeto: tipo })}>
              <span aria-hidden>{d.emoji}</span> {d.nome}
              <small>{d.bloqueiaPasso ? (d.bloqueiaVisao ? "bloqueia tudo" : "dá pra mirar") : "dá pra entrar"}</small>
            </button>
          );
        })}
        <button type="button" className={`botao ${modo.tipo === "objeto" && !modo.objeto ? "principal" : ""}`}
          onClick={() => setModo(modo.tipo === "objeto" && !modo.objeto ? { tipo: "nada" } : { tipo: "objeto", objeto: "" })}>
          <span aria-hidden>🧽</span> Apagar<small>arraste por cima</small>
        </button>
      </div>
      <button type="button" className="botao perigo" onClick={() => confirm("Tirar todos os objetos do mapa?") && chamar("DELETE", "/mapa/obstaculos", undefined, "Cenário limpo")}>Limpar o cenário</button>
      <ExtrasMapa mesa={mesa} chamar={chamar} modo={modo} setModo={setModo} />
    </div>
  );
}
