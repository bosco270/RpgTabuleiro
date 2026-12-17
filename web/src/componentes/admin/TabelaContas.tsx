import { useMemo, useState } from "react";
import { chamar } from "../../api";
import { mb } from "../Conta";
import { haQuanto, PLANOS, type ContaAdmin } from "./tipos";

type Filtro = "todas" | "esperando" | "apoiadores" | "convidados" | "suspensas";
const FILTROS: [Filtro, string, (c: ContaAdmin) => boolean][] = [
  ["todas", "Todas", () => true],
  ["esperando", "Esperando", (c) => !c.convidado && !c.aprovada],
  ["apoiadores", "Apoiadores", (c) => c.cotaMb > PLANOS[0][0]],
  ["convidados", "Convidados", (c) => c.convidado],
  ["suspensas", "Suspensas", (c) => c.suspensa],
];

/** A lista de contas com busca, filtros e as ações do administrador. */
export function TabelaContas({ contas, recarregar, aoErro, aoSenha }: {
  contas: ContaAdmin[]; recarregar: () => void; aoErro: (m: string) => void; aoSenha: (nome: string, senha: string) => void;
}) {
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const visiveis = useMemo(() => {
    const t = busca.trim().toLowerCase();
    const f = FILTROS.find(([k]) => k === filtro)![2];
    return contas.filter((c) => f(c) && (!t || c.nome.toLowerCase().includes(t) || (c.email ?? "").includes(t)));
  }, [contas, busca, filtro]);

  const acao = async (caminho: string, corpo?: unknown) => {
    try { await chamar(null, "POST", caminho, corpo); recarregar(); } catch (e) { aoErro((e as Error).message); }
  };
  const aprovar = (c: ContaAdmin, aprovada: boolean) => {
    if (!aprovada && !confirm(`Tirar a aprovação de ${c.nome}? Ela não cria mais mesas (as que já tem continuam).`)) return;
    acao(`/admin/contas/${c.id}/aprovar`, { aprovada });
  };
  const suspender = (c: ContaAdmin, suspensa: boolean) => {
    if (suspensa && !confirm(`Suspender ${c.nome}? A pessoa sai na hora de todas as mesas e não consegue entrar até você reativar. Nada é apagado.`)) return;
    acao(`/admin/contas/${c.id}/suspender`, { suspensa });
  };
  const novaSenha = async (c: ContaAdmin) => {
    if (!confirm(`Gerar uma senha provisória para ${c.nome} (${c.email})? A senha atual dela para de valer.`)) return;
    try { const r = await chamar<{ senha: string }>(null, "POST", `/admin/contas/${c.id}/senha`); aoSenha(c.nome, r.senha); recarregar(); }
    catch (e) { aoErro((e as Error).message); }
  };

  return (
    <>
      <div className="filtros-admin">
        <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome ou e-mail" aria-label="Buscar conta" />
        <div role="group" aria-label="Filtrar contas">
          {FILTROS.map(([k, nome, f]) => (
            <button key={k} type="button" className={filtro === k ? "ativo" : ""} aria-pressed={filtro === k} onClick={() => setFiltro(k)}>
              {nome} <span className="sutil">{contas.filter(f).length}</span>
            </button>
          ))}
        </div>
      </div>
      {visiveis.length === 0 ? <p className="sutil">Nenhuma conta aqui.</p> : (
        <table className="tabela-admin">
          <thead><tr><th>Nome</th><th>E-mail</th><th>Último acesso</th><th>Criada em</th><th>Mesas</th><th>Espaço</th><th>Plano</th><th></th></tr></thead>
          <tbody>
            {visiveis.map((c) => (
              <tr key={c.id} className={c.suspensa ? "suspensa" : !c.convidado && !c.aprovada ? "esperando" : undefined}>
                <td>{c.nome}{c.admin && <span className="sutil"> · admin</span>}
                  {c.suspensa && <span className="selo-suspensa"> suspensa</span>}
                  {c.bloqueada && <span className="sutil"> · travada por senhas erradas</span>}</td>
                <td>{c.convidado ? <span className="sutil">convidado (sem e-mail)</span> : c.email}</td>
                <td title={c.ultimoAcesso ? new Date(c.ultimoAcesso).toLocaleString("pt-BR") : "Ainda não registrado"}>{haQuanto(c.ultimoAcesso)}</td>
                <td>{new Date(c.criadaEm).toLocaleDateString("pt-BR")}</td>
                <td>{c.mesas}</td>
                <td>{mb(c.usado)} MB</td>
                <td>{!c.convidado && (
                  <select value={c.cotaMb} aria-label={`Plano de ${c.nome}`} onChange={(e) => acao(`/admin/contas/${c.id}/cota`, { cotaMb: Number(e.target.value) })}>
                    {PLANOS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                  </select>
                )}</td>
                <td><div className="acoes-admin">
                  {!c.convidado && (c.aprovada
                    ? !c.admin && <button className="botao" onClick={() => aprovar(c, false)}>Tirar aprovação</button>
                    : <button className="botao principal" onClick={() => aprovar(c, true)}>Aprovar</button>)}
                  {!c.convidado && <button className="botao" onClick={() => novaSenha(c)}>Senha provisória</button>}
                  {!c.admin && (c.suspensa
                    ? <button className="botao" onClick={() => suspender(c, false)}>Reativar</button>
                    : <button className="botao perigo" onClick={() => suspender(c, true)}>Suspender</button>)}
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
