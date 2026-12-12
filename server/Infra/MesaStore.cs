using System.Collections.Concurrent;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.SignalR;
using RpgTabuleiro.Dominio;

namespace RpgTabuleiro.Infra;

/// <summary>
/// Guarda as mesas em memória e salva cada uma como JSON em data/mesas.
/// Toda alteração passa por Mutar(): trava a mesa, aplica, salva e
/// avisa todo mundo conectado (SignalR) com o estado novo.
/// </summary>
public class MesaStore
{
    public static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() },
        WriteIndented = false
    };

    private readonly ConcurrentDictionary<string, Mesa> _mesas = new();
    private readonly ConcurrentDictionary<string, SemaphoreSlim> _travas = new();
    private readonly string _pasta;
    private readonly IHubContext<MesaHub> _hub;
    private readonly ILogger<MesaStore> _log;

    public string PastaUploads { get; }
    /// <summary>data/erros.log: erros que as telas mandam (para investigar bugs).</summary>
    public string ArquivoErros { get; private set; } = "";

    public MesaStore(IConfiguration cfg, IHubContext<MesaHub> hub, ILogger<MesaStore> log)
    {
        _hub = hub;
        _log = log;
        var dados = Path.GetFullPath(cfg["PastaDados"] ?? "data");
        _pasta = Path.Combine(dados, "mesas");
        PastaUploads = Path.Combine(dados, "uploads");
        ArquivoErros = Path.Combine(dados, "erros.log");
        Directory.CreateDirectory(_pasta);
        Directory.CreateDirectory(PastaUploads);

        foreach (var arq in Directory.GetFiles(_pasta, "*.json"))
        {
            try
            {
                var m = JsonSerializer.Deserialize<Mesa>(File.ReadAllText(arq), Json);
                if (m == null) continue;
                _mesas[m.Id] = m;
                bool legado = RegrasDnd.ConverterLegado(m);
                if (legado) _log.LogInformation("Mesa {Id} convertida do Legado para o D&D", m.Id);
                // ajustes automáticos de dados (ex.: alcance das skills de exemplo), uma vez só por mesa
                if (Exemplos.AjustarDados(m) | legado) File.WriteAllText(arq, JsonSerializer.Serialize(m, Json));
            }
            catch (Exception ex) { _log.LogError(ex, "Não consegui ler {Arquivo}", arq); }
        }
        _log.LogInformation("{Qtd} mesa(s) carregada(s) de {Pasta}", _mesas.Count, _pasta);
    }

    public Mesa? Obter(string id) => _mesas.TryGetValue(id, out var m) ? m : null;

    /// <param name="tipo">"apresentacao" (padrão): a aventura O Sino de Pedravelha pronta para jogar.
    /// "limpa": sem heróis, história nem mapa; com o catálogo genérico (itens, skills, bestiário, arquétipos).</param>
    public async Task<Mesa> Criar(string nome, string? tipo = null)
    {
        bool limpa = tipo == "limpa";
        var m = new Mesa
        {
            Id = Convert.ToHexString(Guid.NewGuid().ToByteArray())[..8].ToLowerInvariant(),
            Nome = !string.IsNullOrWhiteSpace(nome) ? nome.Trim() : limpa ? "Mesa sem nome" : Apresentacao.NomePadrao,
            CodigoMestre = Guid.NewGuid().ToString("N")
        };
        Exemplos.Preencher(m);
        Exemplos.ParaDnd(m);
        if (limpa) Exemplos.Limpar(m);
        else Apresentacao.Montar(m);
        m.AjustesFeitos = Exemplos.AjustesAtuais; // já nasce em dia
        MotorCombate.Registrar(m, "narracao", $"📜 A mesa \"{m.Nome}\" foi criada. Que comecem as histórias.");
        _mesas[m.Id] = m;
        await Salvar(m);
        return m;
    }

    /// <summary>Cria uma mesa nova a partir de um backup (os jogadores entram de novo pelo convite).</summary>
    public async Task<Mesa> Importar(Mesa m)
    {
        m.Id = Convert.ToHexString(Guid.NewGuid().ToByteArray())[..8].ToLowerInvariant();
        m.CodigoMestre = Guid.NewGuid().ToString("N");
        m.Jogadores.Clear();
        foreach (var p in m.Personagens) p.JogadorId = null;
        m.Combate = null;
        m.Votacao = null;
        m.Testes.Clear();
        m.Revelacoes.Clear();
        if (m.ProximoId < 1) m.ProximoId = 1;
        int maior = new[] { 0 }
            .Concat(m.Personagens.Select(p => p.Id)).Concat(m.Skills.Select(s => s.Id)).Concat(m.Equipamentos.Select(e => e.Id))
            .Concat(m.Consumiveis.Select(c => c.Id)).Concat(m.Modelos.Select(p => p.Id)).Concat(m.Log.Select(l => l.Id))
            .Concat(m.Diario.Select(d => d.Id)).Concat(m.Wiki.Select(w => w.Id)).Concat(m.Encontros.Select(e => e.Id))
            .Concat(m.Jornada.Todos().SelectMany(x => x.Marcadores).Select(x => x.Id)).Concat(m.Jornada.Lugares.Select(l => l.Id)).Max();
        m.ProximoId = Math.Max(m.ProximoId, maior + 1);
        MotorCombate.Registrar(m, "narracao", $"📦 Mesa \"{m.Nome}\" restaurada de um backup.");
        RegrasDnd.ConverterLegado(m); // backup antigo do Legado vira D&D
        Exemplos.AjustarDados(m);     // e passa pelos ajustes automáticos que ainda não tinha
        _mesas[m.Id] = m;
        await Salvar(m);
        return m;
    }

    /// <summary>Lê com a mesa travada (para não pegar um estado pela metade).</summary>
    public async Task<T> Ler<T>(string id, Func<Mesa, T> f)
    {
        var m = Obter(id) ?? throw new KeyNotFoundException();
        var trava = _travas.GetOrAdd(id, _ => new SemaphoreSlim(1, 1));
        await trava.WaitAsync();
        try { return f(m); }
        finally { trava.Release(); }
    }

    // ------------------------------------------------------------ desfazer
    // Cada ação de combate guarda o estado de antes (só em memória, as últimas 10).
    // Qualquer outra mudança no tabuleiro (mestre editando ficha, pincel...) zera a pilha,
    // para o desfazer nunca apagar algo que não era a ação desfeita.
    public const int DesfazerMax = 10;
    private readonly ConcurrentDictionary<string, List<(Mesa antes, string descricao)>> _desfazer = new();

    public Visao.InfoDesfazer? InfoDesfazer(string id) =>
        _desfazer.TryGetValue(id, out var pilha) && pilha.Count > 0 ? new Visao.InfoDesfazer(pilha.Count, pilha[^1].descricao) : null;

    /// <summary>O que um "desfazer" devolve: o tabuleiro, os personagens, o combate e a crônica.</summary>
    private static string Jogo(Mesa m) =>
        JsonSerializer.Serialize(new { m.Personagens, m.Combate, m.Mapa, m.Resumo }, Json);

    /// <summary>Altera a mesa, salva no disco e avisa os conectados.</summary>
    public async Task<T> Mutar<T>(string id, Func<Mesa, T> f, bool desfazivel = false)
    {
        var m = Obter(id) ?? throw new KeyNotFoundException();
        var trava = _travas.GetOrAdd(id, _ => new SemaphoreSlim(1, 1));
        await trava.WaitAsync();
        try
        {
            // trabalha numa cópia: se a regra recusar no meio, nada muda
            var copia = Clonar(m);
            var r = f(copia);
            var pilha = _desfazer.GetOrAdd(id, _ => new());
            lock (pilha)
            {
                if (desfazivel)
                {
                    // descrição: a primeira linha do que a ação escreveu na crônica
                    var nova = copia.Log.Count >= m.Log.Count ? copia.Log.Skip(m.Log.Count).FirstOrDefault() : null;
                    var desc = nova?.Texto.Split('\n')[0] ?? "a última ação";
                    pilha.Add((m, desc.Length > 90 ? desc[..90] + "…" : desc));
                    if (pilha.Count > DesfazerMax) pilha.RemoveAt(0);
                }
                else if (pilha.Count > 0 && Jogo(m) != Jogo(copia)) pilha.Clear();
            }
            _mesas[id] = copia;
            await Salvar(copia);
            await Transmitir(copia);
            return r;
        }
        finally { trava.Release(); }
    }

    /// <summary>Volta o tabuleiro para antes da última ação de combate.</summary>
    public async Task<string> Desfazer(string id)
    {
        var m = Obter(id) ?? throw new KeyNotFoundException();
        var trava = _travas.GetOrAdd(id, _ => new SemaphoreSlim(1, 1));
        await trava.WaitAsync();
        try
        {
            if (!_desfazer.TryGetValue(id, out var pilha) || pilha.Count == 0) throw new RegraException("Não há nada para desfazer.");
            (Mesa antes, string desc) passo;
            lock (pilha) { passo = pilha[^1]; pilha.RemoveAt(pilha.Count - 1); }
            var volta = Clonar(passo.antes);
            var nova = Clonar(m);
            // só o jogo volta; diário, wiki, anotações, jogadores etc. ficam como estão
            nova.Personagens = volta.Personagens;
            nova.Combate = volta.Combate;
            nova.Mapa = volta.Mapa;
            nova.Resumo = volta.Resumo;
            nova.Log = volta.Log;
            nova.ProximoId = Math.Max(nova.ProximoId, volta.ProximoId);
            MotorCombate.Registrar(nova, "sistema", $"↩️ O mestre desfez: {desc(passo.desc)}");
            _mesas[id] = nova;
            await Salvar(nova);
            await Transmitir(nova);
            return passo.desc;
        }
        finally { trava.Release(); }

        static string desc(string d) => d.TrimStart();
    }

    public Task Mutar(string id, Action<Mesa> f) => Mutar(id, m => { f(m); return true; });

    /// <summary>Cada papel recebe a sua versão do estado (o mestre vê os segredos).</summary>
    private async Task Transmitir(Mesa m)
    {
        await _hub.Clients.Group($"{m.Id}:m").SendAsync("estado", Visao.Para(m, true, null, InfoDesfazer(m.Id)));
        foreach (var j in m.Jogadores)
            await _hub.Clients.Group($"{m.Id}:j:{j.Id}").SendAsync("estado", Visao.Para(m, false, j.Id));
        await _hub.Clients.Group($"{m.Id}:v").SendAsync("estado", Visao.Para(m, false, null));
    }

    public IEnumerable<string> Ids => _mesas.Keys;

    private static Mesa Clonar(Mesa m) =>
        JsonSerializer.Deserialize<Mesa>(JsonSerializer.SerializeToUtf8Bytes(m, Json), Json)!;

    private async Task Salvar(Mesa m)
    {
        var arq = Path.Combine(_pasta, $"{m.Id}.json");
        var tmp = arq + ".tmp";
        await File.WriteAllBytesAsync(tmp, JsonSerializer.SerializeToUtf8Bytes(m, Json));
        File.Move(tmp, arq, overwrite: true);
    }
}

