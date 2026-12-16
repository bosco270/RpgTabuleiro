using RpgTabuleiro.Dominio;
using RpgTabuleiro.Infra;

namespace RpgTabuleiro.Api;

/// <summary>
/// Rotas de dentro de uma mesa (/api/mesas/{id}/...). Cada área fica num arquivo Endpoints.Area.cs;
/// aqui ficam só o registro delas e os ajudantes que todas usam (quem é quem, Mutacao, Tratar).
/// </summary>
public static partial class Endpoints
{
    public static void Mapear(WebApplication app)
    {
        var api = app.MapGroup("/api");

        // ----------------------------------------------------------------- mesas
        var mesa = api.MapGroup("/mesas/{id}");

        mesa.MapGet("", (string id, HttpContext ctx, MesaStore store) => Tratar(async () =>
            Results.Ok(await store.Ler(id, m => { var q = Membro(m, ctx); return Visao.Para(m, q.Mestre, q.Jogador?.Id); }))));

        mesa.MapGet("/eu", (string id, HttpContext ctx, MesaStore store) => Tratar(async () =>
            Results.Ok(await store.Ler(id, m =>
            {
                var q = Membro(m, ctx);
                return new { Papel = q.Mestre ? "mestre" : "jogador", JogadorId = q.Jogador?.Id };
            }))));

        mesa.MapPut("/eu", (string id, EuDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            if (q.Mestre && q.Jogador == null) { if (dto.Skin != null) m.SkinMestre = dto.Skin; return; }
            var j = q.Jogador ?? throw new UnauthorizedAccessException("Entre na mesa primeiro.");
            if (!string.IsNullOrWhiteSpace(dto.Nome)) j.Nome = Limitar(dto.Nome, 30);
            if (dto.Cor != null) j.Cor = dto.Cor;
            if (dto.Skin != null) j.Skin = dto.Skin;
        }));


        MapearPersonagens(mesa);
        MapearSkills(mesa);
        MapearEquipamentos(mesa);
        MapearMapa(mesa);
        MapearImagens(mesa);
        MapearJornada(mesa);
        MapearCombate(mesa);
        MapearArquetipos(mesa);
        MapearCronica(mesa);
    }

    // ================================================================= ajudantes
    /// <summary>Quem a sessão (cookie) é nesta mesa.</summary>
    public static Quem Identificar(Mesa m, HttpContext ctx) => Quem.De(m, Contas.IdDe(ctx.User));

    /// <summary>Como Identificar, mas quem é de fora recebe "mesa não encontrada" (não confirma que ela existe).</summary>
    public static Quem Membro(Mesa m, HttpContext ctx) =>
        Identificar(m, ctx) is { Membro: true } q ? q : throw new KeyNotFoundException();

    internal static void Controla(Mesa m, Quem q, int personagemId)
    {
        var p = m.Personagem(personagemId) ?? throw new RegraException("Personagem não encontrado.");
        if (!q.PodeControlar(p)) throw new UnauthorizedAccessException($"Você não controla {p.Nome}.");
    }

    internal static Task<IResult> Mutacao(MesaStore store, string id, HttpContext ctx, Action<Mesa, Quem> acao) =>
        Mutacao(store, id, ctx, false, acao);

    /// <param name="desfazivel">Ação de combate: o mestre pode desfazer depois.</param>
    internal static Task<IResult> Mutacao(MesaStore store, string id, HttpContext ctx, bool desfazivel, Action<Mesa, Quem> acao) =>
        Tratar(async () =>
        {
            await store.Mutar(id, m =>
            {
                acao(m, Membro(m, ctx));
                // quem estava na vez caiu ou saiu do tabuleiro durante a ação: a vez passa sozinha
                if (m.Combate?.Ativo == true) ctx.RequestServices.GetService<MotorCombate>()?.ConferirVez(m);
                return true;
            }, desfazivel);
            return Results.Ok(new { ok = true });
        });

    internal static async Task<IResult> Tratar(Func<Task<IResult>> f)
    {
        try { return await f(); }
        catch (RegraException ex) { return Results.BadRequest(new { mensagem = ex.Message }); }
        catch (UnauthorizedAccessException ex) { return Results.Json(new { mensagem = ex.Message }, statusCode: 403); }
        catch (KeyNotFoundException) { return Results.NotFound(new { mensagem = "Ela não existe ou você ainda não está nela. Se um amigo te chamou, peça a ele o link de convite." }); }
    }

    internal static string Limitar(string s, int max) => s.Length > max ? s[..max] : s;
}
