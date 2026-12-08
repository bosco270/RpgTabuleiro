# RPG Tabuleiro

Mesa de RPG tática em grade para jogar com os amigos pelo navegador. O mestre monta o mundo e
controla os inimigos; os jogadores entram por um link de convite e jogam ao mesmo tempo, com o
combate por turnos num tabuleiro e uma crônica que narra cada golpe com os dados rolados.
Inspirado no combate de *Divinity: Original Sin*.

- O **mestre** cria a mesa, os personagens, os inimigos, os itens, as skills e o mapa, e joga pelos NPCs.
- Cada **jogador** entra pelo link de convite, escolhe nome, cor e dados, e pega um personagem.
- Tudo atualiza **na hora** para todo mundo (SignalR), sem recarregar a página.
- A **crônica** conta cada golpe com os dados, o piso, o aparo e o dano, e os **dados rolam na tela**
  com os mesmos valores que o servidor tirou.
- **Bonequinhos em miniatura** pintados com a cor de cada jogador (o equipamento muda com a classe),
  ou uma **imagem própria**, que o navegador recorta e ajusta antes de enviar.
- **Som** gerado na hora, sem arquivos de áudio.
- Duas vistas: **Normal** (inclinada) e **Precisão** (de cima). Dois temas: **Noite** e **Pergaminho**.

## O que tem

**Combate**
- Movimento em grade com diagonal alternada, linha de visão e cenário (pedra, árvore, muro, barril,
  cerca, arbusto, buraco, lago), cada um bloqueando passagem e/ou visão.
- Ataques e skills em alvo único, explosão, linha reta, cone ou **formato desenhado** (o mestre pinta
  a hitbox); cura, buffs, teleporte e invocação de criaturas.
- **Condições** (envenenado, queimando, atordoado, lento...) e **superfícies** no chão (fogo, óleo,
  água, gelo, veneno) que reagem entre si: fogo no óleo explode, gelo na água congela.
- **Alerta** (ataque de oportunidade), **saque** dos inimigos, **XP** e nível automáticos,
  **resumo** no fim de cada combate e **desfazer** para o mestre.

**Dois sistemas de regras** (o mestre escolhe por mesa)
- **D&D** (padrão das mesas novas): mecânica inspirada no SRD 5e: d20 contra a CA, vantagem e desvantagem, ação, ação bônus e
  reação, testes de resistência, espaços de magia e testes contra a morte. Nenhum conteúdo pronto vem junto:
  magias, itens e monstros são criados pela mesa, com uma ajuda que avisa quando o dano foge do comum.
- **Legado** (arquivado): pontos de ação, armadura fixa, aparo e piso do dado. Continua funcionando nas mesas antigas.

**Mesa**
- O mestre alterna entre **Preparar** (montar personagens, monstros, skills, itens e mapa) e **Jogar**
  (conduzir a sessão, só com as ferramentas de jogo).
- **Paleta de comandos** (`Ctrl+K` ou `/`): digite o que quer fazer, como "iniciar combate" ou "ficha lyra".
- **Ficha do personagem** com atributos, skills e mochila; **livros de habilidade** que ensinam skills.
- **Bestiário** e **encontros salvos** para preparar a sessão; **biblioteca** para levar skills,
  itens e monstros para outra mesa; **backup** da mesa inteira.
- **Diário** de sessões com arquivo, **wiki** do mundo com segredos do mestre e **jornada**
  (o grupo andando num mapa do mundo).
- **Névoa de guerra**, clima, som ambiente, revelar cartas e imagens, falar como NPC, sussurros,
  rolagem secreta, testes de atributo, votação, tempo de turno e agenda da próxima sessão.

As regras e os limites estão no [REGRAS.md](REGRAS.md) (o D&D está no fim). O que vem pela frente está no [PLANO.md](PLANO.md).

---

## Instalar num servidor Ubuntu (Docker)

Testado com Ubuntu 22.04/24.04. Qualquer máquina com Docker serve; o projeto não precisa de banco
de dados: as mesas são arquivos JSON numa pasta.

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
docker compose up -d --build
```

A primeira vez demora alguns minutos (compila a tela e o servidor dentro do Docker).
Depois abra **http://IP-DO-SERVIDOR:8090** no navegador.

Se o servidor usa o firewall `ufw`, libere a porta:

```bash
sudo ufw allow 8090/tcp
```

### 3. Começar a jogar

1. Na página inicial, dê um nome e clique em **Criar mesa como mestre**. Toda mesa nova já vem com
   heróis, inimigos, itens e skills de exemplo.
2. Guarde o **link do mestre** (botão "Link do mestre"). É ele que dá acesso de mestre.
3. Mande para os jogadores o **convite** (botão "Copiar convite").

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
  mesas/       uma mesa por arquivo JSON
  uploads/     mapas, imagens de fundo e bonequinhos enviados
  erros.log    erros que aconteceram nas telas dos jogadores (para investigar bugs)
```

