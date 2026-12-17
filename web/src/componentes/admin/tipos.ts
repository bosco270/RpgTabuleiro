/** Uma linha da lista de contas do administrador (GET /api/admin/contas). */
export interface ContaAdmin {
  id: string; nome: string; email: string | null; admin: boolean; convidado: boolean; criadaEm: string;
  mesas: number; bloqueada: boolean; cotaMb: number; usado: number; aprovada: boolean;
  suspensa: boolean; ultimoAcesso: string | null;
}

/** O painel do topo (GET /api/admin/resumo). Tamanhos em bytes. */
export interface ResumoAdmin {
  contas: number; esperando: number; convidados: number; suspensas: number; apoiadores: number;
  mesas: number; pessoasAgora: number; mesasAgora: number;
  banco: number; imagens: number; discoLivre: number | null; discoTotal: number | null; ultimoBackup: string | null;
}

export const PLANOS: [number, string][] = [[60, "60 MB · grátis"], [250, "250 MB"], [512, "512 MB"]];

/** "agora", "há 20 min", "há 3 h", "há 5 dias" ou a data. */
export function haQuanto(iso: string | null): string {
  if (!iso) return "—";
  const min = (Date.now() - new Date(iso).getTime()) / 60000;
  if (min < 10) return "agora";
  if (min < 60) return `há ${Math.floor(min)} min`;
  if (min < 60 * 24) return `há ${Math.floor(min / 60)} h`;
  if (min < 60 * 24 * 30) { const d = Math.floor(min / 1440); return `há ${d} dia${d > 1 ? "s" : ""}`; }
  return new Date(iso).toLocaleDateString("pt-BR");
}

export const gb = (b: number) => (b / 1073741824).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
