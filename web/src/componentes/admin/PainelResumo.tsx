import { mb } from "../Conta";
import { gb, haQuanto, type ResumoAdmin } from "./tipos";

/** Os números do servidor no topo da página do administrador. */
export function PainelResumo({ r }: { r: ResumoAdmin }) {
  const backupHoras = r.ultimoBackup ? (Date.now() - new Date(r.ultimoBackup).getTime()) / 3600000 : null;
  const backupAtrasado = backupHoras == null || backupHoras > 36; // roda todo dia: mais de um dia e meio é sinal de problema
  const discoPouco = r.discoLivre != null && r.discoTotal != null && r.discoLivre < r.discoTotal * 0.1;
  return (
    <section className="painel-admin" aria-label="Resumo do servidor">
      <Cartao titulo="Contas" valor={r.contas}
        detalhe={r.esperando > 0 ? <strong>{r.esperando} esperando aprovação</strong> : "nenhuma esperando"} alerta={r.esperando > 0} />
      <Cartao titulo="Apoiadores" valor={r.apoiadores} detalhe={`${r.convidados} convidado${r.convidados === 1 ? "" : "s"}${r.suspensas ? ` · ${r.suspensas} suspensa${r.suspensas > 1 ? "s" : ""}` : ""}`} />
      <Cartao titulo="Mesas" valor={r.mesas} detalhe={`${mb(r.banco)} MB no banco · ${mb(r.imagens)} MB de imagens`} />
      <Cartao titulo="Jogando agora" valor={r.pessoasAgora}
        detalhe={r.pessoasAgora ? `pessoa${r.pessoasAgora > 1 ? "s" : ""} em ${r.mesasAgora} mesa${r.mesasAgora === 1 ? "" : "s"}` : "ninguém conectado"} />
      <Cartao titulo="Disco livre" valor={r.discoLivre != null ? `${gb(r.discoLivre)} GB` : "?"}
        detalhe={r.discoTotal != null ? `de ${gb(r.discoTotal)} GB` : ""} alerta={discoPouco} />
      <Cartao titulo="Último backup" valor={r.ultimoBackup ? haQuanto(r.ultimoBackup) : "sem registro"}
        detalhe={backupAtrasado ? "atrasado: confira o servidor" : "roda sozinho todo dia"} alerta={backupAtrasado} />
    </section>
  );
}

function Cartao({ titulo, valor, detalhe, alerta }: { titulo: string; valor: string | number; detalhe: React.ReactNode; alerta?: boolean }) {
  return (
    <div className={`cartao-admin${alerta ? " alerta" : ""}`}>
      <span className="sutil">{titulo}</span>
      <strong className="valor">{valor}</strong>
      <span className="sutil">{detalhe}</span>
    </div>
  );
}
