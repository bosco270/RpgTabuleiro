namespace RpgTabuleiro.Dominio;

/// <summary>A ficha de aparência do personagem: quais campos existem e o tamanho de cada um.</summary>
public static class Aparencia
{
    /// <summary>Campo → tamanho máximo do texto. As opções sugeridas ficam na tela (web/src/jogo/aparencia.ts).</summary>
    public static readonly Dictionary<string, int> Campos = new()
    {
        ["raca"] = 40, ["genero"] = 30, ["idade"] = 30, ["corpo"] = 40, ["pele"] = 40,
        ["cabelo"] = 60, ["barba"] = 40, ["olhos"] = 40, ["roupa"] = 80, ["cores"] = 60,
        ["atitude"] = 40, ["detalhe"] = 240,
    };

    /// <summary>Guarda só os campos conhecidos, aparados e cortados no tamanho. Campo vazio sai.</summary>
    public static Dictionary<string, string> Limpar(Dictionary<string, string>? dados) =>
        (dados ?? new()).Where(kv => Campos.ContainsKey(kv.Key) && !string.IsNullOrWhiteSpace(kv.Value))
            .ToDictionary(kv => kv.Key, kv => { var v = kv.Value.Trim(); return v.Length > Campos[kv.Key] ? v[..Campos[kv.Key]] : v; });
}