public class MesaHub(MesaStore store) : Hub
{
    /// <summary>A tela chama isso ao abrir a mesa para começar a receber atualizações.</summary>
    public async Task Entrar(string mesaId, string? mestre, string? jogador)
    {
        var m = store.Obter(mesaId);
        if (m == null) return;
        bool ehMestre = !string.IsNullOrEmpty(mestre) && mestre == m.CodigoMestre;
        var j = string.IsNullOrEmpty(jogador) ? null : m.Jogadores.FirstOrDefault(x => x.Token == jogador);
        await Groups.AddToGroupAsync(Context.ConnectionId, mesaId); // avisos para todos (apontar no mapa)
        string grupo = ehMestre ? $"{mesaId}:m" : j != null ? $"{mesaId}:j:{j.Id}" : $"{mesaId}:v";
        // quem era visitante e entrou na mesa sai do grupo antigo (senão recebe duas versões)
        if (Context.Items.TryGetValue("grupo", out var antigo) && antigo is string g && g != grupo)
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, g);
        Context.Items["grupo"] = grupo;
        await Groups.AddToGroupAsync(Context.ConnectionId, grupo);
        await Clients.Caller.SendAsync("estado", await store.Ler(mesaId, mm => Visao.Para(mm, ehMestre, j?.Id, ehMestre ? store.InfoDesfazer(mesaId) : null)));
    }

    /// <summary>"Olha aqui!": um sinal piscando no tabuleiro ou no mapa, para todos.</summary>
    public async Task Apontar(string mesaId, string onde, double x, double y, string nome, string cor)
    {
        if (store.Obter(mesaId) == null) return;
        await Clients.Group(mesaId).SendAsync("ping", new { onde, x, y, nome = nome.Length > 30 ? nome[..30] : nome, cor });
    }
}
