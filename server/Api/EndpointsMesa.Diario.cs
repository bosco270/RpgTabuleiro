using System.Text.Json;
using RpgTabuleiro.Dominio;
using RpgTabuleiro.Infra;
using static RpgTabuleiro.Api.Endpoints;

namespace RpgTabuleiro.Api;

/// <summary>Rotas do diário (páginas da campanha) e da wiki (verbetes, com segredos que só o mestre vê).</summary>
public static partial class EndpointsMesa
{
    private static void MapearDiario(RouteGroupBuilder mesa)
    {
        // ================================================================ DIÁRIO
        mesa.MapPost("/diario", (string id, PaginaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            // sessão nova: as anteriores vão para o arquivo
            foreach (var antiga in m.Diario) antiga.Arquivada = true;
            m.Diario.Add(new PaginaDiario
            {
                Id = m.NovoId(), Titulo = Limitar(string.IsNullOrWhiteSpace(dto.Titulo) ? $"Sessão {m.Diario.Count + 1}" : dto.Titulo, 80),
                Texto = Limitar(dto.Texto ?? "", 20000), Data = dto.Data ?? DateTime.UtcNow
            });
        }));
        mesa.MapPut("/diario/{pid:int}", (string id, int pid, PaginaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var p = m.Diario.FirstOrDefault(x => x.Id == pid) ?? throw new RegraException("Página não encontrada.");
            if (dto.Titulo != null) p.Titulo = Limitar(dto.Titulo, 80);
            if (dto.Texto != null) p.Texto = Limitar(dto.Texto, 20000);
            if (dto.Data != null) p.Data = dto.Data.Value;
        }));
        mesa.MapPost("/diario/{pid:int}/arquivar", (string id, int pid, ArquivarDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var p = m.Diario.FirstOrDefault(x => x.Id == pid) ?? throw new RegraException("Página não encontrada.");
            p.Arquivada = dto.Arquivada;
        }));
        mesa.MapDelete("/diario/{pid:int}", (string id, int pid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Diario.RemoveAll(x => x.Id == pid);
        }));
        mesa.MapPost("/diario/{pid:int}/comentarios", (string id, int pid, TextoDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            if (!q.Mestre && q.Jogador == null) throw new UnauthorizedAccessException("Entre na mesa primeiro.");
            if (string.IsNullOrWhiteSpace(dto.Texto)) return;
            var p = m.Diario.FirstOrDefault(x => x.Id == pid) ?? throw new RegraException("Página não encontrada.");
            p.Comentarios.Add(new Comentario { Autor = q.Jogador?.Nome ?? "Mestre", Cor = q.Jogador?.Cor, Texto = Limitar(dto.Texto, 2000) });
        }));
        // manda uma linha da crônica para a página mais recente (cria uma se não houver)
        mesa.MapPost("/diario/destacar", (string id, DestacarDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var e = m.Log.FirstOrDefault(x => x.Id == dto.EntradaId) ?? throw new RegraException("Essa linha não está mais na crônica.");
            var pagina = m.Diario.Where(x => !x.Arquivada).OrderByDescending(x => x.Data).FirstOrDefault()
                         ?? m.Diario.OrderByDescending(x => x.Data).FirstOrDefault();
            if (pagina == null)
            {
                pagina = new PaginaDiario { Id = m.NovoId(), Titulo = "Sessão 1" };
                m.Diario.Add(pagina);
            }
            if (!pagina.Destaques.Contains(e.Texto)) pagina.Destaques.Add(e.Texto);
        }));

        // ================================================================ WIKI
        mesa.MapPost("/wiki", (string id, VerbeteDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var v = new Verbete { Id = m.NovoId() };
            CopiarVerbete(dto, v);
            m.Wiki.Add(v);
        }));
        mesa.MapPut("/wiki/{vid:int}", (string id, int vid, VerbeteDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var v = m.Wiki.FirstOrDefault(x => x.Id == vid) ?? throw new RegraException("Verbete não encontrado.");
            bool eraOculto = !v.Visivel;
            CopiarVerbete(dto, v);
            if (eraOculto && v.Visivel) MotorCombate.Registrar(m, "narracao", $"📖 Novo na wiki: {v.Nome}.").Som = "pagina";
        }));
        mesa.MapDelete("/wiki/{vid:int}", (string id, int vid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Wiki.RemoveAll(x => x.Id == vid);
        }));
    }

    private static void CopiarVerbete(VerbeteDto d, Verbete v)
    {
        v.Tipo = d.Tipo is "npc" or "lugar" or "faccao" or "item" or "outro" ? d.Tipo : "outro";
        v.Nome = Limitar(string.IsNullOrWhiteSpace(d.Nome) ? "Sem nome" : d.Nome.Trim(), 80);
        v.Imagem = string.IsNullOrWhiteSpace(d.Imagem) ? null : d.Imagem;
        v.Texto = Limitar(d.Texto ?? "", 20000);
        v.Segredo = Limitar(d.Segredo ?? "", 20000);
        v.Visivel = d.Visivel;
    }
}
