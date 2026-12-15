// Conversa com o servidor. Quem é a pessoa vem da sessão (cookie da conta), que o navegador manda sozinho.

export class ErroApi extends Error {}

export async function chamar<T = unknown>(mesaId: string | null, metodo: string, caminho: string, corpo?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  let body: BodyInit | undefined;
  if (corpo instanceof FormData) body = corpo;
  else if (corpo !== undefined) { headers["Content-Type"] = "application/json"; body = JSON.stringify(corpo); }

  const url = mesaId ? `/api/mesas/${mesaId}${caminho}` : `/api${caminho}`;
  let resp: Response;
  try { resp = await fetch(url, { method: metodo, headers, body }); }
  catch { throw new ErroApi("Sem conexão com o servidor."); }

  // a sessão caiu (saiu em outro lugar, senha trocada): a tela volta para "Entrar"
  if (resp.status === 401) { window.dispatchEvent(new Event("sessaoCaiu")); throw new ErroApi("Entre na sua conta de novo."); }
  const texto = await resp.text();
  let dados: { mensagem?: string } = {};
  try { dados = texto ? JSON.parse(texto) : {}; } catch { /* resposta sem JSON */ }
  if (!resp.ok) throw new ErroApi(dados.mensagem ?? `Erro ${resp.status}`);
  return dados as T;
}
