import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { chamar } from "../api";
import { Dado, SKINS } from "./Dados";

/** A conta de quem está usando (null: ninguém entrou). */
/** Convidado: entrou só com o nome pelo convite (sem e-mail nem senha); fica preso a este navegador. */
export interface Conta { id: string; nome: string; email: string | null; admin: boolean; convidado: boolean; aprovada: boolean }

const ContaContexto = createContext<{ conta: Conta | null; setConta: (c: Conta | null) => void }>({ conta: null, setConta: () => {} });
export const useConta = () => useContext(ContaContexto);

/** Bytes em MB, do jeito brasileiro (uma casa abaixo de 10 MB). */
export const mb = (b: number) => (b / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: b < 10 * 1048576 ? 1 : 0 });

export interface InfoEspaco { usado: number; cotaMb: number; mesas: { id: string; nome: string; bytes: number; semUso: number }[] }

/** Barra "usado X de Y MB". Fica amarela a partir de 80% e vermelha cheia. */
export function BarraEspaco({ usado, cotaMb }: { usado: number; cotaMb: number }) {
  const p = Math.min(100, (usado / (cotaMb * 1048576)) * 100);
  return (
    <div className="barra-espaco" role="meter" aria-valuemin={0} aria-valuemax={cotaMb} aria-valuenow={Math.round(usado / 1048576)} aria-label="Espaço usado">
      <div className={`barra-espaco-cheio ${p >= 100 ? "cheio" : p >= 80 ? "alto" : ""}`} style={{ width: `${p}%` }} />
      <span>{mb(usado)} de {cotaMb} MB</span>
    </div>
  );
}

/** Espaço da conta: quanto cada mesa ocupa e "limpar imagens sem uso". */
function SeuEspaco() {
  const [info, setInfo] = useState<InfoEspaco | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const carregar = useCallback(() => { chamar<InfoEspaco>(null, "GET", "/conta/espaco").then(setInfo).catch(() => {}); }, []);
  useEffect(carregar, [carregar]);
  if (!info) return null;
  const semUso = info.mesas.reduce((t, m) => t + m.semUso, 0);
  const limpar = async () => {
    const r = await chamar<{ arquivos: number; liberado: number }>(null, "POST", "/conta/espaco/limpar");
    setMsg(r.arquivos ? `${r.arquivos} imagem(ns) apagada(s): ${mb(r.liberado)} MB liberados.` : "Nada para limpar.");
    carregar();
  };
  return (
    <section className="inicio-opcao seu-espaco">
      <h2>Seu espaço</h2>
      <BarraEspaco usado={info.usado} cotaMb={info.cotaMb} />
      <p className="sutil">Conta o que as mesas em que você é o mestre ocupam (principalmente as imagens). Os jogadores não gastam o seu espaço.
        Cheio, o jogo continua: só param os envios de imagem e as mesas novas.</p>
      {info.mesas.length > 0 && (
        <ul className="lista-espaco">
          {info.mesas.map((m) => <li key={m.id}><a href={`/mesa/${m.id}`}>{m.nome}</a><span>{mb(m.bytes)} MB{m.semUso > 0 && <span className="sutil"> · {mb(m.semUso)} MB sem uso</span>}</span></li>)}
        </ul>
      )}
      <button className="botao" onClick={limpar} disabled={semUso === 0}>
        {semUso > 0 ? `Limpar imagens sem uso (${mb(semUso)} MB)` : "Nenhuma imagem sem uso"}</button>
      <p className="sutil">Imagens sem uso são as que nenhuma mesa mostra mais: fundos trocados, imagens de eventos apagados e afins.</p>
      {msg && <p className="ok" role="status">{msg}</p>}
    </section>
  );
}

export async function sair() {
  await fetch("/api/conta/sair", { method: "POST" }).catch(() => {});
  location.href = "/";
}

