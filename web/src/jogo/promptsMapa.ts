// =============================================================
//  Textos prontos para gerar mapas numa IA de imagem
//  (ChatGPT, Gemini, Copilot...). O mestre descreve o cenário
//  e cola o texto; depois envia a imagem pela própria ferramenta.
// =============================================================

const SEM_CENA = "[descreva aqui o lugar: tipo de terreno, construções, móveis, perigos, clima e o clima da cena]";

/** Fundo do tabuleiro de batalha: visto de cima, na proporção exata das casas, sem grade (a ferramenta desenha). */
export function promptTabuleiro(colunas: number, linhas: number, cena: string) {
  const lado = 64;
  return `Crie um mapa de batalha de RPG de fantasia, visto exatamente de cima (90 graus, sem perspectiva), no estilo de mapa de jogo de tabuleiro pintado à mão.

Configurações da imagem (siga à risca):
- Proporção ${colunas}:${linhas} (horizontal), ${colunas * lado} x ${linhas * lado} pixels. O mapa representa ${colunas} x ${linhas} quadrados de 1,5 metro, então portas, mesas e árvores devem ter o tamanho certo para essa escala.
- SEM linhas de grade, sem quadriculado: a grade é desenhada pelo jogo por cima.
- Sem personagens, criaturas, fichas ou miniaturas: só o cenário vazio.
- Sem texto, letras, números, legenda, rosa dos ventos ou moldura.
- O mapa ocupa a imagem inteira, até as bordas, sem margem branca.
- Paredes, rochas e obstáculos com contorno bem marcado e alinhados aos quadrados, para dar para ver onde não se passa.
- Iluminação uniforme, sem sombras fortes escondendo partes do chão.

Cenário: ${cena.trim() || SEM_CENA}`;
}

/** Mapa da jornada: o mundo ou um lugar dentro dele (cidade, taverna, masmorra). */
export function promptJornada(nomeLugar: string | null, cena: string) {
  const lugar = nomeLugar
    ? `um mapa ilustrado de ${nomeLugar}, visto de cima, mostrando ruas, construções e pontos de interesse`
    : "um mapa do mundo de RPG de fantasia, com reinos, cidades, estradas, florestas, montanhas, rios e mares";
  return `Crie ${lugar}, no estilo de mapa antigo pintado à mão sobre pergaminho.

Configurações da imagem (siga à risca):
- Formato horizontal, proporção 16:9, 1920 x 1080 pixels.
- Visto de cima ou levemente inclinado, com os lugares importantes bem visíveis e espaçados (o mestre vai pôr marcadores em cima deles).
- Sem texto, nomes ou letras escritos no mapa: os nomes são colocados pelo jogo, com os marcadores.
- Sem personagens em primeiro plano.
- Cores ricas, detalhes nítidos, bordas decoradas discretas.

${nomeLugar ? "Como é o lugar" : "Como é o mundo"}: ${cena.trim() || SEM_CENA}`;
}
