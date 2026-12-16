using System.Text.Json;
using RpgTabuleiro.Dominio;
using RpgTabuleiro.Infra;
using static RpgTabuleiro.Api.Endpoints;

namespace RpgTabuleiro.Api;

/// <summary>Rotas da loja: abrir, itens à venda e comprar.</summary>
public static partial class EndpointsMesa
{
    private static void MapearLoja(RouteGroupBuilder mesa)
    {
        // ================================================================ LOJA
        mesa.MapPut("/loja", (string id, LojaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            if (dto.Nome != null) m.Loja.Nome = Caderno.Titulo(dto.Nome, "Loja");
            if (dto.Aberta is bool ab && ab != m.Loja.Aberta)
            {
                m.Loja.Aberta = ab;
                MotorCombate.Registrar(m, "narracao", ab ? $"🛒 {m.Loja.Nome} abriu! Os heróis podem comprar pela aba Loja." : $"🛒 {m.Loja.Nome} fechou.");
            }
        }));
        mesa.MapPost("/loja/itens", (string id, ItemLojaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            if (!ExisteParaLoja(m, dto.Tipo, dto.RefId)) throw new RegraException("Esse item não existe mais.");
            if (m.Loja.Itens.Any(i => i.Tipo == dto.Tipo && i.RefId == dto.RefId)) throw new RegraException("Já está na loja.");
            if (m.Loja.Itens.Count >= 80) throw new RegraException("A loja já está cheia (80 coisas).");
            m.Loja.Itens.Add(new ItemLoja { Id = m.NovoId(), Tipo = dto.Tipo!, RefId = dto.RefId, Preco = Math.Clamp(dto.Preco ?? 10, 0, 100000), Estoque = dto.Estoque is int e ? Math.Clamp(e, 0, 999) : null });
        }));
        mesa.MapPut("/loja/itens/{iid:int}", (string id, int iid, ItemLojaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var it = m.Loja.Itens.FirstOrDefault(i => i.Id == iid) ?? throw new RegraException("Não está na loja.");
            if (dto.Preco is int p) it.Preco = Math.Clamp(p, 0, 100000);
            // estoque: número = quantos; -1 = sem limite
            if (dto.Estoque is int e) it.Estoque = e < 0 ? null : Math.Clamp(e, 0, 999);
        }));
        mesa.MapDelete("/loja/itens/{iid:int}", (string id, int iid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Loja.Itens.RemoveAll(i => i.Id == iid);
        }));
        mesa.MapPost("/loja/comprar", (string id, ComprarDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            var p = m.Personagem(dto.PersonagemId) ?? throw new RegraException("Personagem não encontrado.");
            if (!q.PodeControlar(p)) throw new UnauthorizedAccessException("Esse personagem não é seu.");
            if (!m.Loja.Aberta && !q.Mestre) throw new RegraException("A loja está fechada.");
            if (m.Combate?.Ativo == true && m.Combate.Ordem.Contains(p.Id)) throw new RegraException("Ninguém faz compras no meio da luta.");
            var it = m.Loja.Itens.FirstOrDefault(i => i.Id == dto.ItemId) ?? throw new RegraException("Isso não está mais à venda.");
            if (it.Estoque == 0) throw new RegraException("Esgotado.");
            if (!ExisteParaLoja(m, it.Tipo, it.RefId)) throw new RegraException("Esse item não existe mais.");
            if (it.Tipo == "skill" && p.SkillIds.Contains(it.RefId)) throw new RegraException($"{p.Nome} já conhece [{m.Skill(it.RefId)!.Nome}].");
            if (p.Ouro < it.Preco) throw new RegraException($"{p.Nome} tem {p.Ouro} de ouro; custa {it.Preco}.");
            string nome;
            if (it.Tipo == "skill")
            {
                var s = m.Skill(it.RefId)!;
                if (p.SkillIds.Contains(s.Id)) throw new RegraException($"{p.Nome} já conhece [{s.Nome}].");
                p.SkillIds.Add(s.Id);
                nome = s.Nome;
            }
            else
            {
                AdicionarItem(m, p, it.Tipo, it.RefId, 1);
                nome = it.Tipo == "equipamento" ? m.Equipamento(it.RefId)!.Nome : m.Consumiveis.First(c => c.Id == it.RefId).Nome;
            }
            p.Ouro -= it.Preco;
            if (it.Estoque is int e) it.Estoque = e - 1;
            MotorCombate.Registrar(m, "sistema", $"🛒 {p.Nome} {(it.Tipo == "skill" ? "aprendeu" : "comprou")} [{nome}] por {it.Preco} de ouro (sobram {p.Ouro}).");
        }));
    }

    private static bool ExisteParaLoja(Mesa m, string? tipo, int refId) => tipo switch
    {
        "equipamento" => m.Equipamento(refId) != null,
        "consumivel" => m.Consumiveis.Any(c => c.Id == refId),
        "skill" => m.Skill(refId) is { Proposta: false, Sistema: Sistemas.Dnd },
        _ => false,
    };
}
