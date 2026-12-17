using System.Collections.Concurrent;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using RpgTabuleiro.Dominio;

namespace RpgTabuleiro.Infra;

/// <summary>
/// Guarda as mesas em memória e salva cada uma no banco (documento jsonb, tabela mesas).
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
    private readonly IDbContextFactory<Banco> _db;
    private readonly IHubContext<MesaHub> _hub;
    private readonly ILogger<MesaStore> _log;

    public string PastaUploads { get; }
    /// <summary>data/erros.log: erros que as telas mandam (para investigar bugs).</summary>
    public string ArquivoErros { get; private set; } = "";

    public MesaStore(IConfiguration cfg, IDbContextFactory<Banco> db, IHubContext<MesaHub> hub, ILogger<MesaStore> log)
    {
        _db = db;
        _hub = hub;
        _log = log;
        var dados = Path.GetFullPath(cfg["PastaDados"] ?? "data");
        PastaUploads = Path.Combine(dados, "uploads");
        ArquivoErros = Path.Combine(dados, "erros.log");
        Directory.CreateDirectory(PastaUploads);

        using var banco = db.CreateDbContext();
        foreach (var r in banco.Mesas.AsNoTracking())
        {
            try
            {
                var m = JsonSerializer.Deserialize<Mesa>(r.Documento, Json);
                if (m == null) continue;
                m.Id = r.Id;
                m.DonoId = r.DonoId;
                _mesas[m.Id] = m;
                // ajustes automáticos de dados (ex.: alcance das skills de exemplo), uma vez só por mesa
                if (Exemplos.AjustarDados(m)) Salvar(m).GetAwaiter().GetResult();
            }
            catch (Exception ex) { _log.LogError(ex, "Não consegui ler a mesa {Id}", r.Id); }
        }
        _log.LogInformation("{Qtd} mesa(s) carregada(s) do banco", _mesas.Count);
    }

    public Mesa? Obter(string id) => _mesas.TryGetValue(id, out var m) ? m : null;

    /// <param name="tipo">"apresentacao" (padrão): a aventura O Sino de Pedravelha pronta para jogar.
    /// "limpa": sem heróis, história nem mapa; com o catálogo genérico (itens, skills, bestiário, arquétipos).</param>
    public async Task<Mesa> Criar(Guid donoId, string nome, string? tipo = null)
    {
        bool limpa = tipo == "limpa";
        var m = new Mesa
        {
            Id = Convert.ToHexString(Guid.NewGuid().ToByteArray())[..8].ToLowerInvariant(),
            Nome = !string.IsNullOrWhiteSpace(nome) ? nome.Trim() : limpa ? "Mesa sem nome" : Apresentacao.NomePadrao,
            DonoId = donoId,
            CodigoConvite = Contas.NovoCodigoConvite()
        };
        Exemplos.Preencher(m);
        Exemplos.ParaDnd(m);
        if (limpa) Exemplos.Limpar(m);
        else Apresentacao.Montar(m);
        m.AjustesFeitos = Exemplos.AjustesAtuais; // já nasce em dia
        MotorCombate.Registrar(m, "narracao", $"📜 A mesa \"{m.Nome}\" foi criada. Que comecem as histórias.");
        await Inserir(m);
        return m;
    }

    /// <summary>Cria uma mesa nova a partir de um backup (os jogadores entram de novo pelo convite).</summary>
    public async Task<Mesa> Importar(Guid donoId, Mesa m)
    {
        m.Id = Convert.ToHexString(Guid.NewGuid().ToByteArray())[..8].ToLowerInvariant();
        m.DonoId = donoId;
        m.CodigoConvite = Contas.NovoCodigoConvite();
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
        await Inserir(m);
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
    }

    public IEnumerable<string> Ids => _mesas.Keys;

    /// <summary>Tudo o que a mesa ainda usa (ela e os estados guardados pelo desfazer), para achar imagens sem uso.</summary>
    public string Referencias(string id)
    {
        var m = Obter(id);
        if (m == null) return "";
        var partes = new List<string> { JsonSerializer.Serialize(m, Json) };
        if (_desfazer.TryGetValue(id, out var pilha))
            lock (pilha) partes.AddRange(pilha.Select(p => JsonSerializer.Serialize(p.antes, Json)));
        return string.Join("\n", partes);
    }

    /// <summary>Mesas em que a conta é mestre ou jogador.</summary>
    public IEnumerable<Mesa> DaConta(Guid conta) =>
        _mesas.Values.Where(m => m.DonoId == conta || m.Jogadores.Any(j => j.ContaId == conta));

    /// <summary>Apaga a mesa de vez: banco, memória e imagens enviadas.</summary>
    public async Task Apagar(string id)
    {
        var trava = _travas.GetOrAdd(id, _ => new SemaphoreSlim(1, 1));
        await trava.WaitAsync();
        try
        {
            await using var banco = await _db.CreateDbContextAsync();
            await banco.Mesas.Where(x => x.Id == id).ExecuteDeleteAsync();
            _mesas.TryRemove(id, out _);
            _desfazer.TryRemove(id, out _);
            await _hub.Clients.Group(id).SendAsync("apagada"); // quem está com a mesa aberta sai dela
            var pasta = Path.Combine(PastaUploads, id);
            if (Directory.Exists(pasta)) Directory.Delete(pasta, recursive: true);
        }
        finally { trava.Release(); }
    }

    /// <summary>A conta deixa a mesa: o lugar sai e os heróis dela ficam sem jogador (o mestre decide o que fazer).</summary>
    public Task SairDaMesa(string id, Guid conta) => Mutar(id, m =>
    {
        foreach (var j in m.Jogadores.Where(j => j.ContaId == conta).ToList())
            RemoverJogador(m, j, $"🚪 {j.Nome} saiu da mesa.");
    });

    /// <summary>Tira o lugar da mesa; os heróis ficam, sem jogador (o mestre devolve se a pessoa voltar).</summary>
    public static void RemoverJogador(Mesa m, Jogador j, string aviso)
    {
        m.Jogadores.Remove(j);
        foreach (var p in m.Personagens.Where(p => p.JogadorId == j.Id)) p.JogadorId = null;
        MotorCombate.Registrar(m, "sistema", aviso);
    }

    /// <summary>Antes de apagar uma conta: apaga as mesas dela e tira a conta das mesas dos outros.</summary>
    public async Task EsquecerConta(Guid conta)
    {
        foreach (var m in DaConta(conta).ToList())
        {
            if (m.DonoId == conta) await Apagar(m.Id);
            else await SairDaMesa(m.Id, conta);
        }
    }

    private static Mesa Clonar(Mesa m) =>
        JsonSerializer.Deserialize<Mesa>(JsonSerializer.SerializeToUtf8Bytes(m, Json), Json)!;

    private async Task Inserir(Mesa m)
    {
        await using var banco = await _db.CreateDbContextAsync();
        banco.Mesas.Add(new MesaRegistro
        {
            Id = m.Id, DonoId = m.DonoId, Nome = m.Nome, Documento = JsonSerializer.Serialize(m, Json)
        });
        await banco.SaveChangesAsync();
        _mesas[m.Id] = m;
    }

    private async Task Salvar(Mesa m)
    {
        await using var banco = await _db.CreateDbContextAsync();
        var doc = JsonSerializer.Serialize(m, Json);
        var nome = m.Nome.Length > 120 ? m.Nome[..120] : m.Nome;
        await banco.Mesas.Where(x => x.Id == m.Id).ExecuteUpdateAsync(s => s
            .SetProperty(x => x.Documento, doc)
            .SetProperty(x => x.Nome, nome)
            .SetProperty(x => x.AtualizadaEm, DateTimeOffset.UtcNow));
    }
}
public class MesaHub(MesaStore store, Presenca presenca) : Hub
{
    public override Task OnConnectedAsync() { presenca.Conectou(Context); return base.OnConnectedAsync(); }
    public override Task OnDisconnectedAsync(Exception? e) { presenca.Saiu(Context.ConnectionId); return base.OnDisconnectedAsync(e); }

