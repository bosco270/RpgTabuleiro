using RpgTabuleiro.Dominio;
using static Ajuda;

/// <summary>Baú de eventos do mestre.</summary>
public static class TestesBau
{
    public static void Rodar()
    {
        Teste("baú: play para todos mostra para a mesa inteira e marca o evento", () =>
        {
            var (m, d) = MesaDoBau();
            Bau.Revelar(m, d, 50, true, null, null, 13);
            Verdade(m.Revelacoes.Single() is { Para.Count: 0, Aberta: true, Titulo: "O taverneiro mente" }, "não revelou para todos");
            Verdade(m.Log.Last(l => l.RevelacaoId != null).RevelacaoId == m.Revelacoes[0].Id, "a linha da crônica não aponta para a revelação");
            Verdade(m.Bau[0].Revelacoes.Single().Para == "todos", "não marcou o evento");
            Verdade(!m.Log.Last().Privado, "o aviso para todos não pode ser privado");
        });
        Teste("baú: play para um herói só aparece para o jogador dele", () =>
        {
            var (m, d) = MesaDoBau();
            Bau.Revelar(m, d, 50, false, new() { 11 }, null, 13);
            Verdade(m.Revelacoes.Last().Para.SequenceEqual(new[] { 2 }), "deveria ir só para o Beto");
            Verdade(m.Log.Last().Privado && m.Log.Last().Jogadores.SequenceEqual(new[] { 2 }), "o aviso deveria ser só do Beto");
            try { Bau.Revelar(m, d, 50, false, new() { 12 }, null, 13); throw new Exception("revelou para um NPC"); } catch (RegraException) { }
        });
        Teste("baú: teste secreto mostra só para quem passa e os dados ficam com o mestre", () =>
        {
            for (int seed = 1; seed <= 30; seed++)
            {
                var (m, d) = MesaDoBau(seed);
                var viram = Bau.Revelar(m, d, 50, true, null, Atributo.Sab, 15);
                var teste = m.Log.First(l => l.Texto.StartsWith("🔒 Teste secreto"));
                Verdade(teste.Privado && teste.Jogadores.Count == 0, "o teste deveria ser só do mestre");
                Verdade(teste.Rolagens.Count == 2, "deveria rolar para os dois heróis (sem o goblin)");
                var passaram = new[] { ("Lira", 1), ("Bram", 2) }.Where(x => teste.Texto.Contains($"{x.Item1}: d20") &&
                    teste.Texto.Split('\n').First(l => l.Contains(x.Item1 + ":")).Contains("✅")).ToList();
                Verdade(viram.SequenceEqual(passaram.Select(x => x.Item1)), $"seed {seed}: viram {string.Join(",", viram)}");
                if (passaram.Count == 0) Verdade(m.Revelacoes.Count == 0 && m.Bau[0].Revelacoes.Single().Para == "ninguém", "ninguém passou e mesmo assim revelou");
                else Verdade(m.Revelacoes.Single().Para.SequenceEqual(passaram.Select(x => x.Item2)), "revelou para quem não passou");
            }
        });
        Teste("baú: botões de escolha, uma resposta por jogador, aviso só para o mestre e quem escolheu", () =>
        {
            var (m, d) = MesaDoBau();
            m.Bau[0].Opcoes = new() { "Pegar a chave", "Ignorar", "Chutar a chave" };
            Bau.Revelar(m, d, 50, false, new() { 10 }, null, 13);   // só a Lira (Ana)
            var r = m.Revelacoes.Single();
            Verdade(r.Opcoes.Count == 3, "os botões não foram junto");
            var ana = m.Jogadores[0]; var beto = m.Jogadores[1];
            // uma cena nova para todos não apaga o segredo da Ana: os dois ficam abertos
            m.Bau.Add(new EventoBau { Id = 51, Titulo = "Cena" });
            Bau.Revelar(m, d, 51, true, null, null, 13);
            Verdade(m.Revelacoes.Count(x => x.Aberta) == 2, "a cena nova fechou o segredo");
            try { Bau.Responder(m, beto, r.Id, 0); throw new Exception("Beto respondeu algo que não viu"); } catch (RegraException) { }
            Bau.Responder(m, ana, r.Id, 0);
            try { Bau.Responder(m, ana, r.Id, 1); throw new Exception("respondeu duas vezes"); } catch (RegraException) { }
            var e = m.Log.Last();
            Verdade(e.Privado && e.Jogadores.SequenceEqual(new[] { 1 }) && e.Texto.Contains("Ana (Lira) escolheu: Pegar a chave"), e.Texto);
            Verdade(m.Bau[0].Revelacoes.Last().Respostas.Single() == "Ana (Lira): Pegar a chave", "o baú não guardou a resposta");
            // fechar para todos encerra a escolha, mas a revelação continua lá para reler
            m.Bau[0].Opcoes = new() { "A", "B" };
            Bau.Revelar(m, d, 50, true, null, null, 13);
            var r2 = m.Revelacoes.Last();
            Bau.Fechar(m, r2.Id);
            Verdade(!r2.Aberta && m.Revelacoes.Contains(r2), "fechar apagou em vez de encerrar");
            try { Bau.Responder(m, beto, r2.Id, 0); throw new Exception("respondeu depois de fechado"); } catch (RegraException) { }
        });
        Teste("baú: card de item raro vai para a mochila de quem clicar primeiro, ou o mestre entrega", () =>
        {
            var (m, d) = MesaDoBau();
            m.Equipamentos.Add(new Equipamento { Id = 70, Nome = "Medalhão", Tipo = TipoEquipamento.Amuleto, Raridade = "raro" });
            m.Bau[0].Opcoes = new() { "Pegar o medalhão", "Deixar" };
            m.Bau[0].ItemTipo = "equipamento"; m.Bau[0].ItemId = 70; m.Bau[0].BotaoItem = 0;
            Bau.Revelar(m, d, 50, true, null, null, 13);
            var r = m.Revelacoes.Single();
            Verdade(r.ItemId == 70 && r.BotaoItem == 0, "o item não foi junto com a revelação");
            Bau.Responder(m, m.Jogadores[1], r.Id, 0);                     // Beto (Bram) pega
            Verdade(m.Personagem(11)!.Inventario.Any(i => i.Tipo == "equipamento" && i.RefId == 70) && r.ItemCom == "Bram", "o item não caiu na mochila do Bram");
            try { Bau.Responder(m, m.Jogadores[0], r.Id, 0); throw new Exception("dois pegaram o mesmo item"); } catch (RegraException) { }
            Bau.Responder(m, m.Jogadores[0], r.Id, 1);                     // a Ana ainda pode escolher outra coisa
            Verdade(m.Personagem(10)!.Inventario.Count == 0, "a Ana levou o item sem pegar");
            try { Bau.EntregarPeloMestre(m, r.Id, 10); throw new Exception("o mestre entregou de novo"); } catch (RegraException) { }
            // sem botão: o mestre entrega
            m.Bau.Add(new EventoBau { Id = 51, Titulo = "Poção", ItemTipo = "equipamento", ItemId = 70 });
            Bau.Revelar(m, d, 51, true, null, null, 13);
            var r2 = m.Revelacoes.Last();
            Bau.EntregarPeloMestre(m, r2.Id, 10);
            Verdade(m.Personagem(10)!.Inventario.Single().RefId == 70 && m.Log.Last().Texto.Contains("Medalhão foi para a mochila de Lira"), m.Log.Last().Texto);
        });
    }
}
