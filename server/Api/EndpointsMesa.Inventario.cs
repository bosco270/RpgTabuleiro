using System.Text.Json;
using RpgTabuleiro.Dominio;
using RpgTabuleiro.Infra;
using static RpgTabuleiro.Api.Endpoints;

namespace RpgTabuleiro.Api;

/// <summary>Rotas dos consumíveis (catálogo do mestre) e do inventário dos personagens.</summary>
public static partial class EndpointsMesa
{
    private static void MapearInventario(RouteGroupBuilder mesa)
    {
        // ================================================================ CONSUMÍVEIS (catálogo do mestre)
        mesa.MapPost("/consumiveis", (string id, Consumivel dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var c = new Consumivel { Id = m.NovoId() };
            CopiarConsumivel(dto, c);
            m.Consumiveis.Add(c);
        }));
        mesa.MapPut("/consumiveis/{cid:int}", (string id, int cid, Consumivel dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            CopiarConsumivel(dto, m.Consumiveis.FirstOrDefault(x => x.Id == cid) ?? throw new RegraException("Item não encontrado."));
        }));
        mesa.MapDelete("/consumiveis/{cid:int}", (string id, int cid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Consumiveis.RemoveAll(x => x.Id == cid);
            foreach (var p in m.Personagens) p.Inventario.RemoveAll(i => i.Tipo == "consumivel" && i.RefId == cid);
        }));

        // ================================================================ INVENTÁRIO
        mesa.MapPost("/personagens/{pid:int}/inventario", (string id, int pid, DarItemDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var p = m.Personagem(pid) ?? throw new RegraException("Personagem não encontrado.");
            string nome = dto.Tipo == "equipamento"
                ? (m.Equipamento(dto.RefId)?.Nome ?? throw new RegraException("Equipamento não encontrado."))
                : (m.Consumiveis.FirstOrDefault(c => c.Id == dto.RefId)?.Nome ?? throw new RegraException("Item não encontrado."));
            int qtd = Math.Clamp(dto.Quantidade, 1, 99);
            AdicionarItem(m, p, dto.Tipo == "equipamento" ? "equipamento" : "consumivel", dto.RefId, qtd);
            MotorCombate.Registrar(m, "sistema", $"🎒 {p.Nome} recebeu {qtd}× {nome}.", autor: p);
        }));
        mesa.MapPost("/personagens/{pid:int}/ouro", (string id, int pid, QuantidadeDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var p = m.Personagem(pid) ?? throw new RegraException("Personagem não encontrado.");
            p.Ouro = Math.Max(0, p.Ouro + dto.Quantidade);
            MotorCombate.Registrar(m, "sistema", dto.Quantidade >= 0 ? $"🪙 {p.Nome} recebeu {dto.Quantidade} de ouro." : $"🪙 {p.Nome} gastou {-dto.Quantidade} de ouro.", autor: p);
        }));
        mesa.MapPost("/personagens/{pid:int}/inventario/{iid:int}/equipar", (string id, int pid, int iid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            var p = Dono(m, q, pid);
            ForaDeCombate(m, p);
            var item = p.Inventario.FirstOrDefault(i => i.Id == iid && i.Tipo == "equipamento") ?? throw new RegraException("Item não encontrado na mochila.");
            var eq = m.Equipamento(item.RefId) ?? throw new RegraException("Esse item não existe mais.");
            EquiparDnd(m, p, item, eq, ctx.Request.Query["mao"] == "secundaria");
        }));
        mesa.MapPost("/personagens/{pid:int}/desequipar", (string id, int pid, DesequiparDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            var p = Dono(m, q, pid);
            ForaDeCombate(m, p);
            // slots: arma, secundaria, armadura, amuleto, magico:{id}
            int? eid = dto.Slot switch
            {
                "arma" => p.ArmaId, "armadura" => p.ArmaduraId, "secundaria" => p.SecundariaId,
                _ when dto.Slot.StartsWith("magico:") && int.TryParse(dto.Slot[7..], out var mid) && p.MagicosIds.Contains(mid) => mid,
                _ => p.AmuletoId
            };
            if (eid == null) return;
            if (dto.Slot == "arma") p.ArmaId = null; else if (dto.Slot == "armadura") p.ArmaduraId = null;
            else if (dto.Slot == "secundaria") p.SecundariaId = null; else if (dto.Slot.StartsWith("magico:")) p.MagicosIds.Remove(eid.Value);
            else p.AmuletoId = null;
            AdicionarItem(m, p, "equipamento", eid.Value, 1);
            p.VidaAtual = Math.Min(p.VidaAtual, Regras.VidaMax(p, m));
        }));
        mesa.MapPost("/personagens/{pid:int}/inventario/{iid:int}/entregar", (string id, int pid, int iid, EntregarDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            var p = Dono(m, q, pid);
            ForaDeCombate(m, p);
            var para = m.Personagem(dto.ParaPersonagemId) ?? throw new RegraException("Para quem?");
            var item = p.Inventario.FirstOrDefault(i => i.Id == iid) ?? throw new RegraException("Item não encontrado na mochila.");
            int qtd = Math.Clamp(dto.Quantidade, 1, item.Quantidade);
            item.Quantidade -= qtd;
            if (item.Quantidade <= 0) p.Inventario.Remove(item);
            AdicionarItem(m, para, item.Tipo, item.RefId, qtd);
            MotorCombate.Registrar(m, "sistema", $"🤝 {p.Nome} entregou {qtd}× {NomeItem(m, item)} para {para.Nome}.", autor: p);
        }));
        mesa.MapPost("/personagens/{pid:int}/inventario/{iid:int}/descartar", (string id, int pid, int iid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            var p = Dono(m, q, pid);
            var item = p.Inventario.FirstOrDefault(i => i.Id == iid) ?? throw new RegraException("Item não encontrado na mochila.");
            if (--item.Quantidade <= 0) p.Inventario.Remove(item);
        }));
        mesa.MapPost("/usar-item", (string id, UsarItemDto dto, HttpContext ctx, MesaStore store, MotorCombate motor) => Mutacao(store, id, ctx, true, (m, q) =>
        {
            Dono(m, q, dto.PersonagemId);
            motor.UsarItem(m, dto.PersonagemId, dto.ItemId, dto.X is int x && dto.Y is int y ? new Pos(x, y) : null);
        }));
    }

    private static Personagem Dono(Mesa m, Quem q, int pid)
    {
        var p = m.Personagem(pid) ?? throw new RegraException("Personagem não encontrado.");
        if (!q.PodeControlar(p)) throw new UnauthorizedAccessException("Esse personagem não é seu.");
        return p;
    }

    private static void ForaDeCombate(Mesa m, Personagem p)
    {
        if (m.Combate?.Ativo == true && m.Combate.Ordem.Contains(p.Id))
            throw new RegraException("Não dá para mexer na mochila no meio do combate (só usar consumíveis).");
    }

    private static void AdicionarItem(Mesa m, Personagem p, string tipo, int refId, int qtd)
    {
        var ja = p.Inventario.FirstOrDefault(i => i.Tipo == tipo && i.RefId == refId);
        if (ja != null) ja.Quantidade = Math.Min(999, ja.Quantidade + qtd);
        else p.Inventario.Add(new ItemInventario { Id = m.NovoId(), Tipo = tipo, RefId = refId, Quantidade = qtd });
    }

    private static string NomeItem(Mesa m, ItemInventario i) => i.Tipo == "equipamento"
        ? m.Equipamento(i.RefId)?.Nome ?? "item"
        : m.Consumiveis.FirstOrDefault(c => c.Id == i.RefId)?.Nome ?? "item";

    /// <summary>
    /// Equipar no D&D: arma na mão principal (ou na secundária, se leve), escudo na mão livre, armadura no corpo e
    /// itens mágicos em uso (até 3 sintonizados). O que sai do lugar volta para a mochila.
    /// </summary>
    private static void EquiparDnd(Mesa m, Personagem p, ItemInventario item, Equipamento eq, bool naSecundaria)
    {
        var devolver = new List<int>();
        var principal = m.Equipamento(p.ArmaId);
        switch (eq.Tipo)
        {
            case TipoEquipamento.Arma when naSecundaria:
                if (!eq.Tem("leve")) throw new RegraException($"Na outra mão só vai arma leve (ou um escudo).");
                if (principal?.Tem("duasMaos") == true) throw new RegraException($"[{principal.Nome}] usa as duas mãos.");
                if (p.SecundariaId is int s1) devolver.Add(s1);
                p.SecundariaId = eq.Id;
                break;
            case TipoEquipamento.Arma:
                if (p.ArmaId is int a1) devolver.Add(a1);
                p.ArmaId = eq.Id;
                if (eq.Tem("duasMaos") && p.SecundariaId is int s2) { devolver.Add(s2); p.SecundariaId = null; }
                break;
            case TipoEquipamento.Escudo:
                if (principal?.Tem("duasMaos") == true) throw new RegraException($"[{principal.Nome}] usa as duas mãos: não dá para usar escudo junto.");
                if (p.SecundariaId is int s3) devolver.Add(s3);
                p.SecundariaId = eq.Id;
                break;
            case TipoEquipamento.Armadura:
                if (p.ArmaduraId is int r1) devolver.Add(r1);
                p.ArmaduraId = eq.Id;
                break;
            default: // item mágico
                if (p.MagicosIds.Contains(eq.Id)) throw new RegraException($"{p.Nome} já está usando [{eq.Nome}].");
                if (eq.Sintonizacao && RegrasDnd.Sintonizados(p, m) >= RegrasDnd.SintonizacaoMax)
                    throw new RegraException($"{p.Nome} já está sintonizado com {RegrasDnd.SintonizacaoMax} itens. Tire um antes.");
                if (p.MagicosIds.Count >= 6) throw new RegraException("Itens mágicos demais em uso (máximo 6).");
                p.MagicosIds.Add(eq.Id);
                break;
        }
        if (--item.Quantidade <= 0) p.Inventario.Remove(item);
        foreach (var d in devolver) AdicionarItem(m, p, "equipamento", d, 1);
        p.VidaAtual = Math.Min(p.VidaAtual, Regras.VidaMax(p, m));
    }

    private static void CopiarConsumivel(Consumivel d, Consumivel c)
    {
        c.Imagem = Endpoints.ImagemDeItem(d.Imagem);
        c.Nome = Limitar(string.IsNullOrWhiteSpace(d.Nome) ? "Item sem nome" : d.Nome.Trim(), 40);
        c.Descricao = Limitar(d.Descricao ?? "", 500);
        c.Efeito = d.Efeito is "Cura" or "Dano" or "Buff" or "Remedio" or "Livro" ? d.Efeito : "Cura";
        c.SkillId = c.Efeito == "Livro" ? d.SkillId : null;
        c.Quantidade = Math.Clamp(d.Quantidade, 1, 6);
        c.Faces = Math.Clamp(d.Faces, 2, 12);
        c.Alcance = Math.Clamp(d.Alcance, 0, 8);
        c.Raio = Math.Clamp(d.Raio, 0, 2);
        c.Atributo = d.Atributo;
        c.Valor = Math.Clamp(d.Valor, -Regras.BuffValorMax, Regras.BuffValorMax);
        c.Duracao = Math.Clamp(d.Duracao, 1, Regras.BuffDuracaoMax);
        c.Condicao = Efeitos.CondicaoValida(d.Condicao) ? d.Condicao : "";
        c.Superficie = Efeitos.SuperficieValida(d.Superficie) ? d.Superficie : "";
        // D&D: pergaminho lança uma magia uma vez; bônus fixo no dado; ação ou bônus; resistência para dano
        if (d.Efeito == "Pergaminho") { c.Efeito = "Pergaminho"; c.SkillId = d.SkillId; }
        c.Quantidade = Math.Clamp(d.Quantidade, 1, 20);
        c.Alcance = Math.Clamp(d.Alcance, 0, 30);
        c.Raio = Math.Clamp(d.Raio, 0, 4);
        c.BonusFixo = Math.Clamp(d.BonusFixo, 0, 30);
        c.Uso = d.Uso == "bonus" ? "bonus" : "acao";
        c.Cd = c.Efeito == "Dano" ? Math.Clamp(d.Cd, 0, 25) : 0;
        c.Resistencia = d.Resistencia;
        c.MetadeSePassar = d.MetadeSePassar;
    }
}
