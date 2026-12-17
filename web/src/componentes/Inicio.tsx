import { useCallback, useEffect, useState } from "react";
import { chamar } from "../api";
import { BarraEspaco, sair, useConta, type InfoEspaco } from "./Conta";
import { ConfirmarDigitando } from "./ConfirmarDigitando";
import { Dado, SKINS } from "./Dados";
import { Guia } from "./Guia";

export function Inicio() {
  const [nome, setNome] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [criando, setCriando] = useState<"apresentacao" | "limpa" | null>(null);
  const [guia, setGuia] = useState(false);
  const { conta } = useConta();
  const [mesas, setMesas] = useState<{ id: string; nome: string; papel: "mestre" | "jogador" }[] | null>(null);
  const carregar = useCallback(() => { chamar<typeof mesas>(null, "GET", "/mesas").then(setMesas).catch((e) => setErro((e as Error).message)); }, []);
  useEffect(carregar, [carregar]);
  // o espaço só aparece aqui quando passa de 80% (o resto do tempo fica em "Minha conta")
  const [espaco, setEspaco] = useState<InfoEspaco | null>(null);
  useEffect(() => { if (!conta?.convidado) chamar<InfoEspaco>(null, "GET", "/conta/espaco").then(setEspaco).catch(() => {}); }, [conta?.convidado, mesas]);
  // o administrador vê aqui quando tem conta nova esperando aprovação
  const [esperando, setEsperando] = useState(0);
  useEffect(() => {
    if (conta?.admin) chamar<{ convidado: boolean; aprovada: boolean }[]>(null, "GET", "/admin/contas")
      .then((l) => setEsperando(l.filter((c) => !c.convidado && !c.aprovada).length)).catch(() => {});
  }, [conta?.admin]);
  const espacoAlto = espaco && espaco.usado >= espaco.cotaMb * 1048576 * 0.8;

  const [apagando, setApagando] = useState<{ id: string; nome: string } | null>(null);
  const largar = async (m: { id: string; nome: string }) => {
    if (!confirm(`Sair da mesa "${m.nome}"? Seus heróis ficam lá, sem jogador. Para voltar, peça o convite de novo.`)) return;
    try { await chamar(m.id, "POST", "/sair"); carregar(); } catch (e) { setErro((e as Error).message); }
  };

  const criar = async (tipo: "apresentacao" | "limpa") => {
    setCriando(tipo);
    setErro(null);
    try {
      const nomeMesa = tipo === "limpa" ? nome : "";
      const r = await chamar<{ id: string }>(null, "POST", "/mesas", { nome: nomeMesa, tipo });
      location.href = `/mesa/${r.id}`;
    } catch (ex) { setErro((ex as Error).message); setCriando(null); }
  };

  return (
    <main className="inicio">
      <div className="inicio-dados" aria-hidden="true">
        {[20, 12, 8, 6, 4].map((f, i) => <Dado key={f} faces={f} valor={f} skin={SKINS[i]} tamanho={58 - i * 4} />)}
      </div>
      <nav className="inicio-conta">
        <span>Olá, <strong>{conta?.nome}</strong></span>
        {conta?.admin && <a href="/admin">Administração{esperando > 0 ? ` (${esperando})` : ""}</a>}
        <a href="/conta">Minha conta</a>
        <button className="link" onClick={sair}>Sair</button>
      </nav>
      <h1>RPG Tabuleiro</h1>
      <p className="inicio-sub">Um jogo de RPG tático de mesa, para jogar com os amigos pelo navegador. O mestre cria o mundo, cada um controla seu herói, e a crônica registra cada golpe.</p>
      {esperando > 0 && (
        <p className="inicio-opcao aviso-aprovar" role="status">
          🔔 {esperando} conta{esperando > 1 ? "s novas esperam" : " nova espera"} aprovação. <a href="/admin">Ver na administração</a>
        </p>
      )}
      {espacoAlto && (
        <section className="inicio-opcao aviso-espaco" role="status">
          <BarraEspaco usado={espaco.usado} cotaMb={espaco.cotaMb} />
          <p>{espaco.usado >= espaco.cotaMb * 1048576 ? "Seu espaço acabou: as mesas continuam jogando, mas não dá para enviar imagens nem criar mesas." : "Seu espaço está quase cheio."}
            {" "}Em <a href="/conta">Minha conta</a> você vê o que ocupa mais e limpa as imagens sem uso.
            Quer mais espaço e ajudar a manter o servidor? Fale com quem cuida dele e vire apoiador.</p>
        </section>
      )}
      <button className="botao inicio-guia" onClick={() => setGuia(true)}>📖 Como funciona? Abrir o guia</button>
      {guia && <Guia aoFechar={() => setGuia(false)} />}

      {conta?.convidado ? (
        <section className="inicio-opcao conta-caixa">
          <h2>Quer ser mestre?</h2>
          <p>Você entrou como convidado. Para criar mesas, salve sua conta com e-mail e senha: suas mesas e heróis continuam.</p>
          <a className="botao principal" href="/conta">💾 Salvar meu lugar</a>
        </section>
      ) : conta && !conta.aprovada ? (
        <section className="inicio-opcao conta-caixa" role="status">
          <h2>⏳ Conta esperando aprovação</h2>
          <p>O jogo ainda está em teste, então cada conta nova é aprovada à mão. Assim que for aprovada, você cria suas mesas aqui.
            Enquanto isso, já dá para jogar nas mesas em que o mestre te convidar.</p>
        </section>
      ) : <>
      <div className="inicio-opcoes">
        <section className="inicio-opcao inicio-aventura">
          <h2>🔔 O Sino de Pedravelha</h2>
          <p>Uma aventura curta, pronta para jogar, que mostra o jogo na prática: viagem pelo mapa, segredos revelados na hora,
            escolhas dos jogadores e duas lutas. Os heróis já estão prontos, e o roteiro do mestre vem nas notas.</p>
          <p className="sutil">Uns 60 a 90 minutos, de 2 a 4 jogadores.</p>
          <button className="botao principal" disabled={!!criando} onClick={() => criar("apresentacao")}>
            {criando === "apresentacao" ? "Preparando a aventura…" : "Mestrar a aventura de apresentação"}</button>
        </section>
        <form className="inicio-opcao inicio-form" onSubmit={(e) => { e.preventDefault(); criar("limpa"); }}>
          <h2>Mesa limpa</h2>
          <p>Para contar a sua própria história: sem heróis, lugares nem mapa montado. Já vem com o básico para jogar:
            armas, armaduras, itens, poções, skills, monstros e arquétipos, que você muda ou apaga à vontade.</p>
          <label htmlFor="nome-mesa">Nome da mesa</label>
          <input id="nome-mesa" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="As Ruínas de Valdren" maxLength={60} />
          <button className="botao" disabled={!!criando}>{criando === "limpa" ? "Criando…" : "Criar mesa limpa"}</button>
        </form>
      </div>

      <label className="upload inicio-restaurar">
        Restaurar backup de uma mesa (arquivo .json baixado na aba Mesa do mestre)
        <input type="file" accept="application/json,.json" onChange={async (e) => {
          const arq = e.target.files?.[0]; if (!arq) return;
          setErro(null);
          try {
            const r = await fetch("/api/mesas/importar", { method: "POST", headers: { "Content-Type": "application/json" }, body: await arq.text() });
            const d = await r.json();
            if (!r.ok) throw new Error(d.mensagem ?? "Não consegui restaurar.");
            location.href = `/mesa/${d.id}`;
          } catch (ex) { setErro((ex as Error).message); }
        }} />
      </label>

      </>}
      {erro && <p className="erro">{erro}</p>}
      {apagando && (
        <ConfirmarDigitando titulo={`Apagar "${apagando.nome}"?`} botao="Apagar a mesa"
          texto="Heróis, mapas, crônica, anotações e imagens somem para todos, e os jogadores perdem o lugar. Não dá para desfazer. Se quiser guardar, baixe o backup antes (Preparar → Mesa)."
          aoFechar={() => setApagando(null)}
          aoConfirmar={async () => { await chamar(null, "DELETE", `/mesas/${apagando.id}`); setApagando(null); carregar(); }} />
      )}

      {mesas && mesas.length > 0 && (
        <section className="inicio-mesas">
          <h2>Suas mesas</h2>
          <ul>
            {mesas.map((m) => (
              <li key={m.id}>
                <a href={`/mesa/${m.id}`}>{m.nome}</a>
                <span className="sutil"> · {m.papel === "mestre" ? "você é o mestre" : "você joga"}</span>
                {m.papel === "mestre"
                  ? <button className="link perigo" onClick={() => setApagando(m)}>apagar</button>
                  : <button className="link" onClick={() => largar(m)}>sair da mesa</button>}
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="sutil inicio-rodape">Jogadores entram pelo link de convite que o mestre manda.</p>
    </main>
  );
}
