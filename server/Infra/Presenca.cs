using System.Collections.Concurrent;
using Microsoft.AspNetCore.SignalR;

namespace RpgTabuleiro.Infra;

/// <summary>
/// Quem está conectado agora (tempo real): para o painel do administrador ("jogando agora")
/// e para derrubar na hora quem foi suspenso. Fica só na memória.
/// </summary>
public class Presenca
{
    private record Conexao(Guid? Conta, HubCallerContext Contexto) { public string? Mesa { get; set; } }
    private readonly ConcurrentDictionary<string, Conexao> _conexoes = new();

    public void Conectou(HubCallerContext ctx) => _conexoes[ctx.ConnectionId] = new(Contas.IdDe(ctx.User), ctx);
    public void Saiu(string conexaoId) => _conexoes.TryRemove(conexaoId, out _);
    public void Entrou(string conexaoId, string mesaId) { if (_conexoes.TryGetValue(conexaoId, out var c)) c.Mesa = mesaId; }

    /// <summary>Pessoas diferentes conectadas e mesas com alguém dentro.</summary>
    public (int Pessoas, int Mesas) Agora()
    {
        var l = _conexoes.Values.ToList();
        return (l.Select(c => c.Conta).Where(c => c != null).Distinct().Count(),
                l.Select(c => c.Mesa).Where(m => m != null).Distinct().Count());
    }

    /// <summary>Fecha as conexões de tempo real dessa conta (a tela tenta voltar e recebe "entre de novo").</summary>
    public void Derrubar(Guid conta)
    {
        foreach (var c in _conexoes.Values.Where(c => c.Conta == conta).ToList()) c.Contexto.Abort();
    }
}
