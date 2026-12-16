using RpgTabuleiro.Dominio;
using static Ajuda;

/// <summary>Combate: turnos, ataque, vitória.</summary>
public static class TestesCombate
{
    public static void Rodar()
    {
        Console.WriteLine("\nCombate");
        Teste("não age fora da vez", () =>
        {
            var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
            try { motor.Passar(m, 11); throw new Exception("deixou"); } catch (RegraException) { }
        });
        Teste("passar turno avança e vira a rodada", () =>
        {
            var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
            int rodada = m.Combate!.Rodada;
            motor.Passar(m, 10); Igual(11, m.Combate.AtualId);
            motor.Passar(m, 11); Igual(10, m.Combate.AtualId); Igual(rodada + 1, m.Combate.Rodada);
        });
        Teste("vitória quando o último inimigo cai", () =>
        {
            var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
            m.Personagem(11)!.VidaAtual = 1;
            Acertar(m, motor, 10, new(1, 1));
            Verdade(!m.Combate!.Ativo, "combate deveria ter acabado");
            Verdade(m.Log.Any(l => l.Tipo == "vitoria"), "faltou o log de vitória");
        });
        Teste("explosão atinge vários e o log mostra cada um", () =>
        {
            var m = new Mesa { Mapa = MapaVazio(8, 5), Sistema = Sistemas.Dnd, ProximoId = 100 };
            m.Skills.Add(new Skill { Id = 1, Nome = "Bola", Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Dano, Formato = FormatoArea.Raio, TamanhoArea = 1, Alcance = 5,
                Quantidade = 2, Faces = 6, Atributo = Atributo.Int, Afeta = AlvoPermitido.Todos, Teste = "resistencia", Resistencia = Atributo.Des });
            m.Personagens.Add(new Personagem { Id = 10, Nome = "Maga", X = 0, Y = 2, SkillIds = new() { 1 }, Dnd = new FichaDnd { Int = 16, VidaMax = 10 } });
            m.Personagens.Add(new Personagem { Id = 11, Nome = "Gob A", Npc = true, X = 4, Y = 2, Dnd = new FichaDnd { VidaMax = 30 } });
            m.Personagens.Add(new Personagem { Id = 12, Nome = "Gob B", Npc = true, X = 5, Y = 3, Dnd = new FichaDnd { VidaMax = 30 } });
            m.Personagens.Add(new Personagem { Id = 13, Nome = "Longe", Npc = true, X = 7, Y = 0, Dnd = new FichaDnd { VidaMax = 30 } });
            foreach (var p in m.Personagens) p.VidaAtual = Regras.VidaMax(p, m);
            var motor = new MotorCombate(new Dados(new Random(3)));
            motor.Iniciar(m); Ordem(m, motor, 10, 11, 12, 13);
            motor.UsarSkill(m, 10, 1, new(4, 2));
            var t = m.Log.Last(l => l.Tipo == "acao").Texto;
            if (Environment.GetEnvironmentVariable("MOSTRAR") == "1") Console.WriteLine(t);
            Verdade(t.Contains("Gob A") && t.Contains("Gob B") && !t.Contains("Longe"), t);
            Verdade(m.Personagem(13)!.VidaAtual == Regras.VidaMax(m.Personagem(13)!, m), "atingiu quem estava fora da área");
        });
    }
}
