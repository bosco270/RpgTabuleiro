namespace RpgTabuleiro.Dominio;

// Tipos básicos usados em todo o jogo: atributos, categorias e posição na grade.
// Tudo isso é salvo dentro do documento da mesa (jsonb), veja Infra/Banco.cs.

/// <summary>Os seis atributos do D&D.</summary>
public enum Atributo { For, Des, Con, Int, Sab, Car }

/// <summary>Sistema de regras da mesa.</summary>
public static class Sistemas
{
    public const string Legado = "legado", Dnd = "dnd";
}

/// <summary>No D&D o Amuleto é qualquer item mágico (anel, amuleto, capa, botas...) e o Escudo vai na mão livre.</summary>
public enum TipoEquipamento { Arma, Armadura, Amuleto, Escudo }

public enum CategoriaSkill { Dano, Cura, Buff, Teleporte, Invocacao }

/// <summary>Formato da área que a skill atinge no tabuleiro.</summary>
public enum FormatoArea
{
    Alvo,   // uma casa só
    Raio,   // círculo em volta da casa escolhida
    Linha,  // reta saindo do conjurador
    Cone,   // leque saindo do conjurador
    Livre,  // desenho do mestre (hitbox): casas em volta do conjurador, girando para onde ele mira
}

/// <summary>Proprio = só quem usa (autobuff), em qualquer formato.</summary>
public enum AlvoPermitido { Inimigos, Aliados, Todos, Proprio }

public record Pos(int X, int Y);
