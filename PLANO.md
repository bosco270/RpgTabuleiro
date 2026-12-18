# Plano

O que falta fazer, as decisões que guiam o projeto e o que já foi feito.
As regras em si estão no [REGRAS.md](REGRAS.md).

## Onde paramos (15/12/2026)

O jogo é só o sistema inspirado no 5e, sem classes obrigatórias, e o tabuleiro em PixiJS é o único. Já estão feitos a
assistência ao mestre (caderno, gerador de NPC, checklist, painel da sessão), os lados do combate, a maestria de
armas, as condições no corpo, a primeira leva do construtor de skill (vantagem, ícone, 9 condições novas, escudo,
roubo de vida, empurrão, vários projéteis, efeitos novos), as skills de exemplo repaginadas e a loja. Os 126 testes
passam. Próximos candidatos (sem ordem fechada): concentração e reações, efeito encadeado, o mini tabuleiro do
construtor, altura do terreno (falta decidir as regras), uma sessão de teste com jogadores e, por último, os sons.

## O que falta

O que foi planejado está feito. Daqui para frente, o rumo vem do que os jogadores de teste estranharem nas sessões.
**Contas e espaço por conta: no ar desde 15/12** (veja "Contas e espaço por conta" abaixo). O jogo já pode ficar
aberto na internet. Próximos passos dessa frente: a página "Apoie" (Pix manual com uma meta visível; automação depois),
apagar convidados parados há muito tempo (e, se fizer falta, apagar conta pelo administrador). A versão para Windows foi um teste e está parada.

**Para o futuro: e-mail de verdade e login por apelido (decidido em 17/12).** Hoje o e-mail não é conferido: dá
para cadastrar um que não existe ou que é de outra pessoa (a aprovação do administrador segura o estrago por enquanto).
Quando fizermos:
- **Confirmar o e-mail:** ao criar a conta, chega um link; a conta fica "e-mail confirmado" (✓ na página do
  administrador, que só aprova quem confirmou). O mesmo envio traz o **"Esqueci a senha"** por link, que substitui a
  senha provisória. Remetente: um Gmail só do jogo (senha de app, grátis, ~500 e-mails/dia) até ter domínio próprio;
  com domínio, trocar para um serviço de e-mail com SPF/DKIM. A senha de envio fica no `.env`.
- **Apelido (nick) para entrar:** cada conta escolhe um apelido único (sem diferença entre maiúsculas e minúsculas,
  letras, números e `_`, de 3 a 20 caracteres) e entra com **apelido ou e-mail** + senha. O apelido não é o nome que
  aparece na mesa (esse continua livre). Contas antigas escolhem o apelido no próximo acesso. A mensagem de erro do
  login continua genérica, para não entregar quais apelidos existem.
- Fica de fora: bloquear e-mail descartável e pedir e-mail ao convidado (ele continua entrando só com o nome).

**Aprovação de contas (16/12):** com o link público aberto, qualquer um podia criar conta e mesas. Agora conta nova
só cria (ou restaura) mesa depois que o administrador aprova; até lá entra e joga onde for convidada. As contas que já
existiam também passaram pela aprovação, menos a do administrador. Tirar a aprovação não apaga as mesas da pessoa.

**Para fazer: recorte de fundo melhor (anotado em 17/12).** O recorte da imagem do bonequinho (`jogo/imagem.ts`,
"balde de tinta" a partir das bordas) deixa três defeitos: verde preso por dentro (vão entre braço e corpo), halo
esverdeado no contorno e grãos soltos em JPG. Plano: apagar áreas grandes da cor exata do fundo mesmo sem encostar na
borda; "desmisturar" o fundo dos pixels do contorno (despill de tela verde); contorno macio de 2 a 3 px; limpar ilhas
pequenas. Tudo no navegador. IA de recorte (como os sites) ficou de fora: modelo pesado para baixar, servidor fraco e
licenças restritivas. Testar com imagens reais de IA antes de publicar. Dica no aviso: imagem com cenário → site de
recorte ou PNG transparente do artista.

**Aparência do personagem e prompt para IA (17/12):** em vez de um criador de bonecos (a arte custaria caro e a IA
não mantém peças soltas alinhadas nas 4 poses), o texto para a IA ficou mais rico. A ficha ganhou o bloco **Aparência**
(raça, aparência, idade, corpo, pele, cabelo, barba, olhos, roupa, cores, atitude e um detalhe marcante): cada campo sugere
opções e aceita qualquer texto, e o 🎲 sorteia o que está vazio. Fica salva no personagem (dono ou mestre editam; a de NPC
só o mestre vê, porque pode ser segredo). O prompt junta a aparência, a arma e o escudo equipados, a armadura (se a
roupa estiver vazia) e a história. Aviso nas janelas e no guia: desenhar ou encomendar a arte vale tanto quanto a IA.

