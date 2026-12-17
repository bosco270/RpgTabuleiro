using RpgTabuleiro.Dominio;
using static Ajuda;

/// <summary>D&D: concentração (uma por vez; dano pede teste de CON; cair ou soltar encerra).</summary>
public static class TestesConcentracao
{
    static Skill Bencao() => new() { Id = 30, Nome = "Bênção", Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Buff, Atributo = Atributo.Sab, Quantidade = 0,
        DuracaoBuff = 3, Alcance = 0, Afeta = AlvoPermitido.Aliados, Condicao = "abencoado", Concentracao = true };
    static Skill Escudo() => new() { Id = 31, Nome = "Escudo Arcano", Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Buff, Atributo = Atributo.Des, Quantidade = 2,
        DuracaoBuff = 3, Alcance = 0, Afeta = AlvoPermitido.Proprio, Teste = "nenhum", Uso = "bonus", Concentracao = true };

    static (Mesa, MotorCombate, Personagem) Concentrado()
    {
        var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
        m.Skills.Add(Bencao()); m.Skills.Add(Escudo());
        var h = m.Personagem(10)!; h.SkillIds.AddRange(new[] { 30, 31 });
        motor.UsarSkill(m, 10, 30, new Pos(0, 1));
        return (m, motor, h);
    }

    static bool Abencoado(Mesa m) => m.Combate!.Estado(10).Condicoes.Any(c => c.Tipo == "abencoado");

