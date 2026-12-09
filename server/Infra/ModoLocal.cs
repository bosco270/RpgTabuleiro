using System.Diagnostics;
using System.Net.NetworkInformation;
using System.Net.Sockets;

namespace RpgTabuleiro.Infra;

/// <summary>
/// Versão para baixar e rodar no próprio PC (o zip do Windows): dois cliques no .exe sobem a mesa,
/// o navegador abre sozinho e a janela mostra o endereço que os amigos usam.
/// Fica ligado quando roda no Windows sem endereço configurado (no Docker e no `dotnet run` de quem
/// desenvolve o endereço vem de fora, então nada muda). Dá para forçar com "ModoLocal": true/false no appsettings.json.
/// </summary>
public static class ModoLocal
{
    public const int PortaPadrao = 5080;

    public static bool Ativo(string[] args)
    {
        var forcado = LerConfig("ModoLocal");
        if (bool.TryParse(forcado, out var f)) return f;
        bool enderecoDeFora = !string.IsNullOrEmpty(Environment.GetEnvironmentVariable("ASPNETCORE_URLS"))
            || args.Any(a => a.StartsWith("--urls", StringComparison.OrdinalIgnoreCase));
        return OperatingSystem.IsWindows() && !enderecoDeFora;
    }

    /// <summary>A porta (appsettings.json: "Porta"). Padrão 5080.</summary>
    public static int Porta() => int.TryParse(LerConfig("Porta"), out var p) && p is > 0 and < 65536 ? p : PortaPadrao;

    /// <summary>Tudo (tela, mesas, imagens) fica na pasta do .exe, mesmo abrindo por um atalho.</summary>
    public static void IrParaPastaDoPrograma() => Directory.SetCurrentDirectory(AppContext.BaseDirectory);

    public static string Versao() =>
        typeof(ModoLocal).Assembly.GetName().Version is { } v ? $"{v.Major}.{v.Minor}.{v.Build}" : "?";

    /// <summary>Endereços IPv4 desta máquina na rede local (Wi-Fi, cabo, VPN de jogo).</summary>
    public static List<string> EnderecosNaRede()
    {
        try
        {
            return NetworkInterface.GetAllNetworkInterfaces()
                .Where(n => n.OperationalStatus == OperationalStatus.Up && n.NetworkInterfaceType != NetworkInterfaceType.Loopback)
                .SelectMany(n => n.GetIPProperties().UnicastAddresses)
                .Where(a => a.Address.AddressFamily == AddressFamily.InterNetwork && !a.Address.ToString().StartsWith("169.254."))
                .Select(a => a.Address.ToString()).Distinct().ToList();
        }
        catch { return new(); }
    }

    public static void MostrarBoasVindas(int porta, string pastaDados)
    {
        var linha = new string('─', 62);
        Console.WriteLine();
        Console.WriteLine(linha);
        Console.WriteLine($"  RPG Tabuleiro {Versao()}: a mesa está ligada!");
        Console.WriteLine(linha);
        Console.WriteLine($"  Neste PC:            http://localhost:{porta}");
        var ips = EnderecosNaRede();
        if (ips.Count > 0)
        {
            Console.WriteLine("  Amigos na mesma rede ou na mesma VPN de jogo:");
            foreach (var ip in ips) Console.WriteLine($"                       http://{ip}:{porta}");
        }
        Console.WriteLine("  Pela internet: veja o LEIA-ME.txt (VPN de jogo ou abrir a porta no roteador).");
        Console.WriteLine();
        Console.WriteLine($"  Mesas salvas em:     {pastaDados}");
        Console.WriteLine("  Para desligar, feche esta janela.");
        Console.WriteLine(linha);
        Console.WriteLine();
    }

    public static void AbrirNavegador(string url)
    {
        try { Process.Start(new ProcessStartInfo(url) { UseShellExecute = true }); }
        catch { Console.WriteLine($"  Não consegui abrir o navegador. Abra você mesmo: {url}"); }
    }

    /// <summary>A porta já está em uso (quase sempre o próprio RPG Tabuleiro aberto em outra janela).</summary>
    public static void PortaOcupada(int porta)
    {
        Console.WriteLine();
        Console.WriteLine($"  A porta {porta} já está em uso.");
        Console.WriteLine("  Se o RPG Tabuleiro já está aberto em outra janela, use aquela (abri o navegador nela).");
        Console.WriteLine("  Se for outro programa, troque a \"Porta\" no appsettings.json e abra de novo.");
        AbrirNavegador($"http://localhost:{porta}");
        Console.WriteLine();
        Console.WriteLine("  Aperte Enter para fechar.");
        Console.ReadLine();
    }

    // lido direto do appsettings.json da pasta do programa, antes de o host existir
    private static string? LerConfig(string chave)
    {
        try
        {
            var arq = Path.Combine(AppContext.BaseDirectory, "appsettings.json");
            if (!File.Exists(arq)) return null;
            using var doc = System.Text.Json.JsonDocument.Parse(File.ReadAllText(arq),
                new System.Text.Json.JsonDocumentOptions { CommentHandling = System.Text.Json.JsonCommentHandling.Skip, AllowTrailingCommas = true });
            return doc.RootElement.TryGetProperty(chave, out var v) ? v.ToString() : null;
        }
        catch { return null; }
    }
}
