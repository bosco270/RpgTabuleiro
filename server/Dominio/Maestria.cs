namespace RpgTabuleiro.Dominio;

/// <summary>
/// Maestria de armas (regras de 2024, SRD 5.2.1, CC-BY 4.0): cada arma tem um efeito ao acertar
/// (ou, no raspão, ao errar). Quem empunha a arma usa a maestria dela; o mestre liga ou desliga na mesa.
/// </summary>
public static class Maestria
{
    public record Def(string Nome, string Emoji, string Resumo);

    public static readonly Dictionary<string, Def> Todas = new()
    {
        ["derrubar"] = new("Derrubar", "🤸", "Acertou: o alvo testa Constituição; se falhar, cai (fica derrubado)."),
        ["empurrar"] = new("Empurrar", "💨", "Acertou: empurra o alvo 2 casas para longe (até tamanho grande)."),
        ["atrasar"] = new("Atrasar", "🐢", "Acertou: o alvo anda 2 casas a menos na próxima vez dele."),
        ["enfraquecer"] = new("Enfraquecer", "🫥", "Acertou: o próximo ataque do alvo tem desvantagem."),
        ["atormentar"] = new("Atormentar", "🎯", "Acertou: o seu próximo ataque tem vantagem."),
        ["raspao"] = new("Raspão", "🩹", "Errou: ainda causa dano igual ao seu modificador do atributo."),
        ["trespassar"] = new("Trespassar", "🪓", "Acertou de perto: ataca de graça outro inimigo colado no primeiro (1× por turno, sem somar o atributo no dano)."),
        ["corteDuplo"] = new("Corte duplo", "⚔️", "O ataque da mão secundária sai sem gastar a ação bônus (1× por turno)."),
    };

    /// <summary>Maestria padrão do SRD pelo nome da arma (para as armas que já existem nas mesas).</summary>
    public static string? PadraoPeloNome(string nome)
    {
        var n = nome.ToLowerInvariant();
        (string chave, string m)[] regras =
        {
            ("adaga", "corteDuplo"), ("cimitarra", "corteDuplo"), ("foice", "corteDuplo"), ("martelo leve", "corteDuplo"),
            ("machadinha", "atormentar"), ("rapieira", "atormentar"), ("espada curta", "atormentar"), ("arco curto", "atormentar"), ("dardo", "atormentar"), ("besta de mão", "atormentar"),
            ("clava grande", "empurrar"), ("martelo de guerra", "empurrar"), ("pique", "empurrar"), ("besta pesada", "empurrar"),
            ("espada grande", "raspao"), ("montante", "raspao"), ("glaive", "raspao"),
            ("alabarda", "trespassar"), ("machado grande", "trespassar"), ("machado de guerra", "trespassar"),
            ("cajado", "derrubar"), ("machado de batalha", "derrubar"), ("marreta", "derrubar"), ("tridente", "derrubar"), ("lança de montaria", "derrubar"),
            ("maça", "enfraquecer"), ("mangual", "enfraquecer"), ("espada longa", "enfraquecer"), ("lança", "enfraquecer"), ("picareta", "enfraquecer"), ("estrela da manhã", "enfraquecer"),
            ("clava", "atrasar"), ("azagaia", "atrasar"), ("funda", "atrasar"), ("arco longo", "atrasar"), ("besta leve", "atrasar"), ("chicote", "atrasar"),
        };
        foreach (var (chave, m) in regras) if (n.Contains(chave)) return m;
        return null;
    }

    /// <summary>A maestria que vale agora para essa arma (null se a mesa desligou ou a arma não tem).</summary>
    public static string? De(Mesa m, Equipamento? arma) =>
        m.MaestriaArmas && arma?.Maestria is { } x && Todas.ContainsKey(x) ? x : null;

    /// <summary>Empurra o alvo até `casas` casas para longe de quem bateu; para em parede ou em alguém. Devolve quantas andou.</summary>
    public static int Empurrar(Mesa m, Personagem de, Personagem alvo, int casas)
    {
        if (alvo.Tam > 2 || !alvo.NoTabuleiro) return 0;
        int dx = Math.Sign(alvo.X!.Value - de.X!.Value), dy = Math.Sign(alvo.Y!.Value - de.Y!.Value);
        if (dx == 0 && dy == 0) return 0;
        int andou = 0;
        for (int i = 0; i < casas; i++)
        {
            var prox = new Pos(alvo.X!.Value + dx, alvo.Y!.Value + dy);
            if (!MotorCombate.CabeAli(m, prox, alvo.Tam, alvo.Id)) break;
            alvo.X = prox.X; alvo.Y = prox.Y; andou++;
        }
        return andou;
    }
}
