using System.Text.Json;
using RpgTabuleiro.Dominio;
using RpgTabuleiro.Infra;
using static RpgTabuleiro.Api.Endpoints;

namespace RpgTabuleiro.Api;

/// <summary>Rotas do bestiário (modelos de monstros) e dos encontros salvos.</summary>
public static partial class EndpointsMesa
{
    private static void MapearBestiario(RouteGroupBuilder mesa)
    {
        // ================================================================ BESTIÁRIO
        mesa.MapPost("/modelos/de/{pid:int}", (string id, int pid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var p = m.Personagem(pid) ?? throw new RegraException("Personagem não encontrado.");
            var modelo = Copia(p);
            modelo.Id = m.NovoId();
            modelo.Nome = SemNumero(p.Nome);
            modelo.X = modelo.Y = null; modelo.JogadorId = null; modelo.Npc = true;
            modelo.VidaAtual = Regras.VidaMax(modelo, m);
            m.Modelos.Add(modelo);
        }));
        mesa.MapDelete("/modelos/{mid:int}", (string id, int mid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Modelos.RemoveAll(x => x.Id == mid);
        }));
        mesa.MapPost("/modelos/{mid:int}/invocar", (string id, int mid, InvocarDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var modelo = m.Modelos.FirstOrDefault(x => x.Id == mid) ?? throw new RegraException("Modelo não encontrado.");
            int qtd = Math.Clamp(dto.Quantidade, 1, 12);
            var perto = new Pos(dto.X ?? m.Mapa.Largura - 3, dto.Y ?? m.Mapa.Altura / 2);
            int ja = m.Personagens.Count(p => SemNumero(p.Nome) == modelo.Nome);
            for (int i = 0; i < qtd; i++)
            {
                var n = Copia(modelo);
                n.Id = m.NovoId();
                n.Nome = qtd == 1 && ja == 0 ? modelo.Nome : $"{modelo.Nome} {ja + i + 1}";
                n.VidaAtual = Regras.VidaMax(n, m); n.Dnd.Morto = false;
                // um por vez, para a criatura grande não cair em cima da anterior
                if (CasasLivresPerto(m, perto, n.Tam).FirstOrDefault() is { } livre) { n.X = livre.X; n.Y = livre.Y; }
                m.Personagens.Add(n);
            }
            MotorCombate.Registrar(m, "narracao", $"👹 {(qtd == 1 ? modelo.Nome : $"{qtd}× {modelo.Nome}")} apareceu!").Som = "sombra";
        }));

        // ================================================================ ENCONTROS SALVOS
        mesa.MapPost("/encontros", (string id, NomeDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var mapa = JsonSerializer.Deserialize<Mapa>(JsonSerializer.Serialize(m.Mapa, MesaStore.Json), MesaStore.Json)!;
            m.Encontros.Add(new Encontro
            {
                Id = m.NovoId(), Nome = Limitar(string.IsNullOrWhiteSpace(dto.Nome) ? $"Encontro {m.Encontros.Count + 1}" : dto.Nome, 60),
                Mapa = mapa,
                Inimigos = m.Personagens.Where(p => p.Npc && p.NoTabuleiro && p.Vivo).Select(Copia).ToList()
            });
        }));
        mesa.MapPost("/encontros/{eid:int}/carregar", (string id, int eid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            if (m.Combate?.Ativo == true) throw new RegraException("Encerre o combate antes de trocar de encontro.");
            var e = m.Encontros.FirstOrDefault(x => x.Id == eid) ?? throw new RegraException("Encontro não encontrado.");
            CarregarEncontro(m, e);
            MotorCombate.Registrar(m, "narracao", $"🗺️ Cenário: {e.Nome}.").Som = "pagina";
        }));
        mesa.MapDelete("/encontros/{eid:int}", (string id, int eid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Encontros.RemoveAll(x => x.Id == eid);
        }));
    }

    /// <summary>Põe o mapa e os inimigos do encontro no tabuleiro (inimigos inteiros, como foram preparados).</summary>
    internal static void CarregarEncontro(Mesa m, Encontro e)
    {
        m.Mapa = JsonSerializer.Deserialize<Mapa>(JsonSerializer.Serialize(e.Mapa, MesaStore.Json), MesaStore.Json)!;
            // tira os NPCs do tabuleiro atual e coloca os do encontro
            m.Personagens.RemoveAll(p => p.Npc && p.NoTabuleiro);
            foreach (var ini in e.Inimigos)
            {
                var n = Copia(ini);
                n.Id = m.NovoId();
                n.VidaAtual = Regras.VidaMax(n, m); n.Dnd.Morto = false;
                n.Lado = Lados.Validar(m, n, n.Lado); // o lado pode ter sido apagado depois de salvar o encontro
                m.Personagens.Add(n);
            }
            // heróis que ficaram em cima de pedra ou fora do mapa vão para a esquerda
            foreach (var h in m.Personagens.Where(p => !p.Npc && p.NoTabuleiro))
            {
                bool ruim = !m.Mapa.Dentro(h.X!.Value, h.Y!.Value) || m.Mapa.Bloqueado(h.X.Value, h.Y.Value) ||
                            m.Personagens.Any(o => o.Id != h.Id && o.Vivo && Grade.Corpo(h.Ancora, h.Tam).Any(o.Ocupa));
                if (ruim && CasasLivresPerto(m, new Pos(1, m.Mapa.Altura / 2)).FirstOrDefault() is { } c) { h.X = c.X; h.Y = c.Y; }
                else if (ruim) h.X = h.Y = null;
            }
    }

    private static Personagem Copia(Personagem p) =>
        JsonSerializer.Deserialize<Personagem>(JsonSerializer.Serialize(p, MesaStore.Json), MesaStore.Json)!;

    private static string SemNumero(string nome) => System.Text.RegularExpressions.Regex.Replace(nome, @"\s+\d+$", "");

    /// <summary>Casas livres em volta de um ponto, das mais perto para as mais longe.</summary>
    private static IEnumerable<Pos> CasasLivresPerto(Mesa m, Pos centro, int tam = 1)
    {
        var todas = new List<Pos>();
        for (int x = 0; x < m.Mapa.Largura; x++)
            for (int y = 0; y < m.Mapa.Altura; y++)
                if (MotorCombate.CabeAli(m, new Pos(x, y), tam)) todas.Add(new Pos(x, y));
        return todas.OrderBy(p => Grade.Distancia(p, centro));
    }
}
