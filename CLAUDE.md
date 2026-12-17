# CLAUDE.md

Guia para quem programa neste repositório (pessoa ou IA). As regras do jogo estão no [REGRAS.md](REGRAS.md); o que
falta, as decisões e o histórico, no [PLANO.md](PLANO.md); instalação e estrutura, no [README.md](README.md).
O repositório é **público**: nada pessoal entra aqui (veja "Regras que não se quebram").

## O que é o projeto

RPG Tabuleiro é um **jogo** com elementos de RPG de mesa, sandbox e totalmente customizável, para jogar com amigos
pela internet (de preferência numa chamada de voz). Não é uma ferramenta genérica de gestão de mesa.

- Um mestre narra e controla todos os NPCs e monstros. Os jogadores controlam um herói cada um.
- Combate por turnos num tabuleiro quadriculado (PixiJS), com regras próprias inspiradas no 5e (SRD 5.1 e 5.2.1).
- A graça é o grupo criar as próprias skills, itens, monstros e mapas. **Não há classes obrigatórias**: arquétipos
  são modelos opcionais, e as skills chegam pela história (livro, treino, loja, criação com o mestre).
- A **crônica** (o log do combate, com os dados abertos) é o coração do jogo. Toda ação escreve uma linha clara nela.
- Público: grupos de amigos, muitos sem experiência com RPG. Veteranos de mesa não são o alvo, mas ajudam com feedback.

### Princípios de produto

- **A coisa mais simples que dê boa usabilidade.** O time é uma pessoa e uma IA: custo-benefício manda. Quando uma
  ideia pede muito código para pouco ganho, diga isso e proponha a versão simples.
- **Sandbox:** o construtor de skill deve reproduzir quase tudo. A ajuda de equilíbrio só aconselha e avisa, nunca trava.
- O jogador já está bem servido. **Quem precisa de ajuda é o mestre** (preparação e narrativa).
- Mudanças de regra que mexem em mesas que já existem entram como **ajuste** (migração, veja abaixo) e não estragam o
  que o mestre editou.

## Regras que não se quebram

- Nenhum dado pessoal em arquivo do repositório: nome de servidor, caminho pessoal, nome de jogador de teste, nome do dono.
- O **código do convite** (`Mesa.CodigoConvite`) só vai para o mestre (`Visao.cs`). Quem não é membro da mesa não
  recebe nada dela: nem REST, nem tempo real, nem imagens.
- `data/` e `server/data/` ficam fora do git (mesas, imagens, erros.log).
- Segredos (connection strings, chaves) ficam em variável de ambiente ou user-secrets, nunca no git.
- Manter o crédito do **SRD 5.1 (CC-BY 4.0)** e do **SRD 5.2.1** (maestria de armas) e o aviso "não é produto oficial
  de D&D". Não usar "D&D" como nome do jogo nem como chamariz em textos voltados ao público.
- **Sem IA controlando inimigos.** O mestre joga a vez deles.
- O giro do mapa é **individual** de cada pessoa (coordenada de tela ≠ coordenada do jogo).
- **Sons por último**, numa etapa própria.

## Stack e estrutura

- `server/`: ASP.NET Core 8, Minimal APIs e SignalR, EF Core com PostgreSQL (Npgsql). Contas e mesas ficam no banco
  (a mesa inteira num documento jsonb, carregada em memória ao subir); imagens enviadas ficam em `data/uploads/{mesa}`.
- `web/`: React 18, TypeScript, Vite e PixiJS 8 (o tabuleiro está em `web/src/pixi/`, a mesa aberta em `web/src/componentes/mesa/`). `npm run build`
  compila para `server/wwwroot/`, que fica fora do git.
- `tests/`: um console app com um mini-framework próprio (`Teste`, `Igual`, `Verdade`, `Duelo()`, `Ordem(...)`);
  `tests/e2e/`: ponta a ponta em Python contra um servidor de verdade.
- Deploy: Docker (`Dockerfile` e `docker-compose.yml` com o PostgreSQL, porta 8090 → 8080, volume `./data:/data`,
  segredos no `.env`, veja `.env.exemplo`). A versão Windows (.exe) foi parada em 15/12/2026.

## Comandos

```bash
cd web && npm install && npm run build        # tsc --noEmit + vite build → server/wwwroot
cd server && dotnet run                        # http://localhost:5080 (precisa de ConnectionStrings__Banco, veja o README)
cd web && npm run dev                          # http://localhost:5173, repassa /api para a 5080
cd tests && dotnet run                         # testes do motor; a saída mostra ✔/✘ e "N passaram, M falharam."
python3 tests/e2e/api.py                       # ponta a ponta contra um servidor rodando (veja tests/e2e/README.md)
docker compose up -d --build                   # sobe a versão de servidor
```

Antes de entregar qualquer mudança: `npx tsc --noEmit -p .` em `web/`, o build do servidor e **todos os testes passando**.
Mudou regra: acrescente ou ajuste um teste em `tests/Program.cs`. Endpoint novo ou mudança de permissão: acrescente
uma checagem em `tests/e2e/api.py`. O GitHub roda tudo a cada push (`.github/workflows/testes.yml`).

## Como o código funciona (o que mais pega)

