using System.Text.Json;
using RpgTabuleiro.Dominio;
using RpgTabuleiro.Infra;
using static RpgTabuleiro.Api.Endpoints;

namespace RpgTabuleiro.Api;

/// <summary>Rotas da sessão: votação, tempo de turno e agenda.</summary>
public static partial class EndpointsMesa
{
    private static void MapearSessao(RouteGroupBuilder mesa)
    {
        // ================================================================ VOTAÇÃO
        mesa.MapPost("/votacao", (string id, VotacaoDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var opcoes = dto.Opcoes.Where(o => !string.IsNullOrWhiteSpace(o)).Select(o => Limitar(o.Trim(), 60)).Take(6).ToList();
            if (opcoes.Count < 2) throw new RegraException("Coloque pelo menos 2 opções.");
            m.Votacao = new Votacao { Id = m.NovoId(), Pergunta = Limitar(dto.Pergunta ?? "", 160), Opcoes = opcoes };
            MotorCombate.Registrar(m, "narracao", $"🗳️ Votação: {m.Votacao.Pergunta}\n   " + string.Join(" · ", opcoes)).Som = "pagina";
        }));
        mesa.MapPost("/votacao/votar", (string id, VotoDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            var j = q.Jogador ?? throw new UnauthorizedAccessException("Entre na mesa para votar.");
            var v = m.Votacao is { Aberta: true } vv ? vv : throw new RegraException("Não há votação aberta.");
            if (dto.Opcao < 0 || dto.Opcao >= v.Opcoes.Count) throw new RegraException("Opção inválida.");
            v.Votos[j.Id] = dto.Opcao;
        }));
        mesa.MapPost("/votacao/encerrar", (string id, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var v = m.Votacao ?? throw new RegraException("Não há votação.");
            v.Aberta = false;
            var contagem = v.Opcoes.Select((o, i) => (o, n: v.Votos.Values.Count(x => x == i))).OrderByDescending(x => x.n).ToList();
            MotorCombate.Registrar(m, "narracao", $"🗳️ Resultado: {v.Pergunta}\n" +
                string.Join("\n", contagem.Select((c, i) => $"   {(i == 0 ? "🏆" : "•")} {c.o}: {c.n} voto{(c.n == 1 ? "" : "s")}"))).Som = "pagina";
        }));
        mesa.MapDelete("/votacao", (string id, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Votacao = null;
        }));

        // ================================================================ TEMPO DE TURNO E AGENDA
        mesa.MapPut("/tempo-turno", (string id, TempoDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.TempoTurno = dto.Segundos <= 0 ? 0 : Math.Clamp(dto.Segundos, 15, 600);
            if (m.Combate != null) m.Combate.TurnoComecouEm = DateTime.UtcNow;
        }));
        mesa.MapPut("/agenda", (string id, AgendaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            bool mudouData = m.Agenda.Quando != dto.Quando;
            m.Agenda.Quando = dto.Quando;
            m.Agenda.Observacao = Limitar(dto.Observacao ?? "", 300);
            if (mudouData) m.Agenda.Presencas.Clear();
        }));
        mesa.MapPost("/agenda/presenca", (string id, PresencaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            var j = q.Jogador ?? throw new UnauthorizedAccessException("Entre na mesa primeiro.");
            if (dto.Resposta is not ("vou" or "talvez" or "nao")) throw new RegraException("Responda vou, talvez ou não.");
            m.Agenda.Presencas[j.Id] = dto.Resposta;
        }));
    }
}
