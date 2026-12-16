using RpgTabuleiro.Dominio;
using static Ajuda;

/// <summary>Dados: rolagem e sorte suave.</summary>
public static class TestesDados
{
    public static void Rodar()
    {
        Console.WriteLine("\nDados");
        Teste("rolagem nunca fica abaixo do piso", () =>
        {
            var d = new Dados(new Random(1));
            for (int i = 0; i < 2000; i++)
            {
                var r = d.Rolar(3, 6, 0, piso: 3);
                Verdade(r.Finais.All(f => f >= 3 && f <= 6), "valor fora do intervalo");
                Verdade(r.Naturais.All(n => n >= 1 && n <= 6), "dado natural fora do intervalo");
            }
        });
        Teste("crítico = todos os dados no máximo", () =>
        {
            var r = new Rolagem { Faces = 4, Naturais = new() { 4, 4 }, Finais = new() { 4, 4 } };
            Verdade(r.Critico, "não marcou crítico");
            r.Naturais[1] = 3; Verdade(!r.Critico, "marcou crítico errado");
        });
        Teste("ler expressão de dado", () =>
        {
            Igual((2, 6, 3), Dados.Interpretar("2d6+3")!.Value);
            Igual((1, 20, 0), Dados.Interpretar("d20")!.Value);
            Igual((3, 4, -1), Dados.Interpretar(" 3d4 - 1 ")!.Value);
            Igual(null, Dados.Interpretar("banana"));
        });
    }
}
