# Estudo: o tabuleiro em PixiJS

> **Situação (14/12/2026):** feito. O tabuleiro em PixiJS é o único desde a etapa 3; o tabuleiro antigo foi apagado.

Feito em 13/12/2026. Pergunta: vale passar o tabuleiro (vista de cima e inclinada) para o PixiJS, num
renderizador só, sem perder o que já funciona?

**Resposta curta: é viável.** Um protótipo descartável rodou com a mesa de verdade (a Cripta do Sino da aventura de
apresentação): mapa, bonecos, as duas vistas, o giro animado, o mouse achando a casa certa e a prévia de área de uma
Bola de Fogo. Ele aproveitou o código que já existe para regras, área e os desenhos dos bonecos. O que pesa não é o
Pixi, é refazer as animações que hoje são CSS.

## Como o tabuleiro funciona hoje

- `Tabuleiro.tsx` (~490 linhas) monta tudo com **divs e SVG** posicionados à mão: uma div por casa de névoa, por
  superfície, por casa marcada na prévia; um SVG por objeto do cenário e por boneco.
- A vista inclinada é o mesmo chão com `scaleY(0.56) rotate(45°)` em CSS; bonecos e objetos em pé ficam numa camada
  por cima, posicionados pela mesma conta, e o clique faz a conta ao contrário.
- As animações são **CSS**: 38 `@keyframes` no `estilo.css`, uns 28 deles do tabuleiro (bote, conjurar, levar golpe,
  cura, número subindo, efeito por elemento — fogo, gelo, raio, veneno…, projétil, tombar, chuva, neve, ping, giro).
- Regras de tela (`jogo/grade.ts`: alcance, área, linha de visão, caminho) já são **funções puras**, sem DOM.

Funciona bem e é fluido. O limite é o teto: muitas divs ficam caras em mapas grandes (24×16 com névoa = 384 divs
só de névoa), e efeitos como luz, partículas, brilho e altura do terreno são difíceis em CSS.

## O que o protótipo provou

| Pergunta | Resultado |
|---|---|
| Os bonecos atuais (SVG do `Miniatura.tsx`, com imagem própria) servem? | Sim. O SVG vira textura uma vez por classe e cor, sem redesenhar nada. |
| As duas vistas num renderizador só? | Sim. O chão fica em dois containers (achata e gira); bonecos em pé ordenados por profundidade. A troca é instantânea. |
| Giro animado do mapa? | Sim, interpolando o ângulo a cada quadro; os bonecos acompanham. |
| Mouse → casa nas duas vistas? | Sim, a mesma conta inversa de hoje. |
| Regras de área reaproveitadas? | Sim: a prévia usou o `area()` do `grade.ts` sem mudança. |
| Desempenho | A lógica de cada quadro gastou 0,1 ms com 7 bonecos e 1,1 ms com 157. O fps medido aqui não vale (o ambiente de teste não tem placa de vídeo e desenha tudo no processador); numa máquina comum, 60 fps sobra. |
| Peso | O Pixi soma uns **135 KB** compactados (o app hoje tem ~170 KB). Dá para carregar só quando o tabuleiro aparece. |
| Navegador sem WebGL | O Pixi 8 cai sozinho para WebGPU, WebGL ou Canvas. |

## O que precisa ser refeito

| Parte | Hoje | No Pixi | Trabalho |
|---|---|---|---|
| Chão: fundo, grade, superfícies, névoa, prévia, hover, pincel | divs e CSS | Sprite e Graphics | baixo |
| Fundos prontos (campo, masmorra…) | gradientes CSS | desenhar num canvas e virar textura | baixo |
| Objetos do cenário (de cima e em pé) | SVG do `Cenario.tsx` | o mesmo SVG vira textura | baixo |
| Bonecos, barra de vida, condições, nome | SVG + divs | Sprite + Graphics + Text | baixo |
| Andar casa a casa | CSS | interpolação por quadro | médio |
| Bote, conjurar, levar golpe, tombar, poses | `@keyframes` | animações curtas em código (um "tween" simples) | médio |
| Efeitos por elemento, projétil | `@keyframes` | partículas e sprites animados | médio a alto |
| Chuva, neve, neblina | CSS | partículas | médio |
| Números subindo, dica do mouse, pings | divs | **continuam em HTML por cima do canvas** (mais nítido, acessível) | baixo |

## Riscos e como lidar

- **`@pixi/react` pede React 19** (o app está no 18). Não usar: o Pixi fica dentro de um componente React comum,
  controlado à mão, como no protótipo. É também o jeito mais rápido.
- **Testes de tela**: o canvas não tem botões para o Playwright clicar. Solução: o tabuleiro expõe uma função de
  teste (`casa → ponto na tela`) e os testes clicam por coordenada.
- **Acessibilidade**: o `title` com a vida de cada boneco some no canvas. A dica do mouse continua em HTML e passa
  a mostrar nome e vida.
- **Fontes no canvas**: os nomes precisam esperar a Alegreya carregar antes de desenhar.
- **Duas versões ao mesmo tempo** durante a troca: o novo entra atrás de uma opção, com a mesma interface do
  componente atual (`Tabuleiro` recebe as mesmas props), então o `App.tsx` só escolhe qual usar.

## Plano

1. **Base (2 a 3 sessões)**: `TabuleiroPixi` com as mesmas props do atual. Chão completo, objetos, bonecos, prévias,
   clique, pincel do mestre, as duas vistas e o giro. Atrás de **Ajustes → "Experimentar o tabuleiro novo"**.
2. **Animações (2 a 3 sessões)**: andar, poses, golpes, números, projétil, efeitos por elemento, clima, pings.
3. **Troca (1 sessão)**: comparar lado a lado, virar o padrão e apagar o antigo depois de umas sessões sem problema.

**Total estimado: 5 a 7 sessões.** Depois disso, o construtor de skills ganha o mini tabuleiro de teste usando o
mesmo renderizador.

## O que o Pixi abre depois

Coisas que hoje seriam caras ou impossíveis e ficam ao alcance: zoom e arrastar o mapa; luz e sombra (tocha,
escuridão); partículas de verdade nas magias; altura do terreno no estilo Final Fantasy Tactics; brilho em quem está
na vez; mapas bem maiores sem pesar.

## Opinião

Tecnicamente não há bloqueio. O ganho imediato é pequeno (o tabuleiro atual já é fluido); o ganho real é o teto
visual daqui para frente. Se a ideia é ir para a vista isométrica caprichada, o momento é agora, antes de o
tabuleiro em CSS crescer mais. Fazer em etapas, com a opção de experimentar, mantém o jogo sempre jogável.
