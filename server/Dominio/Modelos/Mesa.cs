namespace RpgTabuleiro.Dominio;

// A mesa (tudo o que pertence a ela fica dentro dela) e os jogadores sentados.
// Tudo isso é salvo dentro do documento da mesa (jsonb), veja Infra/Banco.cs.

public class Mesa
{
    public string Id { get; set; } = "";
    public string Nome { get; set; } = "";
    /// <summary>Conta dona da mesa: é o mestre.</summary>
    public Guid DonoId { get; set; }
    /// <summary>Segredo do link de convite. O mestre pode trocar (o link antigo para de valer).</summary>
    public string CodigoConvite { get; set; } = "";
    public DateTime CriadaEm { get; set; } = DateTime.UtcNow;
    public string SkinMestre { get; set; } = "obsidiana";

    public Mapa Mapa { get; set; } = new();
    public List<Jogador> Jogadores { get; set; } = new();
    public List<Personagem> Personagens { get; set; } = new();
    public List<Skill> Skills { get; set; } = new();
    public List<Equipamento> Equipamentos { get; set; } = new();

    public Combate? Combate { get; set; }
    /// <summary>O quadro do último combate que terminou (quem bateu, curou, derrubou...).</summary>
    public ResumoCombate? Resumo { get; set; }
    public List<EntradaLog> Log { get; set; } = new();

    /// <summary>O que o mestre está mostrando para a mesa: "tabuleiro" ou "jornada".</summary>
    public string Cena { get; set; } = "tabuleiro";
    public Jornada Jornada { get; set; } = new();

    // história
    public List<PaginaDiario> Diario { get; set; } = new();
    public List<Verbete> Wiki { get; set; } = new();
    /// <summary>Revelações recentes (as abertas e as já fechadas, para reler pela crônica). A mais nova aparece na tela.</summary>
    public List<Revelacao> Revelacoes { get; set; } = new();
    /// <summary>Baú do mestre: eventos preparados (cenas, segredos) para revelar com um play.</summary>
    public List<EventoBau> Bau { get; set; } = new();
    /// <summary>Vida ganha ao subir de nível durante a ação atual (não entra no "+X" da crônica). Não é salvo.</summary>
    [System.Text.Json.Serialization.JsonIgnore] public Dictionary<int, int> VidaDeNivel { get; } = new();
    /// <summary>Som ambiente para a mesa toda: "", chuva, fogueira, vento, taverna, floresta, masmorra.</summary>
    public string Ambiente { get; set; } = "";
    /// <summary>Texto único das anotações antigas. Só serve para migrar (ajuste 4) para os tópicos.</summary>
    public string NotasMestre { get; set; } = "";
    /// <summary>Caderno do mestre: tópicos com notas dentro (dois níveis só). Só o mestre vê.</summary>
    public List<TopicoNotas> Topicos { get; set; } = new();
    /// <summary>Lados do combate criados pelo mestre, além de Heróis e Inimigos.</summary>
    public List<Lado> Lados { get; set; } = new();
    /// <summary>A loja: o mestre põe o que quiser e abre quando o grupo encontra um vendedor.</summary>
    public Loja Loja { get; set; } = new();
    /// <summary>
    /// Sempre "dnd". O padrão "legado" fica só para reconhecer arquivo antigo (sem o campo) e convertê-lo
    /// ao carregar (RegrasDnd.ConverterLegado); o motor do Legado saiu do jogo.
    /// </summary>
    public string Sistema { get; set; } = Sistemas.Legado;

    /// <summary>
    /// Até qual ajuste automático de dados esta mesa já passou (Exemplos.AjustarDados). Cada ajuste roda uma vez só:
    /// o que o mestre mudar depois fica como ele deixou. Mesa nova já nasce em dia.
    /// </summary>
    public int AjustesFeitos { get; set; }
    /// <summary>D&D, opção do mestre para quem está começando: dados de dano e de cura nunca rolam menos que a metade.
    /// "" = desligada, "herois" = só os heróis, "todos" = heróis e inimigos.</summary>
    public string SorteSuave { get; set; } = "";
    /// <summary>D&D: arquétipos (modelos opcionais de personagem). Aplicar um preenche a ficha uma vez; nada fica preso a ele.</summary>
    public List<Arquetipo> Arquetipos { get; set; } = new();
    /// <summary>Jogadores podem propor skills para os próprios personagens (o mestre aprova, ajusta ou recusa).</summary>
    public bool JogadoresPropoem { get; set; }
    /// <summary>Jogadores podem criar o próprio herói pelo convite (nome, visual, arquétipo e atributos). Ligado por padrão.</summary>
    public bool JogadoresCriam { get; set; } = true;
    /// <summary>Maestria de armas ligada: cada arma usa o efeito dela ao acertar.</summary>
    public bool MaestriaArmas { get; set; } = true;
    /// <summary>Mapas de batalha guardados pelo mestre para usar de novo (só o mestre vê).</summary>
    public List<MapaSalvo> MapasSalvos { get; set; } = new();

    // mecânicas
    public List<Consumivel> Consumiveis { get; set; } = new();
    public List<PedidoTeste> Testes { get; set; } = new();

    // preparação do mestre
    public List<Personagem> Modelos { get; set; } = new();
    public List<Encontro> Encontros { get; set; } = new();

    // mesa
    public Votacao? Votacao { get; set; }
    /// <summary>Segundos por turno (0 = sem limite).</summary>
    public int TempoTurno { get; set; }
    public Agenda Agenda { get; set; } = new();

    public int ProximoId { get; set; } = 1;
    public int NovoId() => ProximoId++;

    public Personagem? Personagem(int id) => Personagens.FirstOrDefault(p => p.Id == id);
    public Skill? Skill(int id) => Skills.FirstOrDefault(s => s.Id == id);
    public Equipamento? Equipamento(int? id) => id == null ? null : Equipamentos.FirstOrDefault(e => e.Id == id);
}

public class Jogador
{
    public int Id { get; set; }
    public string Nome { get; set; } = "";
    public string Cor { get; set; } = "#3fa34d";
    public string Skin { get; set; } = "esmeralda";   // aparência dos dados
    /// <summary>Conta de quem joga. Null: a conta foi apagada (o lugar e os heróis ficam na mesa).</summary>
    public Guid? ContaId { get; set; }
}
