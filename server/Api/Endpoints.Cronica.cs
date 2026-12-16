using RpgTabuleiro.Dominio;
using RpgTabuleiro.Infra;

namespace RpgTabuleiro.Api;

/// <summary>Rotas da crônica: mensagens, rolagens de dados e o log.</summary>
public static partial class Endpoints
{
    private static void MapearCronica(RouteGroupBuilder mesa)
    {
        // ------------------------------------------------------------------- log
        mesa.MapDelete("/log", (string id, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Log.Clear();
            MotorCombate.Registrar(m, "sistema", "🧹 O mestre limpou a crônica.");
        }));

        mesa.MapPost("/log/narrar", (string id, TextoDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            if (string.IsNullOrWhiteSpace(dto.Texto)) return;
            MotorCombate.Registrar(m, "narracao", $"📜 {Limitar(dto.Texto, 1000)}").Som = "pagina";
        }));

        mesa.MapPost("/log/falar", (string id, TextoDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            if (string.IsNullOrWhiteSpace(dto.Texto)) return;
            var nome = q.Jogador?.Nome ?? (q.Mestre ? "Mestre" : throw new UnauthorizedAccessException("Entre na mesa primeiro."));
            string? cor = q.Jogador?.Cor;
            int? pid = null;
            // o mestre pode falar como um NPC (ou qualquer personagem)
            if (q.Mestre && dto.ComoPersonagemId is int como && m.Personagem(como) is { } npc) { nome = npc.Nome; cor = npc.Cor; pid = npc.Id; }
            bool sussurro = dto.ParaMestre || dto.ParaJogadorId != null;
            string para = dto.ParaJogadorId is int pj && m.Jogadores.FirstOrDefault(j => j.Id == pj) is { } jd ? jd.Nome : "o mestre";
            var e = MotorCombate.Registrar(m, "fala", sussurro
                ? $"🤫 {nome} → {para}: {Limitar(dto.Texto, 400)}"
                : $"💬 {nome}: {Limitar(dto.Texto, 400)}");
            e.Autor = nome; e.Cor = cor; e.Som = "fala"; e.PersonagemId = pid;
            if (sussurro)
            {
                e.Privado = true;
                if (q.Jogador != null) e.Jogadores.Add(q.Jogador.Id);
                if (dto.ParaJogadorId is int alvoJ) e.Jogadores.Add(alvoJ);
            }
        }));

        mesa.MapPost("/rolar", (string id, RolarDto dto, HttpContext ctx, MesaStore store, Dados dados) => Mutacao(store, id, ctx, (m, q) =>
        {
            if (!q.Mestre && q.Jogador == null) throw new UnauthorizedAccessException("Entre na mesa primeiro.");
            var expr = Dados.Interpretar(dto.Expressao ?? "") ?? throw new RegraException("Não entendi o dado. Exemplos: d20, 2d6+3, 3d4-1.");
            string nome = q.Jogador?.Nome ?? "Mestre";
            string skin = q.Jogador?.Skin ?? m.SkinMestre;
            if (dto.PersonagemId is int pid && m.Personagem(pid) is { } p && q.PodeControlar(p))
            { nome = p.Nome; skin = MotorCombate.SkinDe(m, p); }
            var r = dados.Rolar(expr.qtd, expr.faces, expr.bonus, rotulo: nome, skin: skin);
            var e = MotorCombate.Registrar(m, "rolagem", Narrador.RolagemLivre(nome, r, dto.Motivo == null ? null : Limitar(dto.Motivo, 80))
                + (dto.Secreto && q.Mestre ? "  🔒 (só o mestre vê)" : ""), new() { r });
            e.Autor = nome; e.Cor = q.Jogador?.Cor;
            if (dto.Secreto && q.Mestre) e.Privado = true;
        }));
    }
}
