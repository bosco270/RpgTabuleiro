using RpgTabuleiro.Dominio;
using static Ajuda;

/// <summary>Névoa, invocação, saque, resumo, livros, mapas salvos e animação.</summary>
public static class TestesMesa
{
    public static void Rodar()
    {
        Teste("névoa de guerra: alcance pela densidade, o grupo divide a vista, a parede tapa e a névoa volta", () =>
        {
            var m = new Mesa { Mapa = new Mapa { Largura = 30, Altura = 5, Nevoa = true, NevoaDensidade = "forte" } };
            m.Personagens.Add(new Personagem { Id = 1, Nome = "Bram", X = 0, Y = 2, VidaAtual = 10 });
            m.Personagens.Add(new Personagem { Id = 4, Nome = "Lyra", X = 20, Y = 2, VidaAtual = 10 });
            m.Personagens.Add(new Personagem { Id = 2, Nome = "Lobo", Npc = true, X = 6, Y = 2, VidaAtual = 5 });
            m.Personagens.Add(new Personagem { Id = 3, Nome = "Ogro", Npc = true, X = 24, Y = 2, VidaAtual = 5 });
            var v = NevoaGuerra.Visiveis(m);
            Verdade(v.Contains(new Pos(4, 2)) && !v.Contains(new Pos(5, 2)), "forte deveria ver 4 casas");
            Verdade(v.Contains(new Pos(24, 2)), "a vista da Lyra não foi dividida com o grupo");
            m.Mapa.NevoaDensidade = "media";
            Verdade(NevoaGuerra.Visiveis(m).Contains(new Pos(6, 2)) && !NevoaGuerra.Visiveis(m).Contains(new Pos(7, 2)), "média deveria ver 6");
            m.Mapa.NevoaDensidade = "fraca";
            Verdade(NevoaGuerra.Visiveis(m).Contains(new Pos(8, 2)) && !NevoaGuerra.Visiveis(m).Contains(new Pos(9, 2)), "fraca deveria ver 8");
            m.Mapa.NevoaDensidade = "densa"; // nome antigo
            Verdade(NevoaGuerra.Alcance(m.Mapa.NevoaDensidade) == 4, "o nome antigo não virou forte");
            // parede entre o Bram e o lobo
            m.Mapa.NevoaDensidade = "media";
            m.Mapa.Obstaculos.Add(new ObjetoMapa(2, 2, "muro"));
            v = NevoaGuerra.Visiveis(m);
            Verdade(v.Contains(new Pos(2, 2)) && !v.Contains(new Pos(3, 2)), "a parede não tapou a vista");
            m.Mapa.Obstaculos.Clear();
            var opts = new System.Text.Json.JsonSerializerOptions(RpgTabuleiro.Infra.MesaStore.Json);
            string Jogador() => System.Text.Json.JsonSerializer.Serialize(RpgTabuleiro.Infra.Visao.Para(m, false, 1), opts);
            Verdade(Jogador().Contains("\"Lobo\"") && Jogador().Contains("\"Ogro\""), "jogador deveria ver o lobo e o ogro");
            // o Bram vai embora: a névoa volta onde ele estava
            m.Personagem(1)!.X = 15;
            Verdade(!Jogador().Contains("\"Lobo\"") && !NevoaGuerra.Visiveis(m).Contains(new Pos(0, 2)), "a névoa não voltou");
            // revelado pelo mestre fica sempre à vista
            m.Mapa.Reveladas.Add(new Pos(6, 2));
            Verdade(Jogador().Contains("\"Lobo\""), "a casa revelada pelo mestre não mostrou o lobo");
            // herói caído não enxerga
            foreach (var h in m.Personagens.Where(p => !p.Npc)) h.VidaAtual = 0;
            Verdade(NevoaGuerra.Visiveis(m).Count == 1, "herói caído ainda enxerga");
        });
        Teste("imagem de item só aceita envio de item da mesa", () =>
        {
            Verdade(RpgTabuleiro.Api.Endpoints.ImagemDeItem("/uploads/abc/itens/e1-x.png") == "/uploads/abc/itens/e1-x.png", "recusou imagem de item válida");
            Verdade(RpgTabuleiro.Api.Endpoints.ImagemDeItem("https://outro.site/x.png") == null, "aceitou imagem de fora");
            Verdade(RpgTabuleiro.Api.Endpoints.ImagemDeItem("/uploads/abc/bonecos/x.png") == null, "aceitou imagem que não é de item");
            Verdade(RpgTabuleiro.Api.Endpoints.ImagemDeItem("/uploads/../../etc/itens/x") == null, "aceitou caminho com ..");
        });
        Teste("caderno: anotações antigas viram nota, tópico é criado uma vez e a nota acha o tópico", () =>
        {
            var m = new Mesa { NotasMestre = "o vilão é o prefeito" };
            Caderno.Migrar(m);
            Verdade(m.NotasMestre == "" && m.Topicos.Count == 1 && m.Topicos[0].Nome == "Geral", "não criou o tópico Geral");
            Verdade(m.Topicos[0].Notas.Single().Texto == "o vilão é o prefeito", "perdeu o texto antigo");
            Caderno.Migrar(m);
            Verdade(m.Topicos[0].Notas.Count == 1, "migrou duas vezes");
            var t = Caderno.Topico(m, "geral");
            Verdade(m.Topicos.Count == 1 && t == m.Topicos[0], "criou tópico repetido");
            var n = Caderno.NovaNota(m, Caderno.Topico(m, "Sessões"), "   ");
            Verdade(n.Titulo == "Nova nota", "título vazio");
            Verdade(Caderno.Achar(m, n.Id).topico.Nome == "Sessões", "não achou o tópico da nota");
            Verdade(Caderno.Titulo(new string('x', 200), "") .Length == Caderno.MaxTitulo, "título sem limite");
            var vazia = new Mesa(); Caderno.Migrar(vazia);
            Verdade(vazia.Topicos.Count == 0, "criou tópico sem ter anotação");
        });
        Teste("invocação: criatura do lado de quem chamou, joga logo depois e some no tempo", () =>
        {
            var (m, motor) = Arena();
            var heroi = m.Personagem(10)!; heroi.JogadorId = 7;
            m.Modelos.Add(new Personagem { Id = 50, Nome = "Lobo", Npc = true, Dnd = new FichaDnd { Des = 14, VidaMax = 11 } });
            m.Skills.Add(Chamar(2, 1));
            heroi.SkillIds.Add(60);
            motor.UsarSkill(m, 10, 60, new Pos(1, 2));
            var lobos = m.Personagens.Where(x => x.InvocadoPor == 10).ToList();
            Igual(2, lobos.Count, "quantos lobos:");
            Verdade(lobos.All(l => !l.Npc && l.JogadorId == 7 && l.NoTabuleiro), "lobo deveria ser do jogador e estar no tabuleiro");
            Igual(lobos[0].Id, m.Combate!.Ordem[m.Combate.Ordem.IndexOf(10) + 1], "o lobo joga logo depois:");
            motor.Passar(m, 10);
            Igual(lobos[0].Id, m.Combate.AtualId, "vez do lobo:");
            motor.Passar(m, lobos[0].Id);
            Verdade(!lobos[0].NoTabuleiro, "o tempo do lobo acabou e ele deveria sumir");
        });
        Teste("invocação some quando quem chamou cai e não conta para a vitória", () =>
        {
            var (m, motor) = Arena();
            m.Modelos.Add(new Personagem { Id = 50, Nome = "Lobo", Npc = true, Dnd = new FichaDnd { Des = 14, VidaMax = 11 } });
            m.Skills.Add(Chamar(1, 0));
            var heroi = m.Personagem(10)!; heroi.SkillIds.Add(60);
            motor.UsarSkill(m, 10, 60, new Pos(1, 2));
            var lobo = m.Personagens.First(x => x.InvocadoPor == 10);
            heroi.VidaAtual = 1;
            m.Mapa.Superficies.Add(new Superficie { X = 0, Y = 2, Tipo = "oleo" });
            motor.EfeitosDeArea(m, "fogo", "", "", new() { new(0, 2) }, new()); // explosão derruba o herói
            Verdade(!heroi.Vivo, "o herói deveria ter caído");
            Verdade(!lobo.NoTabuleiro, "o lobo deveria sumir junto");
            Verdade(!m.Combate!.Ativo, "só sobrou criatura: o combate deveria acabar");
            Verdade(m.Personagens.All(x => x.InvocadoPor == null), "fim do combate tira as criaturas");
        });
        Teste("inimigo derrubado deixa saque e quem para em cima pega", () =>
        {
            var (m, motor) = Duelo(); motor.Iniciar(m);
            m.Consumiveis.Add(new Consumivel { Id = 40, Nome = "Poção" });
            var vilao = m.Personagem(11)!; vilao.VidaAtual = 1; vilao.Ouro = 7;
            vilao.Inventario.Add(new ItemInventario { Id = 41, Tipo = "consumivel", RefId = 40, Quantidade = 2 });
            // um segundo inimigo segura o combate aberto
            m.Personagens.Add(new Personagem { Id = 12, Nome = "Outro", Npc = true, X = 7, Y = 2, VidaAtual = 50, Dnd = new FichaDnd { VidaMax = 50 } });
            Ordem(m, motor, 10, 11, 12);
            Acertar(m, motor, 10, new(1, 1));
            Verdade(!vilao.Vivo, "vilão deveria cair");
            Igual(1, m.Mapa.Saques.Count, "saques no chão:");
            Igual(0, vilao.Ouro, "o ouro saiu da mochila do vilão:");
            var heroi = m.Personagem(10)!;
            int ouro = heroi.Ouro;
            m.Combate!.Estado(10).MovimentoRestante = 10;
            motor.Mover(m, 10, new(1, 1));
            Igual(ouro + 7, heroi.Ouro, "ouro pego:");
            Igual(2, heroi.Inventario.First(i => i.RefId == 40).Quantidade, "poções pegas:");
            Igual(0, m.Mapa.Saques.Count, "o saquinho sumiu:");
        });
        Teste("resumo do combate conta dano, abates e destaque", () =>
        {
            var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
            var vilao = m.Personagem(11)!; vilao.VidaAtual = 1;
            Acertar(m, motor, 10, new(1, 1));
            Verdade(!m.Combate!.Ativo, "combate deveria acabar");
            var r = m.Resumo!;
            Verdade(r.Vitoria == true, "vitória");
            var h = r.Linhas.First(l => l.PersonagemId == 10);
            Igual(1, h.Dano, "dano conta só a vida que o vilão tinha:");
            Igual(1, h.Abates);
            Verdade(h.Xp > 0, "XP no resumo");
            Verdade(r.Destaque.StartsWith("Herói"), "destaque: " + r.Destaque);
            Verdade(MotorCombate.ResumoEmTexto(r).Contains("Vitória"), "texto");
        });
        Teste("livro de habilidade ensina a skill fora do combate e some", () =>
        {
            var (m, motor) = Duelo();
            m.Consumiveis.Add(new Consumivel { Id = 70, Nome = "Tomo", Efeito = "Livro", SkillId = 2 });
            var heroi = m.Personagem(10)!; heroi.SkillIds.Remove(2);
            heroi.Inventario.Add(new ItemInventario { Id = 71, Tipo = "consumivel", RefId = 70 });
            motor.Iniciar(m); Ordem(m, motor, 10, 11);
            try { motor.UsarItem(m, 10, 71, null); throw new Exception("estudou em combate"); } catch (RegraException) { }
            motor.Encerrar(m);
            motor.UsarItem(m, 10, 71, null);
            Verdade(heroi.SkillIds.Contains(2), "não aprendeu");
            Verdade(heroi.Inventario.Count == 0, "o livro deveria sumir");
            heroi.Inventario.Add(new ItemInventario { Id = 72, Tipo = "consumivel", RefId = 70 });
            try { motor.UsarItem(m, 10, 72, null); throw new Exception("aprendeu duas vezes"); } catch (RegraException) { }
        });
        Teste("mapa salvo guarda o cenário e deixa de fora o que é da batalha", () =>
        {
            var m = MapaVazio();
            m.Obstaculos.Add(new(2, 2, "arvore"));
            m.Superficies.Add(new Superficie { X = 1, Y = 1, Tipo = "agua", Rodadas = -1 });
            m.Superficies.Add(new Superficie { X = 3, Y = 3, Tipo = "fogo", Rodadas = 2 });
            m.Reveladas.Add(new(0, 0));
            var c = MapaSalvo.Copiar(m);
            Igual(1, c.Obstaculos.Count); Igual(1, c.Superficies.Count); Igual(0, c.Reveladas.Count);
            m.Obstaculos.Clear();
            Igual(1, c.Obstaculos.Count); // é uma cópia de verdade
        });
        Teste("ataque deixa o roteiro da animação na crônica", () =>
        {
            var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
            var vida = m.Personagem(11)!.VidaAtual;
            Acertar(m, motor, 10, new(1, 1));
            var an = m.Log.Last(e => e.Animacao != null).Animacao!;
            Igual(10, an.AutorId); Igual("golpe", an.Pose); Igual(new Pos(1, 1), an.Casas[0]);
            Verdade(an.Vida.TryGetValue(11, out var d) && d == m.Personagem(11)!.VidaAtual - vida, "dano no roteiro");
        });
    }
}
