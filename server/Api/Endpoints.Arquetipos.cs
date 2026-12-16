using RpgTabuleiro.Dominio;
using RpgTabuleiro.Infra;

namespace RpgTabuleiro.Api;

/// <summary>Rotas dos arquétipos (modelos opcionais de herói, só o mestre edita).</summary>
public static partial class Endpoints
{
    private static void MapearArquetipos(RouteGroupBuilder mesa)
    {
        // ---------------------------------------------------------------- sistema de regras
        // --------------------------------------------------------------- arquétipos (D&D, só o mestre)
        mesa.MapPost("/arquetipos", (string id, Arquetipo dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            if (m.Arquetipos.Count >= 40) throw new RegraException("Já são 40 arquétipos. Apague algum antes.");
            var a = new Arquetipo { Id = m.NovoId() };
            CopiarArquetipo(dto, a, m);
            m.Arquetipos.Add(a);
        }));
        mesa.MapPut("/arquetipos/{aid:int}", (string id, int aid, Arquetipo dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            CopiarArquetipo(dto, m.Arquetipos.FirstOrDefault(x => x.Id == aid) ?? throw new RegraException("Arquétipo não encontrado."), m);
        }));
        mesa.MapPost("/arquetipos/{aid:int}/duplicar", (string id, int aid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var o = m.Arquetipos.FirstOrDefault(x => x.Id == aid) ?? throw new RegraException("Arquétipo não encontrado.");
            var a = new Arquetipo { Id = m.NovoId() };
            CopiarArquetipo(o, a, m);
            a.Nome = Limitar($"{o.Nome} (cópia)", 40);
            m.Arquetipos.Insert(m.Arquetipos.IndexOf(o) + 1, a);
        }));
        mesa.MapDelete("/arquetipos/{aid:int}", (string id, int aid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Arquetipos.RemoveAll(x => x.Id == aid);
        }));
        // estilo montado por um jogador: o mestre aprova (o herói passa a usar) ou recusa
        mesa.MapPost("/arquetipos/{aid:int}/aprovar", (string id, int aid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            CriacaoHeroi.AprovarEstilo(m, m.Arquetipos.FirstOrDefault(x => x.Id == aid) ?? throw new RegraException("Arquétipo não encontrado."));
        }));
        mesa.MapPost("/arquetipos/{aid:int}/recusar", (string id, int aid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var a = m.Arquetipos.FirstOrDefault(x => x.Id == aid && x.Proposta) ?? throw new RegraException("Proposta não encontrada.");
            m.Arquetipos.Remove(a);
            var quem = m.Jogadores.FirstOrDefault(x => x.Id == a.PropostaPor)?.Nome ?? "o jogador";
            var heroi = m.Personagem(a.PropostaPara ?? 0)?.Nome;
            MotorCombate.Registrar(m, "sistema", $"↩️ O mestre não aprovou o estilo \"{a.Nome}\" de {quem}." + (heroi != null ? $" {heroi} segue com o básico; conversem para ajustar." : ""));
        }));
        // traz de volta os quatro prontos (os que já existem com o mesmo nome ficam como estão)
        mesa.MapPost("/arquetipos/padrao", (string id, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            foreach (var a in Exemplos.ArquetiposPadrao(m))
                if (!m.Arquetipos.Any(x => x.Nome == a.Nome)) m.Arquetipos.Add(a);
        }));

        mesa.MapPut("/sorte-suave", (string id, SorteSuaveDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var modo = dto.Modo is "herois" or "todos" ? dto.Modo : "";
            if (m.SorteSuave == modo) return;
            m.SorteSuave = modo;
            MotorCombate.Registrar(m, "sistema", modo == "" ? "🎲 Sorte suave desligada: os dados de dano e cura voltam a rolar livres."
                : $"🎲 Sorte suave ligada{(modo == "herois" ? " para os heróis" : " para todos")}: dado de dano ou cura nunca rola menos que a metade.");
        }));
        mesa.MapPut("/maestria", (string id, AtivarDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            if (m.MaestriaArmas == dto.Ativa) return;
            m.MaestriaArmas = dto.Ativa;
            MotorCombate.Registrar(m, "sistema", dto.Ativa ? "⚔️ Maestria de armas ligada: cada arma usa o efeito dela ao acertar."
                : "⚔️ Maestria de armas desligada.");
        }));
        mesa.MapPost("/descanso-curto", (string id, HttpContext ctx, MesaStore store, MotorCombate motor) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            motor.DescansoCurto(m);
        }));

        mesa.MapPost("/combate/passar", (string id, PassarDto dto, HttpContext ctx, MesaStore store, MotorCombate motor) =>
            Mutacao(store, id, ctx, desfazivel: true, acao: (m, q) => { Controla(m, q, dto.PersonagemId); motor.Passar(m, dto.PersonagemId); }));
    }

    private static void CopiarArquetipo(Arquetipo d, Arquetipo a, Mesa m)
    {
        a.Nome = Limitar(string.IsNullOrWhiteSpace(d.Nome) ? "Arquétipo sem nome" : d.Nome, 40);
        a.Descricao = Limitar(d.Descricao ?? "", 600);
        a.DadoVida = d.DadoVida is 6 or 8 or 10 or 12 ? d.DadoVida : 8;
        a.Resistencias = (d.Resistencias ?? new()).Distinct().Take(6).ToList();
        // prioridade: os seis, sem repetir; o que faltar vai no fim
        var ordem = (d.Prioridade ?? new()).Distinct().Where(RegrasDnd.Seis.Contains).ToList();
        a.Prioridade = ordem.Concat(RegrasDnd.Seis.Where(x => !ordem.Contains(x))).ToList();
        a.AtributoMagia = d.AtributoMagia;
        a.Conjurador = RegrasDnd.TiposConjurador.Contains(d.Conjurador) ? d.Conjurador : "nenhum";
        a.AtaquesExtras = Math.Clamp(d.AtaquesExtras, 0, 3);
        a.Deslocamento = Math.Clamp(d.Deslocamento, 1, 20);
        a.ArmaId = Tipo(m, d.ArmaId, TipoEquipamento.Arma);
        a.ArmaduraId = Tipo(m, d.ArmaduraId, TipoEquipamento.Armadura);
        a.SecundariaId = m.Equipamento(d.SecundariaId)?.Tipo is TipoEquipamento.Arma or TipoEquipamento.Escudo ? d.SecundariaId : null;
    }
}
