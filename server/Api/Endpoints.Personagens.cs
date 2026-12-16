using RpgTabuleiro.Dominio;
using RpgTabuleiro.Infra;

namespace RpgTabuleiro.Api;

/// <summary>Rotas dos personagens: criar, editar, ficha D&D, mover fora do combate, vida, nível.</summary>
public static partial class Endpoints
{
    private static void MapearPersonagens(RouteGroupBuilder mesa)
    {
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
}
