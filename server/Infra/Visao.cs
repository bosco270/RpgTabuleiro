using RpgTabuleiro.Dominio;

namespace RpgTabuleiro.Infra;

/// <summary>
/// O que a tela recebe: a mesa sem os segredos (código do mestre,
/// tokens dos jogadores) e com os números já calculados pelas Regras,
/// para a tela não precisar repetir as contas.
/// Cada um recebe a sua versão: o mestre vê tudo; o jogador não vê
/// rolagens secretas, sussurros dos outros, segredos da wiki, notas do
/// mestre, bestiário e o que está escondido na névoa.
/// </summary>
public static class Visao
{
    public record InfoDesfazer(int Quantos, string Ultima);

    public static object Para(Mesa m, bool mestre, int? jogadorId, InfoDesfazer? desfazer = null)
    {
        var c = m.Combate;
        bool Ve(EntradaLog e) => mestre || !e.Privado || (jogadorId is int j && e.Jogadores.Contains(j));
        // na névoa, o jogador não enxerga NPCs fora das casas reveladas
        bool Enxerga(Personagem p) => mestre || !p.Npc || !p.NoTabuleiro || m.Mapa.Revelada(p.X!.Value, p.Y!.Value);
        var rev = m.Revelacao;
        bool veRevelacao = rev != null && (mestre || rev.Para.Count == 0 || (jogadorId is int jr && rev.Para.Contains(jr)));

        return new
        {
            m.Id,
            m.Nome,
            m.SkinMestre,
            m.Mapa,
            m.Resumo,
            Jogadores = m.Jogadores.Select(j => new { j.Id, j.Nome, j.Cor, j.Skin }),
            Personagens = m.Personagens.Where(Enxerga).Select(p => Personagem(p, m)),
            Skills = m.Skills.Where(s => !s.Proposta || mestre || (jogadorId is int jp && s.PropostaPor == jp)).Select(s => new
            {
                s.Id, s.Nome, s.Historia, s.Categoria, s.Formato, s.Alcance, s.TamanhoArea, s.Quantidade, s.Faces,
                s.Atributo, s.Afeta, s.DuracaoBuff, s.Recarga, s.Som, s.Condicao, s.Superficie, CustoPa = Regras.CustoSkill(s),
                s.DuracaoSuperficie, s.Hitbox, s.ModeloId, ModeloNome = m.Modelos.FirstOrDefault(x => x.Id == s.ModeloId)?.Nome,
                s.Sistema, s.Uso, s.NivelMagia, s.Teste, s.Resistencia, s.MetadeSePassar, s.SomaModificador,
                s.UsosPorDescanso, s.VoltaNoDescanso,
                s.Proposta, s.PropostaPor, s.PropostaPara
            }),
            m.Equipamentos,
            m.Consumiveis,
            Combate = c == null ? null : new
            {
                c.Ativo, c.Rodada, c.Ordem, c.Indice, AtualId = c.AtualId, c.TurnoComecouEm,
                Estados = c.Estados.ToDictionary(kv => kv.Key.ToString(), kv => kv.Value)
            },
            // na névoa, o jogador não recebe o caminho dos NPCs (entregaria onde eles estão)
            Log = m.Log.Where(Ve).TakeLast(300).Select(e => mestre || !m.Mapa.Nevoa || (e.Caminho == null && e.Animacao == null)
                || m.Personagem(e.PersonagemId ?? e.Animacao?.AutorId ?? 0) is not { Npc: true } ? e : Sem(e)),
            m.Cena,
            m.Jornada,
            m.Diario,
            Wiki = mestre ? m.Wiki : m.Wiki.Where(w => w.Visivel).Select(w => new Verbete
                { Id = w.Id, Tipo = w.Tipo, Nome = w.Nome, Imagem = w.Imagem, Texto = w.Texto, Visivel = true }).ToList(),
            Revelacao = veRevelacao ? rev : null,
            m.Ambiente,
            NotasMestre = mestre ? m.NotasMestre : null,
            MapasSalvos = mestre ? m.MapasSalvos : null,
            m.Sistema,
            m.SorteSuave,
            m.JogadoresPropoem,
            Arquetipos = mestre ? m.Arquetipos : null,
            Desfazer = mestre ? desfazer : null,
            m.Testes,
            Modelos = mestre ? m.Modelos.Select(p => Personagem(p, m)).ToList() : null,
            Encontros = mestre ? m.Encontros.Select(e => new { e.Id, e.Nome, Inimigos = e.Inimigos.Count, e.Mapa.Largura, e.Mapa.Altura }).ToList() : null,
            m.Votacao,
            m.TempoTurno,
            m.Agenda,
            Efeitos = new
            {
                Condicoes = Efeitos.Condicoes.ToDictionary(kv => kv.Key, kv => new { kv.Value.Nome, kv.Value.Emoji, kv.Value.Turnos, kv.Value.Ruim, kv.Value.Descricao }),
                Superficies = Efeitos.Superficies.ToDictionary(kv => kv.Key, kv => new { kv.Value.Nome, kv.Value.Emoji, kv.Value.Condicao, kv.Value.Rodadas, kv.Value.Dificil }),
                Objetos = ObjetosMapa.Todos.ToDictionary(kv => kv.Key, kv => new { kv.Value.Nome, kv.Value.Emoji, kv.Value.BloqueiaPasso, kv.Value.BloqueiaVisao, kv.Value.Descricao })
            },
            Limites = new
            {
                Regras.NivelMaximo, Regras.ItemBonusMax, Regras.ItemBonusTotalMax, Regras.ArmaduraMax,
                Regras.ArmaDadosMax, Regras.ArmaFacesMax, Regras.ArmaAlcanceMax,
                Regras.SkillDadosMax, Regras.SkillFacesMax, Regras.SkillAlcanceMax, Regras.SkillRaioMax, Regras.SkillConeMax,
                Regras.SkillRecargaMax, Regras.BuffValorMax, Regras.BuffDuracaoMax
            }
        };
    }

