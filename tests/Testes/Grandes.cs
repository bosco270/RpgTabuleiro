using RpgTabuleiro.Dominio;
using static Ajuda;

/// <summary>Criaturas grandes e descanso longo.</summary>
public static class TestesGrandes
{
    public static void Rodar()
    {
        Teste("criatura grande: ocupa 2×2, é atingida por qualquer casa e conta distância do corpo", () =>
        {
            var (m, motor) = DuploDnd();
            var orc = m.Personagem(11)!; orc.Tamanho = 2; orc.X = 2; orc.Y = 1;   // ocupa (2,1) (3,1) (2,2) (3,2)
            Verdade(new[] { new Pos(2, 1), new Pos(3, 1), new Pos(2, 2), new Pos(3, 2) }.All(c => MotorCombate.PersonagemEm(m, c) == orc), "as 4 casas são dele");
            Verdade(MotorCombate.PersonagemEm(m, new Pos(4, 2)) == null, "fora do corpo");
            Igual(1, Grade.DistanciaCorpos(new Pos(1, 2), 1, orc.Ancora, 2), "casa (1,2) fica colada no corpo");
            Igual(2, Grade.DistanciaCorpos(new Pos(0, 2), 1, orc.Ancora, 2), "casa (0,2) fica a 2");
            Igual(0 + 1, Grade.DistanciaCorpos(new Pos(4, 3), 1, orc.Ancora, 2), "a diagonal de baixo também é colada");
            motor.Iniciar(m);
            m.Combate!.Indice = m.Combate.Ordem.IndexOf(10);
            m.Personagem(10)!.X = 1; m.Personagem(10)!.Y = 2;
            motor.Atacar(m, 10, new Pos(3, 1)); // clica na casa mais longe do orc: vale, é o mesmo corpo
            Verdade(m.Log.Last(x => x.Tipo == "acao").Texto.Contains("Orc"), "atacou o orc");
        });
        Teste("criatura grande: só anda onde o corpo cabe e não atravessa corredor estreito", () =>
        {
            var (m, motor) = DuploDnd();
            var orc = m.Personagem(11)!; orc.Tamanho = 2; orc.X = 6; orc.Y = 0;
            m.Personagem(10)!.X = 0; m.Personagem(10)!.Y = 4;
            // parede em x=5, com um buraco de 1 casa em y=2
            foreach (var y in new[] { 0, 1, 3, 4 }) m.Mapa.Obstaculos.Add(new ObjetoMapa(5, y, "muro"));
            motor.Iniciar(m);
            m.Combate!.Indice = m.Combate.Ordem.IndexOf(11);
            m.Combate.Estado(11).MovimentoRestante = 20;
            try { motor.Mover(m, 11, new Pos(2, 1)); throw new Exception("passou pelo buraco de 1 casa"); } catch (RegraException) { }
            motor.Mover(m, 11, new Pos(8, 3));
            Igual(8, orc.X); Igual(3, orc.Y);
            try { motor.Mover(m, 11, new Pos(9, 3)); throw new Exception("saiu do mapa pela metade"); } catch (RegraException) { }
            // a guerreira (1 casa) passa pelo buraco
            m.Combate.Indice = m.Combate.Ordem.IndexOf(10); m.Combate.Estado(10).MovimentoRestante = 20;
            motor.Mover(m, 10, new Pos(6, 2));
            Igual(6, m.Personagem(10)!.X);
        });
        Teste("criatura grande: bola de fogo que pega duas casas dela dá dano uma vez só", () =>
        {
            var (m, motor) = DuploDnd();
            var orc = m.Personagem(11)!; orc.Tamanho = 2; orc.X = 5; orc.Y = 1; orc.Dnd.VidaMax = 200; orc.VidaAtual = 200;
            motor.Iniciar(m);
            m.Combate!.Indice = m.Combate.Ordem.IndexOf(10);
            motor.UsarSkill(m, 10, 5, new Pos(5, 2)); // raio 1 em volta de (5,2) pega (5,1) (6,1) (5,2) (6,2)
            var e = m.Log.Last(x => x.Tipo == "acao");
            Igual(1, e.Rolagens.Count(r => r.Rotulo.StartsWith("Resistência")), "uma resistência só");
        });

        Teste("D&D: descanso longo vale para todos os vivos, inimigos também; os mortos continuam mortos", () =>
        {
            var m = new Mesa(); Exemplos.Preencher(m); Exemplos.ParaDnd(m);
            var xama = m.Personagens.First(p => p.Nome == "Xamã Goblin");
            var orc = m.Personagens.First(p => p.Nome == "Orc Brutamontes");
            var gob = m.Personagens.First(p => p.Nome == "Goblin Batedor");
            var lyra = m.Personagens.First(p => p.Nome == "Lyra");
            xama.VidaAtual = 1; xama.Dnd.EspacosUsados[0] = 2;
            var investida = m.Skills.First(s => s.Nome == "Investida Brutal");
            orc.Dnd.UsosGastos[investida.Id] = 1; orc.VidaAtual = 3;
            gob.VidaAtual = 0; gob.Dnd.Morto = true;
            lyra.VidaAtual = 2;
            MotorCombate.DescansoLongo(m);
            Igual(Regras.VidaMax(xama, m), xama.VidaAtual, "xamã com vida cheia");
            Igual(0, xama.Dnd.EspacosUsados[0], "xamã com espaços de volta");
            Igual(Regras.VidaMax(orc, m), orc.VidaAtual, "orc com vida cheia");
            Igual(1, RegrasDnd.UsosLivres(orc, investida), "orc com a investida de volta");
            Igual(0, gob.VidaAtual, "goblin morto continua morto");
            Igual(Regras.VidaMax(lyra, m), lyra.VidaAtual, "heroína com vida cheia");
            var fund = m.Personagens.First(p => p.Nome == "Goblin Fundeiro"); fund.VidaAtual = 0; // zerado pelo mestre, sem marcar morto
            MotorCombate.DescansoLongo(m);
            Igual(0, fund.VidaAtual, "inimigo a 0 não volta");
            Verdade(m.Log.Last().Texto.Contains("NPCs e inimigos"), "crônica diz que valeu para os inimigos");
        });
    }
}