**Ficha com cara de jogo (17/12):** a ficha e a mochila viraram uma janela só, no estilo dos RPGs de computador
(inspirada em Baldur's Gate 3 e na ficha oficial do 5e). Topo com nome, nível, XP e efeitos; duas abas: **Equipamento**
(números e atributos à esquerda, o boneco no meio com os espaços de mão principal, armadura, outra mão e 3 de item mágico;
à direita as ferramentas do mestre recolhidas, a bolsa e as skills, ambas em grade) e **Personagem** (aparência,
traços, ideal, vínculo, defeito, antecedente, idiomas, história). **Anotações** só o dono e o mestre veem; a personalidade
de NPC só o mestre. Nenhuma regra nova: os espaços são os que o jogo já tinha.

**Duração do buff como no 5e (17/12):** o buff usado na própria vez não ganhava o turno de graça? Ganhava: o turno
em que era usado não contava, e um Grito de Guerra de "2 turnos" dava 3 ataques. Agora o buff conta no começo do
turno de quem recebeu (igual ao "até o começo do seu próximo turno" do 5e): o número na ficha é o que acontece. O
Grito de Guerra de exemplo foi para 3 turnos (ajuste 7, só se o mestre não mexeu) para continuar com 3 ataques.
Regra da casa: **o 5e é a base do combate sempre que der.**

**Concentração (17/12):** como no 5e, uma por vez, teste de CON (CD 10 ou metade do dano) a cada dano, acaba ao cair,
ficar atordoado ou sair do tabuleiro, e o botão Soltar na ficha. Vale igual para heróis e monstros (o mestre marca ou não
a caixa). Durações ficam as de hoje (2 a 3 turnos); pensar em alongar só depois de jogar. As de exemplo do SRD passaram a
exigir (ajuste 8).

**Buff de CA, acerto e dano extra (17/12):** o buff escolhe o que mexe: CA, acerto, dano extra nos golpes (dado ou fixo)
ou um atributo (o antigo). Revisão das skills padrão (ajuste 9, só se ainda estiverem como vieram): Grito de Guerra
+2 FOR → +1d4 de dano nos golpes; Fúria Orc +2 FOR → +2 de dano (como a Fúria do bárbaro); Velocidade +2 DES → +2 na
CA (como Haste). Regra da casa: **toda mudança de regra vem com a revisão das skills, itens e monstros padrão.**
Ficou para depois: o consumível de buff (Elixir do Touro, +2 FOR) ainda só mexe em atributo.

**Ajuda de equilíbrio do construtor, nova (17/12):** antes era um aviso de uma linha que só olhava o dado. Agora mede
quanto a skill vale por uso em "pontos de dano" (dano × alvos típicos da área × chance de acertar, mais o valor das
condições, superfície, roubo de vida, empurrar, cura, buffs, teleporte e invocação) e compara com a referência do 5e
para o mesmo limite (nível da magia, usos por descanso, ação bônus, truque que cresce com o nível). Mostra uma régua
(Fraca · Na medida · Forte · Forte demais), de onde vem o valor, avisos de combo que quebra o jogo, até 3 sugestões que o
próprio motor testou (botão Aplicar) e as skills parecidas da mesa. O mestre escolhe o nível do grupo e Herói/Monstro
(golpe de monstro pode ser ~40% mais forte). Calibrada nas skills padrão (`npm run calibrar`), com testes em
`web/testes/` que rodam no GitHub. Só aconselha, nunca trava.

**Debuff com resistência (17/12):** buff que pega inimigo pode pedir teste de resistência (campo "O inimigo resiste?").
Quem passa escapa do valor e da condição; aliado nunca rola. Ajuste 10: Perdição (CAR), Causar Medo (SAB), Cegueira
(CON), Desafio (SAB) e Uivo Aterrorizante (SAB) passam a pedir e ganham 1 turno, só se ainda estiverem como vieram.
Decisão (17/12): **soluções práticas antes de mecânica nova.** Ação extra da Velocidade e Toque Vampírico que
se repete ficam em discussão; o motor de skills não cresce sem necessidade clara.
Achados nas skills padrão (para decidir): Toque Vampírico (47% do comum), Velocidade (25%; no 5e a Haste dá uma ação a
mais), Causar Medo (49%) e os golpes de monstro Fúria Orc, Uivo Aterrorizante e Cuspe do Pântano saem fracos.

**Página do administrador (17/12):** tudo num lugar só, em `/admin` (link "Administração" no início, com o número
de contas esperando). No topo, um painel: contas (e quantas esperam), apoiadores, convidados, mesas, quem está jogando
agora, espaço do banco e das imagens, disco livre e o último backup (o script de backup grava a hora em
`data/ultimo-backup`; passou de 36 h, o cartão fica vermelho). Embaixo, as contas com busca por nome ou e-mail, filtros
(esperando, apoiadores, convidados, suspensas), último acesso e as ações: aprovar, plano, senha provisória e
**suspender**. Suspensa, a pessoa cai na hora de todas as mesas (sessão e tempo real) e não entra até ser reativada;
nada é apagado. Quem erra a senha não descobre que a conta está suspensa. O administrador não pode ser suspenso.
Decidido: apagar conta pelo administrador ficou de fora por enquanto (suspender resolve sem perder nada).

**Código em fatias (16/12):** os arquivos grandes viraram um arquivo por assunto, sem mudar comportamento (mesmos
testes, mesmo CSS final). Em 17/12 saíram os dois últimos: o tabuleiro (`pixi/TabuleiroPixi.tsx`, de 1.043 para
~350 linhas, com câmera, Pixi, clima, ambiente, partículas e bonecos em arquivos próprios) e a mesa aberta (o
`MesaTela` saiu do `App.tsx` para `componentes/mesa/`, ~340 linhas, com topo, lateral, janelas, comandos, sons,
atalhos e vista/giro à parte). Conferido com fotos antes/depois: as telas paradas saíram idênticas, pixel a pixel.

**Testes automáticos no GitHub (17/12):** a cada push, o GitHub roda os testes do motor, o build da tela e os testes
de ponta a ponta (`tests/e2e/`: ~100 checagens pela API e o caminho principal pelo navegador) num PostgreSQL vazio.
Entraram testes que faltavam: desfazer, loja e backup da mesa. Eles acharam um furo: desfazer, baixar o backup ou a
biblioteca e os envios de imagem respondiam "só o mestre pode" a quem nem é da mesa, confirmando que ela existe.
Agora quem é de fora recebe "não encontrada" (404), como no resto.

- **Sons, por último**: dados e ambiente (chuva, taverna...) ainda são gerados na hora. Vai ser uma etapa própria,
  feita com capricho, com tempo para escolher e tratar os áudios.

**Próximo foco (09/12): o mestre.** O jogador já está bem servido (entra, ri, faz os combos e vai embora); quem
carrega a sessão é o mestre, que prepara a narrativa, os itens e os encontros. Ideias anotadas, ainda sem ordem:

*Baú do mestre (feito em 10/12: eventos, play para todos/heróis, teste secreto; card de item raro em 13/12)*
- Botão **Baú** ao lado de Preparar e Jogar, com um número de eventos ainda não revelados. Abre uma gaveta lateral
  por cima do jogo (não troca de modo), para o mestre usar no meio da conversa sem sair do tabuleiro.
- O mestre cria eventos antes da sessão: título (só ele vê), texto e imagem opcional. Cena ou segredo é o mesmo evento.
- Cada evento tem um **play**: o mestre escolhe para quem (todos ou um jogador) e o conteúdo aparece em destaque na
  tela deles, sem precisar falar nada. Vai para a crônica (dá para destacar no Diário); no baú fica "revelado para X".
- Não revelados no topo; os usados descem apagados. Sem ícone no mapa (decidido: o mestre não esquece o que preparou).
- Teste secreto escolhido na hora do play (feito): o sistema rola por herói, só o mestre vê os dados e só quem passa vê.
- Botões de escolha (feito): até 3 por evento, texto livre do mestre ("Pegar a chave", "Ignorar"...). O jogador clica,
  o mestre recebe "Joana (Bram): Pegar a chave" e dá o item na mão pela mochila (decidido: manual, mais simples).
- Sem prazo (decidido): a revelação fica aberta até o mestre clicar em "Fechar para todos"; várias podem ficar abertas.
  O "rever" na linha da crônica reabre (com os botões enquanto aberta). Fechada, ainda dá para reler.
- Card de item (feito em 13/12): o evento pode levar um item do catálogo, que aparece como card (borda na cor da
  raridade, efeito em linguagem de jogo, descrição como lore, a imagem do evento como arte). Um dos botões pode
  entregar: o primeiro que clicar leva para a mochila. Sem botão, o mestre entrega pela janela da revelação.

*Mapas dentro do mapa (feito em 10/12)*
- Um marcador da jornada pode levar a um lugar (outro mapa): reino → Argentis → taverna, sem limite de níveis.
- O mestre coordena (decidido): ao entrar ou voltar, a tela de todos vai junto. Caminho no topo ("Mapa do mundo › Argentis"),
  "⬑ Voltar" e os nomes do caminho para subir. Os jogadores só recebem o mapa onde o grupo está (nada de espiar os outros).
- Tabuleiro do lugar (feito): dentro de um lugar, o mestre escolhe um encontro (mapa + inimigos) ou um mapa salvo;
  "⚔️ Ir para o tabuleiro" carrega e leva todos para o Tabuleiro. Decidido: carrega sempre como foi preparado
  (voltar ao lugar = monstros descansados também); tirar um ou outro é manual. Bloqueado com combate ativo; Ctrl+Z desfaz.

*Cards de itens (só para momentos especiais, decidido em 10/12; feito no baú em 13/12)*
- Nada de card no combate, nem para todo item, nem imagem obrigatória: o card é para o item raro, com lore.
- Revelar item: o mestre mostra o card para todos ou para um jogador ("você encontrou..."), com raridade na cor
  da borda, efeito em linguagem de jogo, texto de sabor e arte opcional. Fazer junto com a narrativa (cenas, segredos).
- Talvez: itens com efeito oculto ("??? — identifique para descobrir").

*Ordem combinada em 13/12*
1. Assistência ao mestre: resumo da sessão, gerador rápido e checklist de preparação.
2. Porte do tabuleiro para o **PixiJS** (vista de cima e isométrica num renderizador só). Estudo de viabilidade feito
   em 13/12: viável, 5 a 7 sessões em etapas, atrás de uma opção para experimentar. Veja [docs/estudo-pixi.md](docs/estudo-pixi.md).
   Meta (13/12): chegar perto do Final Fantasy Tactics clássico: girar com fluidez, zoom, câmera livre e, depois, altura do terreno.
   - Etapa 1 (13/12, em teste em Ajustes → "Experimentar o tabuleiro novo"): câmera com zoom na roda do mouse, arrastar o
     mapa, botões + − e enquadrar, giro suave nas duas vistas; bonecos, árvores, muros e saquinhos desenhados pelo Pixi.
     O chão continua o desenho de sempre posto pela câmera (vira blocos com altura no Pixi quando vier o terreno com altura).
   - Etapa 2 (13/12): animações dos bonecos no Pixi: bote com rastro, conjurar com brilho e faíscas, tremida e clarão
     vermelho com faíscas no golpe, brilho verde e brilhos subindo na cura, esquiva, a miniatura tombando com poeira,
     anel dourado pulsando na vez e o boneco deslizando entre casas. Respeita quem desligou animações no sistema.
   - Ambiente (13/12): texturas desenhadas para os 6 fundos prontos (grama, floresta, areia, neve, lajes, tábuas),
     grade só aparece ao agir (mover, atacar, mirar, pintar), árvores e arbustos balançando, sombra macia dos bonecos,
     brilho na água e no gelo, labaredas e brasas no fogo, bolhas no veneno e o que vive no ar de cada fundo
     (folhas no campo, vagalumes na floresta, poeira na masmorra e na taverna, areia no deserto).
   - Névoa de guerra nova (14/12): os heróis enxergam juntos, alcance pela densidade (fraca 8, média 6, forte 4 casas), com
     paredes/árvores/barreiras tapando. Saiu da vista de todos, a névoa volta (sem memória do explorado; decisão do dono).
     O servidor só manda ao jogador os NPCs que algum herói
     vê agora. O pincel de revelar/esconder do mestre continua para casos especiais.
   - Clima no tabuleiro novo (14/12): noite escura com luz quente em volta dos heróis e do fogo no chão (tremendo como
     tocha), entardecer dourado-rosado, chuva com vento, respingos no chão e relâmpagos, neblina em bancos deitados no
     chão que andam devagar, neve em três profundidades com o chão mais branco. O tabuleiro antigo segue com o CSS.
   - Imagem de item (14/12): armas, armaduras, escudos, itens mágicos e consumíveis podem ter imagem (opcional), com o
     fundo tirado e recortada num quadrado; aparece no editor, na mochila, na criação de personagem e no card do Baú.
   - Prompts para IA num lugar só (14/12): ⚙ Ajustes → ✨ Prompts para IA (personagem, item, mapa da jornada, fundo).
     O convite com prompt foi para lá; a janela de imagem do personagem e o editor de item só têm um atalho.
   - Maestria de armas (14/12, SRD 5.2.1): derrubar, empurrar, atrasar, enfraquecer, atormentar, raspão, trespassar e
     corte duplo. Quem empunha a arma usa; chave na mesa (ligada por padrão). As armas existentes ganharam a do SRD pelo
     nome (ajuste 3). Condições novas: derrubado e atrasado. A dica do mouse mostra a maestria junto da chance.
   - Acabamento (14/12): marcas da luta no chão (chamuscado, gelo, raio, veneno, sombra, sangue de quem cai, pegadas na
     neve, na areia e na lama), que somem no fim do combate e giram com o mapa; tranco curto na tela no crítico e na
     explosão que pega 5+ casas (desliga em ⚙ Ajustes); trilha pontilhada andando até a casa do mouse no modo mover.
   - Condições no corpo (14/12): envenenado (bolhas verdes e brilho), queimando (chamas subindo), sangrando (gotas),
     regenerando (faíscas verdes), congelado (azulado com cristais), lento/atrasado (acinzentado), atordoado (estrelas
     girando na cabeça) e derrubado (deitado de lado). Os emojis continuam em cima da cabeça.
   - Visual próprio das skills (14/12): no editor, "Efeito visual" com cor própria (pinta o efeito do elemento: fogo +
     preto = fogo negro) e "o que voa" (do elemento, bola, flecha, raio ou nada), com prévia ▶ Ver. Som continua o do
     elemento.
   - Decidido em 14/12: luz e sombra com paredes fazendo sombra ficou de fora (exagero para o projeto). Próximos:
     condições no corpo (bolhas, chamas, gelo, estrelinhas), mantendo os emojis em cima da cabeça; depois magias com
     efeito por tipo e customizável no editor de skill (o projeto é sandbox); altura do terreno mais para frente.
   - Chance de acerto ao mirar (13/12): % na dica do mouse para arma e magias de dano, com vantagem/desvantagem.
   - Etapa 3 (14/12): feita. O tabuleiro em Pixi virou o único; o antigo (divs + CSS) e a opção de teste saíram.
     Antes era: comparar, virar o padrão e apagar o antigo. Depois: altura do terreno (precisa decidir as regras: subir custa
     movimento? altura dá vantagem?).
     **17/12: adiado.** O dono do projeto vai jogar Final Fantasy Tactics para sentir se a diversão compensa o custo (~2 a 3 sessões,
     quase tudo no desenho). Proposta na mesa: altura 0 a 3 pintada pelo mestre; subir 1 nível custa +1 casa, descer é
     grátis; diferença de 2+ é penhasco (não passa); de cima, +2 para acertar quem está abaixo; corpo a corpo só até 1
     nível de diferença; empurrado de penhasco leva 1d6 por nível. Visão, áreas e voo não mudam na 1ª versão.
3. Construtor de skills com o mini tabuleiro de teste, já em Pixi.
4. Sons por último, com uma ferramentinha para recortar áudio de fontes abertas (sem direitos autorais) e trazer para o jogo.
- Para mais adiante: regras do SRD 5.2.1.

*Narrativa*
- Cenas preparadas: texto de abertura escrito antes e solto com um clique, para todos, com fundo e som.
- Ganchos e segredos: notas presas a lugares, NPCs e itens, reveladas quando o mestre quiser e levadas ao Diário.
- Resumo da sessão (a crônica virando "da última vez em..."): descartado pelo dono em 15/12.
- Construtor de skill, primeira leva (15/12): rolagem com vantagem/desvantagem, ícone da skill, bloco "Depois do golpe"
  arrumado; 9 condições novas (invisível, cego, silenciado, preso, abençoado, amaldiçoado, provocado, amedrontado,
  acelerado) com regra e visual; cura com escudo/limpar/reviver; dano com roubo de vida, empurrar/puxar e vários
  projéteis (espalhados ou não); formas novas (dardo, feixe, cai do céu, onda) e golpe de arma por tipo (corte em arco,
  estocada, pancada). Fica para depois: concentração e reações (Escudo, Contramágica) e o efeito encadeado.
- Skills de exemplo repaginadas (15/12, ajuste 5): as clássicas ganharam as peças novas e entraram 20 novas (controle,
  proteção, roubo de vida, projéteis...). Mesa velha ganha as que faltam sem perder o que o mestre mexeu.
- Loja (15/12): aba ao lado de Tabuleiro e Jornada, o mestre arrasta do catálogo, põe preço/estoque e abre; jogador
  compra com o ouro do herói (item na mochila, skill aprendida). Simples de propósito: sem vender de volta, sem
  vendedores diferentes por lugar. Se fizer falta, dá para acrescentar depois.

*Construtor de skills*
- Página própria para o construtor, com um **mini tabuleiro de teste** ao lado: um mapa genérico com um conjurador e
  alguns alvos (aliado, inimigos, um grande), mostrando ao vivo o alcance, a área desenhada, quem seria atingido e a
  superfície que fica. Dá para "lançar" de mentira e ver a crônica, sem mexer na mesa de verdade.

*Co-mestre*
- Desde as contas (15/12), a mesa tem um mestre só: o dono. Co-mestre fica para depois, convidado pela conta e com
  opção de retirar (o "link do mestre" que fazia esse papel saiu).

*Assistência ao mestre (começou em 14/12; ordem: caderno, gerador de NPC, checklist, painel da sessão)*
- Caderno (feito em 14/12): "Minhas anotações" virou tópicos com notas dentro, só dois níveis (decidido: pasta dentro
  de pasta não precisa). Busca, até 3 notas fixadas (vão para o painel da sessão), mover entre tópicos, salva sozinho.
  O texto antigo virou a nota "Anotações gerais" no tópico "Geral" (ajuste 4). Ficha de NPC e lugar fica no wiki,
  não nas notas (decidido: um lugar só para cada coisa).
- Lados do combate (feito em 14/12, pedido do dono): Heróis e Inimigos de sempre mais até 6 lados criados pelo
  mestre. Mesmo lado = aliados, lados diferentes brigam (cada um por si; decidido: sem alianças entre lados, quem
  luta junto fica no mesmo lado). NPC no lado Heróis luta com o grupo, enxerga na névoa e não dá XP. Fim: só o lado
  dos Heróis de pé (vitória) ou ele caído inteiro (derrota). Anel na cor do lado só quando a mesa usa lados.
  Lado é do combate, não é a facção do wiki.
- Gerador de NPC (feito em 15/12): tabelas nossas por povo e gênero (nome, ocupação, aparência, jeito, o que quer,
  segredo, gancho), rola tudo ou uma linha só e salva no wiki já escondido (o que quer/segredo/gancho vão para o
  segredo do verbete). Fica no wiki (🎲 NPC) e no painel da sessão.
- Checklist de preparação (feito em 15/12): heróis sem skill, sem jogador ou caídos, propostas de skill esperando,
  encontros vazios ou sem saque, tabuleiro sem fundo, lugar da jornada sem tabuleiro, baú vazio, item revelado que
  ninguém pegou, nenhuma nota fixada, sessão sem data. "Falta" (trava) vem antes de "dica"; cada um tem "Ir".
- Painel da sessão (feito em 15/12): aba 📋 Sessão, a primeira nos dois modos, com checklist, notas fixadas, onde
  o grupo está (e o tabuleiro preparado para o lugar), lutas prontas para carregar, o que espera no baú e NPC rápido.
- Encontro com um clique: monstros posicionados, terreno e saque já ligados ao encontro.
- Gerador rápido: nome de NPC, taverna, gancho ou saque aleatório para quando o grupo foge do roteiro.

**Contas e espaço por conta (decidido em 15/12, substitui o "abrir para o público" de 09/12)**
Objetivo: deixar a base pronta para o jogo rodar aberto na internet e, se crescer, cobrar por espaço, sem refazer depois.
O jogo roda no servidor próprio (Docker); tudo pensado para mudar de máquina sem dor se crescer.

- **Etapa 1: contas** (4 a 6 sessões). *Código feito em 15/12 (ramo `contas`), em teste antes de ir ao ar:*
  cadastro/entrar/sair, cookie, PostgreSQL com migrations, mesas no banco, convite com código, "Minhas mesas",
  sair da mesa, apagar mesa, Minha conta (nome, senha, apagar conta), administração (senha provisória),
  privacidade. Saiu o "link do mestre" e o modo visitante (só assistir): quem não está na mesa não vê nada.
  Decidido em 15/12: **jogador entra só com o nome** (convidado, sem senha, preso ao navegador) e salva o lugar com
  e-mail e senha quando quiser; ser mestre exige conta salva. O mestre **tira alguém da mesa** (Preparar → Mesa).
  Para depois: apagar convidados parados há muito tempo (LGPD, minimizar dados).
  **No ar desde 15/12** (com o backup do banco por pg_dump).
  **Teste de carga (15/12)**, no próprio servidor (2 núcleos de 1,1 GHz, 3,6 GB), com a aventura de apresentação, 1
  mestre e 4 jogadores por mesa, todos no tempo real, e uma ação a cada ~2 s por mesa (bem mais rápido que um jogo de
  verdade). Tempo até as 5 telas receberem a ação: 40 mesas (200 pessoas), 65 ms na metade das vezes e 144 ms em 95%,
  com o servidor usando ~40% de um núcleo e 320 MB; 60 mesas, 82/300 ms; 80 mesas (400 pessoas), 260/600 ms, com a
  máquina no limite (o gerador de carga rodou nela também, então o número real é um pouco melhor). Nenhuma ação
  perdida. Cada atualização tem ~76 KB sem compressão (12 KB comprimida): se um dia a internet de casa apertar,
  comprimir ou mandar só o que mudou é o primeiro ganho.
  - Conta com e-mail e senha. Login pelo cookie de sessão do ASP.NET (httpOnly, Secure, SameSite), **sem JWT**:
    é um site e um servidor só, e o SignalR usa o mesmo cookie. Senha com o hash do ASP.NET Identity e espera
    crescente depois de erros seguidos.
  - **PostgreSQL** com EF Core e migrations, num container ao lado do jogo. Contas, convites e mesas no banco;
    o conteúdo da mesa continua um documento (jsonb), do jeito que o motor já trabalha. Imagens continuam em
    arquivo no disco, contadas por conta.
  - A mesa pertence a uma conta: quem cria é o mestre. Some o "link do mestre".
  - Convite: o mestre gera um link; o amigo cria uma conta grátis (sem cota) e entra. Jogador sem conta não joga.
  - "Esqueci a senha" por e-mail fica para depois; no começo, uma tela de administrador reseta a senha.
  - As mesas e imagens que já existem passam para a conta do dono do servidor.
  - LGPD: página de privacidade e apagar a própria conta.
  - Ao terminar: teste de carga para saber quantas mesas jogam ao mesmo tempo no servidor.
- **Etapa 2: espaço por conta: feita em 15/12, no teste (porta de teste), esperando aprovação.** Decidido em 15/12:
  **três planos, 60 MB (grátis), 250 MB e 512 MB**, marcados à mão pelo administrador (coluna "Plano" na tela de
  administração), respeitando o limite do disco do servidor. Feito: compressão no navegador, recusa do envio que não
  cabe (o jogo segue), mesa nova bloqueada só com o espaço cheio, "Seu espaço" em Minha conta com o tamanho de cada
  mesa e "Limpar imagens sem uso" (imagem que nenhuma mesa nem o Ctrl+Z usa, com mais de 10 minutos), aviso no
  início a partir de 80%.
  - Conta só o espaço do mestre (dono das mesas): imagens enviadas e as mesas. Jogadores não gastam nada.
  - **Compressão das imagens no navegador antes de enviar** (até 2048 px, WebP): obrigatória com 60 MB, e deixa a
    mesa mais leve para carregar. Medido em 15/12: mapa ~900 KB (até 2,3 MB), bonequinho ~70 KB, a mesa em si ~200 KB.
  - Barra "usado X de Y" a partir de 80%, com o convite para apoiar. Cheio, o jogo nunca para: só bloqueia imagem
    nova, nada é apagado. Mostrar o que ocupa mais, para dar para limpar.
  - O limite é um número na conta: o plano maior só troca o número. Diminuir depois é ruim (quem usa se sente
    roubado); subir é fácil.
- **Etapa 3: pagamento**, só se o jogo pegar. Ideia: plano Apoiador com mais espaço (é venda, não doação: nota e
  imposto; ver com contador). Não limitar jogadores por mesa (Foundry e Owlbear não limitam).
- **Versão para Windows: parada** (15/12). Foi um teste; não ganha login nem modo local.

**Ideias que ficaram de fora (decidido em 08/12)**
- Modo "dados na mesa" (digitar o resultado do dado físico): descartado em 13/12, não dá para confiar no número digitado.
- Jogador sugerir skills para o mestre aprovar: descartado em 12/12; o editor de skills do mestre já resolve.
- Medidor de dificuldade do encontro: a mesa é entre amigos e o mestre conversa direto com o grupo.
- Extras do construtor de skill (padrões prontos, centro cheio e bordas metade...): o desenho da hitbox já resolve.
- Preparar em lista e detalhe: o que existe já funciona.
- Ajuste exato de vida na ficha: o botão Reviver basta; ninguém precisa mexer na vida dos monstros na mão.

## Feedback de testadores

*Testador 1 (10/12/2026): joga e mestra RPG de mesa há mais de 10 anos.*
- Achou estranho o "meio-termo": baseado no 5e, mas sem classes e sem todas as mecânicas. Para quem já conhece,
  faria sentido ser 5e completo; para quem está começando, uma versão leve faz sentido.
- Reconheceu que condições, superfícies e saque são bem *Baldur's Gate 3*, mais que o D&D de mesa.
- Prefere combate "de tabuleiro", sem tudo automático: automação demais tira parte da graça para ele.
- Prefere as regras do SRD 5.2.1 (D&D 2024) às do 5.1.

O que mudou por causa disso:
- **Posicionamento (decidido):** é um *jogo* de RPG tático de mesa, sandbox e customizável, com regras próprias
  inspiradas no 5e; não um gerenciador de mesa genérico nem "D&D". README, Guia, REGRAS e textos do app ajustados.
- Público-alvo: quem está começando e quem curte RPG tático de computador. Mestre veterano que quer 5e completo
  não é o alvo (Foundry e Roll20 já atendem bem).
- Maestria de armas do SRD 5.2.1: feita em 14/12. Modo "dados na mesa": descartado em 13/12.

## Decisões

**Sistema de regras**
- Todas as mesas jogam no D&D.
- **O Legado saiu do jogo (08/12)**: primeiro foi descontinuado, depois o código foi apagado (pontos de ação, armadura
  fixa, aparo, alerta, recarga, atributos antigos). Mesa ou backup antigo que ainda esteja nele passa sozinho para o D&D
  quando o servidor carrega. Uma cópia completa do Legado está no projeto original.
- A mecânica do D&D é inspirada no SRD 5.1 (CC-BY 4.0, com o crédito no README).
- **Skills de exemplo (mudou em 08/12)**: antes a mesa D&D começava sem magias. Agora vem um pacote de exemplo com
  magias clássicas (nomes e números do SRD, adaptados ao tabuleiro, descrições nossas), golpes de guerreiro e golpes
  de monstro. É ponto de partida: o grupo edita, apaga e cria as próprias. Mesas antigas trazem pelo botão
  "Trazer as skills de exemplo" em Preparar → Skills.
- Nenhuma skill do Legado vai para o D&D.

**Classes (decidido em 08/12)**
- A essência do projeto é o grupo criar as próprias skills junto com o mestre. Por isso **não há classes
  obrigatórias**, subclasses nem árvores de habilidades: ninguém escolhe uma classe para descobrir o que pode usar.
- **Personagem**, **skill**, **equipamento** e **progressão** são coisas separadas. A skill é independente
  e pode ser dada a qualquer personagem.
- A **progressão** fica na ficha: tipo de conjurador (os espaços seguem o nível) e ataque extra. Ela diz como o
  personagem cresce, não quais skills ele tem.
- **Arquétipos** são modelos opcionais (Combatente, Conjurador, Especialista, Híbrido) que o mestre duplica, muda
  ou ignora. Aplicar preenche a ficha uma vez; o personagem não fica preso.
- **Skills novas vêm pela história**: livros, treino, recompensa, criação junto. Ao subir de nível, o mestre recebe uma
  nota só para ele. Os jogadores também podem **propor** skills, que o mestre aprova, ajusta ou recusa.
- Multiclasse não se aplica (não há classes).

**Escolhas pequenas que eu assumi (dá para mudar)**
- Proficiência pelo nível (+2 a +6), sem classes por enquanto: todo mundo é proficiente com as próprias armas.
- A diagonal é alternada (1, 2, 1...).
- Iniciativa: 1d20 + DES.
- Vantagem quando o alvo está atordoado ou congelado; desvantagem ao atirar com inimigo colado.
  O mestre também pode dar uma ou outra para a próxima rolagem.
- Mapa do D&D: 24×16 na mesa nova, mínimo 18×12 (cada um anda 6 casas, 12 com a Disparada).

**Som e imagem**
- Sons gravados só de licença livre (CC0), com os créditos em `web/public/sons/CREDITOS.txt`.
- Nada de quadros de animação: o boneco ganha movimentos simples e, se o jogador quiser, 3 poses numa imagem só
  (parado, golpe, conjurando), que o navegador separa e alinha.
- Girar o mapa muda só a tela de cada um e continua assim: cada jogador pode ver o mapa de um lado, sem problema
  para a história. O servidor não sabe da rotação.
- Superfícies seguem o D&D: valem enquanto durarem e pegam quem está, quem passa e quem começa o turno nelas.
  A lama é terreno difícil sem condição própria (dobro de custo + lento ficaria forte demais); a condição vem da skill.
- Pose "caído" vem da mesma imagem das outras poses (4 figuras numa imagem só); sem ela, o boneco tomba de lado.

**Repositório**
- O código do convite só vai para o mestre; senhas e segredos nunca entram no git (ficam no `.env`).
- A pasta `data/` (mesas, imagens enviadas, log de erros) fica fora do git.

## Feito

**Mesa e telas**
- Preparar × Jogar para o mestre, com menu vertical no Preparar e a gaveta "Ferramentas" no Jogar.
- Paleta de comandos (Ctrl+K ou `/`).
- Mapas salvos: guardar o cenário com nome, abrir, atualizar, renomear e apagar (até 40).
- Girar o mapa de 90 em 90 graus nas duas vistas (⟲ ⟳ ou Q / E), com o tabuleiro virando animado e uma rosa dos
  ventos mostrando onde era o topo.

**Crônica, animação e som**
- Crônica limpa: uma linha por ação, detalhe ao clicar, selos (crítico, por um fio, explosão, saque),
  separadores de rodada e de vez, filtros Tudo · Ações · Conversa · Destaques, e ela sempre desce quando chega
  coisa nova.
- Poses e movimentos: bote no ataque, brilho ao conjurar, tremida e número de dano em quem apanha, desvio de quem é errado,
  e o modo "3 poses" na janela do bonequinho.
- Efeitos por elemento (fogo, gelo, raio, veneno, luz, sombra, corte, impacto, flecha, buff, teleporte), com
  projétil e área se espalhando. Esperam os dados pararem e respeitam "reduzir animações".
- Quem leva o golpe só cai (vida, cinza, saquinho, som, fim de combate) quando a animação chega nele.
- 75 sons gravados CC0, com variações sorteadas, passos conforme o chão e volumes separados de efeitos e ambiente.

**Sistema D&D**
- Ficha com 6 atributos, proficiência, CA, CD, testes de resistência e espaços de magia.
- Turno com ação, ação bônus, movimento e reação; Disparada; ataque de oportunidade automático.
- Ataque contra a CA, crítico, vantagem e desvantagem; magias por ataque ou por resistência (metade se passar).
- Testes contra a morte, descanso curto e longo.
- Itens no jeito do D&D: duas mãos (escudo ou segunda arma leve), armadura leve, média e pesada, propriedades de
  arma, itens mágicos com raridade e sintonização (máx. 3), consumíveis com resistência, pergaminhos, e a ajuda
  de criação para armas, armaduras, itens mágicos e consumíveis.
- Subir de nível aumenta a vida sozinho; 2 pontos de atributo nos níveis 4, 8, 12, 16 e 19, distribuídos na ficha.
- Espaços de magia na barra de ações, alvo "só em si mesmo" para autobuff e aviso quando um buff é criado como truque.
- Teste de atributo no D&D: 1d20 + modificador contra a CD.
- Usos por descanso (1 a 10, voltam no descanso curto ou no longo) para golpes de guerreiro.
- Sorte suave, opção do mestre: dado de dano e de cura nunca rola menos que a metade (só heróis ou todos).
- Atacar herói caído: vantagem, crítico de perto, falhas no teste contra a morte; áreas também pegam.
- Ajuda na ficha: avisos para herói e monstro, matriz padrão, vida sugerida e espaços de magia por tipo de conjurador.

**Mais animação e crônica**
- Pose "caído" no prompt (4 poses numa imagem) e boneco que tomba de lado quando não tem a pose.
- Esquiva com pulinho para o lado quando o ataque erra.
- Filtro "Só os meus" na crônica ("Só os NPCs" para o mestre).

**Progressão sem classes (08/12)**
- Ficha com tipo de conjurador (espaços de magia automáticos pelo nível) e ataque extra (nível 5, 11, 20), com vários
  ataques na mesma ação.
- Arquétipos opcionais por mesa, com os 4 prontos, e "Começar por um arquétipo" no Editar.
- Nota só para o mestre quando um herói sobe de nível.
- Jogadores propõem skills pela ficha; o mestre aprova, ajusta ou recusa em Preparar → Skills.

**Guia para quem chega (08/12)**
- Botão "📖 Guia" no topo da mesa, na tela inicial e na paleta de comandos, com seis partes: começar (com glossário),
  jogador (entrar, bonequinho, ficha, skills), jogador no combate, mestre preparando, mestre conduzindo e dúvidas/atalhos.
- Na primeira visita de cada navegador, um aviso convida a abrir o guia. Ele abre na parte do papel de quem está vendo.

**Skills e monstros de exemplo (08/12)**
- 25 skills de D&D na mesa nova: magias de conjurador (Raio de Fogo, Raio de Gelo, Mísseis Mágicos, Onda Trovejante,
  Passo Nebuloso, Bola de Fogo, Relâmpago, Chama Sagrada, Curar Ferimentos, Palavra Curativa), golpes com usos por
  descanso (Golpe Poderoso, Retomar o Fôlego, Grito de Guerra, Tiro Certeiro, Chuva de Flechas, Chamar o Lobo) e
  golpes de monstro (Fuga Ágil, Pedrada Atordoante, Cuspe do Pântano, Nuvem Venenosa, Investida Brutal, Fúria Orc,
  Mordida que Derruba, Teia, Picada Venenosa).
- Cada herói e monstro de exemplo já vem com as suas; a Lyra ganha um Grimório (Passo Nebuloso) e um Pergaminho de Bola de Fogo.
- Bestiário com Esqueleto, Aranha Gigante e Chefe Goblin.
- Golpes que somam o atributo agora usam esse atributo também no acerto e na CD (antes usavam o de magia).
- A ajuda de equilíbrio conta o atributo dos golpes e o valor das condições (atordoar, deixar lento, envenenar).

**Criaturas grandes (08/12)**
- Campo Tamanho no Editar (Médio 1×1, Grande 2×2, Enorme 3×3, Imenso 4×4), com a grade pintada.
- O corpo ocupa todas as casas: caminho só onde cabe, alcance e oportunidade contados do corpo, áreas atingem uma vez,
  posicionar/teleportar/invocar respeitam o tamanho, e o mapa girado continua certo.
- No bestiário: Aranha Gigante agora é Grande e entrou o Ogro (Grande, chefe para grupo de nível 1 a 3).
- Formato livre (cobra 1×4, corpo em L) ficou de fora de propósito: complica giro, caminho e desenho.
- Alcances na escala do tabuleiro (1 toque, 6 perto, 8 médio, 10 longe, 12 muito longe): exemplos encurtados (Raio de Fogo
  10, Raio de Gelo 6, Bola de Fogo 12 com raio 3, arco curto 12) e aviso de alcance na ajuda de equilíbrio.
- Busca nas listas do Preparar (personagens, skills, itens, consumíveis, bestiário, arquétipos): filtra enquanto digita,
  sem ligar para acento, e procura também na descrição, no que a skill faz e em quem tem a skill.
- Seção Encontros no Preparar e no Jogar (os mesmos encontros do Bestiário), para carregar uma luta pronta de qualquer lugar.
- Reviver na lista de personagens: no lugar do antigo "Vida", traz de volta com a vida cheia (sem condições e sem testes
  contra a morte); para quem está ferido, o botão vira "Vida cheia".
- Legado descontinuado e depois apagado do código: mesas antigas passam sozinhas para o D&D ao carregar.
- Versão para Windows: zip com um .exe só (o .NET vai dentro), que abre o navegador e mostra o endereço para os amigos;
  o GitHub Actions monta e publica a cada tag v*. (Parada em 15/12: o jogo agora roda só no servidor.)
- Superfícies como no D&D: pegam quem atravessa, e a nova **Lama** é terreno difícil (cada casa custa o dobro).
- XP por monstro derrubado passou a seguir o nível dele (10 + 15 × nível).

