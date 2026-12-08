import { useState } from "react";
import { chamar, lembrarMesa, mesasConhecidas, salvarIdentidade } from "../api";
import { Dado, SKINS } from "./Dados";
import { Guia } from "./Guia";

export function Inicio() {
  const [nome, setNome] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [criando, setCriando] = useState(false);
  const conhecidas = mesasConhecidas();
  const [guia, setGuia] = useState(false);

  const criar = async (e: React.FormEvent) => {
    e.preventDefault();
    setCriando(true);
    setErro(null);
    try {
      const r = await chamar<{ id: string; codigoMestre: string }>(null, "POST", "/mesas", { nome });
      salvarIdentidade(r.id, { mestre: r.codigoMestre });
      lembrarMesa(r.id, nome || "Mesa sem nome", true);
      location.href = `/mesa/${r.id}`;
    } catch (ex) { setErro((ex as Error).message); setCriando(false); }
  };

  return (
    <main className="inicio">
      <div className="inicio-dados" aria-hidden="true">
        {[20, 12, 8, 6, 4].map((f, i) => <Dado key={f} faces={f} valor={f} skin={SKINS[i]} tamanho={58 - i * 4} />)}
      </div>
      <h1>RPG Tabuleiro</h1>
      <p className="inicio-sub">Combate por turnos num tabuleiro, para jogar com os amigos. O mestre cria o mundo, cada um controla seu herói, e a crônica registra cada golpe.</p>
      <button className="botao inicio-guia" onClick={() => setGuia(true)}>📖 Como funciona? Abrir o guia</button>
      {guia && <Guia aoFechar={() => setGuia(false)} />}

      <form className="inicio-form" onSubmit={criar}>
        <label htmlFor="nome-mesa">Nome da mesa</label>
        <div className="linha">
          <input id="nome-mesa" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="A Cripta de Valdren" maxLength={60} />
          <button className="botao principal" disabled={criando}>{criando ? "Criando…" : "Criar mesa como mestre"}</button>
        </div>
        <p className="sutil">A mesa já vem com heróis, inimigos, magias, itens e um mapa de exemplo. Apague e crie os seus quando quiser.</p>
        {erro && <p className="erro">{erro}</p>}
      </form>

      <label className="upload inicio-restaurar">
        Restaurar backup de uma mesa (arquivo .json baixado na aba Mesa do mestre)
        <input type="file" accept="application/json,.json" onChange={async (e) => {
          const arq = e.target.files?.[0]; if (!arq) return;
          setErro(null);
          try {
            const r = await fetch("/api/mesas/importar", { method: "POST", headers: { "Content-Type": "application/json" }, body: await arq.text() });
            const d = await r.json();
            if (!r.ok) throw new Error(d.mensagem ?? "Não consegui restaurar.");
            salvarIdentidade(d.id, { mestre: d.codigoMestre });
            lembrarMesa(d.id, arq.name.replace(/\.json$/, ""), true);
            location.href = `/mesa/${d.id}`;
          } catch (ex) { setErro((ex as Error).message); }
        }} />
      </label>

      {conhecidas.length > 0 && (
        <section className="inicio-mesas">
          <h2>Mesas que você abriu neste navegador</h2>
          <ul>
            {conhecidas.map((m) => (
              <li key={m.id}><a href={`/mesa/${m.id}`}>{m.nome}</a>{m.mestre && <span className="sutil"> · você é o mestre</span>}</li>
            ))}
          </ul>
        </section>
      )}
      <p className="sutil inicio-rodape">Jogadores entram pelo link de convite que o mestre manda.</p>
    </main>
  );
}
