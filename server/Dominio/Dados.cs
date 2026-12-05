namespace RpgTabuleiro.Dominio;

/// <summary>
/// Uma rolagem de dados (XdY + bônus), guardada no log para a
/// tela poder animar exatamente os mesmos valores que o servidor tirou.
/// </summary>
public class Rolagem
{
    public string Rotulo { get; set; } = "";
    public int Quantidade { get; set; }
    public int Faces { get; set; }
    public int Piso { get; set; } = 1;           // menor valor que cada dado pode valer
    public List<int> Naturais { get; set; } = new(); // o que o dado mostrou
    public List<int> Finais { get; set; } = new();   // depois do piso
    public int Bonus { get; set; }
    public int Total { get; set; }
    public string Skin { get; set; } = "osso";

    public int SomaDados => Finais.Sum();
    public bool Critico => Faces > 1 && Naturais.Count > 0 && Naturais.All(n => n == Faces);
    public bool UsouPiso => Naturais.Where((n, i) => Finais[i] != n).Any();

    /// <summary>Notação: "2d6+3".</summary>
    public string Notacao()
    {
        var b = Bonus > 0 ? $"+{Bonus}" : Bonus < 0 ? $"{Bonus}" : "";
        return $"{Quantidade}d{Faces}{b}";
    }

    /// <summary>
    /// Formato do log antigo: "[3,5,2] = 10". Dado que subiu pelo piso
    /// aparece como "1↑3".
    /// </summary>
    public string Formatado()
    {
        var partes = Naturais.Select((n, i) => Finais[i] != n ? $"{n}↑{Finais[i]}" : $"{n}");
        return $"[{string.Join(",", partes)}] = {SomaDados}";
    }
}

/// <summary>Rolador de dados. Aceita uma semente para os testes ficarem previsíveis.</summary>
public class Dados
{
    private readonly Random _rng;
    public Dados(Random? rng = null) => _rng = rng ?? Random.Shared;

    public int Um(int faces) => _rng.Next(1, Math.Max(1, faces) + 1);

    public Rolagem Rolar(int quantidade, int faces, int bonus = 0, int piso = 1, string rotulo = "", string skin = "osso")
    {
        quantidade = Math.Clamp(quantidade, 1, 20);
        faces = Math.Clamp(faces, 1, 100);
        piso = Math.Clamp(piso, 1, faces);

        var r = new Rolagem { Rotulo = rotulo, Quantidade = quantidade, Faces = faces, Bonus = bonus, Piso = piso, Skin = skin };
        for (int i = 0; i < quantidade; i++)
        {
            int n = Um(faces);
            r.Naturais.Add(n);
            r.Finais.Add(Math.Max(n, piso));
        }
        r.Total = r.SomaDados + bonus;
        return r;
    }

    /// <summary>Lê "2d6+3", "d20", "3d4-1". Retorna null se não entender.</summary>
    public static (int qtd, int faces, int bonus)? Interpretar(string expr)
    {
        var m = System.Text.RegularExpressions.Regex.Match(
            expr.Replace(" ", "").ToLowerInvariant(), @"^(\d*)d(\d+)([+-]\d+)?$");
        if (!m.Success) return null;
        int qtd = string.IsNullOrEmpty(m.Groups[1].Value) ? 1 : int.Parse(m.Groups[1].Value);
        int faces = int.Parse(m.Groups[2].Value);
        int bonus = m.Groups[3].Success ? int.Parse(m.Groups[3].Value) : 0;
        if (qtd < 1 || qtd > 20 || faces < 2 || faces > 100) return null;
        return (qtd, faces, bonus);
    }
}
