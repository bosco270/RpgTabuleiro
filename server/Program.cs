using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using RpgTabuleiro.Api;
using RpgTabuleiro.Dominio;
using RpgTabuleiro.Infra;

var builder = WebApplication.CreateBuilder(args);
var cfg = builder.Configuration;

builder.Services.ConfigureHttpJsonOptions(o =>
{
    o.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
});
builder.Services.AddSignalR().AddJsonProtocol(o =>
{
    o.PayloadSerializerOptions.Converters.Add(new JsonStringEnumConverter());
});

// ---------------------------------------------------------------- banco (PostgreSQL)
// a connection string vem do ambiente (ConnectionStrings__Banco), nunca do git
var conexao = cfg.GetConnectionString("Banco")
    ?? throw new InvalidOperationException("Falta a variável ConnectionStrings__Banco (endereço do PostgreSQL).");
builder.Services.AddDbContextFactory<Banco>(o => o.UseNpgsql(conexao));
builder.Services.AddDbContext<Banco>(o => o.UseNpgsql(conexao));

// ---------------------------------------------------------------- login (cookie de sessão)
var pastaDados = Path.GetFullPath(cfg["PastaDados"] ?? "data");
// as chaves que assinam o cookie ficam nos dados: reiniciar o servidor não desloga ninguém
builder.Services.AddDataProtection()
    .PersistKeysToFileSystem(new DirectoryInfo(Path.Combine(pastaDados, "chaves")))
    .SetApplicationName("RpgTabuleiro");

builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(o =>
    {
        o.Cookie.Name = "rpg_sessao";
        o.Cookie.HttpOnly = true;
        o.Cookie.SameSite = SameSiteMode.Lax;                     // outro site não manda pedido com a sessão
        o.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest; // https pelo link público, http na rede de casa
        o.ExpireTimeSpan = TimeSpan.FromDays(30);
        o.SlidingExpiration = true;
        // é uma API: sem login responde 401 (a tela mostra "Entrar"), em vez de redirecionar
        o.Events.OnRedirectToLogin = c => { c.Response.StatusCode = 401; return Task.CompletedTask; };
        o.Events.OnRedirectToAccessDenied = c => { c.Response.StatusCode = 403; return Task.CompletedTask; };
        // senha trocada, conta apagada ou suspensa: a sessão antiga cai. Aproveita para marcar o último acesso.
        o.Events.OnValidatePrincipal = async c =>
        {
            var id = Contas.IdDe(c.Principal);
            var carimbo = c.Principal?.FindFirst(Contas.ClaimCarimbo)?.Value;
            var db = c.HttpContext.RequestServices.GetRequiredService<Banco>();
            var atual = id is Guid g
                ? await db.Contas.AsNoTracking().Where(x => x.Id == g)
                    .Select(x => new { x.Carimbo, x.Suspensa, x.UltimoAcesso }).FirstOrDefaultAsync()
                : null;
            if (atual == null || atual.Carimbo != carimbo || atual.Suspensa)
            {
                c.RejectPrincipal();
                await c.HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
                return;
            }
            // no máximo uma escrita a cada 5 minutos por pessoa
            var agora = DateTimeOffset.UtcNow;
            if (atual.UltimoAcesso is not DateTimeOffset u || agora - u > TimeSpan.FromMinutes(5))
                await db.Contas.Where(x => x.Id == id).ExecuteUpdateAsync(s => s.SetProperty(x => x.UltimoAcesso, agora));
        };
    });
// tudo exige login, menos o que for marcado com AllowAnonymous
builder.Services.AddAuthorization(o =>
    o.FallbackPolicy = new Microsoft.AspNetCore.Authorization.AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build());

// quem tenta senha demais pelo mesmo endereço espera (além da espera por conta, em Contas.Espera).
// LimiteSenhaPorMinuto: só os testes automáticos mudam.
var limiteSenha = cfg.GetValue("LimiteSenhaPorMinuto", 10);
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = 429;
    o.OnRejected = async (c, t) =>
        await c.HttpContext.Response.WriteAsJsonAsync(new { mensagem = "Muitas tentativas seguidas. Espere um minuto e tente de novo." }, t);
    o.AddPolicy(EndpointsConta.LimiteSenha, ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "?",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = limiteSenha, Window = TimeSpan.FromMinutes(1) }));
});

// atrás do link público (Tailscale) e do Docker: o endereço e o https verdadeiros vêm nos cabeçalhos X-Forwarded-*
builder.Services.Configure<ForwardedHeadersOptions>(o =>
{
    o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    o.KnownNetworks.Clear();
    o.KnownProxies.Clear();
    foreach (var rede in new[] { "127.0.0.0/8", "10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16" })
    {
        var p = rede.Split('/');
        o.KnownNetworks.Add(new Microsoft.AspNetCore.HttpOverrides.IPNetwork(System.Net.IPAddress.Parse(p[0]), int.Parse(p[1])));
    }
});

builder.Services.AddSingleton<Dados>();
builder.Services.AddSingleton<MotorCombate>();
builder.Services.AddSingleton<MesaStore>();
builder.Services.AddSingleton<Presenca>();
builder.Services.AddHostedService<TempoDeTurno>();

var app = builder.Build();

// cria ou atualiza as tabelas antes de carregar as mesas
using (var escopo = app.Services.CreateScope())
    escopo.ServiceProvider.GetRequiredService<Banco>().Database.Migrate();

app.UseForwardedHeaders();

// a tela (React já compilado) fica em wwwroot: aberta, é ela que pede o login
app.UseDefaultFiles();
app.UseStaticFiles();

app.UseAuthentication();

// imagens enviadas: só para quem entrou na conta
var store = app.Services.GetRequiredService<MesaStore>();
app.UseWhen(c => c.Request.Path.StartsWithSegments("/uploads"), ramo => ramo.Use(async (c, next) =>
{
    if (c.User.Identity?.IsAuthenticated != true) { c.Response.StatusCode = 401; return; }
    await next();
}));
app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(store.PastaUploads),
    RequestPath = "/uploads"
});

app.UseRateLimiter();
app.UseAuthorization();

app.MapHub<MesaHub>("/hub");
Endpoints.Mapear(app);
EndpointsMesa.Mapear(app);
EndpointsConta.Mapear(app);
EndpointsAdmin.Mapear(app);

// qualquer outra rota (ex.: /mesa/abc123, /convite/...) abre a tela
app.MapFallbackToFile("index.html").AllowAnonymous();

app.Run();

// para os testes e as migrations acharem o Program
public partial class Program;
