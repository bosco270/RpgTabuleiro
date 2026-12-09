using System.Text.Json.Serialization;
using Microsoft.Extensions.FileProviders;
using RpgTabuleiro.Api;
using RpgTabuleiro.Dominio;
using RpgTabuleiro.Infra;

// versão do zip do Windows: roda da pasta do .exe, escuta na rede e abre o navegador (veja Infra/ModoLocal.cs)
bool modoLocal = ModoLocal.Ativo(args);
int porta = ModoLocal.Porta();
if (modoLocal)
{
    ModoLocal.IrParaPastaDoPrograma();
    Console.OutputEncoding = System.Text.Encoding.UTF8; // acentos e molduras certos no console do Windows
    Console.Title = "RPG Tabuleiro";
}

var builder = WebApplication.CreateBuilder(new WebApplicationOptions
{
    Args = args,
    ContentRootPath = modoLocal ? AppContext.BaseDirectory : null
});
if (modoLocal) builder.WebHost.UseUrls($"http://0.0.0.0:{porta}");

builder.Services.ConfigureHttpJsonOptions(o =>
{
    o.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
});
builder.Services.AddSignalR().AddJsonProtocol(o =>
{
    o.PayloadSerializerOptions.Converters.Add(new JsonStringEnumConverter());
});

builder.Services.AddSingleton<Dados>();
builder.Services.AddSingleton<MotorCombate>();
builder.Services.AddSingleton<MesaStore>();
builder.Services.AddHostedService<TempoDeTurno>();

var app = builder.Build();

// a tela (React já compilado) fica em wwwroot
app.UseDefaultFiles();
app.UseStaticFiles();

// imagens de fundo enviadas pelo mestre
var store = app.Services.GetRequiredService<MesaStore>();
app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(store.PastaUploads),
    RequestPath = "/uploads"
});

app.MapHub<MesaHub>("/hub");
Endpoints.Mapear(app);
EndpointsMesa.Mapear(app);

// versão do Windows: os endereços desta máquina na rede, para o convite não sair com "localhost"
app.MapGet("/api/rede", () => modoLocal
    ? Results.Ok(new { Porta = porta, Enderecos = ModoLocal.EnderecosNaRede() })
    : Results.Ok(new { Porta = 0, Enderecos = new List<string>() }));

// qualquer outra rota (ex.: /mesa/abc123) abre a tela
app.MapFallbackToFile("index.html");

if (!modoLocal) { app.Run(); return; }

app.Lifetime.ApplicationStarted.Register(() =>
{
    ModoLocal.MostrarBoasVindas(porta, Path.GetDirectoryName(store.PastaUploads)!);
    ModoLocal.AbrirNavegador($"http://localhost:{porta}");
});
try { app.Run(); }
catch (IOException) { ModoLocal.PortaOcupada(porta); }
