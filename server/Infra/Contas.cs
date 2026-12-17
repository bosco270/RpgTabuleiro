using System.Security.Claims;
using System.Security.Cryptography;
using Microsoft.AspNetCore.Identity;
using RpgTabuleiro.Dominio;

namespace RpgTabuleiro.Infra;

/// <summary>
/// Regras de conta sem banco nem HTTP (dá para testar direto): validação do cadastro, senha com hash
/// (PBKDF2 do ASP.NET Identity) e espera crescente depois de senhas erradas seguidas.
/// </summary>
public static class Contas
{
    public const int EmailMax = 254;
    public const int NomeMax = 40;
    public const int SenhaMin = 8;
    public const int SenhaMax = 128;
    /// <summary>Erros seguidos permitidos antes de começar a esperar.</summary>
    public const int ErrosLivres = 5;

    public const string ClaimCarimbo = "carimbo";

    public const string EsperandoAprovacao =
        "Sua conta está esperando a aprovação do administrador para criar mesas. Enquanto isso, você já pode jogar nas mesas em que for convidado.";

    private static readonly PasswordHasher<Conta> Hasher = new();
    // conferida quando o e-mail não existe, para a resposta demorar o mesmo (não entrega quais e-mails têm conta)
    private static readonly string HashFalso = Hasher.HashPassword(new Conta(), "senha-que-ninguem-tem");

    public static string NormalizarEmail(string? email) => (email ?? "").Trim().ToLowerInvariant();

    public static bool EmailValido(string email)
    {
        if (email.Length is < 3 or > EmailMax || email.Any(char.IsWhiteSpace)) return false;
        int arroba = email.IndexOf('@');
        if (arroba < 1 || arroba != email.LastIndexOf('@')) return false;
        var dominio = email[(arroba + 1)..];
        return dominio.Contains('.') && !dominio.StartsWith('.') && !dominio.EndsWith('.');
    }

    public static void ValidarNome(string? nome)
    {
        if (string.IsNullOrWhiteSpace(nome)) throw new RegraException("Escolha um nome.");
        if (nome.Trim().Length > NomeMax) throw new RegraException($"O nome pode ter até {NomeMax} letras.");
    }

    public static void ValidarSenha(string? senha)
    {
        if (string.IsNullOrEmpty(senha) || senha.Length < SenhaMin)
            throw new RegraException($"A senha precisa ter pelo menos {SenhaMin} caracteres.");
        if (senha.Length > SenhaMax) throw new RegraException($"A senha pode ter até {SenhaMax} caracteres.");
    }

    /// <summary>Confere tudo do cadastro e devolve o e-mail normalizado.</summary>
    public static string ValidarCadastro(string? nome, string? email, string? senha)
    {
        ValidarNome(nome);
        var e = NormalizarEmail(email);
        if (!EmailValido(e)) throw new RegraException("Esse e-mail não parece certo. Confira e tente de novo.");
        ValidarSenha(senha);
        return e;
    }

    /// <summary>Convidado vira conta de verdade: ganha e-mail e senha, e continua com os mesmos lugares e heróis.</summary>
    public static string ValidarSalvarLugar(Conta c, string? email, string? senha)
    {
        if (!c.Convidado) throw new RegraException("Sua conta já está salva.");
        var e = NormalizarEmail(email);
        if (!EmailValido(e)) throw new RegraException("Esse e-mail não parece certo. Confira e tente de novo.");
        ValidarSenha(senha);
        return e;
    }

    public static void DefinirSenha(Conta c, string senha)
    {
        c.SenhaHash = Hasher.HashPassword(c, senha);
        c.Carimbo = Guid.NewGuid().ToString("N"); // derruba as sessões abertas com a senha antiga
        c.FalhasSeguidas = 0;
        c.BloqueadaAte = null;
    }

    /// <summary>Quanto esperar depois de N erros seguidos: nada até 5, depois 1, 2, 4... minutos (no máximo 60).</summary>
    public static TimeSpan? Espera(int falhas) =>
        falhas < ErrosLivres ? null : TimeSpan.FromMinutes(Math.Min(60, 1 << Math.Min(falhas - ErrosLivres, 6)));

    public enum Login { Ok, SenhaErrada, Bloqueada, Suspensa }

    /// <summary>
    /// Confere a senha e atualiza o contador de erros na conta (quem chama salva).
    /// Conta null (e-mail sem cadastro) gasta o mesmo tempo e dá SenhaErrada.
    /// </summary>
    public static Login Conferir(Conta? c, string? senha, DateTimeOffset agora)
    {
        if (c == null)
        {
            Hasher.VerifyHashedPassword(new Conta(), HashFalso, senha ?? "");
            return Login.SenhaErrada;
        }
        if (c.Convidado) return Login.SenhaErrada; // convidado não tem senha: só entra pelo cookie
        if (c.BloqueadaAte is DateTimeOffset ate && ate > agora) return Login.Bloqueada;
        var r = Hasher.VerifyHashedPassword(c, c.SenhaHash, senha ?? "");
        if (r == PasswordVerificationResult.Failed)
        {
            c.FalhasSeguidas++;
            c.BloqueadaAte = Espera(c.FalhasSeguidas) is TimeSpan t ? agora + t : null;
            return Login.SenhaErrada;
        }
        if (r == PasswordVerificationResult.SuccessRehashNeeded) c.SenhaHash = Hasher.HashPassword(c, senha!);
        c.FalhasSeguidas = 0;
        c.BloqueadaAte = null;
        // só depois da senha certa: quem não sabe a senha não descobre que a conta foi suspensa
        return c.Suspensa ? Login.Suspensa : Login.Ok;
    }

    public const string MensagemSuspensa = "Esta conta está suspensa. Fale com quem cuida do servidor.";

    public static string MensagemBloqueio(Conta c, DateTimeOffset agora)
    {
        var min = Math.Max(1, (int)Math.Ceiling(((c.BloqueadaAte ?? agora) - agora).TotalMinutes));
        return $"Muitas senhas erradas seguidas. Espere {min} minuto{(min > 1 ? "s" : "")} e tente de novo.";
    }

    /// <summary>Senha provisória que o administrador passa para a pessoa (sem letras que se confundem).</summary>
    public static string SenhaProvisoria()
    {
        const string letras = "abcdefghjkmnpqrstuvwxyzACDEFGHJKLMNPQRSTUVWXYZ23456789";
        return new string(Enumerable.Range(0, 12).Select(_ => letras[RandomNumberGenerator.GetInt32(letras.Length)]).ToArray());
    }

    /// <summary>Código secreto do link de convite.</summary>
    public static string NovoCodigoConvite() => Convert.ToHexString(RandomNumberGenerator.GetBytes(12)).ToLowerInvariant();

    /// <summary>Compara em tempo constante (não dá pista do código pelo tempo de resposta).</summary>
    public static bool MesmoCodigo(string? a, string? b) =>
        !string.IsNullOrEmpty(a) && !string.IsNullOrEmpty(b) &&
        CryptographicOperations.FixedTimeEquals(System.Text.Encoding.UTF8.GetBytes(a), System.Text.Encoding.UTF8.GetBytes(b));

    public static Guid? IdDe(ClaimsPrincipal? u) =>
        Guid.TryParse(u?.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;

    public static ClaimsPrincipal Sessao(Conta c) => new(new ClaimsIdentity(new[]
    {
        new Claim(ClaimTypes.NameIdentifier, c.Id.ToString()),
        new Claim(ClaimCarimbo, c.Carimbo)
    }, "cookie"));
}