    /// <summary>A tela chama isso ao abrir a mesa para começar a receber atualizações. Quem é vem da sessão (cookie).</summary>
    public async Task Entrar(string mesaId)
    {
        var m = store.Obter(mesaId);
        if (m == null) return;
        var q = Api.Quem.De(m, Contas.IdDe(Context.User));
        if (!q.Membro) throw new HubException("Você não está nesta mesa.");
        await Groups.AddToGroupAsync(Context.ConnectionId, mesaId); // avisos para todos (apontar no mapa)
        string grupo = q.Mestre ? $"{mesaId}:m" : $"{mesaId}:j:{q.Jogador!.Id}";
        // trocou de mesa ou de papel na mesma conexão: sai do grupo antigo (senão recebe duas versões)
        if (Context.Items.TryGetValue("grupo", out var antigo) && antigo is string g && g != grupo)
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, g);
        Context.Items["grupo"] = grupo;
        presenca.Entrou(Context.ConnectionId, mesaId);
        await Groups.AddToGroupAsync(Context.ConnectionId, grupo);
        await Clients.Caller.SendAsync("estado", await store.Ler(mesaId, mm => Visao.Para(mm, q.Mestre, q.Jogador?.Id, q.Mestre ? store.InfoDesfazer(mesaId) : null)));
    }

    /// <summary>"Olha aqui!": um sinal piscando no tabuleiro ou no mapa, para todos.</summary>
    public async Task Apontar(string mesaId, string onde, double x, double y, string nome, string cor)
    {
        var m = store.Obter(mesaId);
        if (m == null || !Api.Quem.De(m, Contas.IdDe(Context.User)).Membro) return;
        await Clients.Group(mesaId).SendAsync("ping", new { onde, x, y, nome = nome.Length > 30 ? nome[..30] : nome, cor });
    }
}
