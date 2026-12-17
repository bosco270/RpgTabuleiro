namespace RpgTabuleiro.Dominio;

// O tabuleiro: mapa, mapas salvos, objetos do cenário, superfícies e saque no chão.
// Tudo isso é salvo dentro do documento da mesa (jsonb), veja Infra/Banco.cs.

/// <summary>Um mapa de batalha guardado: o cenário inteiro, sem quem está nele.</summary>
public class MapaSalvo
{
    public int Id { get; set; }
    public string Nome { get; set; } = "";
    public DateTime SalvoEm { get; set; } = DateTime.UtcNow;
    public Mapa Mapa { get; set; } = new();

    public const int Maximo = 40;

    /// <summary>Cópia do cenário, sem o que é da batalha (saques, casas reveladas, fogo que ia apagar).</summary>
    public static Mapa Copiar(Mapa m) => new()
    {
        Largura = m.Largura, Altura = m.Altura, ImagemFundo = m.ImagemFundo, Clima = m.Clima, Nevoa = m.Nevoa, NevoaDensidade = m.NevoaDensidade,
        Obstaculos = m.Obstaculos.Select(o => new ObjetoMapa(o.X, o.Y, o.Tipo)).ToList(),
        Superficies = m.Superficies.Where(s => s.Rodadas < 0).Select(s => new Superficie { X = s.X, Y = s.Y, Tipo = s.Tipo, Rodadas = s.Rodadas }).ToList(),
    };
}

public class Mapa
{
    public int Largura { get; set; } = 16;
    public int Altura { get; set; } = 11;
    public string? ImagemFundo { get; set; }
    /// <summary>Objetos do cenário (pedra, árvore, cerca, buraco, lago...). Ver <see cref="ObjetosMapa"/>.</summary>
    public List<ObjetoMapa> Obstaculos { get; set; } = new();
    public List<Saque> Saques { get; set; } = new();
    /// <summary>"", noite, chuva, neblina, neve, crepusculo</summary>
    public string Clima { get; set; } = "";
    /// <summary>Névoa de guerra ligada: os heróis enxergam em volta deles (alcance pela densidade).</summary>
    public bool Nevoa { get; set; }
    /// <summary>"fraca", "media" ou "forte": quantas casas os heróis enxergam (veja <see cref="NevoaGuerra"/>).</summary>
    public string NevoaDensidade { get; set; } = "media";
    /// <summary>Casas que o mestre revelou na mão (ficam sempre à vista, além do que os heróis enxergam).</summary>
    public List<Pos> Reveladas { get; set; } = new();
    public List<Superficie> Superficies { get; set; } = new();

    public Superficie? SuperficieEm(int x, int y) => Superficies.FirstOrDefault(s => s.X == x && s.Y == y);
    public bool Revelada(int x, int y) => !Nevoa || Reveladas.Any(r => r.X == x && r.Y == y);

    public bool Dentro(int x, int y) => x >= 0 && y >= 0 && x < Largura && y < Altura;
    public ObjetoMapa? ObjetoEm(int x, int y) => Obstaculos.FirstOrDefault(o => o.X == x && o.Y == y);
    /// <summary>Ninguém anda nem para nessa casa.</summary>
    public bool Bloqueado(int x, int y) => ObjetoEm(x, y) is { } o && ObjetosMapa.De(o.Tipo).BloqueiaPasso;
    /// <summary>Não dá para ver (nem mirar) através dessa casa.</summary>
    public bool BloqueiaVisao(int x, int y) => ObjetoEm(x, y) is { } o && ObjetosMapa.De(o.Tipo).BloqueiaVisao;
    /// <summary>Sólido de verdade (pedra, árvore, muro): áreas de skill não entram.</summary>
    public bool Solido(int x, int y) => Bloqueado(x, y) && BloqueiaVisao(x, y);
}

/// <summary>Um objeto numa casa do tabuleiro. Mesas antigas só tinham {x, y}: viram pedra.</summary>
public class ObjetoMapa
{
    public int X { get; set; }
    public int Y { get; set; }
    public string Tipo { get; set; } = "pedra";
    public ObjetoMapa() { }
    public ObjetoMapa(int x, int y, string tipo = "pedra") { X = x; Y = y; Tipo = tipo; }
}

/// <summary>Catálogo dos objetos que o mestre pode pôr no mapa.</summary>
public static class ObjetosMapa
{
    public record Def(string Nome, string Emoji, bool BloqueiaPasso, bool BloqueiaVisao, string Descricao);

    public static readonly Dictionary<string, Def> Todos = new()
    {
        ["pedra"] = new("Pedra", "🪨", true, true, "Bloqueia passagem e visão."),
        ["arvore"] = new("Árvore", "🌳", true, true, "Bloqueia passagem e visão."),
        ["muro"] = new("Muro", "🧱", true, true, "Bloqueia passagem e visão."),
        ["barril"] = new("Barril", "🛢️", true, false, "Ninguém passa, mas dá para mirar por cima."),
        ["cerca"] = new("Cerca", "🚧", true, false, "Ninguém passa, mas dá para mirar por cima."),
        ["arbusto"] = new("Arbusto", "🌿", false, true, "Dá para entrar, mas esconde quem está atrás. Fogo queima."),
        ["buraco"] = new("Buraco", "🕳️", true, false, "Ninguém passa, mas dá para mirar por cima."),
        ["agua"] = new("Lago", "🌊", true, false, "Água funda: ninguém passa. Gelo congela e vira caminho."),
        ["barreira"] = new("Barreira invisível", "🔲", true, true, "Parede sem desenho: bloqueia passagem e visão. Ponha em cima das paredes da imagem de fundo; só o mestre vê o contorno."),
    };

    public static Def De(string? tipo) => tipo != null && Todos.TryGetValue(tipo, out var d) ? d : Todos["pedra"];
    public static bool Valido(string? tipo) => tipo != null && Todos.ContainsKey(tipo);
}

public class Superficie
{
    public int X { get; set; }
    public int Y { get; set; }
    /// <summary>fogo, oleo, agua, gelo, veneno</summary>
    public string Tipo { get; set; } = "";
    /// <summary>Rodadas até sumir (-1 = fica até alguém mudar).</summary>
    public int Rodadas { get; set; } = -1;
    /// <summary>Veio da concentração deste personagem: some quando ela acabar.</summary>
    public int? Concentracao { get; set; }
}

/// <summary>Saquinho no chão: o que um inimigo derrubado tinha na mochila.</summary>
public class Saque
{
    public int Id { get; set; }
    public int X { get; set; }
    public int Y { get; set; }
    public int Ouro { get; set; }
    public List<ItemInventario> Itens { get; set; } = new();
    public string De { get; set; } = "";
}
