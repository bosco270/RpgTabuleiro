using RpgTabuleiro.Dominio;
using RpgTabuleiro.Infra;

namespace RpgTabuleiro.Api;

/// <summary>Rotas das skills e das propostas de skill dos jogadores.</summary>
public static partial class Endpoints
{
    private static void MapearSkills(RouteGroupBuilder mesa)
    {
        // ---------------------------------------------------------------- skills
        mesa.MapPost("/skills", (string id, Skill dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var s = new Skill { Id = m.NovoId(), Sistema = Sistemas.Dnd };
            CopiarSkill(dto, s);
            m.Skills.Add(s);
        }));

        // skills de exemplo do D&D para mesas antigas: só acrescenta as que faltam (pelo nome); não dá a ninguém
        mesa.MapPost("/skills/exemplos", (string id, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var novas = Exemplos.SkillsDndExemplo(m).Where(s => !m.Skills.Any(x => x.Nome == s.Nome && x.Sistema == Sistemas.Dnd)).ToList();
            if (novas.Count == 0) throw new RegraException("A mesa já tem todas as skills de exemplo.");
            m.Skills.AddRange(novas);
            MotorCombate.Registrar(m, "sistema", $"✨ {novas.Count} skills de exemplo chegaram em Preparar → Skills.");
        }));

        // ------------------------------------------------ propostas de skill dos jogadores
        mesa.MapPut("/propostas", (string id, PropostasDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.JogadoresPropoem = dto.Ligado;
            MotorCombate.Registrar(m, "sistema", dto.Ligado ? "💡 Os jogadores agora podem propor skills para os próprios personagens (pela ficha). O mestre aprova, ajusta ou recusa."
                : "💡 Propostas de skill fechadas.");
        }));
        mesa.MapPost("/skills/propor", (string id, PropostaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            var j = q.Jogador ?? throw new UnauthorizedAccessException("Entre na mesa primeiro.");
            if (!m.JogadoresPropoem) throw new RegraException("O mestre não abriu propostas de skill nesta mesa.");
            var p = m.Personagem(dto.PersonagemId) ?? throw new RegraException("Personagem não encontrado.");
            if (p.JogadorId != j.Id) throw new UnauthorizedAccessException("Só dá para propor skill para o seu personagem.");
            if (m.Skills.Count(s => s.Proposta && s.PropostaPor == j.Id) >= 3) throw new RegraException("Você já tem 3 propostas esperando o mestre.");
            var s = new Skill { Id = m.NovoId(), Sistema = Sistemas.Dnd, Proposta = true, PropostaPor = j.Id, PropostaPara = p.Id };
            CopiarSkill(dto.Skill, s);
            if (s.Categoria == CategoriaSkill.Invocacao) throw new RegraException("Invocação usa o bestiário do mestre: peça para ele montar.");
            m.Skills.Add(s);
            var e = MotorCombate.Registrar(m, "sistema", $"💡 {j.Nome} propôs a skill [{s.Nome}] para {p.Nome}. O mestre vê em Preparar → Skills.", autor: p);
            e.Privado = true; e.Jogadores = new() { j.Id };
        }));
        mesa.MapPost("/skills/{sid:int}/aprovar", (string id, int sid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var s = m.Skill(sid) ?? throw new RegraException("Proposta não encontrada.");
            if (!s.Proposta) throw new RegraException("Essa skill não é uma proposta.");
            var p = m.Personagem(s.PropostaPara ?? 0);
            if (p != null && p.SkillIds.Count >= Regras.SkillsConhecidasMax)
                throw new RegraException($"{p.Nome} já conhece {Regras.SkillsConhecidasMax} skills. Tire uma antes (Editar).");
            s.Proposta = false;
            if (p != null && !p.SkillIds.Contains(s.Id)) p.SkillIds.Add(s.Id);
            MotorCombate.Registrar(m, "narracao", $"✨ O mestre aprovou [{s.Nome}]{(p != null ? $": {p.Nome} aprendeu!" : ".")}", autor: p).Som = "buff";
            s.PropostaPor = s.PropostaPara = null;
        }));
        mesa.MapDelete("/skills/{sid:int}/proposta", (string id, int sid, string? motivo, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            var s = m.Skill(sid) ?? throw new RegraException("Proposta não encontrada.");
            if (!s.Proposta) throw new RegraException("Essa skill não é uma proposta.");
            bool dono = q.Jogador != null && s.PropostaPor == q.Jogador.Id;
            if (!q.Mestre && !dono) throw new UnauthorizedAccessException("Essa proposta não é sua.");
            m.Skills.Remove(s);
            if (q.Mestre && s.PropostaPor is int jid)
            {
                var e = MotorCombate.Registrar(m, "sistema", $"💡 O mestre recusou a proposta [{s.Nome}]" + (string.IsNullOrWhiteSpace(motivo) ? "." : $": {Limitar(motivo, 200)}"));
                e.Privado = true; e.Jogadores = new() { jid };
            }
        }));

        mesa.MapPut("/skills/{sid:int}", (string id, int sid, Skill dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            CopiarSkill(dto, m.Skill(sid) ?? throw new RegraException("Skill não encontrada."));
        }));

        mesa.MapDelete("/skills/{sid:int}", (string id, int sid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Skills.RemoveAll(s => s.Id == sid);
            foreach (var p in m.Personagens) p.SkillIds.Remove(sid);
        }));
    }

    private static void CopiarSkill(Skill d, Skill s)
    {
        s.Nome = Limitar(string.IsNullOrWhiteSpace(d.Nome) ? "Skill sem nome" : d.Nome, 40);
        s.Historia = Limitar(d.Historia ?? "", 1000);
        s.Categoria = d.Categoria;
        s.Formato = d.Categoria is CategoriaSkill.Teleporte or CategoriaSkill.Invocacao ? FormatoArea.Alvo : d.Formato;
        s.Alcance = Math.Clamp(d.Alcance, 0, RegrasDnd.SkillAlcanceMax);
        s.TamanhoArea = Math.Clamp(d.TamanhoArea, 0, s.Formato == FormatoArea.Cone ? RegrasDnd.SkillConeMax : RegrasDnd.SkillRaioMax);
        s.BuffEm = d.Categoria == CategoriaSkill.Buff && d.BuffEm is "ca" or "acerto" or "dano" ? d.BuffEm : "";
        s.Quantidade = s.BuffEm == "dano" ? Math.Clamp(d.Quantidade, 1, Regras.BuffValorMax)
            : d.Categoria == CategoriaSkill.Buff ? Math.Clamp(d.Quantidade, -Regras.BuffValorMax, Regras.BuffValorMax)
            : Math.Clamp(d.Quantidade, 1, RegrasDnd.SkillDadosMax);
        // dano extra pode ser dado (1d4, 1d6...) ou fixo (Faces 1); os outros buffs são valor fixo
        s.Faces = s.BuffEm == "dano" ? Math.Clamp(d.Faces, 1, Regras.SkillFacesMax)
            : d.Categoria == CategoriaSkill.Buff ? 1 : Math.Clamp(d.Faces, 2, Regras.SkillFacesMax);
        s.Atributo = d.Atributo;
        s.Afeta = d.Afeta;
        // "só em si mesmo": mira na própria casa
        if (s.Afeta == AlvoPermitido.Proprio) { s.Formato = FormatoArea.Alvo; s.Alcance = 0; s.TamanhoArea = 0; }
        s.DuracaoBuff = Math.Clamp(d.DuracaoBuff, 1, Regras.BuffDuracaoMax);
        s.Som = MotorCombate.SonsDeSkill.Contains(d.Som ?? "") ? d.Som! : "";
        s.VisualCor = Lados.CorValida(d.VisualCor) ? d.VisualCor!.ToLowerInvariant() : null;
        s.VisualForma = d.VisualForma is "bola" or "flecha" or "raio" or "nenhum" or "dardo" or "meteoro" or "feixe" or "onda" ? d.VisualForma : null;
        s.Condicao = Efeitos.CondicaoValida(d.Condicao) ? d.Condicao : "";
        s.Superficie = d.Categoria is CategoriaSkill.Dano or CategoriaSkill.Cura && Efeitos.SuperficieValida(d.Superficie) ? d.Superficie : "";
        s.DuracaoSuperficie = s.Superficie != "" ? Math.Clamp(d.DuracaoSuperficie, 0, Regras.SuperficieDuracaoMax) : 0;
        s.Rolagem = d.Rolagem is "vantagem" or "desvantagem" ? d.Rolagem : "";
        bool dano = s.Categoria == CategoriaSkill.Dano;
        s.ModoCura = s.Categoria == CategoriaSkill.Cura && d.ModoCura is "escudo" or "limpar" or "reviver" ? d.ModoCura : "";
        s.RouboVida = dano && d.RouboVida is 25 or 50 or 100 ? d.RouboVida : 0;
        s.Empurrar = dano ? Math.Clamp(d.Empurrar, -4, 4) : 0;
        s.Projeteis = dano && s.Formato == FormatoArea.Alvo ? Math.Clamp(d.Projeteis, 1, 10) : 1;
        s.Espalhar = s.Projeteis > 1 && d.Espalhar;
        s.Imagem = ImagemDeItem(d.Imagem);
        s.DuracaoCondicao = s.Condicao != "" ? Math.Clamp(d.DuracaoCondicao, 0, Regras.CondicaoDuracaoMax) : 0;
        // hitbox desenhada: sem repetir, sem a casa de quem usa, dentro do limite
        s.Hitbox = s.Formato == FormatoArea.Livre
            ? (d.Hitbox ?? new()).Where(o => (o.X, o.Y) != (0, 0) && Math.Abs(o.X) <= Regras.HitboxRaioMax && Math.Abs(o.Y) <= Regras.HitboxRaioMax)
                .Distinct().Take(Regras.HitboxCasasMax).ToList()
            : new();
        if (s.Formato == FormatoArea.Livre)
        {
            if (s.Hitbox.Count == 0) throw new RegraException("Pinte pelo menos uma casa na hitbox.");
            s.Alcance = s.Hitbox.Max(o => Grade.Distancia(new Pos(0, 0), o)); // até onde ela chega
            s.TamanhoArea = 0;
        }
        // D&D: como gasta (ação ou bônus), nível da magia e como acerta
        s.Uso = d.Uso == "bonus" ? "bonus" : "acao";
        s.NivelMagia = Math.Clamp(d.NivelMagia, 0, 9);
        s.Teste = d.Teste is "resistencia" or "nenhum" ? d.Teste : "ataque";
        s.Resistencia = d.Resistencia;
        s.MetadeSePassar = d.MetadeSePassar;
        s.SomaModificador = d.SomaModificador;
        s.UsaArma = d.UsaArma && s.Categoria == CategoriaSkill.Dano;
        s.NaCriacao = d.NaCriacao;
        s.UsosPorDescanso = Math.Clamp(d.UsosPorDescanso, 0, RegrasDnd.UsosPorDescansoMax);
        s.VoltaNoDescanso = d.VoltaNoDescanso == "longo" ? "longo" : "curto";
        s.Concentracao = d.Concentracao;
        if (s.UsosPorDescanso > 0) s.NivelMagia = 0; // ou gasta espaço, ou tem usos: um limite só
        s.ModeloId = null;
        if (d.Categoria == CategoriaSkill.Invocacao)
        {
            s.Quantidade = Math.Clamp(d.Quantidade, 1, Regras.InvocacaoMax);
            s.Faces = 1;
            s.TamanhoArea = 0;
            s.DuracaoBuff = Math.Clamp(d.DuracaoBuff, 0, Regras.BuffDuracaoMax); // 0 = até o fim do combate
            s.ModeloId = d.ModeloId;
            s.Condicao = "";
        }
    }
}
