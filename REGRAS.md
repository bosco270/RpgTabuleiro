# Regras do RPG Tabuleiro

Este é o manual das regras. As mesas jogam no sistema **D&D**: d20 contra a CA, ação e ação bônus, espaços de magia.
As contas ficam em `server/Dominio/RegrasDnd.cs` e o combate em `server/Dominio/MotorCombate.Dnd.cs`.

O sistema **Legado** (pontos de ação, armadura fixa, aparo e piso do dado) foi **descontinuado**: não dá mais para
escolher. Uma mesa antiga que ainda esteja nele mostra, na aba **Mesa**, um botão para passar para o D&D (sem volta).
As regras dele ficam no fim deste manual só como registro.

Para balancear, mude os números em `RegrasDnd.cs` e rode os testes (`tests/`).

O manual tem três partes: [o sistema D&D](#parte-1-sistema-dd), [o que vale nos dois](#parte-2-o-que-vale-nos-dois-sistemas)
e [o Legado](#parte-3-sistema-legado-descontinuado), só como registro.

---

# Parte 1: Sistema D&D

## Ficha
- **6 atributos** (FOR, DES, CON, INT, SAB, CAR), de 1 a 30. **Modificador = (valor − 10) ÷ 2**, para baixo.
- **Proficiência** pelo nível: +2 (1–4), +3 (5–8), +4 (9–12), +5 (13–16), +6 (17–20). Não há classes:
  todo mundo é proficiente com as próprias armas (veja Progressão e Arquétipos).
- **Vida máxima, CA e deslocamento** são escritos na ficha. A CA escrita vale para quem está sem armadura;
  com armadura do D&D, a CA é calculada por ela (veja Equipamento).
- **Testes de resistência**: modificador + proficiência nos marcados.
- **Magia**: CD = 8 + proficiência + modificador do atributo de magia; acerto de magia = proficiência + modificador.

## Mapa
- Mesa nova nasce no D&D com mapa **24×16**. Mínimo no D&D: **18×12** (o mapa cresce sozinho ao trocar para o D&D).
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
- A **cura** soma o modificador do atributo de magia e levanta herói caído.
- Ao criar, a tela compara o dano médio com uma referência aproximada para o nível e avisa quando está forte ou fraco demais.
- **Atinge** pode ser inimigos, aliados, todo mundo ou **só em si mesmo**. A última é para autobuff: a magia é usada
  direto no botão, sem escolher casa no mapa.
- **Truque de buff vira buff permanente**: como o truque é à vontade, dá para renovar todo turno. Usar de novo não
  acumula, só renova a duração. Por isso buff que dura deve gastar espaço de magia, ter usos por descanso ou ser curto (1 turno).
  A tela avisa quando um buff é criado como truque.
- **Golpe** (a opção "usa o atributo acima no acerto, na CD e no dano"): o acerto é proficiência + o atributo da skill,
  a CD é 8 + proficiência + esse atributo, e o dano soma o modificador, como uma arma. Sem ela, vale o atributo de magia.
- **Alcance no tabuleiro**: 1 toque · 6 perto · 8 médio · 10 longe · 12 muito longe. No D&D original os truques chegam a
  24 casas, o que cobre o mapa inteiro aqui; por isso os exemplos foram encurtados, e a ajuda de equilíbrio avisa
  quando um truque passa de 10 ou uma magia passa de 12.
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
Ao editar um personagem, a tela compara a ficha com o comum do D&D e avisa quando foge muito:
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
- Ao criar qualquer item, a tela compara com faixas comuns do D&D e avisa quando foge muito.

## Teste de atributo
O mestre pede, por exemplo, "teste de DES, CD 13". O jogador rola **1d20 + modificador** e passa se tirar a CD ou mais.
20 natural sempre passa; 1 natural sempre falha. CDs comuns: 10 fácil, 15 média, 20 difícil, 25 muito difícil.

## Ainda não tem
- Classes obrigatórias e árvores de habilidades: é de propósito. A progressão e os arquétipos fazem esse papel sem
  decidir as skills de ninguém.

---

# Parte 2: O que vale nos dois sistemas

## O tabuleiro
- **Distância com diagonal alternada:** a 1ª diagonal custa 1 casa, a 2ª custa 2,
  a 3ª custa 1 de novo... Na prática, distância = lado maior + metade do menor.
  Assim andar na diagonal não fica barato demais, e não precisa de regra de xadrez.
- **Não dá para cortar quina** de obstáculo na diagonal.
- **Aliados podem ser atravessados**; inimigos bloqueiam a passagem. Ninguém para em cima de ninguém.
- **Obstáculos bloqueiam a visão.** Personagens não bloqueiam.

## Criaturas grandes
Qualquer personagem ou monstro tem um **Tamanho** (no Editar), como no D&D:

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
| 🛢️ Barril, 🚧 Cerca, 🕳️ Buraco, 🌊 Lago | não | sim |
| 🌿 Arbusto | sim | não (esconde quem está atrás) |

Fogo queima arbusto (vira chão em chamas). Gelo congela o lago, que vira gelo e dá para andar por cima.

## Skills em linha
A linha sempre vai reta: para frente, para o lado ou na diagonal. Se o jogador mira "torto",
ela segue a direção mais próxima dessas 8 — nunca faz curva. Para na primeira coisa sólida
(e no primeiro arbusto, acertando quem está nele). Bola de fogo, cone e alvo único não mudam.

## Skill com formato desenhado (hitbox)
No formulário da skill, o formato **Desenhar** abre uma grade com quem usa no meio, olhando para a frente (▲).
O mestre pinta as casas que a skill acerta (até 25, até 5 casas de distância). Na hora de usar, o jogador
mira para um lado e o desenho gira para lá: frente, direita, trás ou esquerda.
Pedras, árvores e muros bloqueiam as casas atrás deles. O alcance é calculado pela casa mais distante. No Legado, o custo em PA sobe com o número de casas
(até 1 casa: +0 · até 5: +1 · até 12: +2 · mais: +3).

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

Skills e consumíveis podem causar uma condição em quem atingem. O Antídoto tira as ruins.

No D&D, atacar quem está atordoado ou congelado dá **vantagem**.

## Superfícies
Ficam nas casas do tabuleiro e funcionam **enquanto durarem**, como as magias de área do D&D (Graxa, Teia):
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
- Até 3 criaturas por uso. No D&D gasta a ação (ou a ação bônus) como qualquer magia; no Legado custa 3 PA para uma,
  +2 por criatura a mais, +1 se ficar mais de 3 turnos.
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
O mestre pode desfazer as últimas 10 ações de combate (mover, atacar, skill, item, alerta, Disparada, passar, iniciar e encerrar),
pelo botão ↩️ no canto do tabuleiro ou Ctrl+Z. Se o mestre mexer no tabuleiro de outro jeito (editar ficha, pincel...),
a lista de desfazer recomeça.

## XP e nível
Cada NPC derrubado dá XP a todos os heróis vivos no combate (mais forte o NPC, mais XP).
Para passar do nível N para o N+1 são precisos 100 × N de XP; o nível sobe sozinho.
O que o nível traz depende do sistema (veja a parte de cada um). O mestre também pode dar XP pela mochila do personagem.

## O que o mestre pode fazer a qualquer momento
- Jogar pelos NPCs na vez deles (e por qualquer personagem, se precisar).
- Mudar a vida de alguém na hora ("o teto desabou: −5").
- Mover peças, criar e editar tudo, trocar o fundo, desenhar obstáculos.
- Narrar na crônica e rolar dados livres.
- Fazer o grupo descansar fora do combate. No D&D há descanso curto e longo; no Legado, vida e PA voltam cheios.

---

# Parte 3: Sistema Legado (descontinuado)

A ideia do Legado é a do RpgCombatLog: **o dado decide, o atributo garante**.
A sorte importa, mas um personagem bem montado sente que a montagem valeu.

## Atributos
| Atributo | O que faz |
|---|---|
| **FOR** (força) | Dano das armas pesadas, um pouco de vida |
| **DES** (destreza) | Iniciativa, movimento, regeneração de PA, armas leves e arcos |
| **CON** (constituição) | Vida, PA máximo, armadura e **aparo** |
| **INT** (inteligência) | Magia, cura, PA máximo e regeneração |

Equipamentos podem somar ou tirar pontos (as Placas Antigas tiram 1 de DES, por exemplo).
Buffs somam enquanto duram.

## Limites (para ninguém virar deus)
| | Limite |
|---|---|
| Nível | 1 a 20. O mestre sobe o nível com o botão **+ Nível** (recupera vida e PA) |
| Pontos de atributo de um herói | 16 no nível 1; +1 por nível e mais +1 a cada 2 níveis (nível 20: 45) |
| Máximo num atributo (herói) | 7 no nível 1; +1 a cada 2 níveis (nível 20: 16) |
| NPC | pode passar do orçamento (é o chefão!), mas cada atributo vai até 20. O formulário mostra "equivale a um herói de nível X" |
| Itens | bônus de ±3 por atributo e no máximo +4 somando tudo; armadura até 6; arma até 4 dados de até d12, alcance até 8 |
| Skills | até 6 dados de até d12; alcance até 10; explosão de raio até 3; cone até 5; buff de ±4 por até 5 turnos; recarga até 6 |

Quando sobra ponto, a própria ficha mostra **+** ao lado de cada atributo: o jogador
distribui os pontos do seu herói, fora do combate. Os números ficam em `Regras.cs`
(procure "Limites").

## Números derivados
| | Conta |
|---|---|
| Vida máxima | 18 + CON×3 + FOR + 1,5×nível |
| PA máximo | 1 + CON/2 + INT/3 (arredondando pra cima) |
| PA por turno | DES/2 + INT/3 (arredondando pra cima), sem passar do máximo |
| Movimento grátis | 3 + DES/3 casas por turno |
| Skills por turno | 1 + INT/6 + DES/6 |
| Iniciativa | 1d6 + DES, rolada uma vez no começo do combate |

## Movimento extra
Depois do movimento grátis, cada **1 PA compra 2 casas**.

## Atacar com a arma

Custa **2 PA**. O alcance é o da arma: 1 para armas corpo a corpo, mais para arcos e fundas.

```
dano = dados da arma (com piso) + bônus do atributo − armadura do alvo − aparo
```

### Bônus do atributo (curva suavizada)
Até 7, o atributo soma inteiro. Depois disso, cada ponto vale 0,6
(FOR 10 → +8, FOR 17 → +13). Assim ninguém fica absurdo só empilhando um atributo.

### Piso do dado (a principal mudança)
O atributo garante um **valor mínimo em cada dado**: `1 + atributo/4`, nunca mais
que a metade do dado. Com DES 8 num d6, nenhum dado vale menos que 3.
No log, um dado que subiu aparece como `1↑3`, e na tela ele ganha um ▲.

### Dados pequenos em vez de um dado grande
3d4 e 1d12 têm o mesmo máximo, mas o 3d4 quase sempre cai no meio.
Para uma arma confiável, use vários dados pequenos. Para uma arma de sorte
(o Machado de Guerra, 1d10), use um dado grande.

### Crítico
Se **todos os dados** saírem no máximo, o golpe faz ×1,5. Com 1 dado acontece
bastante; com 3 dados, é raro e memorável.

### Defesa: armadura fixa + aparo
- **Armadura** = 2/3 da CON + armadura do equipamento. É fixa, não rola dado.
  No sistema antigo o ataque *e* a defesa rolavam dado, e a variação dobrava.
- **Aparo**, o momento do tanque: com CON ≥ 6, há chance de aparar
  (35% + 5% por ponto acima de 6, no máximo 80%).
  - CON 6–9: **◈ Aparo Parcial**, +1d4 de defesa.
  - CON 10+: **⛨ Aparo Perfeito**, +1d4 + 40% da CON.
- Todo golpe que acerta tira **pelo menos 1** de vida (aparece no log como "de raspão").

## Skills
O mestre cria as skills: uma **historinha**, o que ela faz, o formato e o dado.

| O que faz | Efeito |
|---|---|
| **Dano** | Rola os dados uma vez; cada alvo na área se defende com a própria armadura e aparo |
| **Cura** | Rola os dados e cura todo mundo na área que ela pode atingir |
| **Buff** | Soma (ou tira, se for negativo) pontos de um atributo por alguns turnos |
| **Teleporte** | Leva o personagem até uma casa livre ao alcance |

| Formato | Como mira |
|---|---|
| **Um alvo** | Uma casa ao alcance e com visão |
| **Explosão** | Uma casa ao alcance; atinge o raio em volta (paredes protegem) |
| **Linha** | Uma direção; atravessa todos até o fim do alcance ou até uma parede |
| **Cone** | Uma direção; leque de 90° à frente |

- **Atinge:** só inimigos, só aliados ou **todo mundo** na área. A Bola de Fogo
  de exemplo atinge todo mundo; cuidado com o fogo amigo.
- **Recarga:** depois de usar, a skill fica N turnos do personagem sem poder ser usada.
- **Custo em PA calculado sozinho**, pelo dado máximo, pela área e pelo alcance.
  O mestre não precisa balancear na mão (a fórmula está em `Regras.CustoSkill`).
  Recarga de 3 ou mais deixa a skill 1 PA mais barata.

## Alerta (ataque de oportunidade)
No fim do turno, quem ainda tem **1 PA** pode ficar **em alerta** (botão 🛡️ ou tecla L). Isso gasta o PA e encerra o turno.
Até a próxima vez dele, ataca uma vez, com a arma, o primeiro inimigo que:
- **corpo a corpo** (arma de alcance 1): sair de uma casa ao lado dele;
- **à distância** (arco, funda, cajado de mago): se mexer dentro do alcance e da visão dele.

O inimigo continua andando, a não ser que caia. Magos atacam com o cajado: o alerta é a arma, não as skills.
Teleporte não dispara alerta.

## Teste de atributo
Fora (ou dentro) do combate, o mestre pede: "teste de DES, dificuldade 13".
O jogador rola **2d6 + atributo** e passa se tirar a dificuldade ou mais.
Dois 6 sempre passam; dois 1 sempre falham.
Dificuldades: 10 fácil · 13 média · 16 difícil · 19 heroica.

## Turnos
1. O mestre coloca os personagens no tabuleiro e clica em **Iniciar combate**.
2. Todo mundo rola iniciativa; a ordem vale para o combate inteiro.
3. No começo do seu turno: ganha PA, o movimento grátis volta e as recargas diminuem.
4. Dá para fazer quantas ações o PA permitir, em qualquer ordem (andar, atacar, andar de novo).
5. **Passar turno** encerra; os seus buffs perdem 1 turno de duração.
6. Quando um lado inteiro cai, o combate acaba sozinho com vitória ou derrota.
   O mestre também pode encerrar quando quiser.
