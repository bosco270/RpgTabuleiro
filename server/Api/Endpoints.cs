using RpgTabuleiro.Dominio;
using RpgTabuleiro.Infra;

namespace RpgTabuleiro.Api;

public record CriarMesaDto(string Nome, string? Tipo = null);
public record EuDto(string? Nome, string? Cor, string? Skin);
public record PosicaoDto(int? X, int? Y);
public record AjusteDto(int? Vida);
public record NomeMapaDto(string? Nome);
public record SorteSuaveDto(string Modo);
public record AtivarDto(bool Ativa);
public record PropostasDto(bool Ligado);
public record PropostaDto(int PersonagemId, Skill Skill);
public record EspacoDto(int Nivel, int Mudanca);
public record VantagemDto(string? Tipo);
public record AcaoDto(int PersonagemId, int X, int Y, int? SkillId, bool Secundaria = false);
public record PassarDto(int PersonagemId);
public record TextoDto(string Texto, int? ComoPersonagemId = null, int? ParaJogadorId = null, bool ParaMestre = false);
public record RolarDto(string Expressao, string? Motivo, int? PersonagemId, bool Secreto = false);
public record MapaDto(int Largura, int Altura, string? ImagemFundo);
public record CelulaDto(int X, int Y);
public record ObjetosDto(List<Pos> Casas, string? Tipo);
public record AtributoDto(Atributo Atributo);
public record CenaDto(string Cena);
public record JornadaDto(bool MostrarRastro);
public record LugarDto(string? Nome, int? MarcadorId);
public record EntrarLugarDto(int LugarId);
public record VoltarDto(int Nivel);
public record LigarDto(int? LugarId);
public record CriarHeroiDto(string? Nome, string? Historia, string? Visual, int? ArquetipoId, List<Atributo>? Ordem,
    int? ArmaId = null, int? ArmaduraId = null, int? EscudoId = null, List<int>? SkillIds = null, Arquetipo? Estilo = null);
public record TabuleiroLugarDto(string? Tipo, int? RefId);
public record FixarDto(bool Fixo);
public record MarcadorDto(string? Tipo, string? Nome);
public record MoverMarcadorDto(double X, double Y, bool Final);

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

