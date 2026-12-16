using RpgTabuleiro.Dominio;
using static Ajuda;

/// <summary>D&D: acerto, dano, magias, morte, reação e movimento.</summary>
public static class TestesDnd
{
    public static void Rodar()
    {
        Teste("modificador e proficiência do D&D", () =>
        {
            Igual(0, RegrasDnd.Mod(10)); Igual(0, RegrasDnd.Mod(11)); Igual(-1, RegrasDnd.Mod(9)); Igual(-1, RegrasDnd.Mod(8)); Igual(3, RegrasDnd.Mod(16)); Igual(-5, RegrasDnd.Mod(1));
            Igual(2, RegrasDnd.Proficiencia(1)); Igual(2, RegrasDnd.Proficiencia(4)); Igual(3, RegrasDnd.Proficiencia(5)); Igual(6, RegrasDnd.Proficiencia(20));
        });
        Teste("D&D: vida e deslocamento vêm da ficha D&D", () =>
        {
            var (m, _) = DuploDnd();
            Igual(20, Regras.VidaMax(m.Personagem(10)!, m)); Igual(6, Regras.Movimento(m.Personagem(10)!, m));
        });
        Teste("D&D: iniciativa com d20 e turno com ação, bônus e reação", () =>
        {
            var (m, motor) = DuploDnd(); motor.Iniciar(m);
            Verdade(m.Log.Any(e => e.Rolagens.Any(r => r.Faces == 20 && r.Rotulo.StartsWith("Iniciativa"))), "iniciativa em d20");
            var est = m.Combate!.Estado(m.Combate.AtualId!.Value);
            Verdade(!est.AcaoUsada && !est.BonusUsada && !est.ReacaoUsada, "começa com tudo livre");
        });
        Teste("D&D: o ataque gasta a ação e o segundo é recusado", () =>
        {
            var (m, motor) = DuploDnd(); motor.Iniciar(m);
            int at = m.Combate!.AtualId!.Value; var alvo = at == 10 ? new Pos(1, 2) : new Pos(0, 2);
            motor.Atacar(m, at, alvo);
            Verdade(m.Combate.Estado(at).AcaoUsada, "ação gasta");
            try { motor.Atacar(m, at, alvo); throw new Exception("deixou atacar duas vezes"); } catch (RegraException) { }
        });
        Teste("D&D: errar não dá dano; acertar dá dano da arma + modificador", () =>
        {
            int erros = 0, acertos = 0;
            for (int seed = 1; seed <= 40; seed++)
            {
                var (m, motor) = DuploDnd(seed); motor.Iniciar(m);
                if (m.Combate!.AtualId != 10) continue;
                var orc = m.Personagem(11)!; int antes = orc.VidaAtual;
                motor.Atacar(m, 10, new Pos(1, 2));
                var e = m.Log.Last(x => x.Tipo == "acao");
                var d20 = e.Rolagens.First(r => r.Faces == 20);
                bool acertou = d20.Naturais[0] != 1 && (d20.Naturais[0] == 20 || d20.Total >= 13);
                if (acertou) { acertos++; Verdade(antes - orc.VidaAtual >= 1 + 3, "dano mínimo 1d8+3"); }
                else { erros++; Igual(antes, orc.VidaAtual, "errou e tirou vida"); Verdade(e.Animacao!.Errou.Contains(11), "animação sabe que errou"); }
            }
            Verdade(acertos > 0 && erros > 0, $"precisava ver acertos e erros ({acertos}/{erros})");
        });
        Teste("D&D: bola de fogo gasta espaço de nível 3 e cada alvo rola resistência", () =>
        {
            var (m, motor) = DuploDnd(); motor.Iniciar(m);
            var g = m.Personagem(10)!; var orc = m.Personagem(11)!;
            orc.X = 5; orc.Y = 2;
            m.Combate!.Indice = m.Combate.Ordem.IndexOf(10);
            motor.UsarSkill(m, 10, 5, new Pos(5, 2));
            Igual(1, g.Dnd.EspacosUsados[2]);
            var e = m.Log.Last(x => x.Tipo == "acao");
            Verdade(e.Rolagens.Any(r => r.Rotulo.StartsWith("Resistência · Orc")), "orc rolou resistência");
            try { m.Combate.Estado(10).AcaoUsada = false; motor.UsarSkill(m, 10, 5, new Pos(5, 2)); throw new Exception("usou sem espaço"); } catch (RegraException) { }
        });
        Teste("D&D: herói a 0 não morre; testes contra a morte e cura levanta", () =>
        {
            var (m, motor) = DuploDnd(); motor.Iniciar(m);
            var g = m.Personagem(10)!;
            m.Personagens.Add(new Personagem { Id = 12, Nome = "Clériga", X = 0, Y = 3, SkillIds = new() { 6 }, Dnd = new FichaDnd { VidaMax = 12, Sab = 14, Espacos = new() { 2, 0, 0, 0, 0, 0, 0, 0, 0 } } });
            m.Personagem(12)!.VidaAtual = 12; m.Combate!.Ordem.Add(12);
            g.VidaAtual = 0;
            Verdade(RegrasDnd.Caido(g, m), "caído");
            Verdade(!g.Dnd.Morto, "não morreu");
            m.Combate.Indice = m.Combate.Ordem.IndexOf(12);
            motor.UsarSkill(m, 12, 6, new Pos(0, 2));
            Verdade(g.Vivo, "levantou com a cura");
        });
        Teste("D&D: três falhas no teste contra a morte matam", () =>
        {
            for (int seed = 1; seed < 60; seed++)
            {
                var (m, motor) = DuploDnd(seed); motor.Iniciar(m);
                var g = m.Personagem(10)!; g.VidaAtual = 0;
                if (m.Combate!.AtualId == 10) continue; // caiu no próprio turno: outro teste
                for (int i = 0; i < 12 && m.Combate!.Ativo && !g.Dnd.Morto && !g.Dnd.Estabilizado && !g.Vivo; i++)
                {
                    var at = m.Combate.AtualId; if (at == null) break;
                    motor.Passar(m, at.Value);
                }
                if (g.Dnd.Morto) { Verdade(g.Dnd.Falhas >= 3, "morreu com 3 falhas"); return; }
            }
            throw new Exception("nenhuma semente chegou a 3 falhas");
        });
        Teste("D&D: sair do lado de um inimigo provoca ataque de oportunidade (reação)", () =>
        {
            var (m, motor) = DuploDnd(); motor.Iniciar(m);
            m.Combate!.Indice = m.Combate.Ordem.IndexOf(10);
            m.Combate.Estado(10).MovimentoRestante = 6;
            motor.Mover(m, 10, new Pos(0, 0));
            Verdade(m.Combate.Estado(11).ReacaoUsada, "orc gastou a reação");
            Verdade(m.Log.Any(e => e.Texto.Contains("Ataque de oportunidade")), "crônica");
        });
        Teste("D&D: movimento não passa do deslocamento; disparada dá mais", () =>
        {
            var (m, motor) = DuploDnd(); motor.Iniciar(m);
            m.Personagem(11)!.X = 9; m.Personagem(11)!.Y = 0;
            m.Combate!.Indice = m.Combate.Ordem.IndexOf(10);
            m.Combate.Estado(10).MovimentoRestante = 6;
            try { motor.Mover(m, 10, new Pos(8, 2)); throw new Exception("andou 8"); } catch (RegraException) { }
            motor.Disparada(m, 10);
            motor.Mover(m, 10, new Pos(8, 2));
            Igual(8, m.Personagem(10)!.X);
        });
        Teste("lama é terreno difícil: cada casa custa o dobro (também no corpo grande)", () =>
        {
            var mapa = MapaVazio(10, 5);
            var vazio = new HashSet<Pos>();
            Igual(4, Grade.MenorCaminho(mapa, new Pos(0, 0), new Pos(4, 0), vazio, vazio)!.Custo);
            for (int x = 1; x <= 4; x++) for (int y = 0; y < 5; y++) mapa.Superficies.Add(new Superficie { X = x, Y = y, Tipo = "lama" });
            Igual(8, Grade.MenorCaminho(mapa, new Pos(0, 0), new Pos(4, 0), vazio, vazio)!.Custo);
            Verdade(!Grade.Alcancaveis(mapa, new Pos(0, 0), vazio, vazio, 6).ContainsKey(new Pos(4, 0)), "alcance não caiu com a lama");
            Igual(8, Grade.MenorCaminho(mapa, new Pos(0, 0), new Pos(4, 0), vazio, vazio, 2)!.Custo);
        });
        Teste("superfície pega quem só atravessa (uma vez por movimento) e a lama não dá condição", () =>
        {
            var (m, motor) = DuploDnd(); motor.Iniciar(m);
            m.Personagem(11)!.X = 9; m.Personagem(11)!.Y = 0;
            m.Combate!.Indice = m.Combate.Ordem.IndexOf(10);
            m.Combate.Estado(10).MovimentoRestante = 6;
            m.Mapa.Superficies.Add(new Superficie { X = 2, Y = 2, Tipo = "oleo" });
            m.Mapa.Superficies.Add(new Superficie { X = 3, Y = 2, Tipo = "oleo" });
            motor.Mover(m, 10, new Pos(5, 2));
            Verdade(m.Combate.Estado(10).Condicoes.Any(c => c.Tipo == "lento"), "atravessou o óleo e não ficou lento");
            Igual(1, m.Log.Last().Texto.Split("Pisou em").Length - 1, "avisou mais de uma vez:");
            var (m2, motor2) = DuploDnd(); motor2.Iniciar(m2);
            m2.Personagem(11)!.X = 9; m2.Personagem(11)!.Y = 0;
            m2.Combate!.Indice = m2.Combate.Ordem.IndexOf(10);
            m2.Combate.Estado(10).MovimentoRestante = 6;
            m2.Mapa.Superficies.Add(new Superficie { X = 1, Y = 2, Tipo = "lama" });
            m2.Mapa.Superficies.Add(new Superficie { X = 2, Y = 2, Tipo = "lama" });
            m2.Mapa.Superficies.Add(new Superficie { X = 1, Y = 1, Tipo = "lama" });
            m2.Mapa.Superficies.Add(new Superficie { X = 1, Y = 3, Tipo = "lama" });
            motor2.Mover(m2, 10, new Pos(3, 2));
            Verdade(!m2.Combate.Estado(10).Condicoes.Any(), "lama deu condição");
            Igual(1, m2.Combate.Estado(10).MovimentoRestante, "lama não cobrou o dobro:");
            Verdade(m2.Log.Last().Texto.Contains("Terreno difícil"), "crônica não avisou");
        });
    }
}
