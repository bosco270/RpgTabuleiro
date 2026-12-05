using System.Text.Json.Serialization;
using Microsoft.Extensions.FileProviders;
using RpgTabuleiro.Api;
using RpgTabuleiro.Dominio;
using RpgTabuleiro.Infra;

var builder = WebApplication.CreateBuilder(args);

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

// qualquer outra rota (ex.: /mesa/abc123) abre a tela
app.MapFallbackToFile("index.html");

app.Run();
