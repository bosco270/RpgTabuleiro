# RPG Tabuleiro

Combate de RPG por turnos num tabuleiro em grade, para jogar com os amigos no navegador.
É o sucessor do **RpgCombatLog**: as mesmas ideias (atributos, PA, aparo, buffs, o log
narrado), refeitas do zero com tabuleiro, alcance, áreas e tempo real.

- O **mestre** cria a mesa, os personagens, os inimigos, os itens, as skills e o mapa, e joga pelos NPCs.
- Cada **jogador** entra pelo link de convite, escolhe nome, cor e dados, e pega um personagem.
- Tudo atualiza **na hora** para todo mundo (SignalR), sem apertar F5.
- A **crônica** (o log) conta cada golpe com os dados, o piso, o aparo e o dano.
- Os **dados rolam na tela** com os mesmos valores que o servidor tirou, cada um com a sua skin.
- **Bonequinhos em miniatura**: o mesmo corpo para todo mundo, pintado com a cor do jogador;
  cada classe muda só o equipamento (elmo e escudo, chapéu e cajado, capuz e arco...).
- **Som** gerado na hora, sem arquivo de áudio: dados chacoalhando e quicando, corte, flecha,
  fogo, gelo, cura, passos, aparo metálico, gongo de rodada, sino de "sua vez" e fanfarra.
  O mestre escolhe o som de cada skill de dano. Liga, desliga e volume ficam no topo da tela.

- **Vista inclinada (meio isométrica)** opcional: o botão "Vista" no topo alterna entre ver de cima
  e ver inclinado, com os bonecos em pé e as pedras com volume.
- **Bonequinho com imagem própria**: na ficha (botão "🖼 Imagem") o jogador envia uma imagem;
  o navegador tira o fundo liso, recorta e encaixa no tamanho padrão antes de enviar.
  O botão **Convite + prompt** copia o link da mesa junto com um texto pronto para gerar
  o bonequinho no ChatGPT, Gemini etc. O jogador só troca a última linha pelo seu personagem.

### Ferramentas da mesa

**História e imersão**
- **Jornada** (aba ao lado do Tabuleiro): o mestre envia o mapa do mundo e arrasta a carroça, o grupo ou o navio;
  todos veem ao vivo, com o rastro do caminho. Quando o mestre troca de cena, todo mundo acompanha.
- **Crônica** com botão 🧹 para o mestre limpar (o que foi guardado com 📌 no diário fica).
- **Diário**: uma página por sessão (ao começar uma sessão nova, as anteriores vão para o 📁 Arquivo), comentários dos jogadores e o botão 📌 em qualquer linha da crônica.
- **Wiki**: pessoas, lugares, facções e itens do mundo, com segredos que só o mestre lê e verbetes escondidos até serem descobertos.
- **Revelar**: carta, imagem ou bilhete em tela cheia para todos ou só para um jogador.
- **Falar como NPC** e **sussurrar** (mestre ↔ jogador) direto na crônica.
- **Som ambiente** (chuva, vento, fogueira, taverna, floresta, masmorra) e **clima** no tabuleiro (noite, entardecer, chuva, neblina, neve).
- **Névoa de guerra**: o mestre revela o mapa com um pincel; NPCs escondidos na névoa nem chegam na tela dos jogadores.

**Tabuleiro**
- **Trocar a vista** pelo botão no canto do tabuleiro ou pela tecla **V** (inclinada para jogar, de cima para precisão).
- **Cenário**: pedra, árvore, muro, barril, cerca, arbusto, buraco e lago, pintados com o pincel do mestre (aba Mapa).
- **Barra de vida** em cima de cada boneco e **aviso grande** no meio da tela quando o turno troca ("Sua vez!").

**Regras**
- **Teste de atributo** (2d6 + atributo contra a dificuldade) pedido pelo mestre, com botão para o jogador rolar.
- **Rolagem secreta** do mestre (🔒).
- **Mochila**: ouro, itens guardados, equipar, entregar para outro herói e **consumíveis** (poção, bomba, óleo, antídoto, elixir).
- **Condições** (envenenado, queimando, sangrando, atordoado, lento, congelado, regenerando) e **superfícies** (fogo, óleo, água, gelo, veneno), que reagem entre si.
- **Ficha do personagem** (botão 📜 Ficha ou tecla F): retrato, atributos com os pontos para distribuir, skills, efeitos, história e a mochila com o equipamento. Embaixo fica só nome, nível, vida e PA.
- **Livros de habilidade**: consumível que ensina uma skill; o personagem estuda fora do combate e o livro some (até 9 skills).
- **Invocação**: skill que chama criaturas do bestiário para lutar ao lado de quem chamou (o Kael de exemplo chama um lobo).
- **Alerta**: com 1 PA sobrando, o personagem fica de guarda e ataca o primeiro inimigo que passar.
- **Saque**: o que está na mochila do inimigo cai no chão quando ele cai; quem parar em cima pega.
- **Resumo do combate**: quadro com dano, cura, abates, XP e o destaque da luta (dá para guardar no diário).
- **Desfazer**: o mestre volta as últimas ações de combate (botão ↩️ ou Ctrl+Z).
- **XP automático**: derrubar inimigos dá XP e o nível sobe sozinho.