/**
 * Porta de entrada: confere a sessão e decide a tela. Privacidade abre sem conta; o resto pede para entrar.
 * O convite mostra a mesa antes, para a pessoa saber onde está entrando.
 */
export function Raiz({ children }: { children: () => ReactNode }) {
  const [conta, setConta] = useState<Conta | null | undefined>(undefined);

  useEffect(() => {
    fetch("/api/conta/eu").then(async (r) => setConta(r.ok ? await r.json() : null)).catch(() => setConta(null));
    const caiu = () => setConta(null);
    window.addEventListener("sessaoCaiu", caiu);
    return () => window.removeEventListener("sessaoCaiu", caiu);
  }, []);

  const caminho = location.pathname;
  if (caminho === "/privacidade") return <Privacidade />;
  if (conta === undefined) return <main className="inicio"><p className="sutil">Carregando…</p></main>;

  const convite = caminho.match(/^\/convite\/([a-z0-9]+)\/([a-f0-9]+)/i);
  let tela: ReactNode;
  if (convite) tela = <Convite mesaId={convite[1].toLowerCase()} codigo={convite[2].toLowerCase()} conta={conta} aoEntrar={setConta} />;
  else if (!conta) tela = <TelaEntrar aoEntrar={setConta} />;
  else if (caminho === "/conta") tela = <MinhaConta />;
  else if (caminho === "/admin") tela = <Admin />;
  else tela = children();

  return <ContaContexto.Provider value={{ conta, setConta }}>{tela}</ContaContexto.Provider>;
}

function Cabecalho() {
  return (
    <>
      <div className="inicio-dados" aria-hidden="true">
        {[20, 12, 8, 6, 4].map((f, i) => <Dado key={f} faces={f} valor={f} skin={SKINS[i]} tamanho={58 - i * 4} />)}
      </div>
      <h1><a href="/" className="link-titulo">RPG Tabuleiro</a></h1>
    </>
  );
}

/** Entrar ou criar conta. `acima` mostra algo antes (ex.: o convite). */
export function TelaEntrar({ aoEntrar, acima }: { aoEntrar: (c: Conta) => void; acima?: ReactNode }) {
  const [criar, setCriar] = useState(false);
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [ver, setVer] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const enviar = async () => {
    setErro(null);
    setEnviando(true);
    try {
      const c = criar
        ? await chamar<Conta>(null, "POST", "/conta/cadastrar", { nome, email, senha })
        : await chamar<Conta>(null, "POST", "/conta/entrar", { email, senha });
      aoEntrar(c);
    } catch (e) { setErro((e as Error).message); }
    setEnviando(false);
  };

  return (
    <main className="inicio">
      <Cabecalho />
      {acima ?? <p className="inicio-sub">Um jogo de RPG tático de mesa, para jogar com os amigos pelo navegador.</p>}
      <form className="inicio-opcao inicio-form conta-caixa" onSubmit={(e) => { e.preventDefault(); enviar(); }}>
        <div className="conta-abas" role="tablist">
          <button type="button" role="tab" aria-selected={!criar} className={!criar ? "ativo" : ""} onClick={() => { setCriar(false); setErro(null); }}>Entrar</button>
          <button type="button" role="tab" aria-selected={criar} className={criar ? "ativo" : ""} onClick={() => { setCriar(true); setErro(null); }}>Criar conta</button>
        </div>
        {criar && <label>Seu nome<input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={40} autoComplete="nickname" placeholder="Como os amigos te chamam" required /></label>}
        <label>E-mail<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} autoComplete="email" required autoFocus /></label>
        <label>Senha
          <span className="conta-senha">
            <input type={ver ? "text" : "password"} value={senha} onChange={(e) => setSenha(e.target.value)} maxLength={128}
              minLength={criar ? 8 : undefined} autoComplete={criar ? "new-password" : "current-password"} required />
            <button type="button" className="botao" onClick={() => setVer((v) => !v)} aria-pressed={ver}>{ver ? "Esconder" : "Mostrar"}</button>
          </span>
        </label>
        {criar && <p className="sutil">Pelo menos 8 caracteres. Ao criar a conta, você concorda com a <a href="/privacidade" target="_blank">política de privacidade</a>.</p>}
        {erro && <p className="erro">{erro}</p>}
        <button className="botao principal" disabled={enviando}>{enviando ? "Um momento…" : criar ? "Criar conta" : "Entrar"}</button>
        {!criar && <p className="sutil">Esqueceu a senha? Fale com quem cuida do servidor para receber uma senha provisória.</p>}
      </form>
      <p className="sutil inicio-rodape"><a href="/privacidade">Privacidade</a></p>
    </main>
  );
}

