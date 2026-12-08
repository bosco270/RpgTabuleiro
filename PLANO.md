# Plano: próximas mudanças

Ideias combinadas para a próxima rodada de trabalho, com a proposta de como fazer cada uma.
A ordem sugerida está no fim.

## Feito

- **Preparar × Jogar** (itens 1 e 2, primeira versão): seletor no topo para o mestre. Preparar tem menu
  vertical (Personagens, Bestiário, Skills, Itens, Mapa, Mesa) e esconde crônica, barra de ações e
  iniciativa; Jogar tem a gaveta "Ferramentas" só com Combate, Ao vivo e Personagens. Se o combate
  começar durante o Preparar, a tela vai sozinha para Jogar.
- **Paleta de comandos** (item 3): Ctrl+K ou `/`. Mostra o que cada um pode fazer (ações da vez, skills,
  fichas, seções do mestre, iniciar/encerrar combate, desfazer, tela, som...).
- **Hitbox desenhada** nas skills (item 6).

- **Poses e movimentos** (item 8): bote no ataque, brilho ao conjurar, tremida e número de dano/cura em quem
  apanha, faísca no aparo. Janela do bonequinho com o modo "3 poses" (prompt, separação pelos vãos verdes,
  mesma escala e pés alinhados, trocar a ordem ou tirar uma pose). O servidor manda um roteiro da animação
  (`Animacao`) junto com cada ação na crônica.
- **Efeitos das skills** (item 9): desenho em CSS por elemento (fogo, gelo, raio, veneno, luz/cura, sombra,
  corte, impacto, flecha, buff, teleporte), projétil para alvo longe, área se espalhando a partir do centro.
  Espera os dados pararem e respeita "reduzir animações".
- **Crônica limpa** (item 4): uma linha por ação com dano/cura colorido, detalhe ao clicar, selos (crítico,
  aparo perfeito, por um fio, explosão, saque), linha vermelha de queda, passos juntados, separadores de
  rodada e de vez, "Passaram a vez", filtros Tudo · Ações · Conversa · Destaques. Feito só na tela
  (`web/src/jogo/cronica.ts`); o `Narrador.cs` continua igual.
- **Som gravado** (item 7): 75 arquivos CC0 em `web/public/sons/` (lista em `sons.json`, créditos em
  `CREDITOS.txt`), 1 a 4 variações por evento sorteadas com tom e volume levemente diferentes, passos no
  ritmo da caminhada com som do chão (terra, pedra, água, mato, gelo), o golpe e o impacto tocam junto com
  a animação. Volumes separados de efeitos e ambiente (em Ajustes). Sem arquivo, toca o sintetizado.

- **Golpe antes da queda:** quem leva o golpe só cai (vida, cinza, saquinho, som de "caiu", fim de combate)
  quando a animação chega nele.
- **Crônica sempre desce** quando chega coisa nova.
- **Girar o mapa** (item 5): botões ⟲ ⟳ no canto do tabuleiro e teclas Q / E, nas duas vistas. Só a tela de
  cada um gira (`web/src/jogo/girar.ts`); o servidor não muda.
- **Mapas salvos:** no painel Mapa, guardar o cenário de agora com nome, abrir, atualizar, renomear e apagar
  (até 40). Guarda tamanho, fundo, clima, névoa e objetos; saques, casas reveladas e fogo que ia apagar ficam de fora.
  Abrir só fora do combate; quem fica fora do mapa novo ou em cima de algo sai do tabuleiro.

**Ainda falta nos itens 4, 7 e 8:** pulinho na esquiva e tombo ao cair; filtro "Só os meus" na crônica;
dados e ambiente (chuva, taverna...) ainda são sintetizados: não achei gravações CC0 deles nas fontes que
deu para baixar daqui (Kenney e OpenGameArt estavam bloqueados). Dá para trocar depois só pondo os
arquivos em `web/public/sons/` e listando em `sons.json`.

**Ainda falta nos itens 1–3:** separar as listas do Preparar em mestre-detalhe (lista à esquerda,
formulário à direita), padronizar os formulários e criar "Nova skill"/"Novo personagem" direto pela paleta.

## 1. Separar o modo Preparação do modo Jogo

**Problema:** o mestre vê tudo ao mesmo tempo (criar skill, editar ficha, pincel de mapa, combate,
diário...). O jogador também recebe informação demais na tela.

**Proposta:**
- Um seletor no topo, só para o mestre: **Preparar** | **Jogar**.
- **Preparar** (fora da sessão): tela cheia de gestão, sem tabuleiro grande.
  Seções em uma barra lateral: Personagens · Bestiário · Skills · Itens · Mapas e encontros · Mundo (wiki, jornada) · Mesa (convites, backup).
  Cada seção é uma lista à esquerda + o formulário à direita (padrão mestre-detalhe).
