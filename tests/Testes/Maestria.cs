using RpgTabuleiro.Dominio;
using static Ajuda;

/// <summary>D&D: maestria de armas.</summary>
public static class TestesMaestria
{
    public static void Rodar()
    {
        Teste("maestria: padrão do SRD pelo nome da arma", () =>
        {
            Igual("derrubar", Maestria.PadraoPeloNome("Cajado de Freixo"));
            Igual("trespassar", Maestria.PadraoPeloNome("Machado de Guerra"));
            Igual("enfraquecer", Maestria.PadraoPeloNome("Espada Longa"));
            Igual("empurrar", Maestria.PadraoPeloNome("Clava Grande"));
            Igual("atrasar", Maestria.PadraoPeloNome("Clava"));
            Verdade(Maestria.PadraoPeloNome("Mordida") == null, "arma natural ganhou maestria");
            var m = new Mesa(); Exemplos.Preencher(m); Exemplos.ParaDnd(m);
            Verdade(m.Equipamentos.Any(e => e.Maestria == "derrubar"), "mesa nova sem maestria nas armas");
        });
        Teste("maestria derrubar: acertou e o alvo fraco cai", () =>
        {
            Verdade(AlgumaSemente(sd =>
            {
                var (m, motor) = Maestro("derrubar", 1, sd);
                motor.Atacar(m, 10, new Pos(1, 2));
                return UltimoAtaque(m).Contains("foi ao chão") && m.Combate!.Estado(11).Condicoes.Any(c => c.Tipo == "derrubado");
            }), "nunca derrubou");
        });
        Teste("maestria raspão: errou e ainda tira o modificador", () =>
        {
            Verdade(AlgumaSemente(sd =>
            {
                var (m, motor) = Maestro("raspao", 30, sd);
                int antes = m.Personagem(11)!.VidaAtual;
                motor.Atacar(m, 10, new Pos(1, 2));
                return UltimoAtaque(m).Contains("raspão") && m.Personagem(11)!.VidaAtual == antes - 3;
            }), "o raspão não tirou 3");
        });
        Teste("maestria empurrar: o orc vai 2 casas para trás", () =>
        {
            Verdade(AlgumaSemente(sd =>
            {
                var (m, motor) = Maestro("empurrar", 1, sd);
                motor.Atacar(m, 10, new Pos(1, 2));
                return Acertou(m) && m.Personagem(11)!.Vivo && m.Personagem(11)!.X == 3;
            }), "não empurrou");
        });
        Teste("maestria trespassar: o golpe emenda no inimigo do lado", () =>
        {
            Verdade(AlgumaSemente(sd =>
            {
                var (m, motor) = Maestro("trespassar", 1, sd);
                m.Personagens.Add(new Personagem { Id = 12, Nome = "Orc 2", Npc = true, ArmaId = 1, X = 1, Y = 3, VidaAtual = 15, Dnd = new FichaDnd { VidaMax = 15, Ca = 1 } });
                motor.Atacar(m, 10, new Pos(1, 2));
                return m.Log.Any(l => l.Texto.Contains("Trespassar") && l.Texto.Contains("Orc 2"));
            }), "não trespassou");
        });
        Teste("maestria enfraquecer e atormentar mexem na próxima rolagem; desligada não faz nada", () =>
        {
            Verdade(AlgumaSemente(sd =>
            {
                var (m, motor) = Maestro("enfraquecer", 1, sd);
                motor.Atacar(m, 10, new Pos(1, 2));
                return Acertou(m) && m.Combate!.Estado(11).ProximaRolagem == "desvantagem";
            }), "enfraquecer não deu desvantagem");
            Verdade(AlgumaSemente(sd =>
            {
                var (m, motor) = Maestro("atormentar", 1, sd);
                motor.Atacar(m, 10, new Pos(1, 2));
                return Acertou(m) && m.Combate!.Estado(10).ProximaRolagem == "vantagem";
            }), "atormentar não deu vantagem");
            for (int sd = 1; sd <= 10; sd++)
            {
                var (m, motor) = Maestro("empurrar", 1, sd);
                m.MaestriaArmas = false;
                motor.Atacar(m, 10, new Pos(1, 2));
                Igual(1, m.Personagem(11)!.X!.Value, "empurrou com a maestria desligada:");
            }
        });
        Teste("maestria corte duplo: a segunda arma leve não gasta a ação bônus", () =>
        {
            var (m, motor) = Maestro("corteDuplo", 1);
            var adaga = m.Equipamento(1)!; adaga.Propriedades.Add("leve");
            m.Personagem(10)!.SecundariaId = 1;
            motor.Atacar(m, 10, new Pos(1, 2));
            if (m.Personagem(11)!.Vivo) motor.Atacar(m, 10, new Pos(1, 2), secundaria: true);
            Verdade(!m.Combate!.Estado(10).BonusUsada, "gastou a ação bônus");
        });
    }
}