/** Quem abre o link de convite: vê a mesa, entra (ou cria conta) e senta à mesa. */
function Convite({ mesaId, codigo, conta, aoEntrar }: { mesaId: string; codigo: string; conta: Conta | null; aoEntrar: (c: Conta) => void }) {
  const [info, setInfo] = useState<{ nome: string; mestre: string; jaEsta: boolean } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [entrando, setEntrando] = useState(false);
  const [comConta, setComConta] = useState(false);
  const [nome, setNome] = useState("");

  useEffect(() => {
    chamar<{ nome: string; mestre: string; jaEsta: boolean }>(null, "GET", `/convites/${mesaId}/${codigo}`)
      .then((i) => { if (i.jaEsta) location.href = `/mesa/${mesaId}`; else setInfo(i); })
      .catch((e) => setErro((e as Error).message));
  }, [mesaId, codigo, conta?.id]);

  const sentar = async () => {
    setEntrando(true);
    try {
      await chamar(null, "POST", `/convites/${mesaId}/${codigo}`, {});
      location.href = `/mesa/${mesaId}`;
    } catch (e) { setErro((e as Error).message); setEntrando(false); }
  };

  // sem conta: entra só com o nome (vira convidado); quem quiser, entra ou cria conta
  const soNome = async () => {
    setErro(null);
    setEntrando(true);
    try {
      await chamar(null, "POST", `/convites/${mesaId}/${codigo}/convidado`, { nome });
      location.href = `/mesa/${mesaId}`;
    } catch (e) { setErro((e as Error).message); setEntrando(false); }
  };

  const titulo = info && (
    <p className="inicio-sub"><strong>{info.mestre || "O mestre"}</strong> te convidou para a mesa <strong>"{info.nome}"</strong>.</p>
  );
  if (erro && !info) return <main className="inicio"><Cabecalho /><p className="erro">{erro}</p><p><a href="/">Ir para o início</a></p></main>;
  if (!info) return <main className="inicio"><p className="sutil">Carregando o convite…</p></main>;
  if (!conta && comConta) return <TelaEntrar aoEntrar={aoEntrar} acima={titulo} />;
  if (!conta) return (
    <main className="inicio">
      <Cabecalho />
      {titulo}
      <form className="inicio-opcao inicio-form conta-caixa" onSubmit={(e) => { e.preventDefault(); soNome(); }}>
        <label>Seu nome<input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={30} autoFocus required placeholder="Como os amigos te chamam" /></label>
        {erro && <p className="erro">{erro}</p>}
        <button className="botao principal" disabled={entrando}>{entrando ? "Entrando…" : "Sentar à mesa"}</button>
        <p className="sutil">Sem senha: seu lugar fica guardado neste navegador. Para jogar de outro aparelho, salve depois em "Minha conta".</p>
        <p className="sutil">Já tem conta? <button type="button" className="link" onClick={() => setComConta(true)}>Entrar ou criar conta</button></p>
      </form>
      <p className="sutil inicio-rodape"><a href="/privacidade">Privacidade</a></p>
    </main>
  );
  return (
    <main className="inicio">
      <Cabecalho />
      {titulo}
      <div className="inicio-opcao conta-caixa">
        <p>Você vai entrar como <strong>{conta.nome}</strong>. Dentro da mesa, você escolhe sua cor, seus dados e o seu herói.</p>
        {erro && <p className="erro">{erro}</p>}
        <button className="botao principal" disabled={entrando} onClick={sentar}>{entrando ? "Entrando…" : "Sentar à mesa"}</button>
        <p className="sutil">Não é você? <button className="link" onClick={sair}>Sair desta conta</button></p>
      </div>
    </main>
  );
}

