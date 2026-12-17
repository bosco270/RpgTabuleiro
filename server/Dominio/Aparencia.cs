namespace RpgTabuleiro.Dominio;

/// <summary>Os campos de texto da ficha (aparência, personalidade e origem): quais existem e o tamanho de cada um.</summary>
public static class Aparencia
{
    /// <summary>Campo → tamanho máximo do texto. As opções sugeridas ficam na tela (web/src/jogo/aparencia.ts).</summary>
    public static readonly Dictionary<string, int> Campos = new()
    {
        ["raca"] = 40, ["genero"] = 30, ["idade"] = 30, ["corpo"] = 40, ["pele"] = 40,
        ["cabelo"] = 60, ["barba"] = 40, ["olhos"] = 40, ["roupa"] = 80, ["cores"] = 60,
        ["atitude"] = 40, ["detalhe"] = 240,
    };

    /// <summary>Personalidade (como na ficha do 5e) e origem.</summary>
    public static readonly Dictionary<string, int> CamposDetalhes = new()
    {
        ["tracos"] = 300, ["ideal"] = 200, ["vinculo"] = 200, ["defeito"] = 200, ["antecedente"] = 60, ["idiomas"] = 120,
    };

    public const int AnotacoesMax = 2000;

    /// <summary>Guarda só os campos conhecidos, aparados e cortados no tamanho. Campo vazio sai.</summary>
    public static Dictionary<string, string> Limpar(Dictionary<string, string>? dados, Dictionary<string, int>? campos = null)
    {
        var c = campos ?? Campos;
        return (dados ?? new()).Where(kv => c.ContainsKey(kv.Key) && !string.IsNullOrWhiteSpace(kv.Value))
            .ToDictionary(kv => kv.Key, kv => { var v = kv.Value.Trim(); return v.Length > c[kv.Key] ? v[..c[kv.Key]] : v; });
    }
}
