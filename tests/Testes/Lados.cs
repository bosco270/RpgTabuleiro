using RpgTabuleiro.Dominio;
using static Ajuda;

/// <summary>D&D: lados do combate.</summary>
public static class TestesLados
{
    public static void Rodar()
    {
        Console.WriteLine("\nSistema D&D");
        Teste("lados: NPC no lado dos heróis é aliado; lados diferentes brigam entre si", () =>
        {
            var (m, motor) = DuploDnd();
            m.Lados.Add(new Lado { Id = "lc", Nome = "Corvos" });
            var heroi = m.Personagem(10)!; var orc = m.Personagem(11)!;
            var guarda = new Personagem { Id = 12, Nome = "Guarda", Npc = true, Lado = "herois", X = 0, Y = 0, Dnd = new FichaDnd { VidaMax = 10 } };
            var corvo = new Personagem { Id = 13, Nome = "Corvo", Npc = true, Lado = "lc", X = 5, Y = 0, Dnd = new FichaDnd { VidaMax = 10 } };
            m.Personagens.Add(guarda); m.Personagens.Add(corvo);
            Verdade(Regras.Aliados(heroi, guarda), "guarda deveria ser aliado do herói");
            Verdade(!Regras.Aliados(guarda, orc) && !Regras.Aliados(corvo, orc) && !Regras.Aliados(corvo, heroi), "lados diferentes deveriam ser inimigos");
            Igual(Lados.Inimigos, Lados.De(orc), "NPC sem lado:");
            Igual(null, Lados.Validar(m, orc, "inimigos"), "lado padrão deveria virar null:");
            Igual(null, Lados.Validar(m, orc, "nao-existe"), "lado que não existe:");
            Igual("herois", Lados.Validar(m, orc, "herois"), "NPC pode ir para os heróis:");
        });
        Teste("lados: o combate acaba quando só o lado dos heróis fica de pé (ou quando ele cai inteiro)", () =>
        {
            var (m, motor) = DuploDnd();
            m.Lados.Add(new Lado { Id = "lc", Nome = "Corvos" });
            m.Personagens.Add(new Personagem { Id = 12, Nome = "Guarda", Npc = true, Lado = "herois", X = 0, Y = 0, Dnd = new FichaDnd { VidaMax = 10 }, VidaAtual = 10 });
            m.Personagens.Add(new Personagem { Id = 13, Nome = "Corvo", Npc = true, Lado = "lc", X = 5, Y = 0, Dnd = new FichaDnd { VidaMax = 10 }, VidaAtual = 10 });
            motor.Iniciar(m);
            m.Personagem(11)!.VidaAtual = 0; motor.VerificarVitoria(m);
            Verdade(m.Combate!.Ativo, "acabou com os Corvos ainda de pé");
            m.Personagem(10)!.VidaAtual = 0; motor.VerificarVitoria(m);
            Verdade(m.Combate!.Ativo, "acabou com o guarda (lado dos heróis) ainda de pé");
            m.Personagem(13)!.VidaAtual = 0; motor.VerificarVitoria(m);
            Verdade(!m.Combate!.Ativo && m.Log.Any(l => l.Tipo == "vitoria"), "deveria ser vitória: só o lado dos heróis ficou");
        });
        Teste("lados: NPC aliado ajuda os heróis a enxergar na névoa", () =>
        {
            var (m, _) = DuploDnd();
            m.Mapa = MapaVazio(30, 5); m.Mapa.Nevoa = true; m.Mapa.NevoaDensidade = "forte";
            m.Personagem(10)!.X = 0; m.Personagem(11)!.X = 28;
            Verdade(!NevoaGuerra.Visiveis(m).Contains(new Pos(28, 2)), "o herói não deveria ver tão longe");
            m.Personagens.Add(new Personagem { Id = 12, Nome = "Batedor", Npc = true, Lado = "herois", X = 26, Y = 2, VidaAtual = 5, Dnd = new FichaDnd { VidaMax = 5 } });
            Verdade(NevoaGuerra.Visiveis(m).Contains(new Pos(28, 2)), "o batedor aliado deveria enxergar o orc");
        });
    }
}
