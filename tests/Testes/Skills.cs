using RpgTabuleiro.Dominio;
using static Ajuda;

/// <summary>Skills: condições e efeitos novos, golpes de arma, skills de exemplo e os ajustes delas.</summary>
public static class TestesSkills
{
    public static void Rodar()
    {
        Teste("skill escolhe quantos turnos dura a condição (0 = padrão da condição)", () =>
        {
            foreach (var (dur, esperado) in new[] { (5, 5), (0, 3) })
            {
                var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
                m.Skills.Add(new Skill { Id = 5, Nome = "Dardo Podre", Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Dano, Atributo = Atributo.Int,
                    Formato = FormatoArea.Alvo, Alcance = 6, Quantidade = 1, Faces = 1, Teste = "nenhum", Condicao = "envenenado", DuracaoCondicao = dur });
                m.Personagem(10)!.SkillIds.Add(5);
                m.Personagem(11)!.VidaAtual = 50;
                motor.UsarSkill(m, 10, 5, new Pos(1, 1));
                var c = m.Combate!.Estado(11).Condicoes.FirstOrDefault(c => c.Tipo == "envenenado");
                Verdade(c != null, "não envenenou");
                Igual(esperado, c!.Turnos, $"duração {dur}:");
            }
        });
        Teste("condições novas: preso não anda, acelerado anda o dobro", () =>
        {
            foreach (var (cond, esperado) in new[] { ("preso", 0), ("acelerado", -2) })
            {
                var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
                int normal = Regras.Movimento(m.Personagem(10)!, m);
                motor.AplicarCondicao(m, m.Personagem(10)!, cond, 3);
                motor.Passar(m, 10); motor.Passar(m, 11);
                Igual(esperado < 0 ? normal * 2 : esperado, m.Combate!.Estado(10).MovimentoRestante, $"{cond}:");
            }
        });
        Teste("condições novas: invisível dá vantagem e some ao atacar; silenciado não usa skill; provocado só ataca quem provocou", () =>
        {
            var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
            var heroi = m.Personagem(10)!;
            motor.AplicarCondicao(m, heroi, "invisivel", 3);
            motor.Atacar(m, 10, new Pos(1, 1));
            Verdade(m.Log.Any(l => l.Texto.Contains("ataca sem ser visto")), "a vantagem do invisível não apareceu");
            Verdade(!m.Combate!.Estado(10).Condicoes.Any(c => c.Tipo == "invisivel"), "continuou invisível depois de atacar");

            (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
            motor.AplicarCondicao(m, m.Personagem(10)!, "silenciado", 2);
            try { motor.UsarSkill(m, 10, 2, new Pos(0, 1)); throw new Exception("silenciado usou skill"); } catch (RegraException) { }

            (m, motor) = Duelo(); motor.Iniciar(m);
            m.Personagens.Add(new Personagem { Id = 12, Nome = "Capanga", Npc = true, X = 0, Y = 0, Dnd = new FichaDnd { VidaMax = 8, Ca = 1 }, VidaAtual = 8 });
            m.Combate!.Ordem.Add(12);
            Ordem(m, motor, 10, 11, 12);
            motor.AplicarCondicao(m, m.Personagem(10)!, "provocado", 2, de: 11);
            try { motor.Atacar(m, 10, new Pos(0, 0)); throw new Exception("provocado atacou outro"); } catch (RegraException ex) { Verdade(ex.Message.Contains("Vilão"), ex.Message); }
            motor.Atacar(m, 10, new Pos(1, 1)); // em quem provocou pode
        });
        Teste("abençoado soma 1d4 no acerto (aparece na rolagem)", () =>
        {
            var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
            motor.AplicarCondicao(m, m.Personagem(10)!, "abencoado", 3);
            motor.Atacar(m, 10, new Pos(1, 1));
            Verdade(m.Log.SelectMany(l => l.Rolagens).Any(r => r.Rotulo.Contains("bênção +")), "o d4 da bênção não apareceu");
        });
        Teste("efeitos novos: escudo apanha antes da vida e some no fim da luta", () =>
        {
            var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
            var s = SkillTeste(20, CategoriaSkill.Cura); s.ModoCura = "escudo"; s.Quantidade = 5; m.Skills.Add(s); m.Personagem(10)!.SkillIds.Add(20);
            motor.UsarSkill(m, 10, 20, new Pos(0, 1));
            var h = m.Personagem(10)!;
            Verdade(h.VidaTemp >= 5, $"escudo {h.VidaTemp}");
            int vida = h.VidaAtual, escudo = h.VidaTemp;
            var dano = SkillTeste(21, CategoriaSkill.Dano); dano.Quantidade = 3; m.Skills.Add(dano); m.Personagem(11)!.SkillIds.Add(21);
            motor.Passar(m, 10);
            motor.UsarSkill(m, 11, 21, new Pos(0, 1));
            Igual(vida, h.VidaAtual, "a vida não deveria mudar:"); Igual(escudo - 3, h.VidaTemp, "escudo:");
            motor.Encerrar(m);
            Igual(0, h.VidaTemp, "escudo depois da luta:");
        });
        Teste("efeitos novos: roubo de vida cura quem usou; empurrar afasta; puxar aproxima", () =>
        {
            var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
            var h = m.Personagem(10)!; var v = m.Personagem(11)!;
            h.VidaAtual = 5; v.VidaAtual = 50;
            var s = SkillTeste(22, CategoriaSkill.Dano); s.Quantidade = 4; s.RouboVida = 50; s.Empurrar = 2; m.Skills.Add(s); h.SkillIds.Add(22);
            motor.UsarSkill(m, 10, 22, new Pos(1, 1));
            Igual(7, h.VidaAtual, "vida depois de roubar metade de 4:");
            Igual(3, v.X!.Value, "vilão empurrado 2 casas:");
            (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
            m.Personagem(11)!.X = 5; m.Personagem(11)!.VidaAtual = 50;
            var pu = SkillTeste(23, CategoriaSkill.Dano); pu.Empurrar = -3; m.Skills.Add(pu); m.Personagem(10)!.SkillIds.Add(23);
            motor.UsarSkill(m, 10, 23, new Pos(5, 1));
            Igual(2, m.Personagem(11)!.X!.Value, "vilão puxado 3 casas:");
        });
        Teste("efeitos novos: vários projéteis rolam um por um e se espalham pelos inimigos", () =>
        {
            var (m, motor) = Duelo(); motor.Iniciar(m);
            m.Personagens.Add(new Personagem { Id = 12, Nome = "Capanga", Npc = true, X = 2, Y = 1, Dnd = new FichaDnd { VidaMax = 30 }, VidaAtual = 30 });
            m.Combate!.Ordem.Add(12); Ordem(m, motor, 10, 11, 12);
            m.Personagem(11)!.VidaAtual = 30;
            var s = SkillTeste(24, CategoriaSkill.Dano); s.Quantidade = 1; s.Projeteis = 3; s.Espalhar = true; m.Skills.Add(s); m.Personagem(10)!.SkillIds.Add(24);
            motor.UsarSkill(m, 10, 24, new Pos(1, 1));
            Igual(28, m.Personagem(11)!.VidaAtual, "vilão (mirado) leva 2 dardos:");
            Igual(29, m.Personagem(12)!.VidaAtual, "capanga leva 1 dardo:");
            Igual(1, m.Log.Count(l => l.Texto.Contains("usou [Teste 24]")), "os projéteis deveriam sair numa linha só da crônica:");
            var r = m.Log.Last(l => l.Texto.Contains("usou [Teste 24]")).Rolagens.Single(x => x.Rotulo.StartsWith("Dano"));
            Igual(3, r.Quantidade, "os três dados rolam juntos:");
        });
        Teste("efeitos novos: limpar tira condição ruim; reviver traz herói morto", () =>
        {
            var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
            var h = m.Personagem(10)!;
            motor.AplicarCondicao(m, h, "envenenado", 3);
            var s = SkillTeste(25, CategoriaSkill.Cura, 0); s.ModoCura = "limpar"; m.Skills.Add(s); h.SkillIds.Add(25);
            motor.UsarSkill(m, 10, 25, new Pos(0, 1));
            Verdade(!m.Combate!.Estado(10).Condicoes.Any(c => c.Tipo == "envenenado"), "continuou envenenado");

            (m, motor) = Duelo(); motor.Iniciar(m);
            m.Personagens.Add(new Personagem { Id = 13, Nome = "Clériga", X = 0, Y = 2, Dnd = new FichaDnd { VidaMax = 10, Sab = 16 }, VidaAtual = 10 });
            m.Combate!.Ordem.Add(13); Ordem(m, motor, 13, 10, 11);
            var morto = m.Personagem(10)!; morto.VidaAtual = 0; morto.Dnd.Morto = true;
            var rv = SkillTeste(26, CategoriaSkill.Cura, 1); rv.ModoCura = "reviver"; m.Skills.Add(rv); m.Personagem(13)!.SkillIds.Add(26);
            motor.UsarSkill(m, 13, 26, new Pos(0, 1));
            Verdade(!morto.Dnd.Morto && morto.VidaAtual > 0, $"não reviveu (morto {morto.Dnd.Morto}, vida {morto.VidaAtual})");
        });
        Teste("golpe de arma na tela: corte, estocada ou pancada pelo nome da arma", () =>
        {
            Igual("corte", MotorCombate.SomDaArma(new Equipamento { Nome = "Espada Longa", Faces = 8 }));
            Igual("estocada", MotorCombate.SomDaArma(new Equipamento { Nome = "Lança", Faces = 6 }));
            Igual("estocada", MotorCombate.SomDaArma(new Equipamento { Nome = "Adaga", Faces = 4 }));
            Igual("impacto", MotorCombate.SomDaArma(new Equipamento { Nome = "Maça", Faces = 6 }));
            Igual("impacto", MotorCombate.SomDaArma(null));
            Igual("corte", MotorCombate.SomDaArma(new Equipamento { Nome = "Coisa Estranha", Faces = 6 }));
        });
        Teste("skills de exemplo repaginadas: mesa nova já vem com as peças novas; mesa velha ganha no ajuste 5", () =>
        {
            var m = new Mesa(); Exemplos.Preencher(m); Exemplos.ParaDnd(m);
            var mm = m.Skills.First(s => s.Nome == "Mísseis Mágicos");
            Verdade(mm.Projeteis == 3 && !mm.Espalhar && mm.Quantidade == 1, "mísseis deveriam ter 3 projéteis num alvo só");
            foreach (var nome in new[] { "Bênção", "Invisibilidade", "Toque Vampírico", "Revivificar", "Desafio", "Golpe Habilidoso", "Vigor Sombrio" })
                Verdade(m.Skills.Any(s => s.Nome == nome), $"faltou {nome}");
            Verdade(m.Skills.First(s => s.Nome == "Bênção").NaCriacao, "bênção deveria vir liberada na criação");
            Verdade(!m.Skills.First(s => s.Nome == "Revivificar").NaCriacao, "revivificar (3º círculo) não vem na criação");
            // mesa velha: tira as novas, volta os mísseis ao jeito antigo e roda o ajuste
            m.Skills.RemoveAll(s => s.Nome is "Bênção" or "Invisibilidade");
            mm.Projeteis = 1; mm.Quantidade = 3; mm.Espalhar = false;
            m.AjustesFeitos = 4;
            Exemplos.AjustarDados(m);
            Verdade(m.Skills.Any(s => s.Nome == "Bênção") && m.Skills.Any(s => s.Nome == "Invisibilidade"), "o ajuste não trouxe as novas");
            Verdade(mm.Projeteis == 3 && mm.Quantidade == 1, "o ajuste não repaginou os mísseis");
            Igual(1, m.Skills.Count(s => s.Nome == "Bênção"), "bênção repetida:");
        });
        Teste("ajuste 6: mísseis mágicos que vieram espalhando voltam a ir todos no alvo; os mexidos pelo mestre ficam", () =>
        {
            var m = new Mesa(); Exemplos.Preencher(m); Exemplos.ParaDnd(m);
            var mm = m.Skills.First(s => s.Nome == "Mísseis Mágicos");
            mm.Espalhar = true; m.AjustesFeitos = 5;
            Exemplos.AjustarDados(m);
            Verdade(!mm.Espalhar, "não voltou para um alvo só");
            mm.Espalhar = true; mm.Faces = 6; m.AjustesFeitos = 5;
            Exemplos.AjustarDados(m);
            Verdade(mm.Espalhar, "mexeu numa skill que o mestre tinha mudado");
        });
        Teste("mísseis mágicos sem espalhar: os três dardos vão no mirado, numa rolagem só", () =>
        {
            var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
            var s = SkillTeste(25, CategoriaSkill.Dano); s.Quantidade = 1; s.Faces = 1; s.Projeteis = 3; s.Teste = "nenhum"; m.Skills.Add(s); m.Personagem(10)!.SkillIds.Add(25);
            var alvo = m.Personagem(11)!; int antes = alvo.VidaAtual;
            motor.UsarSkill(m, 10, 25, new Pos(alvo.X!.Value, alvo.Y!.Value));
            Igual(antes - 3, alvo.VidaAtual, "os 3 dardos de 1d1 deveriam tirar 3:");
            Igual(3, m.Combate!.Projeteis.Count(p => p.X == alvo.X && p.Y == alvo.Y), "os 3 dardos deveriam voar para o mirado:");
        });
        Teste("buff sem valor só deixa a condição (Bênção): sem buff de atributo", () =>
        {
            var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
            m.Skills.Add(new Skill { Id = 30, Nome = "Bênção", Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Buff, Atributo = Atributo.Sab, Quantidade = 0,
                DuracaoBuff = 3, Alcance = 0, Afeta = AlvoPermitido.Aliados, Condicao = "abencoado" });
            m.Personagem(10)!.SkillIds.Add(30);
            motor.UsarSkill(m, 10, 30, new Pos(0, 1));
            var e = m.Combate!.Estado(10);
            Verdade(e.Buffs.Count == 0, "criou buff de +0");
            Verdade(e.Condicoes.Any(c => c.Tipo == "abencoado" && c.Turnos == 3), "não abençoou por 3 turnos");
        });
        Teste("skill com vantagem rola dois d20 no ataque e fica com o maior", () =>
        {
            var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
            m.Skills.Add(new Skill { Id = 6, Nome = "Golpe Habilidoso", Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Dano, Atributo = Atributo.For,
                Formato = FormatoArea.Alvo, Alcance = 1, Quantidade = 1, Faces = 6, Rolagem = "vantagem" });
            m.Personagem(10)!.SkillIds.Add(6);
            m.Personagem(11)!.VidaAtual = 50;
            motor.UsarSkill(m, 10, 6, new Pos(1, 1));
            var e = m.Log.Last(l => l.Texto.Contains("Golpe Habilidoso"));
            Verdade(e.Texto.Contains("rola com vantagem"), "o motivo da vantagem não apareceu");
            Igual(2, e.Rolagens.Count(r => r.Rotulo.StartsWith("Acerto")), "rolagens de acerto:");
        });
        Teste("skill com visual próprio leva a cor e o que voa para a animação", () =>
        {
            var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
            m.Skills.Add(new Skill { Id = 4, Nome = "Fogo Negro", Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Dano, Atributo = Atributo.Int,
                Formato = FormatoArea.Alvo, Alcance = 6, Quantidade = 1, Faces = 6, Som = "fogo", VisualCor = "#111111", VisualForma = "flecha" });
            m.Personagem(10)!.SkillIds.Add(4);
            motor.UsarSkill(m, 10, 4, new Pos(1, 1));
            var an = m.Log.Last(e => e.Animacao != null).Animacao!;
            Igual("fogo", an.Elemento); Igual("#111111", an.Cor); Igual("flecha", an.Forma);
        });
        Teste("buff em si mesmo aplica a condição e \"1 turno\" cobre a vez do inimigo até o turno dele voltar (5e)", () =>
        {
            var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
            m.Skills.Add(new Skill { Id = 3, Nome = "Postura de Ferro", Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Buff, Atributo = Atributo.Con,
                Quantidade = 4, DuracaoBuff = 1, Alcance = 0, Afeta = AlvoPermitido.Proprio, Teste = "nenhum", Uso = "bonus", Condicao = "regenerando" });
            m.Personagem(10)!.SkillIds.Add(3);
            int conAntes = RegrasDnd.Valor(m.Personagem(10)!, Atributo.Con, m);
            motor.UsarSkill(m, 10, 3, new(0, 1));
            var e = m.Combate!.Estado(10);
            Verdade(e.Condicoes.Any(c => c.Tipo == "regenerando"), "não ficou regenerando");
            Igual(conAntes + 4, RegrasDnd.Valor(m.Personagem(10)!, Atributo.Con, m), "CON com o buff:");
            motor.Passar(m, 10);   // fim do turno em que usou: o buff continua valendo na vez do inimigo
            Igual(conAntes + 4, RegrasDnd.Valor(m.Personagem(10)!, Atributo.Con, m), "CON na vez do inimigo:");
            motor.Passar(m, 11);   // volta para o herói: o buff acaba no começo do turno; regenerando cura
            Igual(conAntes, RegrasDnd.Valor(m.Personagem(10)!, Atributo.Con, m), "CON depois de 1 turno:");
            Verdade(m.Log.Last(l => l.Tipo == "turno").Texto.Contains("Postura de Ferro passou"), "a crônica não avisou que o buff passou");
            motor.Passar(m, 10);
            Verdade(!e.Condicoes.Any(c => c.Tipo == "regenerando"), "regenerando passou da duração do buff (o padrão dela é 3)");
        });
        Teste("buff de 2 turnos na própria vez vale este turno e o próximo; fora da vez, 2 turnos inteiros do alvo", () =>
        {
            var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
            m.Skills.Add(new Skill { Id = 3, Nome = "Grito", Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Buff, Atributo = Atributo.For,
                Quantidade = 2, DuracaoBuff = 2, Alcance = 0, Afeta = AlvoPermitido.Proprio, Teste = "nenhum", Uso = "bonus" });
            m.Skills.Add(new Skill { Id = 4, Nome = "Fraqueza", Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Buff, Atributo = Atributo.For,
                Quantidade = -2, DuracaoBuff = 2, Alcance = 3, Afeta = AlvoPermitido.Inimigos, Teste = "nenhum" });
            var h = m.Personagem(10)!; var v = m.Personagem(11)!;
            h.SkillIds.AddRange(new[] { 3, 4 });
            int forH = RegrasDnd.Valor(h, Atributo.For, m), forV = RegrasDnd.Valor(v, Atributo.For, m);
            motor.UsarSkill(m, 10, 3, new(0, 1));
            motor.UsarSkill(m, 10, 4, new(v.X!.Value, v.Y!.Value));
            Igual(forH + 2, RegrasDnd.Valor(h, Atributo.For, m), "turno 1 do herói:");
            motor.Passar(m, 10);
            Igual(forV - 2, RegrasDnd.Valor(v, Atributo.For, m), "turno 1 do vilão:");
            motor.Passar(m, 11);
            Igual(forH + 2, RegrasDnd.Valor(h, Atributo.For, m), "turno 2 do herói:");
            motor.Passar(m, 10);
            Igual(forV - 2, RegrasDnd.Valor(v, Atributo.For, m), "turno 2 do vilão:");
            motor.Passar(m, 11);
            Igual(forH, RegrasDnd.Valor(h, Atributo.For, m), "turno 3 do herói (já passou):");
            motor.Passar(m, 10);
            Igual(forV, RegrasDnd.Valor(v, Atributo.For, m), "turno 3 do vilão (já passou):");
        });
        Teste("subir de nível no meio da ação não vira \"+vida\" na crônica", () =>
        {
            var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
            var h = m.Personagem(10)!; h.Xp = Regras.XpParaSubir(h.Level) - 1;
            h.Dnd.VidaMax = 20; h.VidaAtual = 10;
            var v = m.Personagem(11)!; v.VidaAtual = 1;
            m.Combate!.Estado(10).ProximaRolagem = "vantagem";
            motor.Atacar(m, 10, new(1, 1));
            Verdade(!v.Vivo, "o golpe com vantagem errou nesta semente");
            Verdade(h.Level == 2, "deveria ter subido de nível");
            var acao = m.Log.First(l => l.Animacao != null);
            Verdade(!acao.Animacao!.Vida.ContainsKey(10), $"a vida do nível apareceu na ação: {string.Join(",", acao.Animacao.Vida)}");
            Verdade(acao.Animacao.Vida[11] == -1, "o dano no vilão tem que continuar");
        });
        Teste("ajuste automático: encurta só as de exemplo que passam do alcance novo, e uma vez só", () =>
        {
            var m = new Mesa { Sistema = Sistemas.Dnd };
            m.Skills.Add(new Skill { Id = 1, Nome = "Raio de Fogo", Sistema = Sistemas.Dnd, Alcance = 24 }); // versão antiga (D&D original)
            m.Skills.Add(new Skill { Id = 2, Nome = "Bola de Fogo", Sistema = Sistemas.Dnd, Alcance = 7 });   // mestre encurtou na mão
            m.Skills.Add(new Skill { Id = 3, Nome = "Raio do Mestre", Sistema = Sistemas.Dnd, Alcance = 10 }); // não é de exemplo
            m.Equipamentos.Add(new Equipamento { Id = 4, Nome = "Arco Curto", Tipo = TipoEquipamento.Arma, Alcance = 12 });
            Verdade(Exemplos.AjustarDados(m), "não ajustou");
            Igual(6, m.Skills[0].Alcance); Igual(7, m.Skills[1].Alcance); Igual(10, m.Skills[2].Alcance); Igual(8, m.Equipamentos[0].Alcance);
            Verdade(m.Log.Any(l => l.Texto.Contains("Raio de Fogo 24→6")), "faltou a crônica");
            m.Skills[0].Alcance = 9;   // depois o mestre aumentou de novo: fica
            Verdade(!Exemplos.AjustarDados(m), "rodou duas vezes");
            Igual(9, m.Skills[0].Alcance);
        });
    }
}
