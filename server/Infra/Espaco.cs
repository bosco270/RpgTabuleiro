using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using RpgTabuleiro.Api;
using RpgTabuleiro.Dominio;

namespace RpgTabuleiro.Infra;

/// <summary>
/// Espaço por conta: só conta o do mestre (dono das mesas), somando as imagens enviadas e as próprias mesas.
/// Cheio, o jogo continua: só param os envios de imagem e a criação de mesa nova. Nada é apagado sozinho.
/// </summary>
public static class Espaco
{
    /// <summary>Os planos que o administrador escolhe (MB). O primeiro é o grátis, de toda conta nova.</summary>
    public static readonly int[] PlanosMb = { 60, 250, 512 };
    public const int CotaPadraoMb = 60;
    /// <summary>Arquivo recém-enviado ainda pode não estar ligado à mesa: a limpeza não toca nele.</summary>
    public static readonly TimeSpan IdadeMinimaParaLimpar = TimeSpan.FromMinutes(10);

    public static long Bytes(int mb) => mb * 1024L * 1024L;

    public static string Mb(long bytes) => (bytes / 1024.0 / 1024.0).ToString(bytes < 10 * 1024 * 1024 ? "0.0" : "0",
        System.Globalization.CultureInfo.GetCultureInfo("pt-BR"));

    /// <summary>Null se cabe; senão, a mensagem para a tela.</summary>
    public static string? Falta(long usado, long novo, int cotaMb, bool mestre)
    {
        if (usado + novo <= Bytes(cotaMb)) return null;
        // cheio de fato ou só "esta imagem não cabe": a mensagem não pode dizer que acabou quando sobram 7 MB
        var cheio = usado >= Bytes(cotaMb);
        if (!mestre)
            return cheio ? "O espaço do mestre desta mesa acabou, então não dá para enviar imagens agora. Avise o mestre."
                         : $"Esta imagem ({Mb(novo)} MB) não cabe no espaço que o mestre ainda tem. Tente uma menor ou avise o mestre.";
        var oQue = cheio ? $"Seu espaço acabou (usado {Mb(usado)} de {cotaMb} MB)."
                         : $"Esta imagem ({Mb(novo)} MB) não cabe: você usa {Mb(usado)} de {cotaMb} MB.";
        return $"{oQue} Em \"Minha conta\", limpe as imagens sem uso ou apague mesas antigas. Para ganhar mais espaço, fale com quem cuida do servidor.";
    }

    /// <summary>Arquivos da pasta da mesa que nenhuma parte da mesa usa mais (o texto tem a mesa e o que o desfazer guarda).</summary>
    public static List<string> SemUso(IEnumerable<string> urls, string referencias) =>
        urls.Where(u => !referencias.Contains(u, StringComparison.Ordinal)).ToList();

    // ------------------------------------------------------------ disco

    public static IEnumerable<FileInfo> Arquivos(MesaStore store, string mesaId)
    {
        var pasta = new DirectoryInfo(Path.Combine(store.PastaUploads, mesaId));
        return pasta.Exists ? pasta.EnumerateFiles("*", SearchOption.AllDirectories) : Enumerable.Empty<FileInfo>();
    }

    public static string Url(MesaStore store, FileInfo f) =>
        "/uploads/" + Path.GetRelativePath(store.PastaUploads, f.FullName).Replace('\\', '/');

    public static long TamanhoMesa(MesaStore store, Mesa m) =>
        Arquivos(store, m.Id).Sum(f => f.Length) + JsonSerializer.SerializeToUtf8Bytes(m, MesaStore.Json).LongLength;

    public static long UsoDaConta(MesaStore store, Guid conta) =>
        store.DaConta(conta).Where(m => m.DonoId == conta).Sum(m => TamanhoMesa(store, m));

    /// <summary>Imagens sem uso de uma mesa (só as com mais de 10 minutos).</summary>
    public static List<FileInfo> SemUso(MesaStore store, Mesa m)
    {
        var limite = DateTime.UtcNow - IdadeMinimaParaLimpar;
        var arquivos = Arquivos(store, m.Id).Where(f => f.LastWriteTimeUtc < limite).ToList();
        var livres = SemUso(arquivos.Select(f => Url(store, f)), store.Referencias(m.Id)).ToHashSet();
        return arquivos.Where(f => livres.Contains(Url(store, f))).ToList();
    }

    /// <summary>Confere se a mesa ainda tem espaço para mais `bytes` (conta do dono). Null se cabe.</summary>
    public static async Task<string?> ConferirEnvio(HttpContext ctx, Mesa m, long bytes)
    {
        var store = ctx.RequestServices.GetRequiredService<MesaStore>();
        var db = ctx.RequestServices.GetRequiredService<Banco>();
        var cota = await db.Contas.AsNoTracking().Where(c => c.Id == m.DonoId).Select(c => c.CotaMb).FirstOrDefaultAsync();
        if (cota == 0) cota = CotaPadraoMb;
        return Falta(UsoDaConta(store, m.DonoId), bytes, cota, Endpoints.Identificar(m, ctx).Mestre);
    }
}
