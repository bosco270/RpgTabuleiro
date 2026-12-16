using RpgTabuleiro.Dominio;
using static Ajuda;

/// <summary>Espaço por conta.</summary>
public static class TestesEspaco
{
    public static void Rodar()
    {
        Console.WriteLine("\nEspaço por conta");
        Teste("espaço: cabe até a cota exata; um byte a mais não cabe", () =>
        {
            long mb = 1024 * 1024;
            Igual<string?>(null, RpgTabuleiro.Infra.Espaco.Falta(50 * mb, 10 * mb, 60, true));
            Verdade(RpgTabuleiro.Infra.Espaco.Falta(50 * mb, 10 * mb + 1, 60, true) != null, "passou da cota e deixou");
        });
        Teste("espaço: o mestre ouve o que fazer; o jogador, que avise o mestre", () =>
        {
            long mb = 1024 * 1024;
            var mestre = RpgTabuleiro.Infra.Espaco.Falta(59 * mb, 2 * mb, 60, true)!;
            Verdade(mestre.Contains("de 60 MB") && mestre.Contains("limpe as imagens sem uso"), mestre);
            Verdade(RpgTabuleiro.Infra.Espaco.Falta(59 * mb, 2 * mb, 60, false)!.Contains("vise o mestre"), "jogador sem aviso");
        });
        Teste("espaço: imagem que não cabe não diz que o espaço acabou", () =>
        {
            long mb = 1024 * 1024;
            var naoCabe = RpgTabuleiro.Infra.Espaco.Falta(53 * mb, 14 * mb, 60, true)!;
            Verdade(naoCabe.Contains("não cabe") && !naoCabe.Contains("acabou"), naoCabe);
            var cheio = RpgTabuleiro.Infra.Espaco.Falta(60 * mb, 1, 60, true)!;
            Verdade(cheio.Contains("acabou"), cheio);
            Verdade(RpgTabuleiro.Infra.Espaco.Falta(53 * mb, 14 * mb, 60, false)!.Contains("avise o mestre"), "jogador: não cabe");
        });
        Teste("espaço: os planos são 60 (grátis), 250 e 512 MB", () =>
        {
            Verdade(RpgTabuleiro.Infra.Espaco.PlanosMb.SequenceEqual(new[] { 60, 250, 512 }), "planos mudaram");
            Igual(60, new RpgTabuleiro.Infra.Conta().CotaMb, "conta nova");
        });
        Teste("espaço: imagem sem uso é a que nenhuma parte da mesa cita", () =>
        {
            var urls = new[] { "/uploads/ab12/fundo1.png", "/uploads/ab12/fundo2.png", "/uploads/ab12/bonecos/3-x.png" };
            var refs = "{\"mapa\":{\"imagemFundo\":\"/uploads/ab12/fundo2.png\"},\"p\":[{\"imagem\":\"/uploads/ab12/bonecos/3-x.png\"}]}";
            var livres = RpgTabuleiro.Infra.Espaco.SemUso(urls, refs);
            Verdade(livres.SequenceEqual(new[] { "/uploads/ab12/fundo1.png" }), string.Join(",", livres));
        });
        Teste("espaço: MB com vírgula e uma casa abaixo de 10", () =>
        {
            Igual("1,5", RpgTabuleiro.Infra.Espaco.Mb(1536 * 1024));
            Igual("58", RpgTabuleiro.Infra.Espaco.Mb(58 * 1024 * 1024));
        });
    }
}
