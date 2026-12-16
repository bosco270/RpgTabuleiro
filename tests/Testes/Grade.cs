using RpgTabuleiro.Dominio;
using static Ajuda;

/// <summary>A grade: distância, caminho, linha de visão e áreas.</summary>
public static class TestesGrade
{
    public static void Rodar()
    {
        Console.WriteLine("\nGrade");
        Teste("distância reta", () => Igual(3, Grade.Distancia(0, 0, 3, 0)));
        Teste("1 diagonal custa 1", () => Igual(1, Grade.Distancia(0, 0, 1, 1)));
        Teste("2 diagonais custam 3 (alternada)", () => Igual(3, Grade.Distancia(0, 0, 2, 2)));
        Teste("4 diagonais custam 6", () => Igual(6, Grade.Distancia(0, 0, 4, 4)));
        Teste("caminho diagonal tem o mesmo custo da distância", () =>
            Igual(3, Grade.MenorCaminho(MapaVazio(), new(0, 0), new(2, 2), nada, nada)!.Custo));
        Teste("caminho contorna parede", () =>
        {
            var m = MapaVazio();
            for (int y = 0; y < 4; y++) m.Obstaculos.Add(new(2, y));
            var c = Grade.MenorCaminho(m, new(0, 0), new(4, 0), nada, nada)!;
            Verdade(c.Custo > 4, $"custo {c.Custo} deveria ser maior que a reta");
            Verdade(c.Passos.All(p => !m.Bloqueado(p.X, p.Y)), "passou por dentro da parede");
        });
        Teste("não corta quina de obstáculo", () =>
        {
            var m = MapaVazio();
            m.Obstaculos.Add(new(1, 0));
            var c = Grade.MenorCaminho(m, new(0, 0), new(1, 1), nada, nada)!;
            Igual(2, c.Custo, "diagonal colada na quina");
        });
        Teste("inimigo bloqueia passagem", () =>
        {
            var m = MapaVazio(5, 1);
            Igual(null, Grade.MenorCaminho(m, new(0, 0), new(4, 0), new HashSet<Pos> { new(2, 0) }, new HashSet<Pos> { new(2, 0) }));
        });
        Teste("não para em cima de ninguém", () =>
            Igual(null, Grade.MenorCaminho(MapaVazio(), new(0, 0), new(3, 3), nada, new HashSet<Pos> { new(3, 3) })));
        Teste("parede bloqueia visão", () =>
        {
            var m = MapaVazio(); m.Obstaculos.Add(new(2, 0));
            Verdade(!Grade.LinhaDeVisao(m, new(0, 0), new(4, 0)), "deveria bloquear");
            Verdade(Grade.LinhaDeVisao(m, new(0, 1), new(4, 1)), "linha de baixo deveria estar livre");
        });
        Teste("explosão raio 1 = 9 casas", () =>
            Igual(9, Grade.Area(MapaVazio(), new Skill { Formato = FormatoArea.Raio, TamanhoArea = 1 }, new(0, 0), new(5, 5)).Count));
        Teste("explosão não atravessa parede", () =>
        {
            var m = MapaVazio(); m.Obstaculos.Add(new(5, 4));
            var area = Grade.Area(m, new Skill { Formato = FormatoArea.Raio, TamanhoArea = 2 }, new(0, 0), new(5, 5));
            Verdade(!area.Contains(new(5, 3)), "casa atrás da parede não deveria ser atingida");
        });
        Teste("linha tem o comprimento do alcance", () =>
        {
            var area = Grade.Area(MapaVazio(20, 5), new Skill { Formato = FormatoArea.Linha, Alcance = 6 }, new(0, 2), new(1, 2));
            Igual(6, area.Count); Igual(new Pos(6, 2), area.Last());
        });
        Teste("linha para na parede", () =>
        {
            var m = MapaVazio(20, 5); m.Obstaculos.Add(new(4, 2));
            Igual(3, Grade.Area(m, new Skill { Formato = FormatoArea.Linha, Alcance = 6 }, new(0, 2), new(1, 2)).Count);
        });
        Teste("linha mirada torta vira diagonal reta", () =>
        {
            // mirou em (3,1): mais perto da diagonal do que do reto? não: arredonda para a direção mais próxima
            var area = Grade.Area(MapaVazio(), new Skill { Formato = FormatoArea.Linha, Alcance = 4 }, new(0, 0), new(5, 4));
            Verdade(area.All(c => c.X == c.Y), "a linha entortou: " + string.Join(" ", area));
            Igual(new Pos(3, 3), area.Last(), "diagonal com alcance 4 (diagonal alternada)");
        });
        Teste("linha mirada quase reta fica reta", () =>
        {
            var area = Grade.Area(MapaVazio(), new Skill { Formato = FormatoArea.Linha, Alcance = 5 }, new(0, 5), new(6, 3));
            Verdade(area.All(c => c.Y == 5), "deveria seguir reto para a direita");
            Igual(5, area.Count);
        });
        Teste("cerca e buraco bloqueiam passo, não visão", () =>
        {
            var m = MapaVazio(); m.Obstaculos.Add(new(2, 0, "cerca")); m.Obstaculos.Add(new(2, 1, "buraco"));
            Verdade(m.Bloqueado(2, 0) && m.Bloqueado(2, 1), "deveria bloquear passo");
            Verdade(Grade.LinhaDeVisao(m, new(0, 0), new(4, 0)) && Grade.LinhaDeVisao(m, new(0, 1), new(4, 1)), "deveria dar para ver");
        });
        Teste("arbusto deixa passar mas esconde", () =>
        {
            var m = MapaVazio(); m.Obstaculos.Add(new(2, 0, "arbusto"));
            Verdade(!m.Bloqueado(2, 0), "deveria dar para entrar");
            Verdade(!Grade.LinhaDeVisao(m, new(0, 0), new(4, 0)), "deveria esconder");
        });
        Teste("hitbox desenhada gira para onde a mira aponta", () =>
        {
            // um "L": 2 casas para a frente e 1 para o lado direito na ponta
            var s = new Skill { Formato = FormatoArea.Livre, Hitbox = new() { new(0, -1), new(0, -2), new(1, -2) } };
            var o = new Pos(5, 5);
            var cima = Grade.Area(MapaVazio(), s, o, new(5, 1));
            Verdade(cima.Contains(new(5, 4)) && cima.Contains(new(5, 3)) && cima.Contains(new(6, 3)), "cima: " + string.Join(" ", cima));
            var direita = Grade.Area(MapaVazio(), s, o, new(9, 6));
            Verdade(direita.Contains(new(6, 5)) && direita.Contains(new(7, 5)) && direita.Contains(new(7, 6)), "direita: " + string.Join(" ", direita));
            var baixo = Grade.Area(MapaVazio(), s, o, new(5, 9));
            Verdade(baixo.Contains(new(5, 6)) && baixo.Contains(new(5, 7)) && baixo.Contains(new(4, 7)), "baixo: " + string.Join(" ", baixo));
            var esquerda = Grade.Area(MapaVazio(), s, o, new(1, 5));
            Verdade(esquerda.Contains(new(4, 5)) && esquerda.Contains(new(3, 5)) && esquerda.Contains(new(3, 4)), "esquerda: " + string.Join(" ", esquerda));
        });
        Teste("hitbox não atravessa pedra", () =>
        {
            var m = MapaVazio(); m.Obstaculos.Add(new(5, 4));
            var s = new Skill { Formato = FormatoArea.Livre, Hitbox = new() { new(0, -1), new(0, -2) } };
            var a = Grade.Area(m, s, new(5, 5), new(5, 1));
            Igual(0, a.Count, "atrás da pedra não pega:");
        });
        Teste("cone só pra frente", () =>
        {
            var area = Grade.Area(MapaVazio(), new Skill { Formato = FormatoArea.Cone, TamanhoArea = 3 }, new(5, 5), new(6, 5));
            Verdade(area.Count >= 6, $"cone pequeno demais ({area.Count})");
            Verdade(area.All(c => c.X > 5), "cone atingiu atrás ou do lado");
        });
        Teste("mira fora de alcance é recusada", () =>
            Verdade(Grade.ValidarMira(MapaVazio(), new Skill { Formato = FormatoArea.Alvo, Alcance = 2 }, new(0, 0), new(5, 0)) != null, "aceitou"));
    }
}
