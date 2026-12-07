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

## 4. Crônica de combate nova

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

## 8. Animações das skills (genéricas)

- Um efeito por **elemento** (o mesmo campo "som" da skill): fogo, gelo, raio, veneno, sombra, luz/cura,
  corte, impacto, flecha.
- Três momentos: **conjurar** (brilho em quem usa), **viagem** (projétil do conjurador ao alvo, só para
  alcance > 1) e **impacto** (nas casas atingidas, respeitando o formato: alvo, explosão, linha, cone, desenho).
- Feito com partículas em CSS/SVG por cima do tabuleiro, sincronizado com a rolagem dos dados.
- Respeitar "reduzir animações" do sistema.

## Ordem sugerida

1. Som novo com arquivos gravados (item 7).
2. Crônica nova (item 4).
3. Animações das skills (item 8).
4. Terminar o Preparar (mestre-detalhe, formulários padronizados).
5. Girar o mapa (item 5) e extras do construtor de skill (item 6).
