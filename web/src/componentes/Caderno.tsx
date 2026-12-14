// =============================================================
//  Caderno do mestre ("Minhas anotações"): tópicos com notas
//  dentro, só dois níveis. No painel aparece compacto (escolhe a
//  nota e escreve); "Expandir" abre a janela grande, com a lista
//  de tópicos, busca, fixar, mover e apagar. Tudo salva sozinho.
// =============================================================
import { useEffect, useMemo, useRef, useState } from "react";
import type { Mesa, Nota, TopicoNotas } from "../tipos";
import { CampoBusca, NadaAchado, casaBusca } from "./Busca";

type Chamar = (metodo: string, caminho: string, corpo?: unknown, ok?: string) => Promise<boolean>;
type Item = { t: TopicoNotas; n: Nota };

const DICA = "Segredos, ganchos, o roteiro da sessão... Só você vê. Salva sozinho.";
const MAX_FIXADAS = 3;

/** Texto que salva sozinho um pouco depois de parar de digitar, e também ao trocar de nota no meio. */
function useRascunho(inicial: string, salvar: (v: string) => void, atraso = 900) {
  const [valor, setValor] = useState(inicial);
  const salvo = useRef(inicial);
  const ultimo = useRef(valor);
  ultimo.current = valor;
  const fn = useRef(salvar);
  fn.current = salvar;
  useEffect(() => {
    if (valor === salvo.current) return;
    const t = setTimeout(() => { salvo.current = valor; fn.current(valor); }, atraso);
    return () => clearTimeout(t);
  }, [valor, atraso]);
  // saiu da nota antes do tempo: salva o que ficou pendente
  useEffect(() => () => { if (ultimo.current !== salvo.current) { salvo.current = ultimo.current; fn.current(ultimo.current); } }, []);
  return [valor, setValor] as const;
}

function lerEscolha(mesaId: string): number | null {
  try { const v = localStorage.getItem(`caderno-${mesaId}`); return v ? Number(v) : null; } catch { return null; }
}
function guardarEscolha(mesaId: string, id: number) {
  try { localStorage.setItem(`caderno-${mesaId}`, String(id)); } catch { /* sem armazenamento: só não lembra */ }
}

