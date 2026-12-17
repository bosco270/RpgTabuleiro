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
