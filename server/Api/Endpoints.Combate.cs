using RpgTabuleiro.Dominio;
using RpgTabuleiro.Infra;

namespace RpgTabuleiro.Api;

/// <summary>Rotas do combate (iniciar, mover, atacar, skill) e do resumo e saque do fim.</summary>
public static partial class Endpoints
{
    private static void MapearCombate(RouteGroupBuilder mesa)
    {
        // --------------------------------------------------------------- combate
        mesa.MapPost("/combate/iniciar", (string id, HttpContext ctx, MesaStore store, MotorCombate motor) =>
            Mutacao(store, id, ctx, desfazivel: true, acao: (m, q) => { q.ExigirMestre(); motor.Iniciar(m); }));

        mesa.MapPost("/combate/encerrar", (string id, HttpContext ctx, MesaStore store, MotorCombate motor) =>
            Mutacao(store, id, ctx, desfazivel: true, acao: (m, q) => { q.ExigirMestre(); motor.Encerrar(m); }));

        mesa.MapPost("/combate/mover", (string id, AcaoDto dto, HttpContext ctx, MesaStore store, MotorCombate motor) =>
            Mutacao(store, id, ctx, desfazivel: true, acao: (m, q) => { Controla(m, q, dto.PersonagemId); motor.Mover(m, dto.PersonagemId, new Pos(dto.X, dto.Y)); }));

        mesa.MapPost("/combate/atacar", (string id, AcaoDto dto, HttpContext ctx, MesaStore store, MotorCombate motor) =>
            Mutacao(store, id, ctx, desfazivel: true, acao: (m, q) => { Controla(m, q, dto.PersonagemId); motor.Atacar(m, dto.PersonagemId, new Pos(dto.X, dto.Y), dto.Secundaria); }));

        mesa.MapPost("/combate/skill", (string id, AcaoDto dto, HttpContext ctx, MesaStore store, MotorCombate motor) =>
            Mutacao(store, id, ctx, desfazivel: true, acao: (m, q) =>
            {
                Controla(m, q, dto.PersonagemId);
                motor.UsarSkill(m, dto.PersonagemId, dto.SkillId ?? throw new RegraException("Escolha a skill."), new Pos(dto.X, dto.Y));
            }));


        mesa.MapPost("/combate/disparada", (string id, PassarDto dto, HttpContext ctx, MesaStore store, MotorCombate motor) =>
            Mutacao(store, id, ctx, desfazivel: true, acao: (m, q) => { Controla(m, q, dto.PersonagemId); motor.Disparada(m, dto.PersonagemId); }));

        mesa.MapPost("/personagens/{pid:int}/vantagem", (string id, int pid, VantagemDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            MotorCombate.DarVantagem(m, m.Personagem(pid) ?? throw new RegraException("Personagem não encontrado."), dto.Tipo ?? "");
        }));

        // ------------------------------------------------------------- resumo e saque
        mesa.MapPost("/resumo/diario", (string id, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var r = m.Resumo ?? throw new RegraException("Ainda não terminou nenhum combate.");
            var pagina = m.Diario.Where(x => !x.Arquivada).OrderByDescending(x => x.Data).FirstOrDefault();
            if (pagina == null) m.Diario.Add(pagina = new PaginaDiario { Id = m.NovoId(), Titulo = $"Sessão {m.Diario.Count + 1}" });
            var texto = MotorCombate.ResumoEmTexto(r);
            if (!pagina.Destaques.Contains(texto)) pagina.Destaques.Add(texto);
        }));
        mesa.MapDelete("/mapa/saques", (string id, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Mapa.Saques.Clear();
        }));

        mesa.MapPost("/desfazer", (string id, HttpContext ctx, MesaStore store) => Tratar(async () =>
        {
            var m = store.Obter(id) ?? throw new KeyNotFoundException();
            if (!Identificar(m, ctx).Mestre) throw new UnauthorizedAccessException("Só o mestre pode desfazer.");
            var desc = await store.Desfazer(id);
            return Results.Ok(new { desfeito = desc });
        }));
    }
}