Para fazer **backup**, copie a pasta `data`. Para restaurar, ponha a pasta de volta e rode
`docker compose up -d`. Atualizar o projeto não mexe nela.

### Mudar a porta ou o fuso

No `docker-compose.yml`, troque `"8090:8080"` por `"OUTRA-PORTA:8080"` e o `TZ` pelo seu fuso
(lista em `timedatectl list-timezones`). Depois rode `docker compose up -d`.

### Jogar com amigos de fora da sua rede

O jogo não tem login (veja [Segurança](#segurança)), então o mais tranquilo é **não** abrir a porta
direto para a internet. Duas opções:

- **VPN entre amigos**, como [Tailscale](https://tailscale.com/) ou ZeroTier: todo mundo acessa o
  servidor como se estivesse na mesma rede.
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

Abra **http://localhost:5080**. As mesas ficam em `server/data/`.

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

São 68 testes do motor do jogo: distância, caminho, visão, áreas, dados, limites, turnos,
condições, superfícies, invocação, alerta, saque e resumo. Não precisam de pacote extra.

---

## Onde fica cada coisa

```
server/                     ASP.NET Core 8 (sem pacotes externos)
  Dominio/
    Regras.cs               todos os números do jogo (limites, custos, fórmulas)
    Narrador.cs             o texto da crônica: só frases, sem regra nenhuma
    MotorCombate.cs         iniciativa, mover, atacar, skills, alerta, turnos, vitória
    MotorCombate.Efeitos.cs condições, superfícies, XP, itens e livros
    MotorCombate.Resumo.cs  saque e resumo do fim do combate
    Grade.cs                distância, caminho, linha de visão, áreas
    Dados.cs                rolagem com piso
    Exemplos.cs             o que vem em toda mesa nova
    Modelos.cs              as classes (Mesa, Personagem, Skill...)
  Infra/
    MesaStore.cs            guarda as mesas em JSON, desfazer e tempo real
    Visao.cs                o que cada um recebe (mestre, jogador, visitante)
  Api/                      as rotas /api/...
tests/                      testes do motor
web/                        React + TypeScript + Vite
  src/componentes/          telas (tabuleiro, crônica, ficha, painel do mestre...)
  src/jogo/                 contas da grade (iguais às do servidor), sons, imagens, animação
```

### Exemplo da crônica

```
⚔️ Bram atacou Goblin Batedor com [Espada Longa]!
╭─ Ataque: [1↑2,4] = 6 + FOR 6 = 12
╰─ Defesa: Armadura 2 = 2

💥 Dano final: 10
━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🗡️  Bram [Fúria(2t)]
🛡️  Goblin Batedor: 18/28 HP
```

O `Narrador.cs` só recebe o que aconteceu e escreve o texto: dá para mudar frases, emojis e
molduras sem mexer nas regras.

## Atalhos

| Tecla        | Faz                                   |
|--------------|---------------------------------------|
| `M`          | mover                                 |
| `A`          | atacar                                |
| `1`–`9`      | skills                                |
| `L`          | alerta (ataque de oportunidade)       |
| `I` / `F`    | ficha e mochila                       |
| `P`          | passar o turno                        |
| `V`          | trocar a vista (Normal / Precisão)    |
| `Q` / `E`    | girar o mapa 90° (só na sua tela)     |
| `Ctrl+Z`     | desfazer (mestre)                     |
| `Ctrl+K`, `/`| paleta de comandos                    |
| `Esc`        | cancelar / fechar                     |

## Créditos

A mecânica do sistema D&D é inspirada no System Reference Document 5.1 da Wizards of the Coast LLC,
disponível em https://dnd.wizards.com/resources/systems-reference-document e publicado sob a licença
Creative Commons Attribution 4.0 (https://creativecommons.org/licenses/by/4.0/). Nenhum texto, magia,
item ou monstro do documento foi copiado.

Os sons gravados ficam em `web/public/sons/` e são todos de domínio público (CC0): Kenney (kenney.nl) e
SFX Kit by Wyzowl. A lista de cada arquivo está em `web/public/sons/CREDITOS.txt`. Para trocar um som,
substitua o arquivo ou acrescente variações em `web/public/sons/sons.json`.

## Segurança

Não tem login: quem tem o **link do mestre** é mestre, e quem tem o **convite** entra como jogador.
Não mande o link do mestre para os jogadores. O projeto foi feito para jogar entre amigos; se for
deixar acessível pela internet, use uma VPN ou um proxy com HTTPS (veja acima) e não divulgue os links.
