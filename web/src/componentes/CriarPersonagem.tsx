import { useState } from "react";
import type { AtributoDnd, Mesa } from "../tipos";
import { MATRIZ_PADRAO, NOME_ATR, SEIS, SIGLA, mod } from "../jogo/dnd";
import { resumoArquetipo } from "./Arquetipos";
import { MiniaturaSvg } from "./Miniatura";

const VISUAIS: [string, string][] = [["guerreiro", "Guerreiro"], ["mago", "Mago"], ["arqueiro", "Arqueiro"], ["curandeiro", "Curandeiro"], ["ladino", "Ladino"]];
const DICA: Record<AtributoDnd, string> = {
  For: "golpes pesados, carregar peso", Des: "arcos, esquiva, agilidade", Con: "vida e resistência",
  Int: "magia de estudo, conhecimento", Sab: "percepção, magia divina", Car: "presença, magia de carisma",
};

/**
 * O jogador monta o próprio herói pelo convite: nome, visual, arquétipo e atributos pela matriz padrão
 * (15, 14, 13, 12, 10, 8 na ordem que ele quiser). Nasce no nível 1; o mestre põe no tabuleiro e dá as skills.
 */
export function CriarPersonagem({ mesa, cor, aoCriar, aoFechar }: {
  mesa: Mesa; cor: string;
  aoCriar: (dados: { nome: string; historia: string; visual: string; arquetipoId: number | null; ordem: AtributoDnd[] }) => Promise<boolean>;
  aoFechar: () => void;
}) {
  const arquetipos = mesa.arquetipos ?? [];
  const [nome, setNome] = useState("");
  const [historia, setHistoria] = useState("");
  const [visual, setVisual] = useState("guerreiro");
  const [arqId, setArqId] = useState<number | null>(arquetipos[0]?.id ?? null);
  const [ordem, setOrdem] = useState<AtributoDnd[]>(() => arquetipos[0]?.prioridade?.length === 6 ? [...arquetipos[0].prioridade] : [...SEIS]);
  const [enviando, setEnviando] = useState(false);
  const arq = arquetipos.find((a) => a.id === arqId) ?? null;

  const escolherArq = (id: number | null) => {
    setArqId(id);
    const a = arquetipos.find((x) => x.id === id);
    if (a?.prioridade?.length === 6) setOrdem([...a.prioridade]);
  };
  // trocar o atributo de uma linha troca de lugar com a linha que tinha ele
  const trocar = (i: number, atr: AtributoDnd) => {
    const n = [...ordem]; const j = n.indexOf(atr);
    n[j] = n[i]; n[i] = atr; setOrdem(n);
  };
  const valor = (a: AtributoDnd) => MATRIZ_PADRAO[ordem.indexOf(a)];
  const dadoVida = arq?.dadoVida ?? 8;
  const vida = Math.max(1, dadoVida + mod(valor("Con")));
  const ca = 10 + mod(valor("Des"));
  const repetido = mesa.personagens.some((p) => p.nome.trim().toLowerCase() === nome.trim().toLowerCase());

  return (
    <div className="modal-fundo" role="dialog" aria-modal="true" aria-labelledby="criar-titulo">
      <form className="modal modal-largo criar-personagem form" onSubmit={async (e) => {
        e.preventDefault();
        setEnviando(true);
        const ok = await aoCriar({ nome: nome.trim(), historia, visual, arquetipoId: arqId, ordem });
        setEnviando(false);
        if (ok) aoFechar();
      }}>
        <h2 id="criar-titulo">Criar meu personagem</h2>
        <p className="sutil">Ele começa no nível 1. Depois o mestre põe no tabuleiro e dá as skills, e você pode trocar o bonequinho por uma imagem sua na ficha.</p>

        <label>Nome
          <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={30} autoFocus required placeholder="Thalia, a Brasa" />
          {repetido && <span className="aviso-campo">Já tem alguém com esse nome na mesa.</span>}
        </label>

        <fieldset className="criar-visual">
          <legend>Aparência</legend>
          {VISUAIS.map(([id, rotulo]) => (
            <button type="button" key={id} className={visual === id ? "ativo" : ""} aria-pressed={visual === id} onClick={() => setVisual(id)}>
              <MiniaturaSvg classe={id} cor={cor} tamanho={52} id={`cv-${id}`} />
              <span>{rotulo}</span>
            </button>
          ))}
        </fieldset>

        <fieldset className="criar-arquetipo">
          <legend>Estilo de jogo</legend>
          {arquetipos.map((a) => (
            <label key={a.id} className={`criar-opcao ${arqId === a.id ? "ativo" : ""}`}>
              <input type="radio" name="arquetipo" checked={arqId === a.id} onChange={() => escolherArq(a.id)} />
              <span><strong>{a.nome}</strong> <span className="sutil">{resumoArquetipo(a)}</span>{a.descricao && <em>{a.descricao}</em>}</span>
            </label>
          ))}
          <label className={`criar-opcao ${arqId === null ? "ativo" : ""}`}>
            <input type="radio" name="arquetipo" checked={arqId === null} onChange={() => escolherArq(null)} />
            <span><strong>Nenhum</strong> <span className="sutil">o mestre ajusta a ficha com você</span></span>
          </label>
        </fieldset>

        <fieldset className="criar-atributos">
          <legend>Atributos <span className="sutil">o maior valor vai no que o seu herói faz melhor</span></legend>
          {MATRIZ_PADRAO.map((v, i) => (
            <div key={i} className="criar-atr">
              <span className="criar-valor">{v} <span className="sutil">({mod(v) >= 0 ? "+" : ""}{mod(v)})</span></span>
              <select value={ordem[i]} aria-label={`Atributo com ${v}`} onChange={(e) => trocar(i, e.target.value as AtributoDnd)}>
                {SEIS.map((a) => <option key={a} value={a}>{NOME_ATR[a]} ({SIGLA[a]})</option>)}
              </select>
              <span className="sutil">{DICA[ordem[i]]}</span>
            </div>
          ))}
        </fieldset>

        <label>Quem é ele? <span className="sutil">(opcional)</span>
          <textarea rows={2} value={historia} onChange={(e) => setHistoria(e.target.value)} maxLength={300} placeholder="De onde veio, o que procura, um segredo..." />
        </label>

        <p className="criar-resumo">❤️ Vida {vida} · 🛡️ CA {ca} · d{dadoVida}{arq ? ` · ${arq.nome}` : ""}</p>

        <div className="form-botoes">
          <button className="botao principal" disabled={!nome.trim() || repetido || enviando}>{enviando ? "Criando…" : "Criar e abrir a ficha"}</button>
          <button type="button" className="botao" onClick={aoFechar}>Voltar</button>
        </div>
      </form>
    </div>
  );
}