- **Jogar** (durante a sessão): o tabuleiro ocupa a tela. O mestre tem só o que usa em jogo:
  iniciativa, NPC da vez, aplicar condição, dar dano/cura rápido, revelar, pedir teste, desfazer.
  Ferramentas de mapa (pincel, névoa) num painel recolhível.
- O jogador só vê o modo Jogo: tabuleiro, barra da vez, ficha (F) e a crônica.

## 2. Repensar os painéis

- Uma **barra lateral única**, recolhível, com abas por ícone + nome (Crônica · Diário · Wiki · Mesa).
  Recolhida, o tabuleiro ganha a largura toda.
- Agrupar por frequência de uso: o que se usa toda rodada fica visível; o resto vai para a paleta (item 3)
  ou para o modo Preparar.
- Padronizar formulários: rótulo em cima, ajuda curta embaixo, um botão principal por formulário,
  "Cancelar" sempre à esquerda dele.
- Revisar espaçamentos, tamanhos de fonte e contraste nos dois temas.

## 3. Paleta de comandos

- **Ctrl+K** (ou `/`) abre uma caixa de busca no meio da tela.
- Digita-se o que quer fazer: "iniciar combate", "dar xp lyra", "revelar mapa", "nova skill",
  "goblin" (acha o personagem e centraliza), "tema", "vista precisão"...
- Cada comando vira uma entrada com: nome, atalho de teclado (se tiver), quem pode usar (mestre/jogador).
- Comandos que precisam de um alvo pedem o alvo na própria paleta (lista filtrável).
- Os atalhos atuais (M, A, 1–9, L, F, P, V, Ctrl+Z) aparecem nela, para serem descobertos.

## 4. Crônica de combate nova (mais limpa e mais inteligente)

**Problema:** cada ação gera um bloco grande com molduras, linhas de dados e estado; a leitura cansa.

**Proposta:**
- **Uma linha por ação**, legível de relance:
  `⚔️ Bram → Goblin Batedor · 10 de dano (18/28)`
  `✨ Lyra · Bola de Fogo → 3 alvos · 24 de dano`
  `👣 Kael andou 4 casas` (movimentos podem até ficar escondidos por padrão)
- **Clicar na linha abre o detalhe**: dados rolados, piso, atributos, armadura, aparo, buffs
  (o texto completo de hoje vira esse detalhe).
- Separadores por **rodada** e por **turno** ("Rodada 3 · vez de Bram"), com o retrato pequeno.
- Filtros rápidos: Tudo · Combate · Falas · Só os meus.
- Narração do mestre e falas de NPC com visual próprio (balão), separadas do combate.
- O `Narrador.cs` passa a gerar dois textos por entrada: o resumo (uma linha) e o detalhe.
- **Informação inteligente, não informação a mais:** destacar só o que muda o jogo: crítico, aparo perfeito,
  alguém caiu, alguém ficou com pouca vida, explosão de superfície, saque. Skills em área viram uma linha só
  ("3 alvos · 24 de dano"); movimentos seguidos do mesmo personagem se juntam; fim de turno some quando não
  aconteceu nada.
- Números em destaque e com cor (dano, cura); nomes com a cor do jogador.

## 5. Girar o mapa

- Na vista Normal (inclinada): botões **⟲ ⟳** (e teclas Q / E) giram o tabuleiro em passos de 90°.
- Só a tela gira: as coordenadas do jogo não mudam, então nada muda no servidor.
- O que precisa ajustar: a projeção (tela ↔ casa), a ordem de desenho (quem fica na frente de quem),
  as setas de movimento e a cerca/muro (que se ligam aos vizinhos).
- Cada pessoa gira a própria tela; opcionalmente o mestre pode "travar" a mesma rotação para todos.

## 6. Construtor de skill mais genérico

**Feito:** formato **Desenhar** com hitbox personalizada (pintar as casas em volta de quem usa;
o desenho gira para o lado da mira). Ver REGRAS.md.

**Próximos passos possíveis:**
- Hitbox **centrada no alvo** (desenho em volta da casa escolhida, como uma explosão com formato livre).
- **Padrões prontos** no editor (cruz, xadrez, anel, T) e copiar o formato de outra skill.
- Casas com **efeitos diferentes** dentro da mesma hitbox (ex.: centro dá dano cheio, bordas metade).
- Girar em **8 direções** (hoje são 4) para desenhos que fazem sentido na diagonal.

## 7. Som novo, com arquivos gravados

**Decisão:** trocar os sons sintetizados por **áudios gravados de licença livre (CC0)**.
- Fontes boas: Kenney (packs "RPG Audio", "Impact Sounds", "Interface Sounds"), OpenGameArt (filtrar CC0),
  Sonniss GDC Bundle (uso livre em jogos).
