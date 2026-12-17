# RPG Tabuleiro

**Um jogo de RPG tático de mesa, sandbox e totalmente customizável**, para jogar com os amigos pelo navegador.
O mestre cria o mundo do zero: heróis, monstros, skills, itens, mapas e segredos. Os jogadores entram por um
link e jogam juntos, em tempo real, com combate por turnos num tabuleiro em grade e uma crônica que narra cada
golpe com os dados rolados.

Não é um gerenciador de mesa para qualquer sistema: é um jogo com **regras próprias**, construído em cima da base
do 5e (d20 contra a CA, vantagem, espaços de magia) e com o tempero dos RPGs táticos de computador, como
*Baldur's Gate 3* e *Divinity: Original Sin*: superfícies que reagem entre si, condições, saque e cenário que
importa. Sem classes fechadas: cada personagem é montado com arquétipos e skills que a própria mesa cria.

![Mesa em jogo na visão isométrica: heróis e goblins num campo com rio, árvores e cercas](docs/tabuleiro.png)

## O que faz dele diferente

- **Construtor de skills**: magias, golpes, buffs, curas, teleportes e invocações, com alcance, área
  (explosão, linha, cone ou um formato desenhado à mão), condições e superfícies. O construtor avisa quando
  algo está forte ou fraco demais para o nível.
- **Arquétipos em vez de classes**: Combatente, Conjurador, Especialista e Híbrido ajudam quem está começando a
  montar o personagem, e todos são editáveis.
- **Tabuleiro vivo**: fogo no óleo explode, gelo na água congela, lama atrasa quem passa, arbusto esconde quem
  está atrás. Criaturas grandes ocupam várias casas.
- **Ferramentas de jogo para o mestre**: o **baú** de cenas e segredos revelados com um play (com teste secreto e
  botões de escolha para o jogador), a **jornada** por mapas com lugares dentro de lugares
  (reino → cidade → taverna) e um tabuleiro preparado para cada lugar.
- **Para começar rápido**: a tela inicial oferece **O Sino de Pedravelha**, uma aventura curta pronta para mestrar
  (heróis, mapas da jornada, baú de cenas e segredos, duas lutas e o roteiro do mestre nas notas), ou uma **mesa limpa** (sem história, mas com armas, itens, skills, monstros e arquétipos genéricos)
  para montar o seu mundo do zero.

## Como é jogar

- O **mestre** cria a mesa, os personagens, os inimigos, os itens, as skills e o mapa, e joga pelos NPCs.
- Cada **jogador** entra pelo link de convite, escolhe nome, cor e dados, e pega um personagem pronto ou
  **cria o seu**: nome, aparência, arquétipo e atributos pela matriz padrão (o mestre pode desligar).
- Tudo atualiza **na hora** para todo mundo (SignalR), sem recarregar a página.
- Os **dados rolam na tela** com os mesmos valores que o servidor tirou, e a **crônica** conta cada ação
  numa linha (clique para ver os dados, a CA, a resistência e o dano), com filtros como Destaques e Só os meus.
- **Bonequinhos em miniatura** pintados com a cor de cada jogador, ou uma **imagem própria**, que o navegador
  recorta e ajusta antes de enviar. A imagem pode ter **4 poses** (parado, golpe, conjurando e caído).
- **Animações** de ataque e de magia por elemento (fogo, gelo, raio, veneno, luz, sombra...), com projétil,
  área se espalhando, número de dano em quem apanha, pulinho de esquiva e tombo de quem cai.
- **Sons gravados** de domínio público, com passos que mudam conforme o chão.
- Duas vistas: **Normal** (inclinada) e **Precisão** (de cima), e o mapa **gira** de 90 em 90 graus.
  Dois temas: **Noite** e **Pergaminho**.

## O que tem