    public static void Rodar()
    {
        Console.WriteLine("\nConcentração");
        Teste("skill de concentração marca quem concentra e o efeito que ela deixou", () =>
        {
            var (m, _, _) = Concentrado();
            Igual("Bênção", m.Combate!.Estado(10).Concentrando?.Nome);
            Verdade(m.Combate.Estado(10).Condicoes.Any(c => c.Tipo == "abencoado" && c.Concentracao == 10), "a bênção não ficou marcada");
        });
        Teste("outra skill de concentração encerra a primeira (uma por vez)", () =>
        {
            var (m, motor, _) = Concentrado();
            motor.UsarSkill(m, 10, 31, new Pos(0, 1));
            Verdade(!Abencoado(m), "a bênção continuou");
            Igual("Escudo Arcano", m.Combate!.Estado(10).Concentrando?.Nome);
            Verdade(m.Log.Any(l => l.Texto.Contains("larga [Bênção]")), "a crônica não avisou a troca");
        });
        Teste("dano grande: falha no teste de CON e o efeito some; buff sem concentração fica", () =>
        {
            var (m, motor, _) = Concentrado();
            m.Combate!.Estado(10).Buffs.Add(new Buff { Nome = "Fúria", Atributo = Atributo.For, Valor = 3, TurnosRestantes = 2 }); // não exige concentração
            m.Combate!.DanoNaConcentracao.Add((10, 200)); // CD 100: impossível
            motor.ConferirConcentracao(m);
            Verdade(!Abencoado(m), "a bênção continuou");
            Verdade(m.Combate.Estado(10).Concentrando == null, "continuou concentrado");
            Verdade(m.Combate.Estado(10).Buffs.Any(b => b.Nome == "Fúria"), "a Fúria (sem concentração) sumiu junto");
            Verdade(m.Log.Any(l => l.Texto.Contains("perde a concentração") && l.Rolagens.Count > 0), "a crônica não mostrou o teste");
        });
        Teste("dano pequeno com CON alta: segura a concentração (CD mínima 10)", () =>
        {
            var (m, motor, h) = Concentrado();
            h.Dnd.Con = 30;
            m.Combate!.DanoNaConcentracao.Add((10, 3));
            motor.ConferirConcentracao(m);
            Verdade(Abencoado(m), "perdeu a bênção");
            Verdade(m.Log.Any(l => l.Texto.Contains("segura a concentração") && l.Texto.Contains("CD 10")), "a CD não foi 10");
        });
        Teste("veneno no começo do turno também pede o teste", () =>
        {
            var (m, motor, _) = Concentrado();
            motor.AplicarCondicao(m, m.Personagem(10)!, "envenenado");
            motor.Passar(m, 10); motor.Passar(m, 11); // volta para o herói: o veneno morde
            motor.ConferirVez(m);
            Verdade(m.Log.Any(l => l.Rolagens.Any(r => r.Rotulo.StartsWith("Concentração"))), "não rolou o teste de CON");
        });
        Teste("quem concentra cai: a concentração acaba", () =>
        {
            var (m, motor, h) = Concentrado();
            h.VidaAtual = 0;
            motor.ConferirConcentracao(m);
            Verdade(!Abencoado(m), "a bênção continuou");
            Verdade(m.Log.Any(l => l.Texto.Contains("caiu e perde a concentração")), "a crônica não avisou");
        });
        Teste("soltar a concentração tira o efeito; sem concentração dá erro claro", () =>
        {
            var (m, motor, _) = Concentrado();
            motor.SoltarConcentracao(m, 10);
            Verdade(!Abencoado(m), "a bênção continuou");
            Recusa(() => motor.SoltarConcentracao(m, 10), "não está concentrado");
        });
        Teste("o efeito acabou sozinho: a concentração some sem aviso", () =>
        {
            var (m, motor, _) = Concentrado();
            m.Combate!.Estado(10).Condicoes.Clear();
            motor.ConferirConcentracao(m);
            Verdade(m.Combate.Estado(10).Concentrando == null, "ficou concentrado em nada");
        });
        Teste("buff de CA e de acerto somam direto; não mexem no atributo", () =>
        {
            var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
            var h = m.Personagem(10)!;
            int ca = RegrasDnd.Ca(h, m), acerto = RegrasDnd.AcertoArma(h, m.Equipamento(h.ArmaId), m), des = RegrasDnd.Valor(h, Atributo.Des, m);
            var e = m.Combate!.Estado(10);
            e.Buffs.Add(new Buff { Nome = "Escudo da Fé", Em = "ca", Valor = 2, TurnosRestantes = 2, Atributo = Atributo.Des });
            e.Buffs.Add(new Buff { Nome = "Mira", Em = "acerto", Valor = 1, TurnosRestantes = 2 });
            Igual(ca + 2, RegrasDnd.Ca(h, m), "CA:");
            Igual(acerto + 1, RegrasDnd.AcertoArma(h, m.Equipamento(h.ArmaId), m), "acerto:");
            Igual(des, RegrasDnd.Valor(h, Atributo.Des, m), "DES mudou:");
        });
        Teste("buff de dano extra soma em cada golpe com arma e aparece na crônica", () =>
        {
            var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
            m.Personagem(11)!.VidaAtual = 99;
            m.Combate!.Estado(10).Buffs.Add(new Buff { Nome = "Fúria", Em = "dano", Valor = 2, Faces = 1, TurnosRestantes = 2 });
            m.Combate.Estado(10).Buffs.Add(new Buff { Nome = "Grito", Em = "dano", Valor = 1, Faces = 4, TurnosRestantes = 2 });
            motor.Atacar(m, 10, new Pos(1, 1));
            var t = UltimoAtaque(m);
            Verdade(!Acertou(m) || (t.Contains("2 (Fúria)") && t.Contains("(Grito)")), $"o dano extra não apareceu: {t}");
            Verdade(!Acertou(m) || m.Log.Last(l => l.Texto.Contains("atacou")).Rolagens.Any(r => r.Rotulo.StartsWith("Grito")), "o 1d4 do Grito não rolou");
        });
        Teste("ajuste 9: Grito de Guerra +1d4 de dano, Fúria Orc +2 de dano, Velocidade +2 na CA (só se ainda como vieram)", () =>
        {
            var m = new Mesa { Sistema = Sistemas.Dnd, AjustesFeitos = 8 };
            Skill B(int id, string nome, Atributo a, int q = 2) => new() { Id = id, Nome = nome, Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Buff, Atributo = a, Quantidade = q };
            m.Skills.Add(B(1, "Grito de Guerra", Atributo.For)); m.Skills.Add(B(2, "Fúria Orc", Atributo.For));
            m.Skills.Add(B(3, "Velocidade", Atributo.Des)); m.Skills.Add(B(4, "Velocidade", Atributo.Des, 3)); // o mestre mexeu
            Exemplos.AjustarDados(m);
            Verdade(m.Skills[0] is { BuffEm: "dano", Quantidade: 1, Faces: 4 }, "Grito");
            Verdade(m.Skills[1] is { BuffEm: "dano", Quantidade: 2, Faces: 1 }, "Fúria");
            Verdade(m.Skills[2].BuffEm == "ca" && m.Skills[3].BuffEm == "", "Velocidade");
        });
        Teste("debuff com resistência: o inimigo que passa escapa do valor e da condição; quem falha fica com os dois", () =>
        {
            bool passou = false, falhou = false;
            for (int seed = 1; seed <= 40 && !(passou && falhou); seed++)
            {
                var (m, motor) = Duelo(seed); motor.Iniciar(m); Ordem(m, motor, 10, 11);
                m.Skills.Add(new Skill { Id = 40, Nome = "Perdição", Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Buff, Formato = FormatoArea.Alvo, Alcance = 6,
                    Quantidade = -1, BuffEm = "acerto", DuracaoBuff = 3, Afeta = AlvoPermitido.Inimigos, Condicao = "amaldicoado", Teste = "resistencia", Resistencia = Atributo.Sab });
                m.Personagem(10)!.SkillIds.Add(40);
                motor.UsarSkill(m, 10, 40, new Pos(1, 1));
                var e = m.Combate!.Estado(11);
                var log = m.Log.Last(l => l.Tipo == "buff");
                Verdade(log.Rolagens.Any(r => r.Rotulo == "Resistência · Vilão"), "o vilão não rolou");
                if (log.Texto.Contains("passou, nada"))
                {
                    passou = true;
                    Verdade(e.Buffs.Count == 0 && !e.Condicoes.Any(c => c.Tipo == "amaldicoado"), "passou e pegou mesmo assim");
                }
                else
                {
                    falhou = true;
                    Verdade(e.Buffs.Any(b => b.Em == "acerto" && b.Valor == -1) && e.Condicoes.Any(c => c.Tipo == "amaldicoado"), "falhou e não pegou");
                }
            }
            Verdade(passou && falhou, $"em 40 rolagens não viu os dois casos (passou {passou}, falhou {falhou})");
        });
        Teste("debuff com resistência: aliado nunca rola, aceita o efeito", () =>
        {
            var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
            m.Skills.Add(new Skill { Id = 41, Nome = "Prece", Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Buff, Alcance = 0, Quantidade = 1, BuffEm = "ca",
                DuracaoBuff = 2, Afeta = AlvoPermitido.Proprio, Teste = "resistencia", Resistencia = Atributo.Sab });
            m.Personagem(10)!.SkillIds.Add(41);
            motor.UsarSkill(m, 10, 41, new Pos(0, 1));
            Verdade(m.Log.Last(l => l.Tipo == "buff").Rolagens.Count == 0, "rolou resistência para si mesmo");
            Verdade(m.Combate!.Estado(10).Buffs.Any(b => b.Em == "ca"), "o buff não pegou");
        });
        Teste("ajuste 10: as de exemplo que pegam inimigo pedem resistência e ganham 1 turno (só se ainda como vieram)", () =>
        {
            var m = new Mesa { Sistema = Sistemas.Dnd, AjustesFeitos = 9 };
            Skill D(int id, string nome, string cond, int dur) => new() { Id = id, Nome = nome, Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Buff,
                Afeta = AlvoPermitido.Inimigos, Condicao = cond, DuracaoBuff = dur };
            m.Skills.Add(D(1, "Causar Medo", "amedrontado", 2)); m.Skills.Add(D(2, "Uivo Aterrorizante", "amedrontado", 1));
            m.Skills.Add(D(3, "Cegueira", "cego", 5)); // o mestre mexeu
            Exemplos.AjustarDados(m);
            Verdade(m.Skills[0] is { Teste: "resistencia", Resistencia: Atributo.Sab, DuracaoBuff: 3 }, "Causar Medo");
            Verdade(m.Skills[1] is { Teste: "resistencia", DuracaoBuff: 2 }, "Uivo");
            Verdade(m.Skills[2] is { Teste: "ataque", DuracaoBuff: 5 }, "mexeu na Cegueira editada");
        });
        Teste("ajuste 8: as de exemplo do SRD passam a exigir concentração", () =>
        {
            var m = new Mesa { Sistema = Sistemas.Dnd, AjustesFeitos = 7 };
            m.Skills.Add(new Skill { Id = 1, Nome = "Bênção", Sistema = Sistemas.Dnd });
            m.Skills.Add(new Skill { Id = 2, Nome = "Grito de Guerra", Sistema = Sistemas.Dnd, DuracaoBuff = 3 });
            Exemplos.AjustarDados(m);
            Verdade(m.Skills[0].Concentracao && !m.Skills[1].Concentracao, "marcou errado");
        });
    }
}