- Pasta `web/public/sons/` com `.ogg` curtos (e `.mp3` de reserva), cada evento com 2–4 variações
  sorteadas para não cansar (ex.: `corte-1.ogg`, `corte-2.ogg`).
- Eventos: dados (chacoalhar e quicar), corte, impacto, flecha, magia por elemento (fogo, gelo, raio,
  veneno, sombra, luz), cura, passos (por terreno: grama, pedra, água), aparo, morte, vitória, derrota,
  sua vez, moeda, página, ambiente em loop (chuva, vento, fogueira, taverna, floresta, masmorra).
- `som.ts` vira um tocador: carrega os arquivos sob demanda, varia um pouco o tom e o volume, e cai no
  som sintetizado de hoje se um arquivo faltar.
- Volume separado para efeitos e ambiente.

## 8. Poses e movimentos do boneco (no lugar de quadros de animação)

**Decisão:** nada de várias imagens por animação. O boneco ganha **movimentos simples** e, se o jogador quiser,
**3 poses** geradas pela IA.
- **Para todos, sem imagem extra:** bote na direção do alvo no ataque, brilho ao conjurar, tremor e número de dano
  em quem apanha, faísca no aparo, pulinho na esquiva/fuga, tombo ao cair.
- **Poses opcionais:** o prompt do boneco pede **numa imagem só** o mesmo personagem em 3 poses lado a lado
  (parado, golpe, conjurando), 256×320 cada (768×320 no total), fundo #00FF00, mesmo enquadramento.
  Numa geração só a IA mantém melhor o rosto, a roupa e as cores.
- O navegador separa as poses pelos espaços verdes, tira o fundo, alinha pelos pés e mostra a prévia
  (dá para trocar a ordem ou apagar uma pose errada).
- No jogo: ataque e skill física mostram a pose de golpe durante o bote; magia, cura e buff mostram a pose de
  conjurar com o brilho do elemento. Sem poses, fica só o movimento.

## 9. Efeitos das skills (genéricos)

- Feitos em CSS/SVG por cima do tabuleiro, sem engine.
- Um efeito por **elemento** (o mesmo campo "som" da skill): fogo, gelo, raio, veneno, sombra, luz/cura,
  corte, impacto, flecha.
- Três momentos: **conjurar** (brilho em quem usa), **viagem** (projétil do conjurador ao alvo, só para
  alcance > 1) e **impacto** (nas casas atingidas, respeitando o formato: alvo, explosão, linha, cone, desenho).
- Feito com partículas em CSS/SVG por cima do tabuleiro, sincronizado com a rolagem dos dados.
- Respeitar "reduzir animações" do sistema.

## 10. Sistema de regras inspirado em D&D (em andamento)

Cada mesa escolhe o sistema na criação: **Legado** (o atual, pontos de ação, inspirado em Divinity) ou **D&D**.

**Decisões:**
- O **Legado continua** e vai ser aprimorado: menos sorte e mais controle é bom para quem está começando.
  O balanceamento dele fica para depois de testar o D&D. Se o D&D agradar mais, o Legado pode ser descontinuado.
- **Do D&D vem só a mecânica** (rolagens, Classe de Armadura, salvaguardas, vantagem, ação e reação).
  **Nenhum conteúdo pronto é importado** (magias, itens, monstros), mesmo existindo bases abertas:
  tudo continua sendo criado do zero pela mesa. O construtor atual migra: a skill passa a gastar ação ou
  ação bônus, pede ataque contra a CA ou salvaguarda, e a recarga vira usos por descanso.
- Ideia para depois: opções de mesa que suavizam a sorte no D&D (ex.: dano mínimo garantido).
- Base: o SRD do D&D 5e, publicado em licença Creative Commons (CC-BY 4.0), que exige dar o crédito.
- Versão "leve" primeiro: d20 + modificador contra a Classe de Armadura, dano da arma + modificador,
  turno com movimento + ação + ação bônus + reação (o alerta vira a reação de ataque de oportunidade),
  salvaguardas contra áreas (metade do dano se passar), vantagem e desvantagem.
- O que já existe continua valendo nos dois: tabuleiro, linha de visão, cenário, condições, superfícies,
  saque, crônica, ficha.
- Técnica: as regras já estão concentradas em `Regras.cs` e no motor; a ideia é separar em
  "regras do sistema" (uma classe por sistema) sem mexer no resto.

**Respostas de 08/12 (o norte da primeira versão):**
- A escolha é **por mesa**, feita pelo mestre na aba Mesa, só fora do combate. Todos jogam no mesmo sistema.
- **6 atributos**: FOR, DES, CON, INT, SAB, CAR (modificador = (valor − 10) ÷ 2, arredondando para baixo).
- **Turno do D&D**: 1 ação + 1 ação bônus + movimento (6 casas = 30 pés) + 1 reação fora da vez.
  O "alerta" de hoje vira o ataque de oportunidade gasto como reação, que funciona sempre.