function MinhaConta() {
  const { conta, setConta } = useConta();
  const [nome, setNome] = useState(conta?.nome ?? "");
  const [atual, setAtual] = useState("");
  const [nova, setNova] = useState("");
  const [senhaApagar, setSenhaApagar] = useState("");
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<{ texto: string; erro?: boolean } | null>(null);
  if (!conta) return null;

  const tentar = async (f: () => Promise<void>, ok: string) => {
    setMsg(null);
    try { await f(); setMsg({ texto: ok }); } catch (e) { setMsg({ texto: (e as Error).message, erro: true }); }
  };

  return (
    <main className="inicio">
      <Cabecalho />
      <p className="inicio-sub">{conta.convidado ? `Você está como convidado (${conta.nome}): seu lugar fica só neste navegador.` : `Sua conta: ${conta.email}`}</p>
      {msg && <p className={msg.erro ? "erro" : "ok"} role="status">{msg.texto}</p>}
      <div className="inicio-opcoes">
        <form className="inicio-opcao inicio-form" onSubmit={(e) => { e.preventDefault(); tentar(async () => setConta(await chamar<Conta>(null, "PUT", "/conta/eu", { nome })), "Nome salvo."); }}>
          <h2>Seu nome</h2>
          <p className="sutil">É o nome que aparece nos convites. Em cada mesa, dá para usar outro em "Meu lugar".</p>
          <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={40} required />
          <button className="botao">Salvar nome</button>
        </form>
        {conta.convidado ? (
          <form className="inicio-opcao inicio-form" onSubmit={(e) => {
            e.preventDefault();
            tentar(async () => { setConta(await chamar<Conta>(null, "POST", "/conta/salvar", { email, senha: nova })); setNova(""); }, "Pronto! Agora você entra com e-mail e senha em qualquer aparelho.");
          }}>
            <h2>💾 Salvar meu lugar</h2>
            <p className="sutil">Crie e-mail e senha para entrar de qualquer aparelho, sem perder suas mesas e heróis. Com a conta salva, você também pode criar mesas e ser mestre.</p>
            <label>E-mail<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} autoComplete="email" required /></label>
            <label>Senha<input type="password" value={nova} onChange={(e) => setNova(e.target.value)} minLength={8} maxLength={128} autoComplete="new-password" required /></label>
            <button className="botao principal">Salvar meu lugar</button>
          </form>
        ) : (
        <form className="inicio-opcao inicio-form" onSubmit={(e) => {
          e.preventDefault();
          tentar(async () => { await chamar(null, "POST", "/conta/senha", { atual, nova }); setAtual(""); setNova(""); }, "Senha trocada. Os outros aparelhos vão pedir para entrar de novo.");
        }}>
          <h2>Trocar a senha</h2>
          <label>Senha atual<input type="password" value={atual} onChange={(e) => setAtual(e.target.value)} autoComplete="current-password" required /></label>
          <label>Senha nova<input type="password" value={nova} onChange={(e) => setNova(e.target.value)} minLength={8} maxLength={128} autoComplete="new-password" required /></label>
          <button className="botao">Trocar a senha</button>
        </form>
        )}
      </div>
      {!conta.convidado && <SeuEspaco />}
      <div className="inicio-opcoes">
        <section className="inicio-opcao">
          <h2>Sair</h2>
          <p className="sutil">{conta.convidado ? "Cuidado: sem salvar o lugar, sair faz você perder o acesso. Para voltar, use o convite de novo e peça ao mestre o seu herói." : "Sai da conta neste aparelho."}</p>
          <button className="botao" onClick={sair}>Sair da conta</button>
          {conta.admin && <p><a href="/admin">Administração das contas</a></p>}
          <p><a href="/privacidade">Política de privacidade</a></p>
        </section>
        <form className="inicio-opcao inicio-form conta-perigo" onSubmit={(e) => {
          e.preventDefault();
          if (!confirm("Apagar a conta de vez? As suas mesas e as imagens delas somem e não dá para desfazer.")) return;
          tentar(async () => { await chamar(null, "POST", "/conta/apagar", { senha: senhaApagar }); location.href = "/"; }, "Conta apagada.");
        }}>
          <h2>Apagar a conta</h2>
          <p className="sutil">Apaga a conta, as mesas em que você é o mestre e as imagens delas. Nas mesas dos outros, seus heróis ficam sem jogador.</p>
          {!conta.convidado && <label>Sua senha, para confirmar<input type="password" value={senhaApagar} onChange={(e) => setSenhaApagar(e.target.value)} autoComplete="current-password" required /></label>}
          <button className="botao perigo">Apagar minha conta</button>
        </form>
      </div>
      <p className="inicio-rodape"><a href="/">← Voltar para as mesas</a></p>
    </main>
  );
}