public static class Endpoints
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

        // ----------------------------------------------------------- personagens
        mesa.MapPost("/personagens", (string id, Personagem dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var p = new Personagem { Id = m.NovoId() };
            CopiarPersonagem(dto, p, m);
            if (dto.Dnd != null) CopiarDnd(dto.Dnd, p);
            p.VidaAtual = Regras.VidaMax(p, m);
            m.Personagens.Add(p);
        }));

        mesa.MapPut("/personagens/{pid:int}", (string id, int pid, Personagem dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var p = m.Personagem(pid) ?? throw new RegraException("Personagem não encontrado.");
            CopiarPersonagem(dto, p, m);
            p.VidaAtual = Math.Min(p.VidaAtual, Regras.VidaMax(p, m));
        }));

        // ficha do D&D (atributos, vida, CA, espaços de magia...)
        mesa.MapPut("/personagens/{pid:int}/dnd", (string id, int pid, FichaDnd dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var p = m.Personagem(pid) ?? m.Modelos.FirstOrDefault(x => x.Id == pid) ?? throw new RegraException("Personagem não encontrado.");
            CopiarDnd(dto, p);
            p.VidaAtual = Math.Min(p.VidaAtual, Regras.VidaMax(p, m));
        }));
        // o mestre marca espaços de magia gastos (ou devolve)
        mesa.MapPost("/personagens/{pid:int}/espacos", (string id, int pid, EspacoDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var p = m.Personagem(pid) ?? throw new RegraException("Personagem não encontrado.");
            if (dto.Nivel < 1 || dto.Nivel > 9) throw new RegraException("Nível de 1 a 9.");
            int i = dto.Nivel - 1;
            p.Dnd.EspacosUsados[i] = Math.Clamp(p.Dnd.EspacosUsados[i] + dto.Mudanca, 0, p.Dnd.Espacos[i]);
        }));

        mesa.MapDelete("/personagens/{pid:int}", (string id, int pid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            if (m.Combate?.Ativo == true && m.Combate.Ordem.Contains(pid))
                throw new RegraException("Esse personagem está no combate. Encerre o combate antes.");
            m.Personagens.RemoveAll(p => p.Id == pid);
        }));

        // o jogador cria o próprio herói pelo convite
        mesa.MapPost("/personagens/meu", (string id, CriarHeroiDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            var j = q.Jogador ?? throw new UnauthorizedAccessException("Entre na mesa primeiro.");
            Arquetipo? estilo = null;
            if (dto.Estilo != null)
            {
                if (m.Arquetipos.Count(x => x.Proposta && x.PropostaPor == j.Id) >= 2) throw new RegraException("Você já tem estilos esperando o mestre aprovar.");
                estilo = new Arquetipo();
                CopiarArquetipo(dto.Estilo, estilo, m);
            }
            CriacaoHeroi.Criar(m, j, dto.Nome ?? "", dto.Historia, dto.Visual, dto.ArquetipoId, dto.Ordem,
                new CriacaoHeroi.Escolhas(dto.ArmaId, dto.ArmaduraId, dto.EscudoId, dto.SkillIds), estilo);
        }));
        // libera (ou tira) de uma vez todas as armas, armaduras, escudos e skills para a criação de personagem
        mesa.MapPut("/criacao/tudo", (string id, PropostasDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            foreach (var e in m.Equipamentos.Where(e => e.Tipo is TipoEquipamento.Arma or TipoEquipamento.Armadura or TipoEquipamento.Escudo)) e.NaCriacao = dto.Ligado;
            foreach (var s in m.Skills.Where(s => !s.Proposta && s.Sistema == Sistemas.Dnd)) s.NaCriacao = dto.Ligado;
        }));
        mesa.MapPut("/criacao", (string id, PropostasDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.JogadoresCriam = dto.Ligado;
        }));

        mesa.MapPost("/personagens/{pid:int}/assumir", (string id, int pid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            var j = q.Jogador ?? throw new UnauthorizedAccessException("Entre na mesa primeiro.");
            var p = m.Personagem(pid) ?? throw new RegraException("Personagem não encontrado.");
            if (p.Npc) throw new RegraException("NPCs são do mestre.");
            if (p.JogadorId != null && p.JogadorId != j.Id) throw new RegraException("Esse personagem já tem dono.");
            p.JogadorId = j.Id;
            MotorCombate.Registrar(m, "sistema", $"🎭 {j.Nome} agora joga com {p.Nome}.");
        }));

        mesa.MapPost("/personagens/{pid:int}/soltar", (string id, int pid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            var p = m.Personagem(pid) ?? throw new RegraException("Personagem não encontrado.");
            if (!q.PodeControlar(p)) throw new UnauthorizedAccessException("Esse personagem não é seu.");
            p.JogadorId = null;
        }));

        mesa.MapPost("/personagens/{pid:int}/posicao", (string id, int pid, PosicaoDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            var p = m.Personagem(pid) ?? throw new RegraException("Personagem não encontrado.");
            if (!q.PodeControlar(p)) throw new UnauthorizedAccessException("Esse personagem não é seu.");
            if (!q.Mestre && m.Combate?.Ativo == true) throw new RegraException("Durante o combate, use o movimento.");
            if (dto.X == null || dto.Y == null)
            {
                if (m.Combate?.Ativo == true && m.Combate.Ordem.Contains(pid)) throw new RegraException("Está em combate.");
                p.X = p.Y = null; return;
            }
            int x = dto.X.Value, y = dto.Y.Value;
            if (!Grade.Cabe(m.Mapa, new Pos(x, y), p.Tam))
                throw new RegraException(p.Tam > 1 ? $"{p.Nome} ocupa {p.Tam}×{p.Tam} casas e não cabe aí." : "Não dá pra ficar aí.");
            var ocupante = m.Personagens.FirstOrDefault(o => o.Id != pid && o.Vivo && Grade.Corpo(new Pos(x, y), p.Tam).Any(o.Ocupa));
            if (ocupante != null) throw new RegraException($"{ocupante.Nome} já está ali.");
            p.X = x; p.Y = y;
            if (!p.Npc && MotorCombate.PegarSaque(m, p) is { } pegou) MotorCombate.Registrar(m, "efeito", pegou, autor: p).Som = "moeda";
        }));

        mesa.MapPost("/personagens/{pid:int}/ajustar", (string id, int pid, AjusteDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var p = m.Personagem(pid) ?? throw new RegraException("Personagem não encontrado.");
            if (dto.Vida != null)
            {
                int antes = p.VidaAtual;
                p.VidaAtual = Math.Clamp(dto.Vida.Value, 0, Regras.VidaMax(p, m));
                MotorCombate.Registrar(m, "narracao", $"🖐️ O mestre mudou a vida de {p.Nome}: {antes} → {p.VidaAtual}.", autor: p);
            }
        }));

        // reviver (ou só encher a vida): volta com a vida cheia, sem condições e sem testes contra a morte
        mesa.MapPost("/personagens/{pid:int}/reviver", (string id, int pid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var p = m.Personagem(pid) ?? throw new RegraException("Personagem não encontrado.");
            bool voltou = p.VidaAtual <= 0 || p.Dnd.Morto;
            if (voltou && p.NoTabuleiro && !MotorCombate.CabeAli(m, p.Ancora, p.Tam, p.Id))
                throw new RegraException($"Tem alguém em cima de onde {p.Nome} caiu. Tire do tabuleiro e posicione de novo, ou abra espaço.");
            p.VidaAtual = Regras.VidaMax(p, m);
            p.Dnd.Morto = false; p.Dnd.Estabilizado = false; p.Dnd.Sucessos = 0; p.Dnd.Falhas = 0;
            if (m.Combate?.Ativo == true && m.Combate.Estados.ContainsKey(p.Id)) m.Combate.Estado(p.Id).Condicoes.Clear();
            MotorCombate.Registrar(m, "narracao", voltou ? $"✨ {p.Nome} voltou à vida, com a vida cheia." : $"✨ O mestre encheu a vida de {p.Nome}.", autor: p).Som = "buff";
        }));

        mesa.MapPost("/personagens/{pid:int}/nivel", (string id, int pid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var p = m.Personagem(pid) ?? throw new RegraException("Personagem não encontrado.");
            if (p.Level >= Regras.NivelMaximo) throw new RegraException($"{p.Nome} já está no nível máximo ({Regras.NivelMaximo}).");
            p.Level++;
            var extra = RegrasDnd.SubirNivel(p);
            MotorCombate.Registrar(m, "narracao", $"⭐ {p.Nome} subiu para o nível {p.Level}!" + extra, autor: p).Som = "buff";
            MotorCombate.DicaDeNivel(m, p);
        }));

        mesa.MapPost("/personagens/{pid:int}/atributo", (string id, int pid, AtributoDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            var p = m.Personagem(pid) ?? throw new RegraException("Personagem não encontrado.");
            if (!q.PodeControlar(p)) throw new UnauthorizedAccessException("Esse personagem não é seu.");
            if (m.Combate?.Ativo == true && m.Combate.Ordem.Contains(pid)) throw new RegraException("Distribua os pontos fora do combate.");
            if (p.Npc && !q.Mestre) throw new UnauthorizedAccessException("NPCs são do mestre.");
            {
                // D&D: ponto ganho nos níveis 4, 8, 12, 16 e 19; nenhum atributo passa de 20 assim
                if (RegrasDnd.PontosLivres(p) <= 0) throw new RegraException($"{p.Nome} não tem pontos para distribuir (ganha 2 nos níveis 4, 8, 12, 16 e 19).");
                int atual = RegrasDnd.Base(p, dto.Atributo);
                if (atual >= RegrasDnd.AtributoMaxPorPontos) throw new RegraException($"{Regras.Sigla(dto.Atributo)} já está em {atual}: o máximo com pontos é {RegrasDnd.AtributoMaxPorPontos}.");
                int conAntes = RegrasDnd.Mod(p.Dnd.Con);
                switch (dto.Atributo)
                {
                    case Atributo.For: p.Dnd.For++; break; case Atributo.Des: p.Dnd.Des++; break; case Atributo.Con: p.Dnd.Con++; break;
                    case Atributo.Int: p.Dnd.Int++; break; case Atributo.Sab: p.Dnd.Sab++; break; default: p.Dnd.Car++; break;
                }
                p.Dnd.PontosAtributoUsados++;
                // CON maior aumenta a vida de todos os níveis (como no D&D)
                int ganho = (RegrasDnd.Mod(p.Dnd.Con) - conAntes) * p.Level;
                if (ganho > 0) { p.Dnd.VidaMax += ganho; p.VidaAtual += ganho; }
                MotorCombate.Registrar(m, "sistema", $"📈 {p.Nome} aumentou {Regras.Sigla(dto.Atributo)} para {RegrasDnd.Base(p, dto.Atributo)}." +
                    (ganho > 0 ? $" Vida máxima +{ganho}." : ""), autor: p);
            }
        }));

        mesa.MapPost("/descansar", (string id, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            if (m.Combate?.Ativo == true) throw new RegraException("Não dá pra descansar no meio do combate.");
            MotorCombate.DescansoLongo(m);
        }));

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

        // ---------------------------------------------------------- equipamentos
        mesa.MapPost("/equipamentos", (string id, Equipamento dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var e = new Equipamento { Id = m.NovoId() };
            CopiarEquipamento(dto, e);
            m.Equipamentos.Add(e);
        }));

        mesa.MapPut("/equipamentos/{eid:int}", (string id, int eid, Equipamento dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var e = m.Equipamento(eid) ?? throw new RegraException("Equipamento não encontrado.");
            var tipoAntes = e.Tipo;
            CopiarEquipamento(dto, e);
            if (e.Tipo != tipoAntes) Desequipar(m, eid);
            foreach (var p in m.Personagens) p.VidaAtual = Math.Min(p.VidaAtual, Regras.VidaMax(p, m));
        }));

        mesa.MapDelete("/equipamentos/{eid:int}", (string id, int eid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            Desequipar(m, eid);
            m.Equipamentos.RemoveAll(e => e.Id == eid);
        }));

        // ------------------------------------------------------------------ mapa
        mesa.MapPut("/mapa", (string id, MapaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            // no D&D o mapa tem um tamanho mínimo (ver RegrasDnd.MapaLarguraMin)
            m.Mapa.Largura = Math.Clamp(dto.Largura, RegrasDnd.MapaLarguraMin, 40);
            m.Mapa.Altura = Math.Clamp(dto.Altura, RegrasDnd.MapaAlturaMin, 40);
            m.Mapa.ImagemFundo = dto.ImagemFundo;
            m.Mapa.Obstaculos.RemoveAll(o => !m.Mapa.Dentro(o.X, o.Y));
            foreach (var p in m.Personagens.Where(p => p.NoTabuleiro && !m.Mapa.Dentro(p.X!.Value + p.Tam - 1, p.Y!.Value + p.Tam - 1)))
                p.X = p.Y = null;
        }));

        // ---------------------------------------------------- mapas salvos (slots de batalha)
        mesa.MapPost("/mapas", (string id, NomeMapaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            if (m.MapasSalvos.Count >= MapaSalvo.Maximo) throw new RegraException($"Já tem {MapaSalvo.Maximo} mapas guardados. Apague algum antes.");
            var nome = (dto.Nome ?? "").Trim();
            if (nome.Length == 0) nome = $"Mapa {m.MapasSalvos.Count + 1}";
            m.MapasSalvos.Add(new MapaSalvo { Id = m.NovoId(), Nome = nome[..Math.Min(60, nome.Length)], Mapa = MapaSalvo.Copiar(m.Mapa) });
        }));
        mesa.MapPut("/mapas/{mid:int}", (string id, int mid, NomeMapaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var s = m.MapasSalvos.FirstOrDefault(x => x.Id == mid) ?? throw new RegraException("Mapa não encontrado.");
            var nome = (dto.Nome ?? "").Trim();
            if (nome.Length > 0) s.Nome = nome[..Math.Min(60, nome.Length)];
        }));
        // guarda o mapa da mesa por cima de um mapa salvo
        mesa.MapPost("/mapas/{mid:int}/atualizar", (string id, int mid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var s = m.MapasSalvos.FirstOrDefault(x => x.Id == mid) ?? throw new RegraException("Mapa não encontrado.");
            s.Mapa = MapaSalvo.Copiar(m.Mapa);
            s.SalvoEm = DateTime.UtcNow;
        }));
        mesa.MapPost("/mapas/{mid:int}/carregar", (string id, int mid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            if (m.Combate?.Ativo == true) throw new RegraException("Encerre o combate antes de trocar de mapa.");
            var s = m.MapasSalvos.FirstOrDefault(x => x.Id == mid) ?? throw new RegraException("Mapa não encontrado.");
            int tirados = CarregarMapaSalvo(m, s);
            MotorCombate.Registrar(m, "sistema", $"🗺️ O mestre abriu o mapa \"{s.Nome}\"." + AvisoTirados(tirados));
        }));
        mesa.MapDelete("/mapas/{mid:int}", (string id, int mid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.MapasSalvos.RemoveAll(x => x.Id == mid);
        }));

        // pincel do mestre: pinta um tipo de objeto nas casas arrastadas ("" apaga)
        mesa.MapPost("/mapa/objetos", (string id, ObjetosDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            bool apagar = string.IsNullOrEmpty(dto.Tipo);
            if (!apagar && !ObjetosMapa.Valido(dto.Tipo)) throw new RegraException("Objeto desconhecido.");
            int pulou = 0;
            foreach (var c in dto.Casas.Take(2000))
            {
                if (!m.Mapa.Dentro(c.X, c.Y)) continue;
                if (!apagar && ObjetosMapa.De(dto.Tipo).BloqueiaPasso && m.Personagens.Any(p => p.Vivo && p.Ocupa(c))) { pulou++; continue; }
                m.Mapa.Obstaculos.RemoveAll(o => o.X == c.X && o.Y == c.Y);
                if (!apagar) m.Mapa.Obstaculos.Add(new ObjetoMapa(c.X, c.Y, dto.Tipo!));
            }
            if (pulou > 0 && pulou == dto.Casas.Count) throw new RegraException("Tem alguém nessa casa.");
        }));

        mesa.MapDelete("/mapa/obstaculos", (string id, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Mapa.Obstaculos.Clear();
        }));

        mesa.MapPost("/mapa/fundo", async (string id, HttpContext ctx, MesaStore store) =>
        {
            var m = store.Obter(id);
            if (m == null) return Results.NotFound();
            if (!Identificar(m, ctx).Mestre) return Results.Json(new { mensagem = "Só o mestre pode fazer isso." }, statusCode: 403);
            var form = await ctx.Request.ReadFormAsync();
            var arq = form.Files.FirstOrDefault();
            if (arq == null || arq.Length == 0) return Results.BadRequest(new { mensagem = "Nenhuma imagem enviada." });
            if (arq.Length > 15 * 1024 * 1024) return Results.BadRequest(new { mensagem = "Imagem maior que 15 MB." });
            if (await Espaco.ConferirEnvio(ctx, m, arq.Length) is string falta) return Results.BadRequest(new { mensagem = falta });
            var ext = Path.GetExtension(arq.FileName).ToLowerInvariant();
            if (ext is not (".png" or ".jpg" or ".jpeg" or ".webp" or ".gif"))
                return Results.BadRequest(new { mensagem = "Use PNG, JPG, WEBP ou GIF." });

            var pasta = Path.Combine(store.PastaUploads, id);
            Directory.CreateDirectory(pasta);
            var nome = $"{Guid.NewGuid():N}{ext}";
            await using (var fs = File.Create(Path.Combine(pasta, nome))) await arq.CopyToAsync(fs);
            var url = $"/uploads/{id}/{nome}";
            await store.Mutar(id, mm => { mm.Mapa.ImagemFundo = url; });
            return Results.Ok(new { url });
        }).DisableAntiforgery();

        // ------------------------------------------------- imagem do bonequinho
        // A tela já manda a imagem convertida (fundo removido, recortada, 256x320).
        mesa.MapPost("/personagens/{pid:int}/imagem", async (string id, int pid, HttpContext ctx, MesaStore store) =>
        {
            var m = store.Obter(id);
            if (m == null) return Results.NotFound();
            var p = m.Personagem(pid);
            if (p == null) return Results.NotFound(new { mensagem = "Personagem não encontrado." });
            if (!Identificar(m, ctx).PodeControlar(p)) return Results.Json(new { mensagem = "Esse personagem não é seu." }, statusCode: 403);
            var form = await ctx.Request.ReadFormAsync();
            var arq = form.Files.FirstOrDefault();
            if (arq == null || arq.Length == 0) return Results.BadRequest(new { mensagem = "Nenhuma imagem enviada." });
            if (arq.Length > 3 * 1024 * 1024) return Results.BadRequest(new { mensagem = "Imagem maior que 3 MB." });
            if (await Espaco.ConferirEnvio(ctx, m, arq.Length) is string falta) return Results.BadRequest(new { mensagem = falta });
            var ext = Path.GetExtension(arq.FileName).ToLowerInvariant();
            if (ext is not (".png" or ".webp")) return Results.BadRequest(new { mensagem = "A imagem convertida deve ser PNG ou WEBP." });

            var pasta = Path.Combine(store.PastaUploads, id, "bonecos");
            Directory.CreateDirectory(pasta);
            var nome = $"{pid}-{Guid.NewGuid():N}{ext}";
            await using (var fs = File.Create(Path.Combine(pasta, nome))) await arq.CopyToAsync(fs);
            var url = $"/uploads/{id}/bonecos/{nome}";
            // ?pose=golpe, ?pose=cast ou ?pose=caido: as poses opcionais; sem pose, a imagem principal
            var pose = ctx.Request.Query["pose"].ToString();
            return await Tratar(async () =>
            {
                await store.Mutar(id, mm =>
                {
                    var pp = mm.Personagem(pid) ?? throw new RegraException("Personagem não encontrado.");
                    if (pose == "golpe") pp.ImagemGolpe = url;
                    else if (pose == "cast") pp.ImagemCast = url;
                    else if (pose == "caido") pp.ImagemCaido = url;
                    else
                    {
                        pp.Imagem = url;
                        pp.ImagemGolpe = pp.ImagemCast = pp.ImagemCaido = null; // poses de outra imagem não combinam mais
                        MotorCombate.Registrar(mm, "sistema", $"🖼️ {pp.Nome} ganhou um bonequinho novo.", autor: pp);
                    }
                });
                return Results.Ok(new { url });
            });
        }).DisableAntiforgery();

        // imagem de um item do catálogo (arma, armadura, escudo, item mágico ou consumível); só o mestre
        mesa.MapPost("/itens/{tipo}/{iid:int}/imagem", async (string id, string tipo, int iid, HttpContext ctx, MesaStore store) =>
        {
            var m = store.Obter(id);
            if (m == null) return Results.NotFound();
            if (!Identificar(m, ctx).Mestre) return Results.Json(new { mensagem = "Só o mestre muda a imagem dos itens." }, statusCode: 403);
            if (tipo is not ("equipamento" or "consumivel" or "skill")) return Results.BadRequest(new { mensagem = "Tipo de item desconhecido." });
            var form = await ctx.Request.ReadFormAsync();
            var arq = form.Files.FirstOrDefault();
            if (arq == null || arq.Length == 0) return Results.BadRequest(new { mensagem = "Nenhuma imagem enviada." });
            if (arq.Length > 2 * 1024 * 1024) return Results.BadRequest(new { mensagem = "Imagem maior que 2 MB." });
            if (await Espaco.ConferirEnvio(ctx, m, arq.Length) is string falta) return Results.BadRequest(new { mensagem = falta });
            var ext = Path.GetExtension(arq.FileName).ToLowerInvariant();
            if (ext is not (".png" or ".webp")) return Results.BadRequest(new { mensagem = "A imagem convertida deve ser PNG ou WEBP." });
            var pasta = Path.Combine(store.PastaUploads, id, "itens");
            Directory.CreateDirectory(pasta);
            var nome = $"{tipo[0]}{iid}-{Guid.NewGuid():N}{ext}";
            await using (var fs = File.Create(Path.Combine(pasta, nome))) await arq.CopyToAsync(fs);
            var url = $"/uploads/{id}/itens/{nome}";
            return await Tratar(async () =>
            {
                await store.Mutar(id, mm =>
                {
                    if (tipo == "equipamento") (mm.Equipamento(iid) ?? throw new RegraException("Item não encontrado.")).Imagem = url;
                    else if (tipo == "skill") (mm.Skills.FirstOrDefault(s => s.Id == iid) ?? throw new RegraException("Skill não encontrada.")).Imagem = url;
                    else (mm.Consumiveis.FirstOrDefault(c => c.Id == iid) ?? throw new RegraException("Item não encontrado.")).Imagem = url;
                });
                return Results.Ok(new { url });
            });
        }).DisableAntiforgery();
        mesa.MapDelete("/itens/{tipo}/{iid:int}/imagem", (string id, string tipo, int iid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            if (tipo == "equipamento") (m.Equipamento(iid) ?? throw new RegraException("Item não encontrado.")).Imagem = null;
            else if (tipo == "skill") (m.Skills.FirstOrDefault(s => s.Id == iid) ?? throw new RegraException("Skill não encontrada.")).Imagem = null;
            else (m.Consumiveis.FirstOrDefault(c => c.Id == iid) ?? throw new RegraException("Item não encontrado.")).Imagem = null;
        }));

        mesa.MapDelete("/personagens/{pid:int}/imagem", (string id, int pid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            var p = m.Personagem(pid) ?? throw new RegraException("Personagem não encontrado.");
            if (!q.PodeControlar(p)) throw new UnauthorizedAccessException("Esse personagem não é seu.");
            p.Imagem = p.ImagemGolpe = p.ImagemCast = p.ImagemCaido = null;
        }));

        // --------------------------------------------------------------- jornada
        var tiposMarcador = new[] { "grupo", "carruagem", "navio", "acampamento", "cidade", "perigo", "tesouro", "bandeira" };

        mesa.MapPut("/cena", (string id, CenaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Cena = dto.Cena == "jornada" ? "jornada" : "tabuleiro";
        }));

        mesa.MapPut("/jornada", (string id, JornadaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Jornada.Atual().MostrarRastro = dto.MostrarRastro;
        }));

        mesa.MapPost("/jornada/mapa", async (string id, HttpContext ctx, MesaStore store) =>
        {
            var m = store.Obter(id);
            if (m == null) return Results.NotFound();
            if (!Identificar(m, ctx).Mestre) return Results.Json(new { mensagem = "Só o mestre pode fazer isso." }, statusCode: 403);
            var form = await ctx.Request.ReadFormAsync();
            var arq = form.Files.FirstOrDefault();
            if (arq == null || arq.Length == 0) return Results.BadRequest(new { mensagem = "Nenhuma imagem enviada." });
            if (arq.Length > 20 * 1024 * 1024) return Results.BadRequest(new { mensagem = "Imagem maior que 20 MB." });
            if (await Espaco.ConferirEnvio(ctx, m, arq.Length) is string falta) return Results.BadRequest(new { mensagem = falta });
            var ext = Path.GetExtension(arq.FileName).ToLowerInvariant();
            if (ext is not (".png" or ".jpg" or ".jpeg" or ".webp" or ".gif"))
                return Results.BadRequest(new { mensagem = "Use PNG, JPG, WEBP ou GIF." });
            var pasta = Path.Combine(store.PastaUploads, id);
            Directory.CreateDirectory(pasta);
            var nome = $"mapa-{Guid.NewGuid():N}{ext}";
            await using (var fs = File.Create(Path.Combine(pasta, nome))) await arq.CopyToAsync(fs);
            var url = $"/uploads/{id}/{nome}";
            await store.Mutar(id, mm =>
            {
                var atual = mm.Jornada.Atual();
                atual.ImagemMapa = url;
                MotorCombate.Registrar(mm, "narracao", atual == mm.Jornada ? "🗺️ O mestre abriu um novo mapa." : $"🗺️ O mestre desenhou {atual.Nome}.").Som = "pagina";
            });
            return Results.Ok(new { url });
        }).DisableAntiforgery();

        mesa.MapPost("/jornada/marcadores", (string id, MarcadorDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var tipo = tiposMarcador.Contains(dto.Tipo) ? dto.Tipo! : "grupo";
            var mk = new Marcador
            {
                Id = m.NovoId(), Tipo = tipo, Nome = Limitar(string.IsNullOrWhiteSpace(dto.Nome) ? "Marcador" : dto.Nome.Trim(), 40),
                X = 0.5, Y = 0.5
            };
            mk.Rastro.Add(new PosMapa(mk.X, mk.Y));
            m.Jornada.Atual().Marcadores.Add(mk);
        }));

        mesa.MapPut("/jornada/marcadores/{mid:int}", (string id, int mid, MarcadorDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var mk = m.Jornada.AcharMarcador(mid) ?? throw new RegraException("Marcador não encontrado.");
            if (tiposMarcador.Contains(dto.Tipo)) mk.Tipo = dto.Tipo!;
            if (!string.IsNullOrWhiteSpace(dto.Nome)) mk.Nome = Limitar(dto.Nome.Trim(), 40);
        }));

        mesa.MapDelete("/jornada/marcadores/{mid:int}", (string id, int mid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            foreach (var mapa in m.Jornada.Todos()) mapa.Marcadores.RemoveAll(x => x.Id == mid);
        }));

        // chamado várias vezes enquanto o mestre arrasta (Final = false) e uma vez ao soltar (Final = true)
        mesa.MapPost("/jornada/marcadores/{mid:int}/mover", (string id, int mid, MoverMarcadorDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var mk = m.Jornada.AcharMarcador(mid) ?? throw new RegraException("Marcador não encontrado.");
            if (mk.Fixo) throw new RegraException($"{mk.Nome} está fixo. Solte o marcador para mover.");
            mk.X = Math.Clamp(dto.X, 0, 1);
            mk.Y = Math.Clamp(dto.Y, 0, 1);
            if (dto.Final)
            {
                var ultimo = mk.Rastro.LastOrDefault();
                if (ultimo == null || Math.Abs(ultimo.X - mk.X) + Math.Abs(ultimo.Y - mk.Y) > 0.008)
                    mk.Rastro.Add(new PosMapa(mk.X, mk.Y));
                if (mk.Rastro.Count > 400) mk.Rastro.RemoveRange(0, mk.Rastro.Count - 400);
            }
        }));

        // ---- lugares: mapas dentro do mapa
        mesa.MapPost("/jornada/lugares", (string id, LugarDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            if (m.Jornada.Lugares.Count >= Jornada.MaxLugares) throw new RegraException($"Já tem {Jornada.MaxLugares} lugares. Apague algum antes.");
            var mk = dto.MarcadorId is int mid ? m.Jornada.AcharMarcador(mid) ?? throw new RegraException("Marcador não encontrado.") : null;
            var nome = Limitar(string.IsNullOrWhiteSpace(dto.Nome) ? mk?.Nome ?? "Novo lugar" : dto.Nome.Trim(), 40);
            var l = new MapaJornada { Id = m.NovoId(), Nome = nome };
            m.Jornada.Lugares.Add(l);
            if (mk != null) mk.LevaA = l.Id;
        }));
        mesa.MapPut("/jornada/lugares/{lid:int}", (string id, int lid, LugarDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var l = m.Jornada.Lugar(lid) ?? throw new RegraException("Lugar não encontrado.");
            if (!string.IsNullOrWhiteSpace(dto.Nome)) l.Nome = Limitar(dto.Nome.Trim(), 40);
        }));
        mesa.MapDelete("/jornada/lugares/{lid:int}", (string id, int lid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var j = m.Jornada;
            j.Lugares.RemoveAll(l => l.Id == lid);
            foreach (var mk in j.Todos().SelectMany(x => x.Marcadores).Where(x => x.LevaA == lid)) mk.LevaA = null;
            int i = j.Caminho.IndexOf(lid);
            if (i >= 0) j.Caminho.RemoveRange(i, j.Caminho.Count - i);
        }));
        mesa.MapPut("/jornada/marcadores/{mid:int}/ligar", (string id, int mid, LigarDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var mk = m.Jornada.AcharMarcador(mid) ?? throw new RegraException("Marcador não encontrado.");
            if (dto.LugarId is int lid && m.Jornada.Lugar(lid) == null) throw new RegraException("Lugar não encontrado.");
            mk.LevaA = dto.LugarId;
        }));
        // o tabuleiro preparado para um lugar: um mapa salvo ou um encontro (mapa + inimigos)
        mesa.MapPut("/jornada/lugares/{lid:int}/tabuleiro", (string id, int lid, TabuleiroLugarDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var l = m.Jornada.Lugar(lid) ?? throw new RegraException("Lugar não encontrado.");
            if (dto.Tipo is not ("mapa" or "encontro") || dto.RefId is not int rid) { l.TabuleiroTipo = null; l.TabuleiroId = null; return; }
            if (dto.Tipo == "mapa" && m.MapasSalvos.All(x => x.Id != rid)) throw new RegraException("Mapa não encontrado.");
            if (dto.Tipo == "encontro" && m.Encontros.All(x => x.Id != rid)) throw new RegraException("Encontro não encontrado.");
            l.TabuleiroTipo = dto.Tipo; l.TabuleiroId = rid;
        }));
        mesa.MapPost("/jornada/lugares/{lid:int}/ir-ao-tabuleiro", (string id, int lid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, desfazivel: true, acao: (m, q) =>
        {
            q.ExigirMestre();
            if (m.Combate?.Ativo == true) throw new RegraException("Encerre o combate antes de trocar o tabuleiro.");
            var l = m.Jornada.Lugar(lid) ?? throw new RegraException("Lugar não encontrado.");
            string nome;
            if (l.TabuleiroTipo == "encontro" && m.Encontros.FirstOrDefault(x => x.Id == l.TabuleiroId) is { } e)
            {
                EndpointsMesa.CarregarEncontro(m, e);
                nome = e.Nome;
            }
            else if (l.TabuleiroTipo == "mapa" && m.MapasSalvos.FirstOrDefault(x => x.Id == l.TabuleiroId) is { } s)
            {
                int tirados = CarregarMapaSalvo(m, s);
                nome = s.Nome + AvisoTirados(tirados);
            }
            else throw new RegraException($"{l.Nome} não tem tabuleiro preparado.");
            m.Cena = "tabuleiro";
            MotorCombate.Registrar(m, "narracao", nome.StartsWith(l.Nome) ? $"⚔️ O grupo chega a {nome}." : $"⚔️ {l.Nome}: o grupo chega a {nome}.").Som = "pagina";
        }));

        // o mestre leva todo mundo para dentro de um lugar (a tela de todos vai junto)
        mesa.MapPost("/jornada/entrar", (string id, EntrarLugarDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var j = m.Jornada;
            var l = j.Lugar(dto.LugarId) ?? throw new RegraException("Lugar não encontrado.");
            int i = j.Caminho.IndexOf(l.Id);
            if (i >= 0) j.Caminho.RemoveRange(i + 1, j.Caminho.Count - i - 1);   // já estava no caminho: sobe até ele
            else j.Caminho.Add(l.Id);
            if (j.Caminho.Count > 12) j.Caminho.RemoveAt(0);
            m.Cena = "jornada";
            MotorCombate.Registrar(m, "narracao", $"🚪 O grupo entrou em {l.Nome}.").Som = "pagina";
        }));
        // volta para um nível do caminho: 0 = mapa do mundo
        mesa.MapPost("/jornada/voltar", (string id, VoltarDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var j = m.Jornada;
            int n = Math.Clamp(dto.Nivel, 0, j.Caminho.Count);
            if (n == j.Caminho.Count) return;
            j.Caminho.RemoveRange(n, j.Caminho.Count - n);
            var onde = j.Atual();
            MotorCombate.Registrar(m, "narracao", onde == j && string.IsNullOrWhiteSpace(j.Nome) ? "🗺️ De volta ao mapa do mundo." : $"🗺️ De volta a {onde.Nome}.").Som = "pagina";
        }));

        mesa.MapPut("/jornada/marcadores/{mid:int}/fixar", (string id, int mid, FixarDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            (m.Jornada.AcharMarcador(mid) ?? throw new RegraException("Marcador não encontrado.")).Fixo = dto.Fixo;
        }));
        mesa.MapPost("/jornada/marcadores/{mid:int}/limpar-rastro", (string id, int mid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var mk = m.Jornada.AcharMarcador(mid) ?? throw new RegraException("Marcador não encontrado.");
            mk.Rastro = new() { new PosMapa(mk.X, mk.Y) };
        }));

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

    private static void CopiarPersonagem(Personagem d, Personagem p, Mesa m)
    {
        p.Nome = Limitar(string.IsNullOrWhiteSpace(d.Nome) ? "Sem nome" : d.Nome, 40);
        p.Classe = Limitar(d.Classe ?? "guerreiro", 20);
        p.Cor = d.Cor ?? "#c0392b";
        p.Npc = d.Npc;
        p.Lado = Lados.Validar(m, p, d.Lado);
        p.JogadorId = !p.Npc && m.Jogadores.Any(j => j.Id == d.JogadorId) ? d.JogadorId : null;
        p.Historia = Limitar(d.Historia ?? "", 1000);
        p.Level = d.Level;
        p.Tamanho = Math.Clamp(d.Tamanho, 1, 4);
        if (p.NoTabuleiro && p.Tam > 1 && !MotorCombate.CabeAli(m, p.Ancora, p.Tam, p.Id))
            throw new RegraException($"{p.Nome} ficaria com {p.Tam}×{p.Tam} casas e não cabe onde está. Mova para um lugar mais aberto (ou tire do tabuleiro) e tente de novo.");
        p.ArmaId = Tipo(m, d.ArmaId, TipoEquipamento.Arma);
        p.ArmaduraId = Tipo(m, d.ArmaduraId, TipoEquipamento.Armadura);
        p.AmuletoId = Tipo(m, d.AmuletoId, TipoEquipamento.Amuleto);
        // D&D: mão secundária (escudo ou arma leve) e itens mágicos em uso
        var sec = m.Equipamento(d.SecundariaId);
        p.SecundariaId = sec is { Tipo: TipoEquipamento.Escudo } || sec is { Tipo: TipoEquipamento.Arma } && sec.Tem("leve") ? sec.Id : null;
        if (p.SecundariaId != null && m.Equipamento(p.ArmaId)?.Tem("duasMaos") == true)
            throw new RegraException($"[{m.Equipamento(p.ArmaId)!.Nome}] usa as duas mãos: não sobra mão para [{sec!.Nome}].");
        p.MagicosIds = (d.MagicosIds ?? new()).Where(i => m.Equipamento(i)?.Tipo == TipoEquipamento.Amuleto).Distinct().Take(6).ToList();
        if (p.MagicosIds.Count(i => m.Equipamento(i)!.Sintonizacao) > RegrasDnd.SintonizacaoMax)
            throw new RegraException($"Cada personagem se sintoniza com no máximo {RegrasDnd.SintonizacaoMax} itens mágicos.");
        p.SkillIds = (d.SkillIds ?? new()).Where(id => m.Skill(id) is { Proposta: false }).Distinct().ToList();
    }

    /// <summary>Copia a ficha D&D, mantendo o que é do jogo (espaços gastos, testes contra a morte).</summary>
    private static void CopiarDnd(FichaDnd d, Personagem p)
    {
        var f = p.Dnd;
        var novo = new FichaDnd
        {
            For = d.For, Des = d.Des, Con = d.Con, Int = d.Int, Sab = d.Sab, Car = d.Car,
            VidaMax = d.VidaMax, Ca = d.Ca, Deslocamento = d.Deslocamento, AtributoMagia = d.AtributoMagia,
            Resistencias = (d.Resistencias ?? new()).Distinct().ToList(),
            Espacos = (d.Espacos ?? new()).Concat(Enumerable.Repeat(0, 9)).Take(9).ToList(),
            DadoVida = d.DadoVida,
        };
        if (RegrasDnd.Validar(novo) is { } erro) throw new RegraException(erro);
        f.For = novo.For; f.Des = novo.Des; f.Con = novo.Con; f.Int = novo.Int; f.Sab = novo.Sab; f.Car = novo.Car;
        f.VidaMax = novo.VidaMax; f.Ca = novo.Ca; f.Deslocamento = novo.Deslocamento; f.AtributoMagia = novo.AtributoMagia;
        f.Resistencias = novo.Resistencias; f.Espacos = novo.Espacos; f.DadoVida = novo.DadoVida;
        f.Conjurador = RegrasDnd.TiposConjurador.Contains(d.Conjurador) ? d.Conjurador : "manual";
        f.AtaquesExtras = Math.Clamp(d.AtaquesExtras, 0, 3);
        RegrasDnd.AplicarConjurador(p);
        for (int i = 0; i < 9; i++) f.EspacosUsados[i] = Math.Min(f.EspacosUsados[i], f.Espacos[i]);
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

    private static int? Tipo(Mesa m, int? id, TipoEquipamento t) => m.Equipamento(id)?.Tipo == t ? id : null;

    private static void CopiarSkill(Skill d, Skill s)
    {
        s.Nome = Limitar(string.IsNullOrWhiteSpace(d.Nome) ? "Skill sem nome" : d.Nome, 40);
        s.Historia = Limitar(d.Historia ?? "", 1000);
        s.Categoria = d.Categoria;
        s.Formato = d.Categoria is CategoriaSkill.Teleporte or CategoriaSkill.Invocacao ? FormatoArea.Alvo : d.Formato;
        s.Alcance = Math.Clamp(d.Alcance, 0, RegrasDnd.SkillAlcanceMax);
        s.TamanhoArea = Math.Clamp(d.TamanhoArea, 0, s.Formato == FormatoArea.Cone ? RegrasDnd.SkillConeMax : RegrasDnd.SkillRaioMax);
        s.Quantidade = d.Categoria == CategoriaSkill.Buff
            ? Math.Clamp(d.Quantidade, -Regras.BuffValorMax, Regras.BuffValorMax)
            : Math.Clamp(d.Quantidade, 1, RegrasDnd.SkillDadosMax);
        s.Faces = d.Categoria == CategoriaSkill.Buff ? 1 : Math.Clamp(d.Faces, 2, Regras.SkillFacesMax);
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

    /// <summary>Imagem de item só pode apontar para um envio da própria mesa (ou nada).</summary>
    public static string? ImagemDeItem(string? url) =>
        url != null && url.StartsWith("/uploads/") && !url.Contains("..") && url.Contains("/itens/") ? url : null;

    private static void CopiarEquipamento(Equipamento d, Equipamento e)
    {
        e.Imagem = ImagemDeItem(d.Imagem);
        e.Maestria = d.Maestria is { } ma && Maestria.Todas.ContainsKey(ma) ? ma : null;
        e.Nome = Limitar(string.IsNullOrWhiteSpace(d.Nome) ? "Item sem nome" : d.Nome, 40);
        e.Descricao = Limitar(d.Descricao ?? "", 500);
        e.Tipo = d.Tipo;
        e.Quantidade = Math.Clamp(d.Quantidade, 1, Regras.ArmaDadosMax);
        e.Faces = Math.Clamp(d.Faces, 2, Regras.ArmaFacesMax);
        e.Alcance = Math.Clamp(d.Alcance, 1, 30);
        e.Atributo = d.Atributo;
        e.Armadura = e.Tipo == TipoEquipamento.Armadura ? Math.Clamp(d.Armadura, 0, Regras.ArmaduraMax)
                   : e.Tipo == TipoEquipamento.Escudo ? Math.Clamp(d.Armadura, 0, 3) : 0;
        // D&D
        var props = new[] { "acuidade", "leve", "pesada", "duasMaos", "alcance" };
        e.Propriedades = e.Tipo == TipoEquipamento.Arma ? (d.Propriedades ?? new()).Where(props.Contains).Distinct().ToList() : new();
        if (e.Tem("leve") && e.Tem("pesada")) throw new RegraException("Uma arma não pode ser leve e pesada ao mesmo tempo.");
        e.BonusMagico = e.Tipo == TipoEquipamento.Amuleto ? 0 : Math.Clamp(d.BonusMagico, 0, 3);
        e.TipoArmadura = e.Tipo == TipoEquipamento.Armadura && d.TipoArmadura is "leve" or "media" or "pesada" ? d.TipoArmadura : "";
        e.CaBase = e.TipoArmadura != "" ? Math.Clamp(d.CaBase, 10, 20) : 0;
        e.Raridade = d.Raridade is "comum" or "incomum" or "raro" or "muitoRaro" or "lendario" ? d.Raridade : "comum";
        e.Sintonizacao = e.Tipo == TipoEquipamento.Amuleto && d.Sintonizacao;
        e.NaCriacao = d.NaCriacao && e.Tipo is TipoEquipamento.Arma or TipoEquipamento.Armadura or TipoEquipamento.Escudo;
        e.BonusCa = e.Tipo == TipoEquipamento.Amuleto ? Math.Clamp(d.BonusCa, 0, 3) : 0;
        e.BonusResistencia = e.Tipo == TipoEquipamento.Amuleto ? Math.Clamp(d.BonusResistencia, 0, 3) : 0;
        int b = Regras.ItemBonusMax;
        e.BonusFor = Math.Clamp(d.BonusFor, -b, b);
        e.BonusDes = Math.Clamp(d.BonusDes, -b, b);
        e.BonusCon = Math.Clamp(d.BonusCon, -b, b);
        e.BonusInt = Math.Clamp(d.BonusInt, -b, b);
        e.BonusSab = Math.Clamp(d.BonusSab, -b, b);
        e.BonusCar = Math.Clamp(d.BonusCar, -b, b);
        int positivos = new[] { e.BonusFor, e.BonusDes, e.BonusCon, e.BonusInt, e.BonusSab, e.BonusCar }.Where(v => v > 0).Sum();
        if (positivos > Regras.ItemBonusTotalMax)
            throw new RegraException($"Um item pode dar no máximo +{Regras.ItemBonusTotalMax} em atributos somados (este dá +{positivos}).");
    }

    private static void Desequipar(Mesa m, int eid)
    {
        foreach (var p in m.Personagens)
        {
            if (p.ArmaId == eid) p.ArmaId = null;
            if (p.ArmaduraId == eid) p.ArmaduraId = null;
            if (p.AmuletoId == eid) p.AmuletoId = null;
            if (p.SecundariaId == eid) p.SecundariaId = null;
            p.MagicosIds.Remove(eid);
        }
    }

    /// <summary>Troca o terreno do tabuleiro; quem ficou fora do mapa novo ou em cima de algo sai do tabuleiro.</summary>
    internal static int CarregarMapaSalvo(Mesa m, MapaSalvo s)
    {
        m.Mapa = MapaSalvo.Copiar(s.Mapa);
        int tirados = 0;
        foreach (var p in m.Personagens.Where(p => p.NoTabuleiro))
            if (!Grade.Cabe(m.Mapa, p.Ancora, p.Tam)) { p.X = p.Y = null; tirados++; }
        return tirados;
    }
    internal static string AvisoTirados(int tirados) =>
        tirados > 0 ? $" {tirados} personage{(tirados == 1 ? "m saiu" : "ns saíram")} do tabuleiro (ficaram fora do mapa ou em cima de algo)." : "";

    internal static string Limitar(string s, int max) => s.Length > max ? s[..max] : s;
}