**Preparação e mesa**
- **Bestiário**: salve um NPC como modelo e invoque vários de uma vez.
- **Encontros salvos**: mapa + inimigos prontos para carregar com um clique.
- **Anotações do mestre** (só ele vê), **backup** da mesa e **biblioteca** (levar skills, itens e monstros para outra mesa).
- **Apontar no mapa**: botão direito (ou Alt + clique) faz um sinal piscando para todos.
- **Votação**, **tempo de turno** e **agenda** da próxima sessão (aba Mesa, no painel da direita).

Tem dois visuais: **Noite** (padrão, preto, com a crônica em estilo terminal) e
**Pergaminho**. O botão "Tema" fica no topo.

As regras e os limites estão explicados no [REGRAS.md](REGRAS.md).

---

## Como rodar no PC (para mexer no código)

Precisa do **.NET 8 SDK** e do **Node.js 20+**.

```bash
# 1) compila a tela uma vez (ela vai para server/wwwroot)
cd web
npm install
npm run build

# 2) sobe o servidor
cd ../server
dotnet run
```

Abra **http://localhost:5080**.

### Mexendo na tela com recarga automática
Deixe o `dotnet run` rodando e, em outro terminal:

```bash
cd web
npm run dev
```

Abra **http://localhost:5173**. O Vite manda as chamadas para o servidor na 5080.

### Testes das regras
```bash
cd tests
dotnet run
```
São 51 testes de distância, caminho, visão, áreas, piso do dado, custo de skill, limites e fluxo de turno.
Eles não precisam de nenhum pacote extra.

---

## Como rodar no joaoserv (Docker)

Copie a pasta para o servidor e, dentro dela:

```bash
docker compose up -d --build
```

Fica em **http://joaoserv:8090**. As mesas são salvas como JSON em `./data/mesas`
e as imagens de fundo em `./data/uploads`. Para backup, basta copiar a pasta `data`.

Para os amigos entrarem de fora de casa, o jeito mais simples é o **Tailscale**
(todo mundo na mesma rede privada) ou um **Cloudflare Tunnel** apontando para a porta 8090.

---

## Onde fica cada coisa

```
server/                     ASP.NET Core 8 (sem pacotes externos)
  Dominio/
    Regras.cs               ← TODOS os números do jogo
    Narrador.cs             ← O LOG. Só texto: mude frases, emojis e molduras à vontade
    MotorCombate.cs         iniciativa, mover, atacar, skills, turnos, vitória
    MotorCombate.Efeitos.cs condições, superfícies, XP, itens e tempo de turno
    Grade.cs                distância, caminho, linha de visão, áreas
    Dados.cs                rolagem com piso
    Exemplos.cs             heróis, goblins, itens e skills que vêm em toda mesa nova
    Modelos.cs              as classes (Mesa, Personagem, Skill...)
  Infra/
    MesaStore.cs            guarda as mesas em JSON e avisa todo mundo a cada mudança
    Visao.cs                o que a tela recebe (sem os códigos secretos)
  Api/Endpoints.cs          as rotas /api/... do jogo
  Api/EndpointsMesa.cs      as rotas das ferramentas (diário, wiki, mochila, bestiário...)
tests/                      testes do motor (dotnet run)
web/                        React + TypeScript + Vite
  src/componentes/
    Tabuleiro.tsx           a grade, as prévias de movimento/alcance/área
    Log.tsx                 o pergaminho da crônica
    Dados.tsx               skins e animação dos dados
    BarraAcoes.tsx          ficha do personagem e botões de ação
    PainelMestre.tsx        criar e editar tudo
    Miniatura.tsx           os bonequinhos (SVG): corpo igual, equipamento por classe
    Token.tsx               o bonequinho no tabuleiro
  src/jogo/grade.ts         as mesmas contas do Grade.cs, para a prévia
  src/jogo/som.ts           as "receitas" de cada som (osciladores + ruído)
  src/jogo/imagem.ts        conversão da imagem do bonequinho e o prompt para a IA
```

### O log é seu
O `Narrador.cs` não tem regra nenhuma: ele só recebe o que aconteceu e escreve o texto.
Ficou no mesmo estilo do `GerarLogAtaque` antigo:

```
⚔️ Bram atacou Goblin Batedor com [Espada Longa]!
╭─ Ataque: [1↑2,4] = 6 + FOR 6 = 12
╰─ Defesa: Armadura 2 = 2

💥 Dano final: 10
━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🗡️  Bram [Fúria(2t)]
🛡️  Goblin Batedor: 18/28 HP
```

## Atalhos durante o seu turno
`M` mover · `A` atacar · `1`–`9` skills · `P` passar turno · `Esc` cancelar

## Segurança
Não tem login: quem tem o **link do mestre** é mestre. Não mande esse link para os
jogadores; para eles, use o **convite**. É feito para jogar entre amigos, não para a internet aberta.