interface ContaAdmin { id: string; nome: string; email: string | null; admin: boolean; convidado: boolean; criadaEm: string; mesas: number; bloqueada: boolean; cotaMb: number; usado: number; aprovada: boolean }
const PLANOS: [number, string][] = [[60, "60 MB · grátis"], [250, "250 MB"], [512, "512 MB"]];

function Admin() {
  const [contas, setContas] = useState<ContaAdmin[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [provisoria, setProvisoria] = useState<{ nome: string; senha: string } | null>(null);
  const carregar = useCallback(() => {
    chamar<ContaAdmin[]>(null, "GET", "/admin/contas").then(setContas).catch((e) => setErro((e as Error).message));
  }, []);
  useEffect(carregar, [carregar]);

  const novaSenha = async (c: ContaAdmin) => {
    if (!confirm(`Gerar uma senha provisória para ${c.nome} (${c.email})? A senha atual dela para de valer.`)) return;
    try {
      const r = await chamar<{ senha: string }>(null, "POST", `/admin/contas/${c.id}/senha`);
      setProvisoria({ nome: c.nome, senha: r.senha });
      carregar();
    } catch (e) { setErro((e as Error).message); }
  };
  const aprovar = async (c: ContaAdmin, aprovada: boolean) => {
    if (!aprovada && !confirm(`Tirar a aprovação de ${c.nome}? Ela não cria mais mesas (as que já tem continuam).`)) return;
    try { await chamar(null, "POST", `/admin/contas/${c.id}/aprovar`, { aprovada }); carregar(); }
    catch (e) { setErro((e as Error).message); }
  };
  const esperando = contas?.filter((c) => !c.convidado && !c.aprovada).length ?? 0;

  return (
    <main className="inicio admin">
      <Cabecalho />
      <h2>Contas</h2>
      {erro && <p className="erro">{erro}</p>}
      {provisoria && (
        <div className="inicio-opcao conta-caixa" role="status">
          <p>Senha provisória de <strong>{provisoria.nome}</strong>: <code className="senha-provisoria">{provisoria.senha}</code></p>
          <p className="sutil">Passe para a pessoa por um canal seguro e peça para ela trocar em "Minha conta" assim que entrar. Ela não aparece de novo.</p>
          <button className="botao" onClick={() => setProvisoria(null)}>Pronto</button>
        </div>
      )}
      {contas && <p className="sutil">{esperando === 0 ? "Nenhuma conta esperando aprovação."
        : `${esperando} conta${esperando > 1 ? "s esperam" : " espera"} aprovação (aparecem primeiro). Sem aprovação, a pessoa entra e joga onde for convidada, mas não cria mesa.`}</p>}
      {contas && (
        <table className="tabela-admin">
          <thead><tr><th>Nome</th><th>E-mail</th><th>Criada em</th><th>Mesas</th><th>Espaço</th><th>Plano</th><th></th></tr></thead>
          <tbody>
            {contas.map((c) => (
              <tr key={c.id} className={!c.convidado && !c.aprovada ? "esperando" : undefined}>
                <td>{c.nome}{c.admin && <span className="sutil"> · admin</span>}{c.bloqueada && <span className="sutil"> · travada por senhas erradas</span>}</td>
                <td>{c.convidado ? <span className="sutil">convidado (sem e-mail)</span> : c.email}</td>
                <td>{new Date(c.criadaEm).toLocaleDateString("pt-BR")}</td>
                <td>{c.mesas}</td>
                <td>{mb(c.usado)} MB</td>
                <td>{!c.convidado && (
                  <select value={c.cotaMb} aria-label={`Plano de ${c.nome}`} onChange={async (e) => {
                    try { await chamar(null, "POST", `/admin/contas/${c.id}/cota`, { cotaMb: Number(e.target.value) }); carregar(); }
                    catch (ex) { setErro((ex as Error).message); }
                  }}>
                    {PLANOS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                  </select>
                )}</td>
                <td>{!c.convidado && <div className="acoes-admin">
                  {c.aprovada
                    ? !c.admin && <button className="botao" onClick={() => aprovar(c, false)}>Tirar aprovação</button>
                    : <button className="botao principal" onClick={() => aprovar(c, true)}>Aprovar</button>}
                  <button className="botao" onClick={() => novaSenha(c)}>Senha provisória</button>
                </div>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="inicio-rodape"><a href="/conta">← Minha conta</a></p>
    </main>
  );
}

function Privacidade() {
  return (
    <main className="inicio texto-legal">
      <Cabecalho />
      <h2>Política de privacidade</h2>
      <p>Este jogo guarda só o necessário para você jogar.</p>
      <h3>O que guardamos</h3>
      <ul>
        <li><strong>Conta:</strong> nome, e-mail e senha (quem entra só com o nome pelo convite tem só o nome). A senha fica guardada embaralhada (hash), e ninguém consegue lê-la, nem quem cuida do servidor.</li>
        <li><strong>Mesas:</strong> o que você e seu grupo criam nelas (heróis, mapas, crônica, anotações) e as imagens que vocês enviam.</li>
        <li><strong>Cookie de sessão:</strong> um só, para você continuar dentro da conta. Não usamos cookies de propaganda nem de rastreamento.</li>
        <li><strong>Erros da tela:</strong> quando algo quebra, a tela manda o erro técnico para o servidor, para a gente consertar.</li>
      </ul>
      <h3>Para que usamos</h3>
      <p>Só para o jogo funcionar: entrar na conta, guardar as mesas e mostrar para quem está nelas. Não vendemos nem passamos seus dados para ninguém.</p>
      <h3>Quem vê o quê</h3>
      <p>Quem está numa mesa vê o que o jogo mostra nela (o mestre vê mais, os jogadores veem o que o mestre revela). Seu e-mail não aparece para os outros jogadores.</p>
      <h3>Seus direitos (LGPD)</h3>
      <p>Você pode mudar o nome em "Minha conta" e apagar a conta quando quiser, no mesmo lugar: a conta, as mesas em que você é o mestre e as imagens delas
        são apagadas. As cópias de segurança do servidor são substituídas com o tempo e somem em até 6 meses.
        Para qualquer outro pedido, fale com quem cuida do servidor.</p>
      <p className="inicio-rodape"><a href="/">← Voltar</a></p>
    </main>
  );
}
