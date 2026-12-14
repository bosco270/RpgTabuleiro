namespace RpgTabuleiro.Dominio;

/// <summary>Um lado do combate criado pelo mestre (além de Heróis e Inimigos): "Bandidos do Corvo", "Guarda da cidade"...</summary>
public class Lado
{
    public string Id { get; set; } = "";
    public string Nome { get; set; } = "";
    public string Cor { get; set; } = "#8e44ad";
}

/// <summary>
/// Lados do combate. Quem está no mesmo lado é aliado; lados diferentes são inimigos (cada um por si).
/// Sem lado escolhido: herói fica em Heróis e NPC em Inimigos, como sempre foi. Um NPC no lado Heróis luta com o grupo
/// (o mestre continua controlando). Lado é do combate, não é a facção do wiki (essa é só lore).
/// </summary>
public static class Lados
{
    public const string Herois = "herois", Inimigos = "inimigos";
    public const int MaxExtras = 6;

    public static string De(Personagem p) => p.Lado ?? (p.Npc ? Inimigos : Herois);

    public static bool Existe(Mesa m, string? id) => id is Herois or Inimigos || (id != null && m.Lados.Any(l => l.Id == id));

    public static string Nome(Mesa m, string id) => id switch
    {
        Herois => "Heróis", Inimigos => "Inimigos", _ => m.Lados.FirstOrDefault(l => l.Id == id)?.Nome ?? id
    };

    /// <summary>Guarda só um lado que existe; o padrão do personagem (Heróis/Inimigos pelo NPC) vira null.</summary>
    public static string? Validar(Mesa m, Personagem p, string? id)
    {
        if (string.IsNullOrWhiteSpace(id) || !Existe(m, id)) return null;
        return id == (p.Npc ? Inimigos : Herois) ? null : id;
    }

    public static bool CorValida(string? c) => c is { Length: 7 } && c[0] == '#' && c.Skip(1).All(Uri.IsHexDigit);
}
