using RpgTabuleiro.Dominio;

namespace RpgTabuleiro.Api;

/// <summary>Quem está fazendo o pedido: o mestre (dono da mesa), um jogador ou alguém de fora.</summary>
public record Quem(bool Mestre, Jogador? Jogador)
{
    /// <summary>Quem a conta é nesta mesa. Sem conta ou de fora: nem mestre nem jogador.</summary>
    public static Quem De(Mesa m, Guid? conta) => conta is not Guid c
        ? new Quem(false, null)
        : new Quem(m.DonoId == c, m.Jogadores.FirstOrDefault(j => j.ContaId == c));
    /// <summary>Faz parte da mesa. Quem é de fora não vê nem mexe em nada (só entra pelo convite).</summary>
    public bool Membro => Mestre || Jogador != null;
    public bool PodeControlar(Personagem p) => Mestre || (Jogador != null && p.JogadorId == Jogador.Id);
    public void ExigirMestre() { if (!Mestre) throw new UnauthorizedAccessException("Só o mestre pode fazer isso."); }
}
