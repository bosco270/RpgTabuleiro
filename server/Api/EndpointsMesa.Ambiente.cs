using System.Text.Json;
using RpgTabuleiro.Dominio;
using RpgTabuleiro.Infra;
using static RpgTabuleiro.Api.Endpoints;

namespace RpgTabuleiro.Api;

/// <summary>Rotas do ambiente: som ambiente, clima, névoa de guerra e superfícies.</summary>
public static partial class EndpointsMesa
{
    private static void MapearAmbiente(RouteGroupBuilder mesa)
    {
        // ================================================================ AMBIENTE, CLIMA, NÉVOA, SUPERFÍCIES
        var ambientes = new[] { "", "chuva", "fogueira", "vento", "taverna", "floresta", "masmorra" };
        mesa.MapPut("/ambiente", (string id, ValorTextoDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Ambiente = ambientes.Contains(dto.Valor ?? "") ? dto.Valor ?? "" : "";
        }));
        var climas = new[] { "", "noite", "chuva", "neblina", "neve", "crepusculo" };
        mesa.MapPut("/mapa/clima", (string id, ClimaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Mapa.Clima = climas.Contains(dto.Clima ?? "") ? dto.Clima ?? "" : "";
        }));
        mesa.MapPut("/mapa/nevoa", (string id, NevoaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Mapa.Nevoa = dto.Ativa;
            if (dto.Densidade != null) m.Mapa.NevoaDensidade = NevoaGuerra.Normalizar(dto.Densidade);
        }));
        mesa.MapPost("/mapa/revelar", (string id, RevelarCasasDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            foreach (var c in dto.Casas.Take(2000))
            {
                var pos = new Pos(c.X, c.Y);
                if (!m.Mapa.Dentro(pos.X, pos.Y)) continue;
                if (dto.Revelar) { if (!m.Mapa.Reveladas.Contains(pos)) m.Mapa.Reveladas.Add(pos); }
                else m.Mapa.Reveladas.Remove(pos);
            }
        }));
        mesa.MapPost("/mapa/revelar-tudo", (string id, NevoaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Mapa.Reveladas.Clear();
            if (dto.Ativa)
                for (int x = 0; x < m.Mapa.Largura; x++) for (int y = 0; y < m.Mapa.Altura; y++) m.Mapa.Reveladas.Add(new Pos(x, y));
        }));
        mesa.MapPost("/mapa/superficie", (string id, SuperficieDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            if (!m.Mapa.Dentro(dto.X, dto.Y) || m.Mapa.Bloqueado(dto.X, dto.Y)) return;
            if (m.Mapa.SuperficieEm(dto.X, dto.Y) is { } s) m.Mapa.Superficies.Remove(s);
            if (Efeitos.SuperficieValida(dto.Tipo))
                m.Mapa.Superficies.Add(new Superficie { X = dto.X, Y = dto.Y, Tipo = dto.Tipo!, Rodadas = Efeitos.Superficies[dto.Tipo!].Rodadas });
        }));
        mesa.MapDelete("/mapa/superficies", (string id, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Mapa.Superficies.Clear();
        }));
    }
}
