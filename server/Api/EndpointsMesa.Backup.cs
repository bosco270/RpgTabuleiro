using System.Text.Json;
using RpgTabuleiro.Dominio;
using RpgTabuleiro.Infra;
using static RpgTabuleiro.Api.Endpoints;

namespace RpgTabuleiro.Api;

/// <summary>Rotas de exportar e importar (backup da mesa e biblioteca de conteúdo).</summary>
public static partial class EndpointsMesa
{
    private static void MapearBackup(RouteGroupBuilder mesa)
    {
        // ================================================================ EXPORTAR E IMPORTAR
        // backup completo da mesa (só o mestre)
        mesa.MapGet("/exportar", (string id, HttpContext ctx, MesaStore store) => Tratar(async () =>
        {
            var json = await store.Ler(id, m =>
            {
                if (!Identificar(m, ctx).Mestre) throw new UnauthorizedAccessException("Só o mestre pode exportar.");
                return JsonSerializer.Serialize(m, MesaStore.Json);
            });
            return Results.File(System.Text.Encoding.UTF8.GetBytes(json), "application/json", $"mesa-{id}.json");
        }));

        // biblioteca: skills, itens, consumíveis e bestiário para levar a outra mesa
        mesa.MapGet("/biblioteca", (string id, HttpContext ctx, MesaStore store) => Tratar(async () =>
        {
            var json = await store.Ler(id, m =>
            {
                if (!Identificar(m, ctx).Mestre) throw new UnauthorizedAccessException("Só o mestre pode exportar.");
                return JsonSerializer.Serialize(new Biblioteca(m.Skills, m.Equipamentos, m.Consumiveis, m.Modelos), MesaStore.Json);
            });
            return Results.File(System.Text.Encoding.UTF8.GetBytes(json), "application/json", $"biblioteca-{id}.json");
        }));
        mesa.MapPost("/biblioteca", (string id, Biblioteca dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            // ids novos para não colidir, e as referências dos modelos acompanham
            var mapaSkill = new Dictionary<int, int>();
            var mapaEquip = new Dictionary<int, int>();
            var mapaCons = new Dictionary<int, int>();
            foreach (var s in dto.Skills ?? new()) { var n = s; mapaSkill[s.Id] = n.Id = m.NovoId(); m.Skills.Add(n); }
            foreach (var e in dto.Equipamentos ?? new()) { var n = e; mapaEquip[e.Id] = n.Id = m.NovoId(); m.Equipamentos.Add(n); }
            foreach (var c in dto.Consumiveis ?? new()) { var n = c; mapaCons[c.Id] = n.Id = m.NovoId(); m.Consumiveis.Add(n); }
            foreach (var p in dto.Modelos ?? new())
            {
                p.Id = m.NovoId();
                p.SkillIds = p.SkillIds.Where(mapaSkill.ContainsKey).Select(x => mapaSkill[x]).ToList();
                p.ArmaId = p.ArmaId is int a && mapaEquip.TryGetValue(a, out var na) ? na : null;
                p.ArmaduraId = p.ArmaduraId is int b && mapaEquip.TryGetValue(b, out var nb) ? nb : null;
                p.AmuletoId = p.AmuletoId is int c && mapaEquip.TryGetValue(c, out var nc) ? nc : null;
                p.Inventario = new(); p.X = p.Y = null; p.JogadorId = null; p.Npc = true;
                m.Modelos.Add(p);
            }
            MotorCombate.Registrar(m, "sistema",
                $"📦 Biblioteca importada: {dto.Skills?.Count ?? 0} skills, {dto.Equipamentos?.Count ?? 0} equipamentos, {dto.Consumiveis?.Count ?? 0} consumíveis, {dto.Modelos?.Count ?? 0} monstros.");
        }));
    }

    public record Biblioteca(List<Skill>? Skills, List<Equipamento>? Equipamentos, List<Consumivel>? Consumiveis, List<Personagem>? Modelos);
}