**Regras**
- Regras próprias, com a base inspirada no SRD 5.1 (veja os [créditos](#créditos)).
  - d20 contra a CA, crítico no 20, vantagem e desvantagem (o mestre decide quando, olhando a cena).
  - Turno com ação, ação bônus, movimento e reação (ataque de oportunidade).
  - Skills com ataque ou teste de resistência, espaços de magia por nível, truques à vontade e golpes com
    usos por descanso, inclusive golpes que usam a arma equipada.
  - Testes contra a morte (e atacar herói caído), descanso curto e longo, pontos de atributo nos níveis 4, 8, 12, 16 e 19.
  - **Sorte suave** opcional para quem está começando: dado de dano e de cura nunca rola menos que a metade.
  - **Sem classes**: a ficha guarda só a progressão (tipo de conjurador e ataque extra), e os **arquétipos**
    opcionais ajudam a montar personagens sem decidir as skills de ninguém.
  - Equipamento: armas de uma e de duas mãos, armadura leve, média e pesada, itens mágicos com sintonização,
    consumíveis e pergaminhos.
  - A mesa nova vem com **skills de exemplo** (Raio de Fogo, Mísseis Mágicos, Bola de Fogo, Relâmpago,
    Curar Ferimentos, Ímpeto...) e golpes próprios para cada monstro. O resto a mesa cria.

**Combate**
- **Criaturas grandes** (2×2, 3×3, 4×4): ocupam as casas todas, só passam onde cabem e são atingidas por qualquer lado.
- Movimento em grade com diagonal alternada, linha de visão e cenário (pedra, árvore, muro, barril,
  cerca, arbusto, buraco, lago), cada um bloqueando passagem e/ou visão.
- Ataques e magias em alvo único, só em si mesmo, explosão, linha reta, cone ou **formato desenhado**
  (o mestre pinta a hitbox); cura, buffs, teleporte e invocação de criaturas.
- **Condições** (envenenado, queimando, atordoado, lento...) e **superfícies** no chão (fogo, óleo,
  água, gelo, veneno) que reagem entre si: fogo no óleo explode, gelo na água congela.
- **Saque** dos inimigos, **XP** e nível automáticos, **resumo** no fim de cada combate e **desfazer** para o mestre.

**Mesa**
- O mestre alterna entre **Preparar** (montar personagens, monstros, magias, itens e mapa) e **Jogar**
  (conduzir a sessão, só com as ferramentas de jogo).
- **Paleta de comandos** (`Ctrl+K` ou `/`): digite o que quer fazer, como "iniciar combate" ou "ficha lyra".
- **Ficha do personagem** com atributos, magias e mochila; **livros** que ensinam magias; e, se o mestre deixar,
  os jogadores **propõem skills** pela ficha para o mestre aprovar.
- **Mapas salvos** para trocar de cenário entre um combate e outro.
- **Bestiário** e **encontros salvos** para preparar a sessão; **biblioteca** para levar magias,
  itens e monstros para outra mesa; **backup** da mesa inteira.
- **Diário** de sessões com arquivo, **wiki** do mundo com segredos do mestre e **jornada**
  (o grupo andando num mapa do mundo, com lugares dentro dele: reino → cidade → taverna; cada lugar pode ter um
  tabuleiro pronto para a luta).
- **Baú do mestre**: cenas e segredos preparados antes, revelados com um play para todos ou só para alguns,
  com teste secreto (só quem passa vê) e botões de escolha para o jogador responder.
- **Barreira invisível** para pôr em cima das paredes de uma imagem de fundo, e um **prompt pronto** (em Ajustes)
  para gerar mapas numa IA de imagem.
- **Névoa de guerra**, clima, som ambiente, revelar cartas e imagens, falar como NPC, sussurros,
  rolagem secreta, testes de atributo, votação, tempo de turno e agenda da próxima sessão.

Quem chega agora tem o **📖 Guia** dentro do app (no topo da mesa e na tela inicial), com o passo a passo para
jogadores e para o mestre. As regras estão no [REGRAS.md](REGRAS.md): a base do combate e depois o tabuleiro e os efeitos. O que vem pela frente está no [PLANO.md](PLANO.md).

---

## Instalar num servidor Ubuntu (Docker)

Testado com Ubuntu 22.04/24.04. Qualquer máquina com Docker serve. O `docker compose` sobe o jogo e o
banco (PostgreSQL), onde ficam as contas e as mesas.

### 1. Instalar o Docker

Se o servidor ainda não tem Docker:

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER   # para usar docker sem sudo (saia e entre de novo na sessão)
```

Mais opções no [guia oficial](https://docs.docker.com/engine/install/ubuntu/).

### 2. Baixar e subir

```bash
git clone https://github.com/bosco270/RpgTabuleiro.git
cd RpgTabuleiro
cp .env.exemplo .env
nano .env        # troque a senha do banco e ponha o seu e-mail em ADMIN_EMAIL
docker compose up -d --build
```

A primeira vez demora alguns minutos (compila a tela e o servidor dentro do Docker).
Depois abra **http://IP-DO-SERVIDOR:8090** no navegador.

Se o servidor usa o firewall `ufw`, libere a porta:

```bash
sudo ufw allow 8090/tcp
```

### 3. Começar a jogar

1. Crie a sua conta. Com o e-mail do `ADMIN_EMAIL`, ela vira a conta de administrador.
2. Na página inicial, escolha a aventura de apresentação (pronta para jogar) ou uma mesa limpa.
   Quem cria a mesa é o mestre dela.
3. Mande para os jogadores o **convite** (botão "Copiar convite"). Quem abre o link digita o nome e senta à mesa, sem
   senha (fica guardado no navegador). Quando quiser, a pessoa salva o lugar com e-mail e senha. Só quem tem conta
   salva cria mesas, e só depois que o administrador **aprova** a conta. Em **Preparar → Mesa → Jogadores da mesa**, o mestre tira alguém da mesa e troca o link.

**Aprovação de contas.** Enquanto o jogo é experimental, toda conta nova (e todo convidado que salva o lugar) espera
o administrador aprovar na página **Administração** (`/admin`, com link no início; as que esperam aparecem primeiro e
há um filtro só para elas). Sem aprovação, a pessoa entra e joga nas mesas para onde foi convidada, mas não
cria nem restaura mesa. A conta do `ADMIN_EMAIL` já nasce aprovada.

Quem esquecer a senha pede ao administrador: na página **Administração**, ele gera uma
senha provisória (ainda não há e-mail de recuperação). Na mesma página ele **suspende** uma conta: a pessoa cai na hora
e não entra até ser reativada (nada é apagado). O painel do topo mostra contas, mesas, quem está jogando, o disco e o
último backup (o backup do servidor grava a hora em `data/ultimo-backup`).

**Espaço por conta.** Cada conta tem um limite para as mesas em que ela é mestre (imagens enviadas e a própria mesa);
jogadores não gastam espaço. Os planos são 60 MB (grátis, o padrão), 250 MB e 512 MB, e o administrador escolhe na
mesma tela, na coluna "Plano". As imagens são comprimidas no navegador antes de subir (WebP, até 2048 px). Cheio, o
jogo continua: só param os envios de imagem e as mesas novas. Em **Minha conta → Seu espaço**, cada um vê o que
ocupa mais e apaga as imagens que nenhuma mesa usa mais.

### Dia a dia

| Para…                         | Comando                                                  |
|-------------------------------|----------------------------------------------------------|
| Ver se está rodando           | `docker compose ps`                                      |
| Ver o que o servidor escreve  | `docker compose logs -f`                                 |
| Parar / ligar                 | `docker compose stop` / `docker compose start`           |
| Atualizar para a versão nova  | `git pull && docker compose up -d --build`               |

### Onde ficam os dados

Tudo fica na pasta `data/`, ao lado do `docker-compose.yml`:

```
data/
  banco/       o PostgreSQL: contas e mesas
  uploads/     mapas, imagens de fundo e bonequinhos enviados
  chaves/      as chaves que assinam o cookie de sessão (sem elas, todo mundo precisa entrar de novo)
  erros.log    erros que aconteceram nas telas dos jogadores (para investigar bugs)
```

Para fazer **backup**, salve uma cópia do banco e a pasta `data` (menos `data/banco`, que muda enquanto roda):

```bash
docker compose exec -T banco pg_dump -U rpg -Fc rpg > rpg-$(date +%F).dump
# restaurar num banco vazio:
docker compose exec -T banco pg_restore -U rpg -d rpg --clean --if-exists < rpg-AAAA-MM-DD.dump
```

Atualizar o projeto não mexe nos dados: as tabelas novas entram sozinhas quando o servidor sobe.

### Mudar a porta ou o fuso

No `docker-compose.yml`, troque `"8090:8080"` por `"OUTRA-PORTA:8080"` e o `TZ` pelo seu fuso
(lista em `timedatectl list-timezones`). Depois rode `docker compose up -d`.

### Jogar com amigos de fora da sua rede

O jogo tem contas com senha, mas o login precisa de **HTTPS** quando passa pela internet (senão a senha
viaja aberta). Não abra a porta 8090 direto no roteador. Três opções:

- **VPN entre amigos**, como [Tailscale](https://tailscale.com/) ou ZeroTier: todo mundo acessa o
  servidor como se estivesse na mesma rede.
- **Link público com HTTPS sem abrir porta**: `tailscale funnel 8090` (Tailscale Funnel) ou um Cloudflare Tunnel.
- **Domínio com HTTPS** na frente do jogo, com um proxy reverso. Com o [Caddy](https://caddyserver.com/),
  que já cuida do certificado:

  ```
  rpg.seudominio.com {
      reverse_proxy localhost:8090
  }
  ```

  Com o Nginx, lembre de repassar o WebSocket (o tempo real depende dele):

  ```nginx
  location / {
      proxy_pass http://localhost:8090;
      proxy_http_version 1.1;
      proxy_set_header Upgrade $http_upgrade;
      proxy_set_header Connection "upgrade";
      proxy_set_header Host $host;
  }
  ```

---

## Rodar no PC (para mexer no código)

Precisa do **.NET 8 SDK**, do **Node.js 20+** e de um **PostgreSQL** (o jeito mais fácil é pelo Docker).

```bash
# 0) um PostgreSQL para desenvolver (fica na porta 5432)
docker run -d --name rpg-banco-dev -e POSTGRES_USER=rpg -e POSTGRES_PASSWORD=rpg -e POSTGRES_DB=rpg -p 5432:5432 postgres:17-alpine

# 1) compila a tela uma vez (ela vai para server/wwwroot)
cd web
npm install
npm run build

# 2) sobe o servidor (a connection string vem do ambiente, nunca do git)
cd ../server
export ConnectionStrings__Banco="Host=localhost;Database=rpg;Username=rpg;Password=rpg"
export AdminEmail="seu@email"
dotnet run
```

Abra **http://localhost:5080**. As tabelas são criadas sozinhas; imagens enviadas ficam em `server/data/`.
Mudou o modelo do banco (`Infra/Banco.cs`)? Gere a migração: `dotnet ef migrations add NomeDaMudanca -o Infra/Migracoes`.

### Mexendo na tela com recarga automática

Deixe o `dotnet run` rodando e, em outro terminal:

```bash
cd web
npm run dev
```

Abra **http://localhost:5173**. O Vite repassa as chamadas para o servidor na porta 5080.

### Testes das regras

```bash
cd tests
dotnet run
```

São mais de 130 testes do motor do jogo: distância, caminho, visão, áreas, dados, turnos,
condições, superfícies (lama e quem atravessa), invocação, saque, resumo, baú, a conversão das mesas antigas e as regras de combate (acerto contra a CA,
resistência, espaços de magia, usos por descanso, sorte suave, testes contra a morte, ataque em herói caído,
descanso, duas armas, armaduras, sintonização, subida de nível, ataque extra, espaços de magia por tipo de
conjurador e arquétipos) e das regras de conta (senha, trava depois de erros, convite, quem é mestre ou jogador).
Não precisam de banco.

### Testes de ponta a ponta

`tests/e2e/` tem um roteiro pela API (`api.py`, ~100 checagens: contas, aprovação, convite, segurança da mesa,
convidado, desfazer, loja, backup, espaço) e um pelo navegador (`navegador.py`). Rodam contra um servidor de
verdade: veja [tests/e2e/README.md](tests/e2e/README.md). O GitHub roda tudo (motor, build da tela e ponta a ponta,
num PostgreSQL vazio) a cada push: `.github/workflows/testes.yml`.

---

## Onde fica cada coisa

```
server/                       ASP.NET Core 8, EF Core + PostgreSQL (Npgsql)
  Dominio/
    Regras.cs                 números gerais (limites de itens e skills, XP, nível máximo)
    RegrasDnd.cs              as contas do D&D (modificador, proficiência, CA, CD, níveis)
    Narrador.cs               o texto da crônica: só frases, sem regra nenhuma
    MotorCombate.cs           iniciativa, mover, turnos, invocação, vitória
    MotorCombate.Dnd*.cs      o combate do D&D: base (rolagens, turno, morte), Ataque, Magias e Consumiveis (com descanso)
    MotorCombate.Efeitos.cs   condições, superfícies, XP, itens e livros
    MotorCombate.Animacao.cs  o roteiro da animação que vai junto com cada ação
    MotorCombate.Resumo.cs    saque e resumo do fim do combate
    Grade.cs                  distância, caminho, linha de visão, áreas
    Dados.cs                  rolagem (com piso para a sorte suave)
    Exemplos.cs               o que vem em toda mesa nova
    Modelos/                  as classes, um arquivo por assunto (Mesa, Personagem, Skill, Combate...)
  Infra/
    MesaStore.cs              guarda as mesas (no banco), desfazer e tempo real
    Banco.cs                  as tabelas: contas e mesas (o documento da mesa em jsonb)
    Contas.cs                 regras de conta: senha (hash), trava por erros, convite
    Espaco.cs                 espaço por conta: planos, quanto cada mesa ocupa, imagens sem uso
    Migracoes/                as migrações do banco (EF Core)
    Visao.cs                  o que cada um recebe (mestre ou jogador)
  Api/                        as rotas /api/...
    Endpoints.cs              registro das rotas da mesa e os ajudantes (Mutacao, quem é quem)
    Endpoints.*.cs            uma área por arquivo: Personagens, Skills, Mapa, Combate, Jornada...
    EndpointsMesa*.cs         ferramentas da mesa, uma por arquivo: Diario, Bau, Loja, Notas, Inventario...
    EndpointsConta.cs         contas, mesas, convites e espaço
    EndpointsAdmin.cs         a página do administrador: resumo do servidor, aprovar, plano, senha, suspender
    Dtos.cs, Quem.cs          o formato dos pedidos e quem está pedindo (mestre, jogador, de fora)
tests/                        testes do motor: Program.cs chama Testes/*.cs (um arquivo por área); Ajuda.cs tem
                              o mini-framework (Teste, Igual, Verdade) e as mesas prontas (Duelo, Arena...)
  e2e/                        ponta a ponta contra um servidor de verdade: api.py (API) e navegador.py (tela)
.github/workflows/testes.yml  o GitHub roda os testes a cada push
web/                          React + TypeScript + Vite
  public/sons/                os sons gravados, a lista (sons.json) e os créditos
  src/estilo/                 o CSS por assunto; estilo.css só importa, e a ordem importa
  src/componentes/            telas (tabuleiro, crônica, ficha, D&D...); Conta.tsx: entrar, convite, minha conta e administração
  src/componentes/mestre/     as abas do painel do mestre (personagens, skills, combate, mesa, mapa, bestiário...)
  src/componentes/ficha/      a ficha do personagem: JanelaFicha.tsx monta o topo e as abas (Equipamento, Personagem)
  src/componentes/mesa/       a mesa aberta: MesaTela.tsx monta Topo, lateral, janelas e o palco; hooks de vista e giro,
                              sons, atalhos e preferências; comandos.ts monta a paleta (Ctrl+K)
  src/pixi/                   o tabuleiro: TabuleiroPixi.tsx junta as peças: câmera (projecao, useCamera), Pixi (usePixi),
                              cada quadro (animarBoneco, ambiente, tempo, trilha, particulas) e cada mudança (montarBoneco)
  src/jogo/                   contas da grade (iguais às do servidor), sons, animação, giro, ajuda do D&D, compressão das imagens antes de enviar;
                              equilibrio.ts e equilibrioDicas.ts: a ajuda de equilíbrio do construtor de skills
  testes/                     testes da tela (npm run teste) e npm run calibrar, que mostra a nota de cada skill padrão
```

### Exemplo da crônica

Na crônica aparece uma linha por ação, e o detalhe abre ao clicar:

```
⚔️ Bram atacou Goblin Batedor com [Espada Longa]!
╭─ Acerto: d20 [14] +5 = 19 contra CA 13 → acertou
╰─ Dano: [7] = 7 +3 FOR → 💥 10
━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🛡️  Goblin Batedor: 8/18 HP
```

O `Narrador.cs` e os textos do `MotorCombate` só descrevem o que aconteceu: dá para mudar frases, emojis
e molduras sem mexer nas regras. O resumo de uma linha e os filtros ficam na tela (`web/src/jogo/cronica.ts`).

## Atalhos

| Tecla        | Faz                                   |
|--------------|---------------------------------------|
| `M`          | mover                                 |
| `A`          | atacar                                |
| `1`–`9`      | magias e skills                       |
| `D`          | Disparada (gasta a ação para andar de novo) |
| `I` / `F`    | ficha e mochila                       |
| `P`          | passar o turno                        |
| `V`          | trocar a vista (Normal / Precisão)    |
| `Q` / `E`    | girar o mapa 90° (só na sua tela)     |
| `Ctrl+Z`     | desfazer (mestre)                     |
| `Ctrl+K`, `/`| paleta de comandos                    |
| `Esc`        | cancelar / fechar                     |

## Créditos

RPG Tabuleiro não é um produto oficial de Dungeons & Dragons nem tem relação com a Wizards of the Coast.
A base das regras é inspirada no System Reference Document 5.1 da Wizards of the Coast LLC,
disponível em https://dnd.wizards.com/resources/systems-reference-document e publicado sob a licença
Creative Commons Attribution 4.0 (https://creativecommons.org/licenses/by/4.0/). As skills de exemplo
(Bola de Fogo, Mísseis Mágicos, Curar Ferimentos...) usam nomes e números de magias desse documento, adaptados
ao tabuleiro; as descrições são nossas. Nenhum texto do documento foi copiado.
A maestria de armas (derrubar, empurrar, atrasar, enfraquecer, atormentar, raspão, trespassar e corte duplo) é
inspirada no System Reference Document 5.2.1 da Wizards of the Coast LLC, também sob a licença Creative Commons
Attribution 4.0; os nomes em português e os textos são nossos.

Os sons gravados ficam em `web/public/sons/` e são todos de domínio público (CC0): Kenney (kenney.nl) e
SFX Kit by Wyzowl. A lista de cada arquivo está em `web/public/sons/CREDITOS.txt`. Para trocar um som,
substitua o arquivo ou acrescente variações em `web/public/sons/sons.json`. Os dados e o som ambiente
ainda são gerados na hora, e qualquer som sem arquivo cai na versão gerada.

## Segurança

- **Contas com senha**: a senha é guardada só como hash (PBKDF2, do ASP.NET Identity). Depois de 5 senhas erradas
  seguidas, a conta espera (1, 2, 4... até 60 minutos), e cada endereço tem um limite de tentativas por minuto.
- **Sessão em cookie** `HttpOnly` e `SameSite=Lax`, válida por 30 dias. Trocar a senha derruba as outras sessões.
- **Quem não está na mesa não vê nada**: nem a mesa, nem o tempo real, nem as imagens. Entra só pelo convite, que
  tem um código secreto; o mestre pode trocar o link a qualquer hora.
- Use **HTTPS** quando o jogo passar pela internet (veja "Jogar com amigos de fora da sua rede").
- Segredos (senha do banco) ficam no `.env`, fora do git.
- **Espaço por conta**: cada conta tem um limite (60 MB no plano grátis), o que impede alguém de encher o disco do
  servidor com imagens.
