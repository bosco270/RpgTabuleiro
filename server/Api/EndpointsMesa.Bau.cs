using System.Text.Json;
using RpgTabuleiro.Dominio;
using RpgTabuleiro.Infra;
using static RpgTabuleiro.Api.Endpoints;

namespace RpgTabuleiro.Api;

/// <summary>Rotas do revelar (mostrar imagem e texto aos jogadores) e do baú de eventos do mestre.</summary>
public static partial class EndpointsMesa
{
    private static void MapearBau(RouteGroupBuilder mesa)
    {
        // ================================================================ REVELAR
        mesa.MapPost("/revelar", (string id, RevelarDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            Bau.Mostrar(m, Limitar(dto.Titulo ?? "", 80), Limitar(dto.Texto ?? "", 4000), dto.Imagem,
                (dto.Para ?? new()).Where(j => m.Jogadores.Any(x => x.Id == j)).ToList());
        }));

        // ================================================================ BAÚ DO MESTRE
        mesa.MapPost("/bau", (string id, EventoBauDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            if (m.Bau.Count >= Bau.Maximo) throw new RegraException($"O baú já tem {Bau.Maximo} eventos. Apague algum antes.");
            var ev = new EventoBau { Id = m.NovoId() };
            CopiarEvento(m, dto, ev);
            m.Bau.Add(ev);
        }));
        mesa.MapPut("/bau/{eid:int}", (string id, int eid, EventoBauDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var ev = m.Bau.FirstOrDefault(x => x.Id == eid) ?? throw new RegraException("Esse evento não está mais no baú.");
            CopiarEvento(m, dto, ev);
        }));
        mesa.MapDelete("/bau/{eid:int}", (string id, int eid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Bau.RemoveAll(x => x.Id == eid);
        }));
        mesa.MapPost("/bau/{eid:int}/revelar", (string id, int eid, RevelarEventoDto dto, HttpContext ctx, MesaStore store, Dados dados) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            Bau.Revelar(m, dados, eid, dto.Todos, dto.PersonagemIds, dto.Teste, dto.Dificuldade ?? 13);
        }));
        mesa.MapPost("/revelar/responder", (string id, ResponderDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            var j = q.Jogador ?? throw new RegraException("Só quem está jogando pode escolher.");
            Bau.Responder(m, j, dto.RevelacaoId, dto.Opcao);
        }));
        mesa.MapPost("/revelar/{rid:int}/entregar", (string id, int rid, EntregarItemDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            Bau.EntregarPeloMestre(m, rid, dto.PersonagemId);
        }));
        mesa.MapDelete("/revelar", (string id, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            Bau.Fechar(m, null);
        }));
        mesa.MapDelete("/revelar/{rid:int}", (string id, int rid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            Bau.Fechar(m, rid);
        }));
    }

    private static void CopiarEvento(Mesa m, EventoBauDto d, EventoBau ev)
    {
        ev.Titulo = Limitar(string.IsNullOrWhiteSpace(d.Titulo) ? "Evento sem título" : d.Titulo.Trim(), 80);
        ev.Texto = Limitar(d.Texto ?? "", 4000);
        ev.Imagem = string.IsNullOrWhiteSpace(d.Imagem) ? null : d.Imagem;
        // índice do botão do item conta só entre os preenchidos
        var brutas = (d.Opcoes ?? new()).Select(o => Limitar((o ?? "").Trim(), 40)).ToList();
        int? botao = d.BotaoItem is int b && b >= 0 && b < brutas.Count && brutas[b] != "" ? brutas.Take(b).Count(o => o != "") : null;
        ev.Opcoes = brutas.Where(o => o != "").Take(Bau.MaxOpcoes).ToList();
        if (d.ItemId is int iid && d.ItemTipo is "equipamento" or "consumivel")
        {
            bool existe = d.ItemTipo == "equipamento" ? m.Equipamento(iid) != null : m.Consumiveis.Any(c => c.Id == iid);
            if (!existe) throw new RegraException("Esse item não existe na mesa.");
            ev.ItemTipo = d.ItemTipo; ev.ItemId = iid;
            ev.BotaoItem = botao is int x && x < ev.Opcoes.Count ? x : null;
        }
        else { ev.ItemTipo = null; ev.ItemId = null; ev.BotaoItem = null; }
    }
}