export function SecaoNotas({ mesa, chamar, linhas = 10 }: { mesa: Mesa; chamar: Chamar; linhas?: number }) {
  const topicos = useMemo(() => mesa.topicos ?? [], [mesa.topicos]);
  const todas: Item[] = useMemo(() => topicos.flatMap((t) => t.notas.map((n) => ({ t, n }))), [topicos]);
  const [escolha, setEscolhaCru] = useState<number | null>(() => lerEscolha(mesa.id));
  const escolher = (id: number) => { setEscolhaCru(id); guardarEscolha(mesa.id, id); };
  const atual = todas.find((x) => x.n.id === escolha) ?? todas.find((x) => x.n.fixada) ?? todas[0];

  // nota recém-criada: abre ela assim que a mesa voltar do servidor
  const maiorId = Math.max(0, ...todas.map((x) => x.n.id));
  const esperando = useRef<number | null>(null);
  useEffect(() => {
    if (esperando.current === null) return;
    const nova = todas.filter((x) => x.n.id > esperando.current!).sort((a, b) => b.n.id - a.n.id)[0];
    if (nova) { esperando.current = null; escolher(nova.n.id); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todas]);
  const novaNota = async (topicoId?: number) => {
    esperando.current = maiorId;
    if (!(await chamar("POST", "/notas", { topicoId: topicoId ?? null, titulo: "" }))) esperando.current = null;
  };

  const [grande, setGrande] = useState(false);
  useEffect(() => {
    if (!grande) return;
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") setGrande(false); };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [grande]);

  return (
    <section className="secao caderno">
      <div className="secao-titulo">
        <h3>Minhas anotações</h3>
        <button type="button" className="link" onClick={() => setGrande(true)} title="Abrir grande, no meio da tela, com os tópicos">⤢ Expandir</button>
      </div>
      {grande ? <p className="sutil">Aberto no meio da tela.</p> : !atual ? (
        <div className="caderno-vazio">
          <p className="sutil">Nenhuma nota ainda. Separe por tópicos (Roteiro, Sessões, Ideias...) em ⤢ Expandir.</p>
          <button type="button" className="botao" onClick={() => novaNota()}>＋ Primeira nota</button>
        </div>
      ) : (
        <>
          <div className="caderno-escolha">
            <select value={atual.n.id} onChange={(e) => escolher(Number(e.target.value))} aria-label="Nota aberta">
              {topicos.filter((t) => t.notas.length > 0).map((t) => (
                <optgroup key={t.id} label={t.nome}>
                  {t.notas.map((n) => <option key={n.id} value={n.id}>{n.fixada ? "📌 " : ""}{n.titulo}</option>)}
                </optgroup>
              ))}
            </select>
            <button type="button" className="botao" onClick={() => novaNota(atual.t.id)} title={`Nova nota em "${atual.t.nome}"`}>＋</button>
          </div>
          <EditorNota key={atual.n.id} nota={atual.n} chamar={chamar} linhas={linhas} />
        </>
      )}
      {grande && (
        // janela solta, sem escurecer o resto: dá para ler o roteiro e continuar mexendo no baú e no tabuleiro
        <div className="notas-grande" role="dialog" aria-label="Minhas anotações">
          <header>
            <h2>Minhas anotações</h2>
            <span className="sutil">Salva sozinho · Esc fecha</span>
            <button type="button" className="botao" onClick={() => setGrande(false)}>⤡ Encolher</button>
          </header>
          <div className="caderno-corpo">
            <ListaTopicos topicos={topicos} atual={atual} escolher={escolher} novaNota={novaNota} chamar={chamar} />
            {atual ? <EditorNota key={atual.n.id} nota={atual.n} topico={atual.t} topicos={topicos} chamar={chamar} cheio
              fixadas={todas.filter((x) => x.n.fixada).length} />
              : <div className="caderno-nada"><p className="sutil">Crie um tópico na lista ao lado e a primeira nota dentro dele.</p></div>}
          </div>
        </div>
      )}
    </section>
  );
}

function ListaTopicos({ topicos, atual, escolher, novaNota, chamar }: {
  topicos: TopicoNotas[]; atual?: Item; escolher: (id: number) => void; novaNota: (topicoId?: number) => void; chamar: Chamar;
}) {
  const [busca, setBusca] = useState("");
  const [novoTopico, setNovoTopico] = useState("");
  const total = topicos.reduce((s, t) => s + t.notas.length, 0);
  const filtrados = topicos.map((t) => ({ t, notas: t.notas.filter((n) => casaBusca(busca, n.titulo, n.texto, t.nome)) }))
    .filter((x) => !busca || x.notas.length > 0);
  const achados = filtrados.reduce((s, x) => s + x.notas.length, 0);

  const criarTopico = async () => {
    const nome = novoTopico.trim();
    if (!nome) return;
    if (await chamar("POST", "/notas/topicos", { valor: nome })) setNovoTopico("");
  };
  const renomear = (t: TopicoNotas) => {
    const nome = prompt("Novo nome do tópico:", t.nome);
    if (nome && nome.trim() && nome.trim() !== t.nome) chamar("PUT", `/notas/topicos/${t.id}`, { valor: nome.trim() });
  };
  const apagar = (t: TopicoNotas) => {
    const aviso = t.notas.length ? `Apagar o tópico "${t.nome}" e as ${t.notas.length} notas dentro dele? Não dá para desfazer.` : `Apagar o tópico "${t.nome}"?`;
    if (confirm(aviso)) chamar("DELETE", `/notas/topicos/${t.id}`, undefined, "Tópico apagado");
  };

  return (
    <nav className="caderno-lista" aria-label="Tópicos e notas">
      {total > 0 && <CampoBusca valor={busca} aoMudar={setBusca} placeholder="Buscar nas notas" total={total} achados={achados} />}
      {busca && achados === 0 && <NadaAchado busca={busca} />}
      {filtrados.map(({ t, notas }) => (
        <div key={t.id} className="caderno-topico">
          <div className="caderno-topico-titulo">
            <strong>{t.nome}</strong>
            <span className="caderno-acoes">
              <button type="button" className="link" onClick={() => novaNota(t.id)} title={`Nova nota em "${t.nome}"`} aria-label={`Nova nota em ${t.nome}`}>＋</button>
              <button type="button" className="link" onClick={() => renomear(t)} title="Renomear o tópico" aria-label={`Renomear ${t.nome}`}>✎</button>
              <button type="button" className="link" onClick={() => apagar(t)} title="Apagar o tópico" aria-label={`Apagar ${t.nome}`}>🗑</button>
            </span>
          </div>
          {notas.length === 0 && <p className="sutil caderno-sem-nota">Sem notas.</p>}
          <ul>
            {notas.map((n) => (
              <li key={n.id}>
                <button type="button" className={"caderno-nota" + (atual?.n.id === n.id ? " escolhida" : "")} aria-current={atual?.n.id === n.id}
                  onClick={() => escolher(n.id)}>
                  {n.fixada && <span aria-label="fixada">📌 </span>}{n.titulo}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <form className="caderno-novo-topico" onSubmit={(e) => { e.preventDefault(); criarTopico(); }}>
        <input value={novoTopico} onChange={(e) => setNovoTopico(e.target.value)} placeholder="Novo tópico (ex.: Sessões)" maxLength={80} aria-label="Nome do novo tópico" />
        <button className="botao" disabled={!novoTopico.trim()}>Criar</button>
      </form>
    </nav>
  );
}

function EditorNota({ nota, topico, topicos, chamar, linhas = 10, cheio = false, fixadas = 0 }: {
  nota: Nota; topico?: TopicoNotas; topicos?: TopicoNotas[]; chamar: Chamar; linhas?: number; cheio?: boolean; fixadas?: number;
}) {
  const caminho = `/notas/${nota.id}`;
  const [texto, setTexto] = useRascunho(nota.texto, (v) => chamar("PUT", caminho, { texto: v }));
  const [titulo, setTitulo] = useRascunho(nota.titulo, (v) => { if (v.trim()) chamar("PUT", caminho, { titulo: v }); });

  if (!cheio) return <textarea className="notas" rows={linhas} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={DICA} />;

  const podeFixar = nota.fixada || fixadas < MAX_FIXADAS;
  return (
    <div className="caderno-nota-aberta">
      <div className="caderno-barra">
        <input className="caderno-titulo" value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={80} aria-label="Título da nota" placeholder="Título" />
        <button type="button" className={"botao" + (nota.fixada ? " ativo" : "")} aria-pressed={nota.fixada} disabled={!podeFixar}
          onClick={() => chamar("PUT", caminho, { fixada: !nota.fixada })}
          title={podeFixar ? "Fixada aparece no painel da sessão" : `No máximo ${MAX_FIXADAS} fixadas. Desafixe uma antes.`}>
          📌 {nota.fixada ? "Fixada" : "Fixar"}
        </button>
        {topicos && topico && topicos.length > 1 && (
          <select value={topico.id} onChange={(e) => chamar("PUT", caminho, { topicoId: Number(e.target.value) })} aria-label="Mover para o tópico" title="Mover para outro tópico">
            {topicos.map((t) => <option key={t.id} value={t.id}>{t.id === topico.id ? `Em: ${t.nome}` : `Mover para ${t.nome}`}</option>)}
          </select>
        )}
        <button type="button" className="botao" title="Apagar a nota"
          onClick={() => confirm(`Apagar a nota "${nota.titulo}"? Não dá para desfazer.`) && chamar("DELETE", caminho, undefined, "Nota apagada")}>🗑</button>
      </div>
      <textarea autoFocus value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={DICA} aria-label="Texto da nota" />
    </div>
  );
}
