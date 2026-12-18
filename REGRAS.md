# Regras do RPG Tabuleiro

Este é o manual das regras. O jogo tem **regras próprias**, com a base inspirada no 5e (SRD 5.1): d20 contra a CA,
ação e ação bônus, espaços de magia. Quando o texto diz "no 5e", é a referência de onde a regra veio.
As contas ficam em `server/Dominio/RegrasDnd.cs` e o combate em `server/Dominio/MotorCombate.Dnd.cs`.

O antigo sistema **Legado** (pontos de ação, armadura fixa, aparo) **saiu do jogo**. Uma mesa ou um backup que ainda
esteja nele passa sozinho para as regras atuais quando o servidor o carrega: o combate pela metade é encerrado, a vida volta cheia pela
ficha nova (que pode precisar de ajuste) e as skills antigas ficam guardadas, mas escondidas.

Para balancear, mude os números em `RegrasDnd.cs` e rode os testes (`tests/`).

O manual tem duas partes: [a base do combate](#parte-1-base-do-combate) e [o tabuleiro e os efeitos](#parte-2-tabuleiro-e-efeitos).

---

# Parte 1: Base do combate

## Ficha
- **6 atributos** (FOR, DES, CON, INT, SAB, CAR), de 1 a 30. **Modificador = (valor − 10) ÷ 2**, para baixo.
- **Proficiência** pelo nível: +2 (1–4), +3 (5–8), +4 (9–12), +5 (13–16), +6 (17–20). Não há classes:
  todo mundo é proficiente com as próprias armas (veja Progressão e Arquétipos).
- **Vida máxima, CA e deslocamento** são escritos na ficha. A CA escrita vale para quem está sem armadura;
  com armadura (leve, média ou pesada), a CA é calculada por ela (veja Equipamento).
- **Testes de resistência**: modificador + proficiência nos marcados.
- **Magia**: CD = 8 + proficiência + modificador do atributo de magia; acerto de magia = proficiência + modificador.

## Mapa
- Mesa nova nasce com mapa **24×16**. Mínimo: **18×12**.
- A conta: cada um anda 6 casas (12 com a Disparada). Os grupos começam a uns 2 turnos de distância (~12 casas)
  com folga atrás de cada lado (18 de largura); a altura precisa de 2 movimentos para dar a volta e flanquear (12).

## Turno
- **Iniciativa**: 1d20 + DES.
- Cada um tem **1 ação** (atacar, magia, item, Disparada), **1 ação bônus** (magias marcadas como bônus),
  o **movimento** (6 casas = 30 pés) e **1 reação** fora da vez.
- **Disparada**: gasta a ação para andar o deslocamento de novo.
- **Ataque de oportunidade**: automático. Quem sai do lado de um inimigo com arma corpo a corpo leva um ataque
  dele, que gasta a reação.

## Acertar
- **Ataque**: 1d20 + modificador (FOR, ou DES se a arma pedir) + proficiência, contra a **CA**. Igualou, acertou.
- **20 natural**: crítico, rola os dados de dano em dobro. **1 natural**: erra sempre. Errou, nada de dano.
- **Vantagem** (rola 2d20, fica com o maior): alvo atordoado ou congelado, ou o mestre deu.
  **Desvantagem** (fica com o menor): atirar à distância com inimigo colado, ou o mestre deu. As duas juntas se anulam.
- **Magia por resistência**: cada alvo rola 1d20 + resistência contra a CD de quem usou. Passou, leva metade
  (ou nada, se a magia não dá metade). As condições da magia só pegam em quem falhou.

## Magias
- O campo **Limite** diz o que segura o uso:
  - **Truque** (nível 0): à vontade.
  - **1º a 9º nível**: gasta um **espaço de magia** daquele nível.
  - **Usos por descanso** (1 a 10): bom para golpes de guerreiro. Os usos voltam no **descanso curto** ou só no
    **longo**, como o mestre escolher. A barra mostra quantos sobram (`● 1/2`).
- **Usar a arma equipada** (skills de dano): o dado, o atributo, o bônus mágico e o alcance vêm da arma que estiver na
  mão na hora. É assim que funciona o **Ímpeto** de exemplo: um golpe extra na ação bônus, 1 vez por descanso curto.
  Golpe na ação bônus como truque dá um ataque a mais em todo turno, por isso o construtor avisa.
- A **cura** soma o modificador do atributo de magia e levanta herói caído.
- Ao criar, a **ajuda de equilíbrio** (⚖, no fim do construtor) mede quanto a skill vale por uso e compara com o que o 5e dá
  pelo mesmo limite: régua de Fraca a Forte demais, avisos e sugestões com botão Aplicar. Só aconselha.
- **Atinge** pode ser inimigos, aliados, todo mundo ou **só em si mesmo**. A última é para autobuff: a magia é usada
  direto no botão, sem escolher casa no mapa.
- **Truque de buff vira buff permanente**: como o truque é à vontade, dá para renovar todo turno. Usar de novo não
  acumula, só renova a duração. Por isso buff que dura deve gastar espaço de magia, ter usos por descanso ou ser curto (1 turno).
  A tela avisa quando um buff é criado como truque.
- **Duração do buff (como no 5e):** conta no **começo** do turno de quem recebeu. Usado na própria vez, o turno de
  agora já é o primeiro: "2 turnos" vale este ataque e o do próximo turno (use o buff **antes** de atacar). Buff de defesa
  de 1 turno cobre a vez dos inimigos e acaba quando o turno de quem recebeu volta. Posto na vez de outro (num aliado,
  ou uma fraqueza num inimigo), vale N turnos inteiros de quem recebeu. As condições continuam contando no fim do turno.
- **Concentração (como no 5e):** skill marcada com "Exige concentração" deixa quem usou **🧠 concentrado**, e o que ela
  fez (buff, condição, chão) só dura enquanto a concentração durar. Só dá para manter **uma** por vez: usar outra larga a
  primeira. Cada dano que quem concentra toma pede um teste de **CON** contra **CD 10 ou metade do dano** (o que for
  maior), mesmo que o escudo de vida segure; falhou, o efeito some de todo mundo. Cair, ficar atordoado ou sair do
  tabuleiro também acaba com ela, e o dono (ou o mestre) pode **Soltar** na ficha sem gastar ação. As de exemplo que
  exigem, como no SRD: Bênção, Perdição, Causar Medo, Invisibilidade, Silêncio e Velocidade.
- **O que o buff mexe (como no 5e):** **CA** (+2 = Escudo da Fé), **acerto** dos ataques, **dano extra nos golpes**
  (com arma ou que somam o atributo; pode ser dado, como +1d4, ou fixo, como +2) ou **um atributo** (+2 no valor = +1 no
  modificador, por isso é o mais fraco). Exemplos: Grito de Guerra dá +1d4 de dano aos aliados perto, a Fúria Orc +2 de
  dano, a Velocidade +2 na CA e o dobro do deslocamento.
- **Debuff com resistência (como no 5e):** buff que pega inimigo (valor negativo, medo, cegueira, provocar) pode pedir
  **teste de resistência**: cada inimigo atingido rola d20 + o atributo escolhido contra a CD de quem usou (8 +
  proficiência + atributo de magia). Quem passa escapa de tudo (valor e condição); quem falha fica com os dois. Aliado
  nunca rola. As de exemplo pedem: Perdição (CAR), Causar Medo (SAB), Cegueira (CON), Desafio (SAB) e Uivo
  Aterrorizante (SAB), e por isso duram 1 turno a mais (no 5e duram 1 minuto). Silêncio não pede, como no 5e.
- **Golpe** (a opção "usa o atributo acima no acerto, na CD e no dano"): o acerto é proficiência + o atributo da skill,
  a CD é 8 + proficiência + esse atributo, e o dano soma o modificador, como uma arma. Sem ela, vale o atributo de magia.
- **Alcance no tabuleiro**: 1 toque · truque 4 a 6 · magia de 1º e 2º círculo 6 a 8 · 3º círculo ou mais 8 a 10 ·
  arco curto 8. No 5e original os truques chegam a 24 casas, o que cobre o mapa inteiro aqui (o mínimo é 18×12); por
  isso os exemplos são curtos: o mago precisa se posicionar para atirar, e o guerreiro consegue chegar nele. A ajuda de
  equilíbrio só **avisa** (não trava) quando um truque passa de 6 ou uma magia passa de 10.
- A mesa nova vem com **skills de exemplo** (magias clássicas, golpes de guerreiro e de monstro). Em mesas antigas,
  o botão "Trazer as skills de exemplo" em Preparar → Skills acrescenta as que faltam, sem dar a ninguém.
- Os espaços livres aparecem na barra de ações (losango cheio = livre, vazio = gasto).

## Cair e morrer
- **Inimigo** a 0 de vida morre.
- **Herói** a 0 de vida cai. Na vez dele rola d20: 10 ou mais é sucesso, 20 levanta com 1 de vida, 1 conta duas falhas.
  3 sucessos: estabiliza. 3 falhas: morre. Qualquer cura levanta e zera a contagem.
- **Atacar herói caído**: o ataque tem vantagem, e golpe de perto (casa do lado) que acerta é crítico.
  Cada acerto conta **uma falha** no teste contra a morte; o crítico conta **duas**. Quem estava estabilizado volta a correr perigo.
- Magia em área também pega quem está caído. Ele **falha sozinho** nas resistências de FOR e DES.
- No tabuleiro, quem cai tomba de lado. Se o bonequinho tem a pose "caído", ela aparece no lugar.

## Progressão (sem classes)
O RPG Tabuleiro **não tem classes obrigatórias**: as skills são criadas pela mesa e não pertencem a ninguém.
O que a ficha guarda é só **como o personagem cresce**:
- **Espaços de magia**: conjurador completo (desde o nível 1, até magia de 9º), meio conjurador (começa no 2,
  até magia de 5º), sem magia, ou escritos à mão. Fora do "à mão", os espaços seguem a tabela do nível sozinhos.
- **Ataque extra**: +1 ataque por ação no nível 5, e opcionalmente no 11 e no 20. Os ataques da mesma ação podem
  ter movimento entre eles. O botão Atacar mostra quantos sobram (`● 1/2`).

## Subir de nível
- A vida máxima cresce a média do dado de vida + CON (ex.: d10 e CON +2 = +8).
- Nos níveis **4, 8, 12, 16 e 19** o personagem ganha **2 pontos de atributo**. Quem joga com ele (ou o mestre)
  distribui na ficha, no **+** de cada atributo, fora do combate. Máximo 20 em cada. Subir a CON aumenta a vida de todos os níveis.
- A proficiência sobe nos níveis 5, 9, 13 e 17.
- Os espaços de magia e o ataque extra seguem a progressão da ficha, e a crônica avisa o que mudou.
- **Nenhuma skill vem sozinha.** Quando um herói sobe, o mestre recebe uma nota que só ele vê, lembrando que é boa
  hora para uma skill nova (livro, treino, recompensa ou criar junto) e apontando o que o nível costuma trazer.

## Arquétipos (opcionais)
Em **Preparar → Arquétipos** ficam modelos de referência: vêm Combatente, Conjurador, Especialista e Híbrido, e o mestre
cria, edita, duplica ou apaga. Cada um guarda dado de vida, atributos em ordem de importância, resistências,
tipo de conjurador, atributo de magia, ataque extra, deslocamento e equipamento sugerido.

No **Editar** do personagem, "Começar por um arquétipo" preenche o formulário uma vez (e, se quiser, a matriz padrão
na ordem, a CA e a vida). O personagem não fica preso ao arquétipo e as skills não mudam.

## Skills propostas pelos jogadores
Na aba **Mesa**, o mestre pode deixar os jogadores **proporem skills** para os próprios personagens. O jogador monta no
mesmo construtor, pela ficha, com a mesma ajuda de equilíbrio. A proposta aparece em **Preparar → Skills**, onde o
mestre **aprova** (o personagem aprende na hora), **ajusta** ou **recusa** (com um motivo que só quem propôs vê).
Até lá, ninguém usa. Cada jogador pode ter até 3 propostas esperando; invocação fica com o mestre (usa o bestiário).

## Descanso
- **Curto**: cada herói gasta dados de vida (um por nível, do tamanho da ficha) + CON até ficar quase cheio.
  Os usos de descanso curto voltam.
- **Longo**: o tempo passa para **todo mundo vivo**, NPCs e inimigos também: vida cheia, espaços de magia e todos os usos de
  volta, metade dos dados de vida e os testes contra a morte zerados. Quem morreu continua morto.

## Sorte suave (opção do mestre)
Na aba **Mesa**, o mestre pode ligar a sorte suave **só para os heróis** ou **para todos**. Ligada, nenhum dado de
dano ou de cura rola menos que a metade (um d8 dá no mínimo 4). Vale para armas, magias, críticos, poções e dados de vida.
O d20 continua livre: acertar e errar não mudam. Na crônica, o dado que subiu aparece como `2↑4`.

## Ajuda na ficha
Ao editar um personagem, a tela compara a ficha com o comum do 5e e avisa quando foge muito:
- **Herói**: atributos (matriz padrão + melhorias), máximo de 20, vida para o nível e espaços de magia.
- **Monstro**: CA, vida e acerto comparados com um grupo do nível médio dos heróis.

Botões rápidos: **matriz padrão** (15, 14, 13, 12, 10, 8 na ordem dos atributos de agora) e **vida sugerida**.

## Equipamento
- **Mãos**: arma na mão principal; na outra, um **escudo** (+2 na CA) ou uma segunda arma **leve**.
  Arma de **duas mãos** não deixa usar escudo.
- **Duas armas leves**: depois de atacar com a ação, a outra mão ataca com a **ação bônus** (sem somar o atributo no dano).
- **Propriedades**: acuidade (usa a melhor entre FOR e DES), leve, pesada, duas mãos, alcance (2 casas).
  Arma à distância usa DES. Arma mágica +1 a +3 soma no acerto e no dano.
- **Armadura**: leve = CA base + DES; média = CA base + DES até +2; pesada = só a CA base. Mágica soma +1 a +3.
  Sem armadura, vale a CA da ficha.
- **Itens mágicos**: raridade, bônus em atributos, na CA e em todos os testes de resistência.
  Os que pedem **sintonização** são no máximo **3** por personagem.
- **Consumíveis**: dado + bônus fixo; gastam ação ou ação bônus. Os de dano podem pedir **teste de resistência**
  (CD do item; quem passa leva metade). Poção de cura levanta herói caído.
- **Pergaminho**: lança uma magia uma vez, sem gastar espaço e sem precisar conhecer.
- Ao criar qualquer item, a tela compara com faixas comuns do 5e e avisa quando foge muito.

## Teste de atributo
O mestre pede, por exemplo, "teste de DES, CD 13". O jogador rola **1d20 + modificador** e passa se tirar a CD ou mais.
20 natural sempre passa; 1 natural sempre falha. CDs comuns: 10 fácil, 15 média, 20 difícil, 25 muito difícil.

## Ainda não tem
- Classes obrigatórias e árvores de habilidades: é de propósito. A progressão e os arquétipos fazem esse papel sem
  decidir as skills de ninguém.

---

# Parte 2: Tabuleiro e efeitos

## O tabuleiro
- **Distância com diagonal alternada:** a 1ª diagonal custa 1 casa, a 2ª custa 2,
  a 3ª custa 1 de novo... Na prática, distância = lado maior + metade do menor.
  Assim andar na diagonal não fica barato demais, e não precisa de regra de xadrez.
- **Não dá para cortar quina** de obstáculo na diagonal.
- **Aliados podem ser atravessados**; inimigos bloqueiam a passagem. Ninguém para em cima de ninguém.
- **Obstáculos bloqueiam a visão.** Personagens não bloqueiam.

## Criaturas grandes
Qualquer personagem ou monstro tem um **Tamanho** (no Editar), como no 5e:

| Tamanho | Casas | Exemplos |
|---|---|---|
| Médio (ou pequeno) | 1×1 | gente, goblin, lobo |
| Grande | 2×2 | ogro, urso, aranha gigante |
| Enorme | 3×3 | gigante, dragão jovem |
| Imenso | 4×4 | dragão ancião, kraken |

- A posição é a casa de **cima à esquerda** do corpo; ao mover, a prévia mostra o corpo inteiro onde ele vai parar.
- **Só anda onde o corpo inteiro cabe**: um 2×2 não passa num corredor de 1 casa. Ninguém atravessa as casas dela (inimigo),
  e ela não para em cima de ninguém.
- **Alcance, corpo a corpo e ataque de oportunidade** contam da casa mais perto de um corpo até a do outro. Dá para bater
  numa criatura grande por qualquer lado, e ela ataca e lança magias a partir da casa do corpo mais perto do alvo.
- **Visão:** basta ver qualquer casa dela.
- **Áreas:** se a área pega qualquer casa do corpo, ela é atingida, uma vez só.
- Posicionar, teleportar, invocar e trocar de mapa respeitam o tamanho: se não couber, o app avisa.

## Cenário
| Objeto | Anda? | Vê / mira através? |
|---|---|---|
| 🪨 Pedra, 🌳 Árvore, 🧱 Muro | não | não |
| 🔲 Barreira invisível | não | não |
| 🛢️ Barril, 🚧 Cerca, 🕳️ Buraco, 🌊 Lago | não | sim |
| 🌿 Arbusto | sim | não (esconde quem está atrás) |

A **barreira invisível** não tem desenho: serve para pôr em cima das paredes de uma imagem de fundo. Só o mestre vê
o contorno vermelho, nas duas vistas.

Fogo queima arbusto (vira chão em chamas). Gelo congela o lago, que vira gelo e dá para andar por cima.

## Skills em linha
A linha sempre vai reta: para frente, para o lado ou na diagonal. Se o jogador mira "torto",
ela segue a direção mais próxima dessas 8 — nunca faz curva. Para na primeira coisa sólida
(e no primeiro arbusto, acertando quem está nele). Bola de fogo, cone e alvo único não mudam.

## Skill com formato desenhado (hitbox)
No formulário da skill, o formato **Desenhar** abre uma grade com quem usa no meio, olhando para a frente (▲).
O mestre pinta as casas que a skill acerta (até 25, até 5 casas de distância). Na hora de usar, o jogador
mira para um lado e o desenho gira para lá: frente, direita, trás ou esquerda.
Pedras, árvores e muros bloqueiam as casas atrás deles. O alcance é calculado pela casa mais distante.

## Condições
Ficam no personagem por alguns turnos e aparecem em cima do bonequinho.

| Condição | Efeito | Dura |
|---|---|---|
| 🤢 Envenenado | −1d4 de vida no começo de cada turno | 3 |
| 🔥 Queimando | −1d6 de vida no começo de cada turno | 2 |
| 🩸 Sangrando | −1d3 de vida no começo de cada turno | 3 |
| 💫 Atordoado | perde a vez | 1 |
| 🐌 Lento | anda só metade do movimento grátis | 2 |
| 🧊 Congelado | não anda de graça | 1 |
| 🌿 Regenerando | +1d4 de vida no começo de cada turno | 3 |

Skills e consumíveis podem causar uma condição em quem atingem. O Antídoto tira as ruins. Em skill de **buff**, a condição dura o mesmo
que o buff (Postura de Ferro de 1 turno deixa regenerando por 1 turno); nas outras, vale a duração da tabela.

Como no 5e, atacar quem está atordoado ou congelado dá **vantagem**.

## Superfícies
Ficam nas casas do tabuleiro e funcionam **enquanto durarem**, como as magias de área do 5e (Graxa, Teia):
pegam quem está nelas quando aparecem, quem **passa** por elas no movimento (mesmo sem parar; cada tipo pega
uma vez por movimento) e quem **começa o turno** nelas. Um corpo grande sofre o efeito se qualquer casa dele pisar.

| Superfície | Efeito |
|---|---|
| 🔥 Fogo | queimando; some depois de algumas rodadas |
| 🛢️ Óleo | lento |
| 💧 Água | nada sozinha... |
| ❄️ Gelo | lento |
| ☠️ Veneno | envenenado |
| 🟫 Lama | **terreno difícil**: cada casa custa o dobro de movimento (o alcance mostrado já desconta) |

**Controle de área**: para segurar o inimigo longe, a skill deixa **lama** por algumas rodadas e usa
**teste de resistência** (FOR ou DES): quem falha leva a condição da skill (ex.: lento) na hora, e a lama
continua cobrando o dobro de quem tentar atravessar.

Uma skill que deixa superfície pode dizer quantas **rodadas** ela fica (até 10). Sem isso, vale o padrão:
fogo some em 3 rodadas, o resto fica até alguém apagar.

**Reações** (pelo elemento da skill — fogo, gelo ou raio — ou pela superfície que ela deixa):
fogo + óleo/veneno = **explosão** (1d6 em quem está em cima, e vira fogo) ·
fogo + água = vapor · fogo + gelo = água · gelo + água = gelo e congela quem está nela ·
gelo + fogo = apaga · raio + água = atordoa quem está molhado.

## Invocação
Skill que chama criaturas do **bestiário** (salve um NPC como modelo para ele aparecer na lista).
- Até 3 criaturas por uso. Gasta a ação (ou a ação bônus) como qualquer magia.
- A criatura entra na casa escolhida (e nas vizinhas livres), fica do lado de quem chamou,
  é controlada pelo mesmo jogador e joga logo depois dele na iniciativa.
- Some quando os turnos acabam (0 = até o fim do combate), quando cai, quando quem chamou cai
  ou quando o combate termina. Não dá XP e não conta para a vitória.

## Saque
O que estiver na **mochila de um inimigo** (ouro e itens) cai num saquinho 💰 na casa dele quando ele é derrubado.
Quem parar em cima pega tudo. Para montar o saque, o mestre põe os itens na mochila do NPC
(ou do modelo do bestiário: cada cópia invocada leva o mesmo saque).

## Resumo do combate
Quando o combate termina aparece um quadro com o dano causado, o dano recebido, a cura, os inimigos derrubados,
o XP de cada herói e o destaque da luta. O mestre pode guardar esse quadro no diário da sessão.
O dano conta só a vida que o alvo realmente perdeu; dano em aliado não conta; as criaturas invocadas contam para quem chamou.

## Desfazer
O mestre pode desfazer as últimas 10 ações de combate (mover, atacar, skill, item, Disparada, passar, iniciar e encerrar),
pelo botão ↩️ no canto do tabuleiro ou Ctrl+Z. Se o mestre mexer no tabuleiro de outro jeito (editar ficha, pincel...),
a lista de desfazer recomeça.

## XP e nível
Cada NPC derrubado dá XP a todos os heróis vivos no combate: 10 + 15 × o nível dele (nível 1 = 25, nível 4 = 70).
Para passar do nível N para o N+1 são precisos 100 × N de XP; o nível sobe sozinho.
O que o nível traz está em [Subir de nível](#subir-de-nível). O mestre também pode dar XP pela mochila do personagem.

## O que o mestre pode fazer a qualquer momento
- Jogar pelos NPCs na vez deles (e por qualquer personagem, se precisar).
- Reviver alguém com a vida cheia (botão **Reviver** em Personagens).
- Mover peças, criar e editar tudo, trocar o fundo, desenhar obstáculos.
- Narrar na crônica e rolar dados livres.
- Fazer o grupo descansar fora do combate: descanso curto ou longo.


## Maestria de armas

Cada arma pode ter uma maestria, um efeito extra que acontece sozinho no ataque (regra de 2024, SRD 5.2.1). Quem
empunha a arma usa a maestria dela. O mestre escolhe a maestria no editor da arma e pode desligar todas em
Preparar → Mesa → Regras.

| Maestria | O que faz | Armas de exemplo |
|---|---|---|
| 🤸 Derrubar | Acertou: o alvo testa Constituição (CD 8 + atributo + proficiência); se falhar, fica derrubado. | Cajado, machado de batalha, marreta |
| 💨 Empurrar | Acertou: o alvo vai 2 casas para longe (até tamanho grande). Para em parede ou em alguém. | Clava grande, martelo de guerra |
| 🐢 Atrasar | Acertou: o alvo anda 2 casas a menos na próxima vez dele. | Clava, azagaia, funda, arco longo |
| 🫥 Enfraquecer | Acertou: o próximo ataque do alvo tem desvantagem. | Maça, lança, espada longa |
| 🎯 Atormentar | Acertou: o seu próximo ataque tem vantagem. | Machadinha, rapieira, arco curto |
| 🩹 Raspão | Errou: o alvo leva dano igual ao seu modificador do atributo. | Espada grande, glaive |
| 🪓 Trespassar | Acertou de perto: ataca de graça outro inimigo colado no primeiro, sem somar o atributo no dano (1× por turno). | Machado grande, alabarda |
| ⚔️ Corte duplo | O ataque da mão secundária sai sem gastar a ação bônus (1× por turno). | Adaga, cimitarra |

**Derrubado:** quem ataca de perto tem vantagem; de longe, desvantagem; os ataques de quem está no chão têm
desvantagem. Na vez dele, ele levanta gastando metade do movimento.


## Lados do combate

Quem está no mesmo lado é aliado; lados diferentes brigam entre si (cada um por si). Heróis e Inimigos sempre
existem: herói começa em Heróis e NPC em Inimigos. O mestre cria até 6 lados a mais em Jogar → Combate → 🚩 Lados
e escolhe o lado de cada boneco ali ou na ficha do personagem. Quando a mesa usa lados, cada boneco ganha um anel
na cor do seu lado.

- **NPC aliado:** um NPC no lado Heróis luta com o grupo. O mestre continua jogando por ele. Ele enxerga junto na
  névoa, não é atingido pelas magias "só inimigos" do grupo e não dá XP se cair.
- **Três ou mais lados:** "Bandidos do Corvo" contra "Lobos" contra os heróis. Ataques, flanco, Trespassar, áreas
  "só aliados" ou "só inimigos" e os ataques de oportunidade seguem o lado.
- **Fim do combate:** acaba quando só o lado dos Heróis fica de pé (vitória) ou quando ele cai inteiro (derrota).
  Briga só entre NPCs, sem os heróis, o mestre encerra quando quiser.
- **Mudar de lado no meio da luta** (o mercenário que trai o grupo): é só trocar na lista. A crônica avisa.
- Lado é do combate; a facção do wiki é só a história do mundo. Um não depende do outro.


## Duração da condição nas skills

Skill de dano ou de cura que deixa uma condição (envenenado, queimando...) pode escolher quantos turnos ela dura nos
atingidos, de 1 a 10. Com 0, vale o padrão da condição (envenenado 3t, atordoado 1t...). Em buff, a condição dura o
mesmo que o buff. O aviso de equilíbrio do editor pesa a duração: atordoar por 3 turnos conta como três atordoamentos.

## Efeito visual das skills

No editor da skill, "Efeito visual" muda só a aparência, nunca a regra. **Cor própria** pinta o efeito do elemento
(fogo com preto vira fogo negro; o som continua o de fogo). **O que voa** troca o que sai de quem usa até o alvo:
o do elemento, uma bola, uma flecha, um raio ou nada. O botão ▶ Ver mostra o efeito numa faixa de três casas.


## Condições de controle e de proteção

Entram no "Condição nos atingidos" das skills (e dos itens), como as outras. O emoji aparece em cima da cabeça e o
boneco mostra a condição no corpo.

| Condição | O que faz |
|---|---|
| 👻 Invisível | Quem ataca ele tem desvantagem; os ataques dele têm vantagem. Acaba quando ele ataca ou usa skill de dano. No tabuleiro fica translúcido. |
| 🙈 Cego | Os ataques dele têm desvantagem; quem ataca ele tem vantagem. |
| 🤐 Silenciado | Não usa skills, só as que batem com a arma. |
| 🕸️ Preso | Não anda, e quem ataca ele tem vantagem. |
| ✨ Abençoado | Soma 1d4 nos ataques e nas resistências. |
| 🌑 Amaldiçoado | Tira 1d4 dos ataques e das resistências. |
| 🎯 Provocado | Só pode atacar quem provocou, enquanto ele estiver de pé. |
| 😱 Amedrontado | Os ataques dele têm desvantagem. |
| ⚡ Acelerado | Anda o dobro do movimento. |

## Mais opções no construtor de skill

- **Rolagem** (ataque contra a CA): normal, com vantagem (golpe habilidoso) ou com desvantagem (golpe imprudente, que
  costuma bater mais forte).
- **Cura** pode, em vez de curar: dar um **escudo** (vida temporária, apanha antes da vida até o fim da luta; não soma,
  fica o maior), **tirar as condições ruins** ou **reviver** quem morreu do mesmo lado.
- **Dano** pode ter **roubo de vida** (25%, metade ou todo o dano volta como cura para quem usou), **empurrar ou puxar**
  até 4 casas, e, num alvo, **vários projéteis**: os dados de dano de todos rolam juntos numa jogada só (3 dardos de
  1d4 = 3d4) e cada projétil fica com o seu; se a skill tem ataque, cada um rola o próprio acerto. Tudo sai numa linha só
  da crônica. Normalmente todos vão no alvo mirado; com "espalhar", vão um por inimigo, começando pelo da mira.
- **Ícone**: o mestre sobe uma imagem (o fundo sai sozinho) que aparece na lista, na ficha e na barra de ações.
- **O que voa**: bola, dardo, flecha, raio, feixe (linha que acende), cai do céu, onda (sai de quem usa) ou nada.
- **Golpe de arma** na tela: espada e machado cortam em arco, lança e adaga estocam, maça e martelo dão pancada. Vem
  do nome da arma.


## Loja

A aba 🛒 Loja fica ao lado de Tabuleiro e Jornada. O mestre arrasta para ela o que quiser vender (equipamento,
consumível ou skill), define o preço em ouro e, se quiser, o estoque (vazio = não acaba). Os jogadores só veem a aba
quando o mestre marca "Aberta". Eles compram com o ouro do herói: item vai para a mochila; skill o herói aprende na hora
(quem já sabe não compra de novo). Durante a luta, quem está no combate não compra. Toda compra aparece na crônica.

## Skills que já vêm na mesa

Toda mesa D&D (até a limpa) traz as skills de exemplo. Além das clássicas de ataque e cura, vêm as que usam as peças
novas: Mísseis Mágicos (3 dardos no mesmo alvo), Raio Ardente (3 raios), Chicote de Espinhos (puxa), Onda Trovejante
(empurra), Toque Vampírico (rouba vida), Bênção, Perdição, Causar Medo, Invisibilidade, Cegueira, Silêncio, Velocidade,
Vigor Sombrio e Pele de Ferro (escudo), Restauração Menor (tira condições), Revivificar, Golpe Habilidoso (arma com
vantagem), Desafio (provoca), Empurrão de Escudo e, para monstros, Teia (prende) e Uivo Aterrorizante. Skill de
controle sem dado (valor do buff 0) só deixa a condição.