    private static object Personagem(Personagem p, Mesa m) => new
    {
        p.Id, p.Nome, p.Classe, p.Cor, p.Npc, p.Tamanho, p.JogadorId, p.Historia, p.Imagem, p.ImagemGolpe, p.ImagemCast, p.ImagemCaido, p.Level, p.Xp, p.Ouro, p.Inventario,
        p.For, p.Des, p.Con, p.Int,
        p.Dnd,
        Dnd2 = m.EhDnd ? new
        {
            Prof = RegrasDnd.Prof(p),
            Ca = RegrasDnd.Ca(p, m),
            Cd = RegrasDnd.Cd(p, m),
            AcertoMagia = RegrasDnd.AcertoMagia(p, m),
            AcertoArma = RegrasDnd.AcertoArma(p, m.Equipamento(p.ArmaId), m),
            Iniciativa = RegrasDnd.Iniciativa(p, m),
            Mods = RegrasDnd.Seis.ToDictionary(a => a.ToString(), a => RegrasDnd.ModDe(p, a, m)),
            Resist = RegrasDnd.Seis.ToDictionary(a => a.ToString(), a => RegrasDnd.Resistencia(p, a, m)),
            Caido = RegrasDnd.Caido(p, m),
            PontosLivres = RegrasDnd.PontosLivres(p),
            AtaquesPorAcao = RegrasDnd.AtaquesPorAcao(p),
            Sintonizados = RegrasDnd.Sintonizados(p, m),
        } : null,
        p.VidaAtual, p.PaAtual, p.X, p.Y, p.ArmaId, p.ArmaduraId, p.AmuletoId, p.SecundariaId, p.MagicosIds, p.SkillIds, p.InvocadoPor, p.InvocacaoTurnos,
        Calc = new
        {
            VidaMax = Regras.VidaMax(p, m),
            PaMax = Regras.PaMax(p, m),
            PaRegen = Regras.PaRegen(p, m),
            Movimento = Regras.Movimento(p, m),
            LimiteSkills = Regras.LimiteSkills(p, m),
            Armadura = Regras.Armadura(p, m),
            ChanceAparo = Regras.ChanceAparo(Regras.AtributoEfetivo(p, Atributo.Con, m)),
            For = Regras.AtributoEfetivo(p, Atributo.For, m),
            Des = Regras.AtributoEfetivo(p, Atributo.Des, m),
            Con = Regras.AtributoEfetivo(p, Atributo.Con, m),
            Int = Regras.AtributoEfetivo(p, Atributo.Int, m),
            PontosTotais = p.Npc ? (int?)null : Regras.PontosDeAtributo(p.Level),
            PontosUsados = Regras.PontosUsados(p),
            TetoAtributo = p.Npc ? Regras.TetoAtributoNpc : Regras.TetoAtributo(p.Level),
            NivelEquivalente = Regras.NivelEquivalente(p),
            XpProximo = Regras.XpParaSubir(p.Level),
            XpRecompensa = p.Npc ? Regras.XpDe(p) : 0
        }
    };

    private static EntradaLog Sem(EntradaLog e) => new()
    {
        Id = e.Id, Rodada = e.Rodada, Tipo = e.Tipo, Texto = e.Texto, Autor = e.Autor, Cor = e.Cor, Rolagens = e.Rolagens,
        Privado = e.Privado, Jogadores = e.Jogadores, PersonagemId = e.PersonagemId, Som = e.Som, Quando = e.Quando
    };
}
