using RpgTabuleiro.Dominio;
using static Ajuda;

/// <summary>D&D: ficha, equipamento, níveis, usos, conjuradores e arquétipos.</summary>
public static class TestesDndFicha
{
    public static void Rodar()
    {
        Teste("mesa nova nasce no D&D, com mapa 24×16, fichas D&D e as skills de exemplo do D&D", () =>
        {
            var m = new Mesa(); Exemplos.Preencher(m); Exemplos.ParaDnd(m);
            Igual(Sistemas.Dnd, m.Sistema, "sistema:"); Igual(24, m.Mapa.Largura); Igual(16, m.Mapa.Altura);
            Verdade(m.Skills.Count > 20 && m.Skills.All(s => s.Sistema == Sistemas.Dnd), "só skills do D&D (nada do Legado)");
            Verdade(m.Personagens.Concat(m.Modelos).All(p => p.SkillIds.All(id => m.Skill(id) != null)), "skill fantasma");
            Verdade(m.Personagens.Where(p => !p.Npc).All(p => p.SkillIds.Count >= 3), "cada herói começa com skills");
            Verdade(m.Modelos.Any(p => p.Nome == "Aranha Gigante") && m.Modelos.Any(p => p.Nome == "Esqueleto") && m.Modelos.Any(p => p.Nome == "Chefe Goblin"), "bestiário novo");
            Verdade(m.Consumiveis.Any(c => c.Efeito == "Pergaminho" && c.SkillId is int sid && m.Skill(sid)?.Nome == "Bola de Fogo"), "pergaminho de bola de fogo");
            Igual(12, Regras.VidaMax(m.Personagens.First(p => p.Nome == "Bram"), m));
            foreach (var p in m.Personagens.Where(p => p.NoTabuleiro))
            {
                Verdade(m.Mapa.Dentro(p.X!.Value, p.Y!.Value) && !m.Mapa.Bloqueado(p.X.Value, p.Y.Value), $"{p.Nome} em lugar ruim");
                Igual(p.VidaAtual, Regras.VidaMax(p, m), p.Nome);
            }
            Verdade(m.Personagens.All(p => p.Inventario.All(i => m.Consumiveis.Any(c => c.Id == i.RefId) || i.Tipo == "equipamento")), "item fantasma");
        });
        Teste("D&D: CA com armadura leve, média, pesada e escudo", () =>
        {
            var (m, _) = DuploDnd(); var g = m.Personagem(10)!; // DES 18 (+4)
            m.Equipamentos.Add(new Equipamento { Id = 20, Tipo = TipoEquipamento.Armadura, TipoArmadura = "leve", CaBase = 11 });
            m.Equipamentos.Add(new Equipamento { Id = 21, Tipo = TipoEquipamento.Armadura, TipoArmadura = "media", CaBase = 14 });
            m.Equipamentos.Add(new Equipamento { Id = 22, Tipo = TipoEquipamento.Armadura, TipoArmadura = "pesada", CaBase = 18, BonusMagico = 1 });
            m.Equipamentos.Add(new Equipamento { Id = 23, Tipo = TipoEquipamento.Escudo, Armadura = 2 });
            m.Equipamentos.Add(new Equipamento { Id = 24, Tipo = TipoEquipamento.Amuleto, BonusCa = 1, Sintonizacao = true });
            g.ArmaduraId = 20; Igual(15, RegrasDnd.Ca(g, m), "leve");
            g.ArmaduraId = 21; Igual(16, RegrasDnd.Ca(g, m), "média (DES até +2)");
            g.ArmaduraId = 22; Igual(19, RegrasDnd.Ca(g, m), "pesada +1");
            g.SecundariaId = 23; g.MagicosIds.Add(24); Igual(22, RegrasDnd.Ca(g, m), "escudo e anel");
        });
        Teste("D&D: arma com acuidade usa a DES quando é melhor; +1 soma no acerto", () =>
        {
            var (m, _) = DuploDnd(); var g = m.Personagem(10)!; // FOR 16 (+3), DES 18 (+4)
            m.Equipamentos.Add(new Equipamento { Id = 30, Tipo = TipoEquipamento.Arma, Quantidade = 1, Faces = 6, Propriedades = new() { "acuidade", "leve" }, BonusMagico = 1 });
            g.ArmaId = 30;
            Igual(Atributo.Des, RegrasDnd.AtributoArma(g, m.Equipamento(30), m));
            Igual(2 + 4 + 1, RegrasDnd.AcertoArma(g, m.Equipamento(30), m));
        });
        Teste("D&D: duas armas leves: a mão secundária ataca como ação bônus depois do ataque", () =>
        {
            var (m, motor) = DuploDnd(); motor.Iniciar(m);
            m.Equipamentos.Add(new Equipamento { Id = 31, Nome = "Adaga", Tipo = TipoEquipamento.Arma, Quantidade = 1, Faces = 4, Propriedades = new() { "leve", "acuidade" } });
            var g = m.Personagem(10)!; g.ArmaId = 31; g.SecundariaId = 31;
            m.Combate!.Indice = m.Combate.Ordem.IndexOf(10);
            var est = m.Combate.Estado(10); est.AcaoUsada = est.BonusUsada = est.Atacou = false;
            try { motor.Atacar(m, 10, new Pos(1, 2), true); throw new Exception("atacou com a secundária antes"); } catch (RegraException) { }
            motor.Atacar(m, 10, new Pos(1, 2));
            if (m.Personagem(11)!.Vivo) { motor.Atacar(m, 10, new Pos(1, 2), true); Verdade(est.BonusUsada, "gastou o bônus"); }
        });
        Teste("D&D: consumível de dano com CD: quem passa leva metade", () =>
        {
            var (m, motor) = DuploDnd(); motor.Iniciar(m);
            var bomba = new Consumivel { Id = 40, Nome = "Bomba", Efeito = "Dano", Quantidade = 4, Faces = 6, Alcance = 5, Raio = 1, Cd = 30, Resistencia = Atributo.Des };
            m.Consumiveis.Add(bomba);
            var g = m.Personagem(10)!; g.Inventario.Add(new ItemInventario { Id = 41, Tipo = "consumivel", RefId = 40, Quantidade = 1 });
            var orc = m.Personagem(11)!; orc.X = 5; orc.Y = 2; orc.VidaAtual = 999; orc.Dnd.VidaMax = 999;
            m.Combate!.Indice = m.Combate.Ordem.IndexOf(10); m.Combate.Estado(10).AcaoUsada = false;
            motor.UsarItem(m, 10, 41, new Pos(5, 2));
            var e = m.Log.Last(x => x.Tipo == "acao");
            Verdade(e.Texto.Contains("contra CD 30") && e.Texto.Contains("falhou"), "CD 30 ninguém passa");
            Igual(999 - e.Rolagens[0].Total, orc.VidaAtual);
        });
        Teste("D&D: pergaminho lança a magia sem gastar espaço", () =>
        {
            var (m, motor) = DuploDnd(); motor.Iniciar(m);
            m.Consumiveis.Add(new Consumivel { Id = 50, Nome = "Pergaminho de Bola", Efeito = "Pergaminho", SkillId = 5 });
            var g = m.Personagem(10)!; g.SkillIds.Remove(5);
            g.Inventario.Add(new ItemInventario { Id = 51, Tipo = "consumivel", RefId = 50, Quantidade = 1 });
            var orc = m.Personagem(11)!; orc.X = 5; orc.Y = 2;
            m.Combate!.Indice = m.Combate.Ordem.IndexOf(10); m.Combate.Estado(10).AcaoUsada = false;
            motor.UsarItem(m, 10, 51, new Pos(5, 2));
            Igual(0, g.Dnd.EspacosUsados[2], "não gastou espaço");
            Verdade(!g.Inventario.Any(i => i.Id == 51), "pergaminho acabou");
            Verdade(m.Log.Any(x => x.Texto.Contains("lida do pergaminho")), "crônica");
        });
        Teste("D&D: subir de nível dá vida; nível 4 dá 2 pontos de atributo (máx. 20)", () =>
        {
            var (m, _) = DuploDnd(); var g = m.Personagem(10)!; // CON 10, dado d8
            g.Level = 2; RegrasDnd.SubirNivel(g); Igual(25, g.Dnd.VidaMax, "20 + 5");
            Igual(0, RegrasDnd.PontosLivres(g));
            g.Level = 4; Igual(2, RegrasDnd.PontosLivres(g));
            g.Level = 8; Igual(4, RegrasDnd.PontosLivres(g));
            g.Dnd.PontosAtributoUsados = 4; Igual(0, RegrasDnd.PontosLivres(g));
        });
        Teste("D&D: skill do Legado não vale na mesa D&D", () =>
        {
            var (m, motor) = DuploDnd(); motor.Iniciar(m);
            m.Skills.Add(new Skill { Id = 7, Nome = "Velha", Categoria = CategoriaSkill.Dano, Alcance = 1 });
            m.Personagem(10)!.SkillIds.Add(7);
            m.Combate!.Indice = m.Combate.Ordem.IndexOf(10);
            try { motor.UsarSkill(m, 10, 7, new Pos(1, 2)); throw new Exception("usou skill do Legado"); } catch (RegraException) { }
        });

        Teste("D&D: usos por descanso acabam e voltam no descanso certo", () =>
        {
            var (m, motor) = DuploDnd(); motor.Iniciar(m);
            m.Skills.Add(new Skill { Id = 8, Nome = "Golpe", Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Dano, Alcance = 1, Quantidade = 1, Faces = 6,
                Teste = "nenhum", UsosPorDescanso = 1, VoltaNoDescanso = "curto" });
            m.Skills.Add(new Skill { Id = 9, Nome = "Fôlego", Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Buff, Afeta = AlvoPermitido.Proprio, Atributo = Atributo.Con,
                Quantidade = 2, DuracaoBuff = 1, Uso = "bonus", UsosPorDescanso = 1, VoltaNoDescanso = "longo" });
            var g = m.Personagem(10)!; g.SkillIds.AddRange(new[] { 8, 9 });
            m.Combate!.Indice = m.Combate.Ordem.IndexOf(10);
            motor.UsarSkill(m, 10, 8, new Pos(1, 2));
            motor.UsarSkill(m, 10, 9, new Pos(0, 2));
            Igual(0, RegrasDnd.UsosLivres(g, m.Skill(8)!)); Igual(0, RegrasDnd.UsosLivres(g, m.Skill(9)!));
            Verdade(m.Log.Any(x => x.Texto.Contains("sobram 0 de 1 até o descanso curto")), "crônica conta os usos");
            m.Combate.Estado(10).AcaoUsada = false;
            try { motor.UsarSkill(m, 10, 8, new Pos(1, 2)); throw new Exception("usou sem usos"); } catch (RegraException) { }
            motor.Encerrar(m);
            new MotorCombate(new Dados(new Random(1))).DescansoCurto(m);
            Igual(1, RegrasDnd.UsosLivres(g, m.Skill(8)!), "curto devolve o golpe");
            Igual(0, RegrasDnd.UsosLivres(g, m.Skill(9)!), "curto não devolve o de descanso longo");
            MotorCombate.DescansoLongo(m);
            Igual(1, RegrasDnd.UsosLivres(g, m.Skill(9)!), "longo devolve tudo");
        });

        Teste("D&D: sorte suave põe piso na metade do dado de dano (só heróis)", () =>
        {
            int vistos = 0;
            for (int seed = 1; seed <= 30; seed++)
            {
                var (m, motor) = DuploDnd(seed); m.SorteSuave = "herois"; motor.Iniciar(m);
                int at = m.Combate!.AtualId!.Value; var alvo = at == 10 ? new Pos(1, 2) : new Pos(0, 2);
                motor.Atacar(m, at, alvo);
                var dano = m.Log.Last(x => x.Tipo == "acao").Rolagens.FirstOrDefault(r => r.Rotulo.StartsWith("Dano"));
                if (dano == null) continue;
                vistos++;
                if (at == 10) Verdade(dano.Finais.All(f => f >= 4), "herói: d8 no mínimo 4");
                else Igual(1, dano.Piso, "inimigo rola livre");
            }
            Verdade(vistos > 3, "precisava ver golpes");
        });

        Teste("D&D: atacar herói caído tem vantagem; de perto é crítico e conta duas falhas", () =>
        {
            int vistos = 0;
            for (int seed = 1; seed <= 40 && vistos < 3; seed++)
            {
                var (m, motor) = DuploDnd(seed); motor.Iniciar(m);
                var g = m.Personagem(10)!; var orc = m.Personagem(11)!;
                m.Personagens.Add(new Personagem { Id = 12, Nome = "Amigo", X = 5, Y = 0, Dnd = new FichaDnd { VidaMax = 10 } });
                m.Personagem(12)!.VidaAtual = 10; m.Combate!.Ordem.Add(12);
                g.VidaAtual = 0;
                m.Combate.Indice = m.Combate.Ordem.IndexOf(11);
                motor.Atacar(m, 11, new Pos(0, 2));
                var e = m.Log.Last(x => x.Tipo == "acao");
                Verdade(e.Rolagens.Count(r => r.Faces == 20) == 2, "rolou com vantagem (2d20)");
                if (e.Rolagens.Any(r => r.Rotulo.StartsWith("Dano")))
                {
                    vistos++;
                    Verdade(e.Texto.Contains("duas falhas"), "golpe de perto em caído é crítico: duas falhas");
                    Igual(2, g.Dnd.Falhas); Igual(0, g.VidaAtual);
                    Verdade(!m.Log.Any(x => x.Tipo == "morte" && x.Texto.Contains("Guerreira caiu")), "não anuncia a queda de novo");
                }
            }
            Verdade(vistos > 0, "precisava ver um acerto");
        });

        Teste("D&D: ataque extra no nível 5 deixa atacar duas vezes com a mesma ação", () =>
        {
            var (m, motor) = DuploDnd(); motor.Iniciar(m);
            var g = m.Personagem(10)!; g.Level = 5; g.Dnd.AtaquesExtras = 1;
            m.Personagem(11)!.Dnd.VidaMax = 200; m.Personagem(11)!.VidaAtual = 200;
            Igual(2, RegrasDnd.AtaquesPorAcao(g));
            m.Combate!.Indice = m.Combate.Ordem.IndexOf(10);
            motor.Atacar(m, 10, new Pos(1, 2));
            motor.Atacar(m, 10, new Pos(1, 2));
            Verdade(m.Log.Any(x => x.Texto.Contains("(ataque 2 de 2)")), "crônica conta os ataques");
            try { motor.Atacar(m, 10, new Pos(1, 2)); throw new Exception("deixou um 3º ataque"); } catch (RegraException) { }
            g.Level = 4; Igual(1, RegrasDnd.AtaquesPorAcao(g), "antes do 5, um só");
        });
        Teste("D&D: tipo de conjurador põe os espaços de magia pela tabela do nível", () =>
        {
            var (m, _) = DuploDnd(); var g = m.Personagem(10)!;
            g.Dnd.Conjurador = "completo"; g.Level = 5; RegrasDnd.AplicarConjurador(g);
            Verdade(g.Dnd.Espacos.Take(3).SequenceEqual(new[] { 4, 3, 2 }), "completo nível 5 = 4/3/2");
            g.Dnd.Conjurador = "meio"; RegrasDnd.AplicarConjurador(g);
            Verdade(g.Dnd.Espacos.Take(2).SequenceEqual(new[] { 4, 2 }), "meio nível 5 = 4/2");
            g.Level = 1; RegrasDnd.AplicarConjurador(g); Igual(0, g.Dnd.Espacos.Sum(), "meio começa no 2");
            g.Dnd.Conjurador = "completo"; g.Level = 2; RegrasDnd.AplicarConjurador(g); g.Level = 3;
            var txt = RegrasDnd.SubirNivel(g);
            Verdade(txt.Contains("Espaços de magia agora 4/2"), "subir de nível anuncia os espaços novos");
            g.Dnd.Conjurador = "manual"; g.Dnd.Espacos = new() { 9, 0, 0, 0, 0, 0, 0, 0, 0 }; RegrasDnd.AplicarConjurador(g);
            Igual(9, g.Dnd.Espacos[0], "manual não mexe");
        });

        Teste("D&D: mesa nova vem com os 4 arquétipos e o equipamento sugerido existe", () =>
        {
            var m = new Mesa(); Exemplos.Preencher(m); Exemplos.ParaDnd(m);
            Verdade(m.Arquetipos.Select(a => a.Nome).SequenceEqual(new[] { "Combatente", "Conjurador", "Especialista", "Híbrido" }), "os quatro");
            Verdade(m.Arquetipos.All(a => a.Prioridade.Distinct().Count() == 6), "prioridade com os seis");
            Verdade(m.Arquetipos.All(a => a.ArmaId != null && m.Equipamento(a.ArmaId) != null), "arma sugerida existe na mesa");
            var bram = m.Personagens.First(p => p.Nome == "Bram");
            Igual(2, bram.Dnd.AtaquesExtras); Igual("nenhum", bram.Dnd.Conjurador);
        });

        Teste("D&D: subir de nível deixa uma nota só para o mestre", () =>
        {
            var (m, motor) = DuploDnd(); var g = m.Personagem(10)!;
            g.Level = 4; g.Dnd.Conjurador = "completo"; RegrasDnd.AplicarConjurador(g);
            motor.DarXp(m, g, Regras.XpParaSubir(4));
            Igual(5, g.Level);
            var nota = m.Log.Last(x => x.Texto.StartsWith("📈"));
            Verdade(nota.Privado && nota.Jogadores.Count == 0, "só o mestre vê");
            Verdade(nota.Texto.Contains("magia de 3º nível"), "avisa o nível de magia novo");
            var orc = m.Personagem(11)!; int antes = m.Log.Count(x => x.Texto.StartsWith("📈"));
            motor.DarXp(m, orc, 1000);
            Igual(antes, m.Log.Count(x => x.Texto.StartsWith("📈")), "NPC não gera nota");
        });

        Teste("D&D: Bola de Fogo do pergaminho pega todo mundo na área e quem passa leva metade", () =>
        {
            var m = new Mesa(); Exemplos.Preencher(m); Exemplos.ParaDnd(m);
            var motor = new MotorCombate(new Dados(new Random(3)));
            var lyra = m.Personagens.First(p => p.Nome == "Lyra");
            var perg = lyra.Inventario.First(i => m.Consumiveis.FirstOrDefault(c => c.Id == i.RefId)?.Efeito == "Pergaminho");
            var orc = m.Personagens.First(p => p.Nome == "Orc Brutamontes");
            // a Lyra vai para uma casa livre com visão do orc, a 8 casas
            var lugar = Enumerable.Range(0, m.Mapa.Largura).SelectMany(x => Enumerable.Range(0, m.Mapa.Altura).Select(y => new Pos(x, y)))
                .First(c => Grade.Distancia(c, new Pos(orc.X!.Value, orc.Y!.Value)) == 8 && !m.Mapa.Bloqueado(c.X, c.Y)
                    && !m.Personagens.Any(p => p.X == c.X && p.Y == c.Y) && Grade.LinhaDeVisao(m.Mapa, c, new Pos(orc.X.Value, orc.Y.Value)));
            lyra.X = lugar.X; lyra.Y = lugar.Y;
            motor.Iniciar(m);
            m.Combate!.Indice = m.Combate.Ordem.IndexOf(lyra.Id);
            motor.UsarItem(m, lyra.Id, perg.Id, new Pos(orc.X!.Value, orc.Y!.Value));
            var e = m.Log.Last(x => x.Tipo == "acao");
            Verdade(e.Texto.Contains("Bola de Fogo") && e.Texto.Contains("pergaminho"), "crônica cita o pergaminho");
            Verdade(e.Rolagens.Any(r => r.Faces == 6 && r.Naturais.Count == 8), "rolou 8d6");
            Verdade(!lyra.Inventario.Any(i => i.Id == perg.Id), "pergaminho some depois de usado");
        });
        Teste("D&D: golpe que soma o modificador usa o atributo da skill no acerto (não o de magia)", () =>
        {
            var m = new Mesa(); Exemplos.Preencher(m); Exemplos.ParaDnd(m);
            var motor = new MotorCombate(new Dados(new Random(5)));
            var bram = m.Personagens.First(p => p.Nome == "Bram");
            var goblin = m.Personagens.First(p => p.Nome == "Goblin Batedor");
            bram.X = goblin.X - 1; bram.Y = goblin.Y;
            motor.Iniciar(m);
            m.Combate!.Indice = m.Combate.Ordem.IndexOf(bram.Id);
            var golpe = m.Skills.First(s => s.Nome == "Golpe Poderoso");
            motor.UsarSkill(m, bram.Id, golpe.Id, new Pos(goblin.X!.Value, goblin.Y!.Value));
            var acerto = m.Log.Last(x => x.Tipo == "acao").Rolagens.First(r => r.Faces == 20);
            Igual(RegrasDnd.Prof(bram) + RegrasDnd.ModDe(bram, Atributo.For, m), acerto.Bonus, "acerto = prof + FOR");
        });

        Teste("D&D: cada skill de exemplo funciona com quem a tem (sem erro)", () =>
        {
            var usadas = new List<string>();
            var base0 = new Mesa(); Exemplos.Preencher(base0); Exemplos.ParaDnd(base0);
            foreach (var sk in base0.Skills)
            {
                var m = new Mesa(); Exemplos.Preencher(m); Exemplos.ParaDnd(m);
                var s = m.Skills.First(x => x.Nome == sk.Nome);
                var quem = m.Personagens.FirstOrDefault(p => p.SkillIds.Contains(s.Id));
                if (quem == null)
                {
                    // skill de monstro do bestiário ou sem dono: dá para o Xamã (que é NPC) ou para a Lyra
                    quem = m.Personagens.First(p => p.Nome == (s.Afeta == AlvoPermitido.Inimigos ? "Xamã Goblin" : "Lyra"));
                    quem.SkillIds.Add(s.Id);
                }
                quem.Level = 5; quem.Dnd.Espacos = new() { 4, 3, 2, 0, 0, 0, 0, 0, 0 };
                // abre espaço: todo mundo fora do tabuleiro, menos quem usa e um alvo do outro lado
                foreach (var p in m.Personagens) { p.X = null; p.Y = null; }
                var alvo = m.Personagens.First(p => p.Npc != quem.Npc && p.InvocadoPor == null);
                var amigo = m.Personagens.First(p => p.Npc == quem.Npc && p.Id != quem.Id && p.InvocadoPor == null);
                m.Mapa.Obstaculos.Clear(); m.Mapa.Superficies.Clear();
                quem.X = 5; quem.Y = 5; alvo.X = 6; alvo.Y = 5; amigo.X = 5; amigo.Y = 6;
                new MotorCombate(new Dados(new Random(1))).Iniciar(m);
                var motor = new MotorCombate(new Dados(new Random(2)));
                m.Combate!.Indice = m.Combate.Ordem.IndexOf(quem.Id);
                var mira = s.Categoria switch
                {
                    CategoriaSkill.Teleporte or CategoriaSkill.Invocacao => new Pos(5, 3),
                    CategoriaSkill.Cura or CategoriaSkill.Buff => s.Afeta == AlvoPermitido.Proprio || s.Alcance == 0 ? new Pos(5, 5) : new Pos(5, 6),
                    _ => new Pos(6, 5),
                };
                int antes = m.Log.Count;
                motor.UsarSkill(m, quem.Id, s.Id, mira);
                Verdade(m.Log.Count > antes, $"{s.Nome}: nada na crônica");
                usadas.Add(s.Nome);
            }
            Igual(base0.Skills.Count, usadas.Count, "todas usadas");
        });
    }
}
