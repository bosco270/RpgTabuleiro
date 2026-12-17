import { useCallback, useEffect, useState } from "react";
import { chamar } from "../../api";
import { Cabecalho } from "../Conta";
import { PainelResumo } from "./PainelResumo";
import { TabelaContas } from "./TabelaContas";
import type { ContaAdmin, ResumoAdmin } from "./tipos";

/** A página do administrador (/admin): o resumo do servidor e todas as contas, num lugar só. */
export function Admin() {
  const [contas, setContas] = useState<ContaAdmin[] | null>(null);
  const [resumo, setResumo] = useState<ResumoAdmin | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [provisoria, setProvisoria] = useState<{ nome: string; senha: string } | null>(null);
  const carregar = useCallback(() => {
    setErro(null);
    chamar<ContaAdmin[]>(null, "GET", "/admin/contas").then(setContas).catch((e) => setErro((e as Error).message));
    chamar<ResumoAdmin>(null, "GET", "/admin/resumo").then(setResumo).catch((e) => setErro((e as Error).message));
  }, []);
  useEffect(carregar, [carregar]);

  return (
    <main className="inicio admin">
      <Cabecalho />
      <div className="titulo-admin">
        <h2>Administração</h2>
        <button className="botao" onClick={carregar}>↻ Atualizar</button>
      </div>
      {erro && <p className="erro">{erro}</p>}
      {resumo && <PainelResumo r={resumo} />}
      {provisoria && (
        <div className="inicio-opcao conta-caixa" role="status">
          <p>Senha provisória de <strong>{provisoria.nome}</strong>: <code className="senha-provisoria">{provisoria.senha}</code></p>
          <p className="sutil">Passe para a pessoa por um canal seguro e peça para ela trocar em "Minha conta" assim que entrar. Ela não aparece de novo.</p>
          <button className="botao" onClick={() => setProvisoria(null)}>Pronto</button>
        </div>
      )}
      <h3>Contas</h3>
      <p className="sutil">Sem aprovação, a pessoa entra e joga onde for convidada, mas não cria mesa. Suspensa, ela não entra de jeito nenhum (nada é apagado).</p>
      {contas && <TabelaContas contas={contas} recarregar={carregar} aoErro={setErro} aoSenha={(nome, senha) => setProvisoria({ nome, senha })} />}
      <p className="inicio-rodape"><a href="/">← Início</a> · <a href="/conta">Minha conta</a></p>
    </main>
  );
}
