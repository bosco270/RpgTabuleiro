namespace RpgTabuleiro.Dominio;

/// <summary>
/// Névoa de guerra: os heróis no tabuleiro enxergam em volta de si, e o grupo divide a vista
/// (o que um vê, todos veem). O alcance vem da densidade da névoa: fraca 8 casas, média 6, forte 4.
/// Paredes, árvores e barreiras tapam a vista. Saiu da vista de todo mundo, a névoa volta.
/// As casas que o mestre revelou na mão ficam sempre à vista.
/// </summary>
public static class NevoaGuerra
{
    public static readonly string[] Densidades = { "fraca", "media", "forte" };

    /// <summary>Casas de visão em cada densidade.</summary>
    public static int Alcance(string? densidade) => Normalizar(densidade) switch { "fraca" => 8, "forte" => 4, _ => 6 };

    /// <summary>Aceita os nomes antigos (fina/densa) também.</summary>
    public static string Normalizar(string? d) => d switch { "fina" => "fraca", "densa" => "forte", "fraca" or "forte" => d, _ => "media" };

    /// <summary>Casas que os heróis enxergam agora (mais as reveladas pelo mestre).</summary>
    public static HashSet<Pos> Visiveis(Mesa m)
    {
        var mapa = m.Mapa;
        var vistas = new HashSet<Pos>(mapa.Reveladas);
        int r = Alcance(mapa.NevoaDensidade);
        // o lado dos heróis enxerga junto, NPC aliado também ("tem três atrás da árvore!")
        foreach (var p in m.Personagens.Where(p => p.NoTabuleiro && p.Vivo && Lados.De(p) == Lados.Herois))
            foreach (var o in Grade.Corpo(p.Ancora, p.Tam))
            {
                vistas.Add(o);
                for (int dx = -r; dx <= r; dx++)
                    for (int dy = -r; dy <= r; dy++)
                    {
                        if (dx * dx + dy * dy > (r + 0.5) * (r + 0.5)) continue;
                        var c = new Pos(o.X + dx, o.Y + dy);
                        if (!mapa.Dentro(c.X, c.Y) || vistas.Contains(c)) continue;
                        if (Grade.LinhaDeVisao(mapa, o, c)) vistas.Add(c);
                    }
            }
        return vistas;
    }
}
