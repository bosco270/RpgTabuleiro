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
        // névoa de guerra: o jogador só enxerga NPCs que algum herói vê agora (explorado não basta)
        var visiveis = m.Mapa.Nevoa ? NevoaGuerra.Visiveis(m) : null;
        bool Enxerga(Personagem p) => mestre || !p.Npc || Lados.De(p) == Lados.Herois || !p.NoTabuleiro || visiveis == null
            || Grade.Corpo(p.Ancora, p.Tam).Any(visiveis.Contains);

        return new
        {
            m.Id,
            m.Nome,
            m.SkinMestre,
            // segredo do link de convite: só o mestre recebe
            CodigoConvite = mestre ? m.CodigoConvite : null,
            m.Mapa,
            // casas que os heróis enxergam agora (a névoa da tela desenha a partir disso)
            Visiveis = visiveis,
            m.Resumo,
            Jogadores = m.Jogadores.Select(j => new { j.Id, j.Nome, j.Cor, j.Skin }),
            Personagens = m.Personagens.Where(Enxerga).Select(p => Personagem(p, m, mestre, jogadorId)),
            Skills = m.Skills.Where(s => !s.Proposta || mestre || (jogadorId is int jp && s.PropostaPor == jp)).Select(s => new
            {
                s.Id, s.Nome, s.Historia, s.Categoria, s.Formato, s.Alcance, s.TamanhoArea, s.Quantidade, s.Faces,
                s.Atributo, s.Afeta, s.DuracaoBuff, s.Som, s.VisualCor, s.VisualForma, s.Rolagem, s.Imagem, s.ModoCura, s.RouboVida, s.Empurrar, s.Projeteis, s.Espalhar, s.Condicao, s.DuracaoCondicao, s.Superficie,
                s.DuracaoSuperficie, s.Hitbox, s.ModeloId, ModeloNome = m.Modelos.FirstOrDefault(x => x.Id == s.ModeloId)?.Nome,
                s.Sistema, s.Uso, s.NivelMagia, s.Teste, s.Resistencia, s.MetadeSePassar, s.SomaModificador, s.UsaArma,
                s.UsosPorDescanso, s.VoltaNoDescanso, s.NaCriacao, s.Concentracao, s.BuffEm,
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
            // a jornada mostra o mapa onde o grupo está; os lugares (e para onde cada marcador leva) só o mestre vê
            Jornada = JornadaPara(m, mestre),
            m.Diario,
            Wiki = mestre ? m.Wiki : m.Wiki.Where(w => w.Visivel).Select(w => new Verbete
                { Id = w.Id, Tipo = w.Tipo, Nome = w.Nome, Imagem = w.Imagem, Texto = w.Texto, Visivel = true }).ToList(),
            // cada um recebe só as que foram para ele, e só a própria escolha
            Revelacoes = m.Revelacoes.Where(r => Bau.Ve(r, mestre, jogadorId)).Select(r => mestre ? r : new Revelacao
            {
                Id = r.Id, Titulo = r.Titulo, Texto = r.Texto, Imagem = r.Imagem, Para = r.Para, EventoId = r.EventoId, Opcoes = r.Opcoes,
                Aberta = r.Aberta, Quando = r.Quando, ItemTipo = r.ItemTipo, ItemId = r.ItemId, BotaoItem = r.BotaoItem, ItemCom = r.ItemCom,
                Respostas = r.Respostas.Where(kv => kv.Key == jogadorId).ToDictionary(kv => kv.Key, kv => kv.Value)
            }),
            Bau = mestre ? m.Bau : null,
            m.Ambiente,
            Topicos = mestre ? m.Topicos : null,
            m.Lados,
            // a loja fechada não existe para os jogadores
            Loja = mestre || m.Loja.Aberta ? m.Loja : null,
            MapasSalvos = mestre ? m.MapasSalvos : null,
            m.Sistema,
            m.SorteSuave,
            m.JogadoresPropoem,
            m.JogadoresCriam,
            m.MaestriaArmas,
            // o jogador vê os arquétipos para montar o próprio herói (só o que precisa para escolher)
            Arquetipos = mestre ? (object)m.Arquetipos : m.JogadoresCriam
                ? m.Arquetipos.Where(a => !a.Proposta || a.PropostaPor == jogadorId)
                    .Select(a => new { a.Id, a.Nome, a.Descricao, a.DadoVida, a.Conjurador, a.AtaquesExtras, a.Prioridade, a.Resistencias, a.AtributoMagia, a.Deslocamento, a.ArmaId, a.ArmaduraId, a.SecundariaId, a.Proposta, a.PropostaPor })
                : null,
            Desfazer = mestre ? desfazer : null,
            m.Testes,
            Modelos = mestre ? m.Modelos.Select(p => Personagem(p, m, true, null)).ToList() : null,
            Encontros = mestre ? m.Encontros.Select(e => new { e.Id, e.Nome, Inimigos = e.Inimigos.Count, e.Mapa.Largura, e.Mapa.Altura,
                // o checklist avisa luta que não deixa nada para os heróis
                TemSaque = e.Inimigos.Any(i => i.Ouro > 0 || i.Inventario.Count > 0) }).ToList() : null,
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
                SkillDadosMax = RegrasDnd.SkillDadosMax, Regras.SkillFacesMax, SkillAlcanceMax = RegrasDnd.SkillAlcanceMax,
                SkillRaioMax = RegrasDnd.SkillRaioMax, SkillConeMax = RegrasDnd.SkillConeMax, Regras.BuffValorMax, Regras.BuffDuracaoMax
            }
        };
    }

    private static object Personagem(Personagem p, Mesa m, bool mestre, int? jogadorId) => new
    {
        p.Id, p.Nome, p.Classe, p.Cor, p.Npc, p.Lado, p.Tamanho, p.JogadorId, p.CriadoPor, p.Historia, p.Imagem, p.ImagemGolpe, p.ImagemCast, p.ImagemCaido, p.Level, p.Xp, p.Ouro, p.Inventario,
        // a aparência de um NPC pode entregar segredo ("é o vilão disfarçado"): só o mestre vê
        Aparencia = mestre || !p.Npc ? p.Aparencia : new Dictionary<string, string>(),
        Detalhes = mestre || !p.Npc ? p.Detalhes : new Dictionary<string, string>(),
        // anotações: só o dono do herói e o mestre
        Anotacoes = mestre || (p.JogadorId != null && p.JogadorId == jogadorId) ? p.Anotacoes : null,
        p.Dnd,
        Dnd2 = new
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
        },
        p.VidaAtual, p.VidaTemp, p.X, p.Y, p.ArmaId, p.ArmaduraId, p.AmuletoId, p.SecundariaId, p.MagicosIds, p.SkillIds, p.InvocadoPor, p.InvocacaoTurnos,
        Calc = new
        {
            VidaMax = Regras.VidaMax(p, m),
            Movimento = Regras.Movimento(p, m),
            XpProximo = Regras.XpParaSubir(p.Level),
            XpRecompensa = p.Npc ? Regras.XpDe(p) : 0
        }
    };

    private static object JornadaPara(Mesa m, bool mestre)
    {
        var j = m.Jornada;
        var atual = j.Atual();
        return new
        {
            atual.Id,
            Nome = atual == j ? (string.IsNullOrWhiteSpace(j.Nome) ? "Mapa do mundo" : j.Nome) : atual.Nome,
            atual.ImagemMapa, atual.MostrarRastro,
            Marcadores = atual.Marcadores.Select(x => new { x.Id, x.Tipo, x.Nome, x.X, x.Y, x.Rastro, x.Fixo, LevaA = mestre ? x.LevaA : null }),
            Caminho = j.Caminho.Select(id => j.Lugar(id)).Where(l => l != null).Select(l => new { l!.Id, l.Nome }),
            Mundo = string.IsNullOrWhiteSpace(j.Nome) ? "Mapa do mundo" : j.Nome,
            Lugares = mestre ? j.Lugares.Select(l => new { l.Id, l.Nome, Tem = l.ImagemMapa != null }) : null,
            // só o mestre: o tabuleiro preparado para o lugar onde o grupo está
            Tabuleiro = mestre && atual != j && atual.TabuleiroTipo != null && atual.TabuleiroId is int tid
                ? new { Tipo = atual.TabuleiroTipo, Id = tid, Nome = atual.TabuleiroTipo == "encontro"
                    ? m.Encontros.FirstOrDefault(e => e.Id == tid)?.Nome : m.MapasSalvos.FirstOrDefault(s => s.Id == tid)?.Nome }
                : null
        };
    }

    private static EntradaLog Sem(EntradaLog e) => new()
    {
        Id = e.Id, Rodada = e.Rodada, Tipo = e.Tipo, Texto = e.Texto, Autor = e.Autor, Cor = e.Cor, Rolagens = e.Rolagens,
        Privado = e.Privado, Jogadores = e.Jogadores, PersonagemId = e.PersonagemId, RevelacaoId = e.RevelacaoId, Som = e.Som, Quando = e.Quando
    };
}