- **Acerto**: 1d20 + modificador + bônus de proficiência contra a CA. Errou, zero dano. 20 natural é crítico
  (dados de dano dobrados), 1 natural erra sempre.
- **Áreas**: cada alvo rola o próprio teste de resistência contra a CD de quem conjurou
  (8 + proficiência + modificador). Passou, leva metade. Substitui o aparo.
- **Magias**: espaços de magia por nível, que voltam no descanso longo. Truques (nível 0) à vontade.
- **Cair**: herói a 0 de vida faz testes contra a morte (d20: 10+ sucesso, 20 levanta com 1 de vida,
  1 conta duas falhas; 3 sucessos estabiliza, 3 falhas morre; levar dano caído = 1 falha; cura levanta).
  Inimigos morrem direto.
- **Escopo da primeira versão: só o combate.** Ficha com 6 atributos, CA, proficiência, acerto, resistência,
  ações e morte. O mestre cria ataques e magias à mão. **Nenhuma skill do Legado vem junto**: a mesa D&D
  começa sem skills. Classes e níveis ficam para a segunda versão.

**Escolhas pequenas que eu assumi (dá para mudar):**
- Bônus de proficiência pelo nível: +2 (1–4), +3 (5–8), +4 (9–12), +5 (13–16), +6 (17–20).
- Diagonal conta como 1 casa (como hoje).
- Vantagem e desvantagem (rola 2d20, fica com o maior ou o menor): atacar quem está caído ou cego dá vantagem;
  atirar de perto com arma de distância dá desvantagem. O mestre também pode dar vantagem ou desvantagem num clique.
- Iniciativa: 1d20 + DES.
- Mesas que já existem ficam no Legado.

**Feito em 08/12 (primeira versão):** tudo da lista abaixo, com 11 testes novos. Detalhes no REGRAS.md (fim).
Correção: a diagonal continua alternada (1, 2, 1...), como no Legado, e não "sempre 1".

**Decidido em 08/12 (madrugada):** o D&D é o **padrão** das mesas novas e o **Legado foi arquivado** (continua
funcionando nas mesas antigas e dá para voltar na aba Mesa, mas não recebe novidades). Mesa nova: mapa 24×16, fichas D&D
nos personagens de exemplo e nenhuma skill. Mínimo de mapa no D&D: 18×12. O giro do mapa agora anima o tabuleiro
virando, com uma rosa dos ventos mostrando onde era o topo.
Ideia pendente: **usos por descanso** (1 vez por descanso curto/longo) para golpes de guerreiro, além de truque e espaço de magia.

**Itens no jeito do D&D (08/12):** duas mãos (escudo ou segunda arma leve), armadura leve/média/pesada com a CA
calculada, propriedades de arma, itens mágicos com raridade e sintonização (máx. 3), consumíveis com bônus fixo,
ação/bônus e resistência, pergaminhos, e a ajuda de criação para armas, armaduras, itens mágicos e consumíveis.

**Ainda falta no D&D:** classes e níveis (segunda versão); atacar herói caído (hoje não dá para mirar nele);
usos por descanso para golpes de guerreiro; opção de mesa para suavizar a sorte.

**Ordem de construção:**
1. Mesa com o campo "sistema", a troca na aba Mesa e um motor de regras por sistema no servidor (o Legado não muda).
2. Ficha D&D: 6 atributos, CA, vida, proficiência, testes de resistência e espaços de magia.
3. Turno: ação, ação bônus, movimento e reação na barra de ações e no servidor.
4. Ataque contra a CA, crítico, vantagem e desvantagem, e o dano.
5. Construtor de ataques e magias D&D (ataque ou resistência, nível da magia, ação ou bônus, área de hoje).
6. Testes contra a morte, descanso curto e longo.
7. Crônica, animação e som usando o que já existe. Depois, testes completos.

## Ordem sugerida

1. ~~Poses e movimentos do boneco (item 8) e efeitos das skills (item 9).~~ Feito.
2. ~~Crônica nova, limpa (item 4).~~ Feito.
3. ~~Som novo com arquivos gravados (item 7).~~ Feito (dados e ambiente ainda sintetizados).
4. Terminar o Preparar (mestre-detalhe, formulários padronizados).
5. ~~Girar o mapa (item 5)~~ Feito. Extras do construtor de skill (item 6).
6. Sistema D&D (item 10): **próximo**. Escolha entre Legado e D&D em ⚙ Ajustes. As skills de hoje não
   vêm junto: no D&D a mesa começa sem skills (decidir depois se adapta).
