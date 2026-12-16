using RpgTabuleiro.Dominio;
using RpgTabuleiro.Infra;

namespace RpgTabuleiro.Api;

/// <summary>Rotas dos equipamentos (armas, armaduras, itens).</summary>
public static partial class Endpoints
{
    private static void MapearEquipamentos(RouteGroupBuilder mesa)
    {
        // ---------------------------------------------------------- equipamentos
        mesa.MapPost("/equipamentos", (string id, Equipamento dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var e = new Equipamento { Id = m.NovoId() };
            CopiarEquipamento(dto, e);
            m.Equipamentos.Add(e);
        }));

        mesa.MapPut("/equipamentos/{eid:int}", (string id, int eid, Equipamento dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var e = m.Equipamento(eid) ?? throw new RegraException("Equipamento não encontrado.");
            var tipoAntes = e.Tipo;
            CopiarEquipamento(dto, e);
            if (e.Tipo != tipoAntes) Desequipar(m, eid);
            foreach (var p in m.Personagens) p.VidaAtual = Math.Min(p.VidaAtual, Regras.VidaMax(p, m));
        }));

        mesa.MapDelete("/equipamentos/{eid:int}", (string id, int eid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            Desequipar(m, eid);
            m.Equipamentos.RemoveAll(e => e.Id == eid);
        }));
    }

    private static int? Tipo(Mesa m, int? id, TipoEquipamento t) => m.Equipamento(id)?.Tipo == t ? id : null;

    /// <summary>Imagem de item só pode apontar para um envio da própria mesa (ou nada).</summary>
    public static string? ImagemDeItem(string? url) =>
        url != null && url.StartsWith("/uploads/") && !url.Contains("..") && url.Contains("/itens/") ? url : null;

    private static void CopiarEquipamento(Equipamento d, Equipamento e)
    {
        e.Imagem = ImagemDeItem(d.Imagem);
        e.Maestria = d.Maestria is { } ma && Maestria.Todas.ContainsKey(ma) ? ma : null;
        e.Nome = Limitar(string.IsNullOrWhiteSpace(d.Nome) ? "Item sem nome" : d.Nome, 40);
        e.Descricao = Limitar(d.Descricao ?? "", 500);
        e.Tipo = d.Tipo;
        e.Quantidade = Math.Clamp(d.Quantidade, 1, Regras.ArmaDadosMax);
        e.Faces = Math.Clamp(d.Faces, 2, Regras.ArmaFacesMax);
        e.Alcance = Math.Clamp(d.Alcance, 1, 30);
        e.Atributo = d.Atributo;
        e.Armadura = e.Tipo == TipoEquipamento.Armadura ? Math.Clamp(d.Armadura, 0, Regras.ArmaduraMax)
                   : e.Tipo == TipoEquipamento.Escudo ? Math.Clamp(d.Armadura, 0, 3) : 0;
        // D&D
        var props = new[] { "acuidade", "leve", "pesada", "duasMaos", "alcance" };
        e.Propriedades = e.Tipo == TipoEquipamento.Arma ? (d.Propriedades ?? new()).Where(props.Contains).Distinct().ToList() : new();
        if (e.Tem("leve") && e.Tem("pesada")) throw new RegraException("Uma arma não pode ser leve e pesada ao mesmo tempo.");
        e.BonusMagico = e.Tipo == TipoEquipamento.Amuleto ? 0 : Math.Clamp(d.BonusMagico, 0, 3);
        e.TipoArmadura = e.Tipo == TipoEquipamento.Armadura && d.TipoArmadura is "leve" or "media" or "pesada" ? d.TipoArmadura : "";
        e.CaBase = e.TipoArmadura != "" ? Math.Clamp(d.CaBase, 10, 20) : 0;
        e.Raridade = d.Raridade is "comum" or "incomum" or "raro" or "muitoRaro" or "lendario" ? d.Raridade : "comum";
        e.Sintonizacao = e.Tipo == TipoEquipamento.Amuleto && d.Sintonizacao;
        e.NaCriacao = d.NaCriacao && e.Tipo is TipoEquipamento.Arma or TipoEquipamento.Armadura or TipoEquipamento.Escudo;
        e.BonusCa = e.Tipo == TipoEquipamento.Amuleto ? Math.Clamp(d.BonusCa, 0, 3) : 0;
        e.BonusResistencia = e.Tipo == TipoEquipamento.Amuleto ? Math.Clamp(d.BonusResistencia, 0, 3) : 0;
        int b = Regras.ItemBonusMax;
        e.BonusFor = Math.Clamp(d.BonusFor, -b, b);
        e.BonusDes = Math.Clamp(d.BonusDes, -b, b);
        e.BonusCon = Math.Clamp(d.BonusCon, -b, b);
        e.BonusInt = Math.Clamp(d.BonusInt, -b, b);
        e.BonusSab = Math.Clamp(d.BonusSab, -b, b);
        e.BonusCar = Math.Clamp(d.BonusCar, -b, b);
        int positivos = new[] { e.BonusFor, e.BonusDes, e.BonusCon, e.BonusInt, e.BonusSab, e.BonusCar }.Where(v => v > 0).Sum();
        if (positivos > Regras.ItemBonusTotalMax)
            throw new RegraException($"Um item pode dar no máximo +{Regras.ItemBonusTotalMax} em atributos somados (este dá +{positivos}).");
    }

    private static void Desequipar(Mesa m, int eid)
    {
        foreach (var p in m.Personagens)
        {
            if (p.ArmaId == eid) p.ArmaId = null;
            if (p.ArmaduraId == eid) p.ArmaduraId = null;
            if (p.AmuletoId == eid) p.AmuletoId = null;
            if (p.SecundariaId == eid) p.SecundariaId = null;
            p.MagicosIds.Remove(eid);
        }
    }
}