- **Toda mudança de estado** passa por `MesaStore.Mutar`, quase sempre pelo helper
  `Mutacao(store, id, ctx, (m, q) => ...)` em `server/Api/Endpoints.cs`. Dentro dele: `q.ExigirMestre()`,
  `q.PodeControlar(p)`, `q.Mestre`. Use `desfazivel: true` em ação de combate (Ctrl+Z do mestre). Erro de regra é
  `RegraException` com uma mensagem em português que vai direto para a tela.
- **Quem é quem**: login por cookie (`EndpointsConta.cs`, regras em `Infra/Contas.cs`). Na mesa, `Quem.De(mesa, conta)`:
  o dono (`Mesa.DonoId`) é o mestre; o jogador é o `Jogador` com `ContaId` igual à conta. `Mutacao` e `Membro(...)`
  recusam quem é de fora com 404. Tudo exige login, menos o que tem `AllowAnonymous` (cadastro, entrar, convite).
  **Convidado** = `Conta` sem e-mail (entrou só com o nome pelo convite): joga, mas não cria mesa até salvar o lugar.
  A cada pedido, `OnValidatePrincipal` (Program.cs) derruba a sessão se a senha mudou ou a conta foi **suspensa**, e
  marca o último acesso. `Infra/Presenca.cs` sabe quem está conectado no tempo real (painel do admin; derruba o suspenso).
- **Espaço** (`Infra/Espaco.cs`): só o mestre gasta (uploads da mesa + o documento). **Todo endpoint novo que recebe
  arquivo chama `Espaco.ConferirEnvio` antes de gravar.** Planos em `Espaco.PlanosMb`; imagem nova na tela passa
  por `web/src/jogo/comprimir.ts`. Cheio nunca trava o jogo.
- **Banco**: mudou `Infra/Banco.cs`? Gere a migração (`dotnet ef migrations add Nome -o Infra/Migracoes`); ela roda
  sozinha quando o servidor sobe. Campo novo da mesa não precisa de migração: vai dentro do documento jsonb.
- **`Infra/Visao.cs` mapeia os campos à mão** para cada pessoa (mestre, jogador, visitante). **Campo novo no modelo
  que a tela precisa → acrescente em `Visao.cs`**, senão ele não chega no cliente. É lá também que se esconde o que o
  jogador não pode ver (NPCs fora da névoa, segredos do wiki, loja fechada etc.).
- **`web/src/jogo/girar.ts`** converte coordenadas do jogo para a tela girada. **Coordenada nova** vinda do servidor
  (por exemplo, numa animação) **precisa ser girada ali**, senão o efeito aparece no lugar errado com o mapa girado.
  Esse bug já aconteceu com os projéteis.
- **Migração de mesas (`Exemplos.AjustarDados`)**: `Exemplos.AjustesAtuais` é a versão; cada mesa guarda
  `AjustesFeitos`. Para mudar algo em mesas existentes, crie o ajuste N+1 que **só mexe se o valor ainda for o padrão**
  (não estraga o que o mestre editou) e suba `AjustesAtuais`. Mesa nova já nasce em dia (`MesaStore`).
- `Dominio/Exemplos.cs`: o que vem em toda mesa nova (skills, itens, monstros, arquétipos). A "mesa de apresentação"
  (one-shot O Sino de Pedravelha) fica em `Apresentacao.cs`. A mesa limpa vem sem heróis, mas com skills e itens.
- Regra de combate: `MotorCombate*.cs` (o D&D em `MotorCombate.Dnd.cs`), contas em `RegrasDnd.cs`, texto da crônica em
  `Narrador.cs` (só frases, sem regra). Cada ação gera uma `Animacao` (`MotorCombate.Animacao.cs`) que a tela toca.
- Na tela: a linha do tempo dos efeitos fica em `web/src/jogo/efeitos.ts`, e o desenho do que voa em
  `componentes/Projetil.tsx`. A descrição curta das skills e as referências de equilíbrio ficam em `web/src/jogo/dnd.ts`.
  As contas da grade são iguais às do servidor (`jogo/grade.ts` ↔ `Dominio/Grade.cs`).

## Documentação que anda junto com o código

Mexeu em algo que o usuário vê? Atualize, na mesma entrega:

- `web/src/componentes/Guia.tsx`: o guia dentro do app. Os nomes dos botões no guia são os mesmos da tela.
- `REGRAS.md`: a regra como o jogador e o mestre precisam entender.
- `PLANO.md`: marque como feito (com a data) e registre as decisões tomadas.
- `README.md`, se mudar instalação ou estrutura.

## Estilo

- **Arquivos pequenos, um assunto por arquivo** (o projeto precisa continuar legível para uma pessoa). Passou de
  ~400 linhas, divida por assunto: em C#, `partial class` com um arquivo por área (`Endpoints.Area.cs`); na tela,
  um componente por arquivo na pasta do assunto (`componentes/mestre/`, `componentes/mesa/`, `pixi/`). Dados (como `Exemplos.cs`) podem
  ser maiores.

- Código, comentários, nomes e textos em **português**. Comentário explica o porquê, curto.
- Texto de interface: verbos simples, sem jargão técnico, frase curta. Erro diz o que houve e como resolver.
- Visual escuro (pergaminho e ouro sobre preto). Respeitar "reduzir animações" do sistema e a opção de desligar o tranco.
