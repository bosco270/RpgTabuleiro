using RpgTabuleiro.Dominio;
using static Ajuda;

/// <summary>Condições, superfícies, XP, poção e o que cada um vê.</summary>
public static class TestesEfeitos
{
    public static void Rodar()
    {
        Console.WriteLine("\nCondições, superfícies, XP e itens");
        Teste("veneno tira vida no começo do turno", () =>
        {
            var (m, motor) = Arena();
            var v = m.Personagem(11)!; int antes = v.VidaAtual;
            motor.AplicarCondicao(m, v, "envenenado");
            motor.Passar(m, 10);              // vez do vilão: veneno age
            Verdade(v.VidaAtual < antes, "não perdeu vida");
            Verdade(m.Log.Any(l => l.Tipo == "efeito" && l.Texto.Contains("Envenenado")), "faltou o log do veneno");
        });
        Teste("atordoado perde a vez", () =>
        {
            var (m, motor) = Arena();
            motor.AplicarCondicao(m, m.Personagem(11)!, "atordoado");
            motor.Passar(m, 10);
            Igual(12, m.Combate!.AtualId, "deveria ter pulado o Vilão:");
        });
        Teste("fogo em cima de óleo explode", () =>
        {
            var (m, motor) = Arena();
            m.Mapa.Superficies.Add(new Superficie { X = 5, Y = 2, Tipo = "oleo" });
            int antes = m.Personagem(11)!.VidaAtual;
            motor.EfeitosDeArea(m, "fogo", "", "", new() { new(5, 2) }, new());
            Igual("fogo", m.Mapa.SuperficieEm(5, 2)!.Tipo);
            Verdade(m.Personagem(11)!.VidaAtual < antes, "a explosão não machucou");
        });
        Teste("gelo em cima de água congela quem está nela", () =>
        {
            var (m, motor) = Arena();
            m.Mapa.Superficies.Add(new Superficie { X = 5, Y = 2, Tipo = "agua" });
            motor.EfeitosDeArea(m, "gelo", "", "", new() { new(5, 2) }, new());
            Igual("gelo", m.Mapa.SuperficieEm(5, 2)!.Tipo);
            Verdade(m.Combate!.Estado(11).Condicoes.Any(c => c.Tipo == "congelado"), "não congelou");
        });
        Teste("fogo queima arbusto e gelo congela o lago", () =>
        {
            var (m, motor) = Arena();
            m.Mapa.Obstaculos.Add(new(6, 0, "arbusto")); m.Mapa.Obstaculos.Add(new(7, 0, "agua"));
            motor.EfeitosDeArea(m, "fogo", "", "", new() { new(6, 0) }, new());
            motor.EfeitosDeArea(m, "gelo", "", "", new() { new(7, 0) }, new());
            Verdade(m.Mapa.ObjetoEm(6, 0) == null && m.Mapa.SuperficieEm(6, 0)?.Tipo == "fogo", "arbusto não queimou");
            Verdade(m.Mapa.ObjetoEm(7, 0) == null && !m.Mapa.Bloqueado(7, 0) && m.Mapa.SuperficieEm(7, 0)?.Tipo == "gelo", "lago não congelou");
        });
        Teste("mesa antiga com obstáculo {x,y} vira pedra", () =>
        {
            var mapa = System.Text.Json.JsonSerializer.Deserialize<Mapa>("{\"obstaculos\":[{\"x\":1,\"y\":2}]}", RpgTabuleiro.Infra.MesaStore.Json)!;
            Igual("pedra", mapa.Obstaculos[0].Tipo); Verdade(mapa.Bloqueado(1, 2), "não bloqueou");
        });
        Teste("skill escolhe quantas rodadas a superfície fica", () =>
        {
            var (m, motor) = Arena();
            motor.EfeitosDeArea(m, "", "", "oleo", new() { new(4, 0) }, new(), 2);
            Igual(2, m.Mapa.SuperficieEm(4, 0)!.Rodadas, "óleo com duração:");
            motor.EfeitosDeArea(m, "", "", "oleo", new() { new(4, 1) }, new());
            Igual(-1, m.Mapa.SuperficieEm(4, 1)!.Rodadas, "sem duração fica o padrão:");
        });
        Teste("fogo no chão se apaga depois de algumas rodadas", () =>
        {
            var (m, motor) = Arena();
            m.Mapa.Superficies.Add(new Superficie { X = 3, Y = 0, Tipo = "fogo", Rodadas = 2 });
            for (int i = 0; i < 9 && m.Mapa.Superficies.Count > 0; i++) motor.Passar(m, m.Combate!.AtualId!.Value);
            Igual(0, m.Mapa.Superficies.Count, "o fogo continua:");
        });
        Teste("XP suficiente sobe de nível", () =>
        {
            var (m, motor) = Arena();
            var h = m.Personagem(10)!;
            motor.DarXp(m, h, 150);
            Igual(2, h.Level); Igual(50, h.Xp);
        });
        Teste("derrotar NPC dá XP para os heróis (mais pelo nível dele)", () =>
        {
            var (m, motor) = Arena();
            m.Personagem(11)!.VidaAtual = 1;
            m.Personagem(11)!.X = 1;
            Acertar(m, motor, 10, new(1, 2));
            Verdade(m.Personagem(10)!.Xp > 0 || m.Personagem(10)!.Level > 1, "não ganhou XP");
            Verdade(Regras.XpDe(new Personagem { Npc = true, Level = 4 }) > Regras.XpDe(new Personagem { Npc = true, Level = 1 }), "nível maior vale mais");
        });
        Teste("poção cura e some da mochila", () =>
        {
            var (m, motor) = Arena();
            m.Consumiveis.Add(new Consumivel { Id = 50, Nome = "Poção", Efeito = "Cura", Quantidade = 2, Faces = 6 });
            var h = m.Personagem(10)!;
            h.Inventario.Add(new ItemInventario { Id = 60, Tipo = "consumivel", RefId = 50, Quantidade = 1 });
            h.VidaAtual = 5;
            motor.UsarItem(m, 10, 60, null);
            Verdade(h.VidaAtual > 5, "não curou");
            Igual(0, h.Inventario.Count, "o item continua na mochila:");
        });
        Teste("jogador não vê rolagem secreta, segredo da wiki nem NPC na névoa", () =>
        {
            var (m, _) = Arena();
            m.Log.Add(new EntradaLog { Id = 999, Texto = "rolagem-secreta-xyz", Privado = true });
            m.Wiki.Add(new Verbete { Id = 998, Nome = "X", Segredo = "o vilão é o padre", Visivel = true });
            m.Wiki.Add(new Verbete { Id = 997, Nome = "Escondido", Visivel = false });
            m.Mapa.Nevoa = true; m.Mapa.Reveladas.Add(new Pos(0, 2));
            m.Mapa.NevoaDensidade = "forte"; // 4 casas
            var opts = new System.Text.Json.JsonSerializerOptions(RpgTabuleiro.Infra.MesaStore.Json) { Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
            var json = System.Text.Json.JsonSerializer.Serialize(RpgTabuleiro.Infra.Visao.Para(m, false, 1), opts);
            Verdade(!json.Contains("rolagem-secreta-xyz") && !json.Contains("o vilão é o padre") && !json.Contains("Escondido"), "vazou segredo");
            Verdade(!json.Contains("\"Vilão\""), "NPC na névoa apareceu");
            var mestre = System.Text.Json.JsonSerializer.Serialize(RpgTabuleiro.Infra.Visao.Para(m, true, null), opts);
            Verdade(mestre.Contains("o vilão é o padre") && mestre.Contains("\"Vilão\""), "o mestre deveria ver tudo");
        });
    }
}
