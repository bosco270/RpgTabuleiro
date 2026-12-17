import { useState, type ReactNode } from "react";

// =============================================================
//  GUIA: o manual de quem chega agora, dentro do próprio app.
//  Abre pelo botão "📖 Guia" do topo (e da tela inicial).
//  Os nomes de botões aqui são os mesmos da tela: se um botão
//  mudar de nome, mude aqui também.
// =============================================================

export type SecaoGuia = "comecar" | "jogador" | "turno" | "mestre" | "sessao" | "duvidas";

const SECOES: [SecaoGuia, string, string][] = [
  ["comecar", "🎲", "Começar"],
  ["jogador", "🧝", "Jogador: primeiros passos"],
  ["turno", "⚔️", "Jogador: no combate"],
  ["mestre", "🛠", "Mestre: preparar"],
  ["sessao", "🎭", "Mestre: conduzir"],
  ["duvidas", "❓", "Dúvidas e atalhos"],
];

const B = ({ children }: { children: ReactNode }) => <span className="guia-botao">{children}</span>;
const K = ({ children }: { children: ReactNode }) => <kbd>{children}</kbd>;

function Comecar() {
  return (
    <>
      <h3>O que é o RPG Tabuleiro</h3>
      <p>
        É uma mesa de RPG para jogar com os amigos pela internet, de preferência com todo mundo junto numa chamada de voz.
        Um de vocês é o <strong>mestre</strong>: narra a história, cria o mundo e controla os monstros. Os outros são
        <strong> jogadores</strong>: cada um controla um herói.
      </p>
      <p>
        As lutas acontecem num tabuleiro quadriculado, com regras próprias, inspiradas no 5e. Os dados rolam na tela, o app faz
        as contas e a <strong>crônica</strong> conta tudo o que aconteceu. A graça é que as magias, os golpes e os itens
        são criados pelo próprio grupo: não existe lista fechada nem classe obrigatória.
      </p>

      <h3>Os três momentos</h3>
      <dl className="guia-momentos">
        <dt>Preparação</dt>
        <dd>O mestre monta a aventura: personagens, monstros, skills, itens, mapas e encontros.</dd>
        <dt>Participação</dt>
        <dd>Os jogadores entram pelo convite, pegam um personagem, criam o bonequinho e ajeitam a ficha.</dd>
        <dt>Condução</dt>
        <dd>Na sessão, o mestre narra e conduz as lutas. O app aplica as regras e registra tudo na crônica.</dd>
      </dl>

      <h3>Palavras que você vai ver</h3>
      <dl className="guia-glossario">
        <dt>d20, d6, 2d8…</dt><dd>Dados. "2d8" é rolar dois dados de 8 lados e somar.</dd>
        <dt>Atributos</dt><dd>Força, Destreza, Constituição, Inteligência, Sabedoria e Carisma. O que importa é o modificador (+2, −1…).</dd>
        <dt>CA</dt><dd>Classe de Armadura: o número que um ataque precisa alcançar para acertar você.</dd>
        <dt>Acerto</dt><dd>d20 + bônus. Se der a CA do alvo ou mais, acertou. 20 no dado é crítico; 1 sempre erra.</dd>
        <dt>Teste de resistência</dt><dd>Quando uma magia pega você, você rola d20 + atributo para tentar escapar (muitas vezes leva só metade).</dd>
        <dt>Vantagem</dt><dd>Rola dois d20 e fica com o maior. Desvantagem: fica com o menor.</dd>
        <dt>Ação, ação bônus, reação</dt><dd>O que você pode fazer em cada turno (veja "Jogador: no combate").</dd>
        <dt>Truque</dt><dd>Magia ou golpe que pode ser usado à vontade.</dd>
        <dt>Espaço de magia</dt><dd>Uma "carga" para magias mais fortes. Volta no descanso longo.</dd>
        <dt>Usos por descanso</dt><dd>Golpes especiais que dá para usar poucas vezes até descansar.</dd>
        <dt>Descanso curto e longo</dt><dd>Pausas que o mestre dá ao grupo para recuperar vida, magias e usos.</dd>
        <dt>Condição</dt><dd>Um efeito que dura alguns turnos: envenenado, preso, invisível, amedrontado… O emoji fica em cima da cabeça.</dd>
        <dt>Escudo</dt><dd>Vida temporária: apanha antes da vida de verdade e some quando a luta acaba.</dd>
        <dt>Maestria</dt><dd>Um efeito extra da arma que acontece sozinho no ataque, como derrubar ou empurrar o alvo.</dd>
      </dl>
    </>
  );
}

function Jogador() {
  return (
    <>
      <h3>Entrar na mesa</h3>
      <ol>
        <li>Abra o link de convite que o mestre mandou, digite seu nome e clique em <B>Sentar à mesa</B>. Não precisa de senha.</li>
        <li>Na mesa, em <B>Meu lugar</B>, escolha sua cor e o visual dos seus dados.</li>
        <li>Em "Seu personagem", escolha um herói que o mestre preparou ou clique em <B>+ Criar meu personagem</B>: nome, aparência,
          estilo de jogo (ou um estilo seu, que o mestre aprova), atributos, equipamento e skills iniciais. Ele começa no nível 1, e o mestre põe no tabuleiro.</li>
      </ol>
      <p className="sutil">Seu lugar fica guardado neste navegador. Para jogar de outro aparelho (ou não correr o risco de perder o acesso), clique em
        <B>💾 Salvar meu lugar</B> e crie e-mail e senha: a mesa e o herói continuam os mesmos. Para trocar de nome, cor ou personagem, use <B>Meu lugar</B>.</p>

      <h3>A imagem do seu bonequinho</h3>
      <p>A arte é sua: pode <strong>desenhar</strong>, <strong>encomendar de um artista</strong> ou <strong>gerar numa IA</strong>. O jogo aceita qualquer imagem.
        Para o fundo sair sozinho, use um fundo liso de uma cor só (de preferência verde); para as poses, as 4 figuras lado a lado.</p>
      <p>Na ficha, o bloco <B>Aparência</B> (raça, corpo, cabelo, roupa, cores, atitude e um detalhe marcante) ajuda a narrar e deixa o texto para a IA bem mais certeiro.</p>
      <ol>
        <li>Abra a ficha do seu personagem (<B>Ficha</B> na barra de baixo, ou <K>I</K>) e clique em <B>Trocar imagem</B>.</li>
        <li>Escolha <B>Com poses (golpe, magia e caído)</B> e clique em <B>✨ Ver o prompt</B>.</li>
        <li>Preencha a <B>Aparência</B> (cada campo sugere opções, mas aceita qualquer texto; o <B>🎲</B> sorteia o que estiver vazio) e salve. A arma e o escudo já vêm do equipamento.</li>
        <li>Copie o texto e cole numa IA de imagem (ChatGPT, Gemini, Copilot…).</li>
        <li>Baixe a imagem que a IA fizer e envie na mesma janela.</li>
        <li>O app tira o fundo e separa as 4 poses: <em>parado</em>, <em>golpe</em>, <em>conjurando</em> e <em>caído</em>. Confira e clique em <B>Usar estas poses</B>.</li>
      </ol>
      <p className="sutil">Se uma pose sair trocada, use as setinhas para reordenar. Se sair cortada, peça à IA mais espaço entre as figuras e um fundo verde liso.</p>

      <h3>A ficha</h3>
      <p>Abra com <B>Ficha</B> na barra de baixo (ou <K>I</K>). Em cima ficam o nome, o nível, o XP e os efeitos ativos (verde ajuda, vermelho atrapalha); embaixo, duas abas.</p>
      <ul>
        <li><strong>🎒 Equipamento:</strong> à esquerda, vida, CA, iniciativa e os atributos (a bolinha ● marca a salvaguarda em que você é bom).
          No meio, o boneco com os espaços: mão principal, armadura, outra mão e os itens mágicos (no máximo 3 sintonizados).
          À direita, a bolsa, o ouro e as skills (o número no canto é quantos usos restam). Clique num item ou numa skill para ver o que ele faz e <B>Equipar</B>, <B>Usar</B>, <B>Entregar para…</B> ou <B>Guardar na bolsa</B>.
          A arma mostra a <strong>maestria</strong> dela, se tiver.</li>
        <li><strong>📜 Personagem:</strong> aparência, personalidade (traços, ideal, vínculo e defeito), antecedente, idiomas e a história.
          As <strong>Anotações</strong> só você e o mestre veem.</li>
        <li><strong>Atributos:</strong> nos níveis 4, 8, 12, 16 e 19 você ganha 2 pontos. Aparece uma faixa amarela e um <B>+</B> em cada atributo (só fora do combate).</li>
        <li><strong>Ouro e XP:</strong> quem dá é o mestre. Ao juntar XP suficiente, o nível sobe sozinho. O ouro serve na loja.</li>
      </ul>

      <h3>Skills novas</h3>
      <p>
        Skills não vêm de uma classe: elas chegam pela história. Livros, treino, recompensas ou criadas junto com o mestre.
        Se o mestre liberou, aparece na ficha o botão <B>💡 Propor uma skill ao mestre</B>: você monta a skill do seu jeito
        no mesmo construtor do mestre, e ele aprova, ajusta ou recusa.
      </p>

      <h3>A loja</h3>
      <p>
        Quando o mestre abre a loja, aparece a aba <B>🛒 Loja</B> ao lado de <B>⚔️ Tabuleiro</B>. Escolha o herói que vai pagar
        e clique em <B>Comprar</B> (item vai para a mochila) ou <B>Aprender</B> (a skill entra na ficha na hora). Quem está
        no meio de uma luta não compra, e skill que o herói já sabe fica apagada.
      </p>
    </>
  );
}

function Turno() {
  return (
    <>
      <h3>Quando é a sua vez</h3>
      <p>
        No começo da luta, todos rolam iniciativa e a ordem aparece no topo. Na sua vez, aparece <strong>Sua vez!</strong> e
        a barra de ações embaixo acende. Em cada turno você tem:
      </p>
      <ul>
        <li><strong>Uma ação</strong> (●): atacar, usar uma magia, usar um item ou dar uma <B>Disparada</B> (andar de novo).</li>
        <li><strong>Uma ação bônus</strong> (▲): algumas magias, golpes rápidos e o ataque com a <B>Outra mão</B>.</li>
        <li><strong>Movimento:</strong> normalmente 6 casas, que dá para dividir antes e depois da ação.</li>
        <li><strong>Uma reação:</strong> se um inimigo colado em você se afastar, você ataca sozinho (ataque de oportunidade).</li>
      </ul>
      <p>Quando terminar, clique em <B>Passar</B> (ou <K>P</K>).</p>

      <h3>Atacar e usar magias</h3>
      <ol>
        <li>Clique em <B>Atacar</B> (<K>A</K>) ou numa magia (<K>1</K>–<K>9</K>). O tabuleiro mostra o alcance.</li>
        <li>Passe o mouse sobre o alvo: a dica diz se dá ("Atacar Goblin") ou por que não ("Fora de alcance", "Sem visão").</li>
        <li>Clique no alvo. Os dados rolam na tela e o resultado vai para a crônica.</li>
      </ol>
      <ul>
        <li>Magias em área mostram a área antes; magias "só em si mesmo" saem direto ao clicar no botão.</li>
        <li>Na barra, <strong>◆◇</strong> são seus espaços de magia (cheio = livre) e <strong>● 1/2</strong> são usos que sobram até o descanso.</li>
        <li>A partir do nível 5, alguns heróis atacam duas vezes com a mesma ação: o botão mostra quantos ataques sobram.</li>
        <li>Skills com <strong>vários projéteis</strong> (Mísseis Mágicos, Raio Ardente) rolam todos os dados juntos e tudo sai numa linha só da crônica.</li>
        <li><K>Esc</K> cancela o que você estava mirando.</li>
      </ul>

      <h3>Condições que mudam a luta</h3>
      <p>O emoji em cima da cabeça mostra a condição, e o boneco muda de cor ou de jeito. Na ficha, em "Efeitos agora", aparecem os turnos que faltam. As que mais pesam:</p>
      <ul>
        <li><strong>👻 Invisível:</strong> ataca com vantagem e é difícil de acertar. Acaba quando ele ataca.</li>
        <li><strong>🎯 Provocado:</strong> só pode atacar quem provocou.</li>
        <li><strong>🕸️ Preso:</strong> não anda, e fica mais fácil de acertar.</li>
        <li><strong>🤐 Silenciado:</strong> não usa skills, só as que batem com a arma.</li>
        <li><strong>✨ Abençoado / 🌑 Amaldiçoado:</strong> +1d4 ou −1d4 nos ataques e nas resistências.</li>
      </ul>
      <p className="sutil">A lista completa está no REGRAS.md. Uma skill de cura do tipo <strong>Restauração</strong> tira as condições ruins.</p>

      <h3>Se você cair</h3>
      <p>
        Com 0 de vida o herói cai. Na sua vez, você rola um d20: 10 ou mais é um sucesso. Três sucessos e você estabiliza;
        três falhas e o herói morre. Qualquer cura levanta você na hora. Cuidado: inimigos podem atacar quem está caído.
      </p>

      <h3>A crônica</h3>
      <p>
        Do lado direito fica a crônica: uma linha por ação. Clique numa linha para ver os dados, a CA, a resistência e o dano.
        Os filtros ajudam: <B>Destaques</B> mostra só o que importou e <B>Só os meus</B> mostra só o seu personagem.
        Embaixo dá para falar com a mesa, rolar dados livres e <B>Sussurrar ao mestre</B>.
      </p>
    </>
  );
}

function Mestre() {
  return (
    <>
      <h3>Antes de tudo</h3>
      <ol>
        <li>Na tela inicial, escolha <B>Mestrar a aventura de apresentação</B> (O Sino de Pedravelha, pronta para jogar, com o roteiro nas notas do mestre)
          ou <B>Criar mesa limpa</B>, para montar o seu mundo do zero.</li>
        <li>A mesa fica na sua conta: em outro aparelho, é só entrar com o mesmo e-mail e senha.</li>
        <li>No topo, alterne entre <B>🛠 Preparar</B> (montar a aventura) e <B>⚔️ Jogar</B> (conduzir a sessão).</li>
      </ol>

      <h3>Seções do Preparar</h3>
      <dl className="guia-glossario">
        <dt>👥 Personagens</dt>
        <dd>Crie um herói para cada jogador, com uma cor própria. Quem caiu ganha o botão <B>Reviver</B> (volta com a vida cheia). No <B>Editar</B>, "Começar por um arquétipo" preenche a ficha, e a ajuda avisa se a vida ou os atributos fugirem do comum.</dd>
        <dt>🧭 Arquétipos</dt>
        <dd>Modelos opcionais (Combatente, Conjurador, Especialista, Híbrido) para montar fichas rápido. Edite, duplique ou ignore.</dd>
        <dt>🐺 Bestiário</dt>
        <dd>Modelos de monstros para colocar no mapa quantas vezes quiser, e <B>Encontros salvos</B> com o grupo de inimigos pronto.
          Monstro grande (ogro, dragão) tem o <strong>Tamanho</strong> no Editar: 2×2, 3×3 ou 4×4 casas.</dd>
        <dt>🗡️ Encontros</dt>
        <dd>Lutas prontas: monte o mapa e os inimigos, clique em <B>Salvar o atual</B> e depois carregue com um clique, no Preparar ou no Jogar.</dd>
        <dt>✨ Skills</dt>
        <dd>O construtor: o que faz (dano, cura, buff, teleporte, invocação), o formato (um alvo, explosão, linha, cone ou <strong>desenhar</strong> a área na grade), dados, atributo, som e o limite (truque, espaço de magia ou usos por descanso). As propostas dos jogadores também chegam aqui.
          <ul>
            <li><strong>Depois do golpe:</strong> condição nos atingidos (e por quantos turnos), superfície, roubo de vida, empurrar ou puxar e vários projéteis.</li>
            <li><strong>Rolagem:</strong> ataque normal, com vantagem ou com desvantagem.</li>
            <li><strong>Cura</strong> também pode dar escudo, tirar condições ruins ou reviver quem morreu.</li>
            <li><B>O buff mexe em</B>: CA, acerto dos ataques, dano extra nos golpes (dado como 1d4, ou fixo) ou um atributo.
              Como no 5e, CA, acerto e dano são mais claros e fortes que atributo (+2 no atributo vale só +1).</li>
            <li><strong>Buff com valor 0</strong> só deixa a condição: é assim que se faz Bênção, Invisibilidade ou Causar Medo.</li>
            <li><B>O inimigo resiste?</B> (buff que pega inimigo): com <strong>Rola resistência</strong>, cada inimigo rola d20 +
              o atributo contra a CD de quem usou; quem passa escapa do valor e da condição. Aliado nunca rola. É como no 5e
              (Perdição, Causar Medo, Cegueira).</li>
            <li><B>Exige concentração</B> (como no 5e): quem usa mantém só uma dessas por vez. Usar outra, cair, ficar atordoado ou
              falhar no teste de CON ao tomar dano (CD 10 ou metade do dano) acaba com o efeito em todo mundo. O boneco mostra 🧠, e na
              ficha dá para <B>Soltar</B>.</li>
            <li><strong>⚖ Equilíbrio</strong> (embaixo do construtor): mede quanto a skill vale por uso (dano, cura, condição, área,
              tudo convertido em dano) e compara com o que o 5e dá pelo mesmo limite. A régua vai de <em>Fraca</em> a <em>Forte demais</em>,
              os avisos apontam o que costuma quebrar o jogo (atordoar em área, buff como truque…) e as sugestões já vêm testadas:
              <B>Aplicar</B> troca o campo na hora. Mude o <strong>nível do grupo</strong> para ver a skill mais para a frente e marque
              <strong>Monstro</strong> para golpe de vilão (pode ser mais forte). O chip ao lado do custo e na lista mostra o veredito.</li>
            <li><strong>Ícone e efeito visual:</strong> suba uma imagem para o botão, dê uma cor própria e escolha o que voa até o alvo (▶ Ver mostra antes).</li>
          </ul>
          Toda mesa, até a limpa, já vem com umas 40 skills prontas (ataque, cura, controle, proteção e golpes de monstro) para usar ou copiar.</dd>
        <dt>🎒 Itens</dt>
        <dd>Armas (uma ou duas mãos, leves, pesadas…, com a <strong>maestria</strong> de cada uma), armaduras, escudos, itens mágicos, consumíveis, pergaminhos e livros.</dd>
        <dt>🗺️ Mapa</dt>
        <dd>Tamanho do tabuleiro, cenário (árvores, muros, pedras, lagos…), clima, névoa e mapas salvos para trocar de lugar entre uma luta e outra.</dd>
        <dt>📒 Mesa</dt>
        <dd>Regras opcionais (sorte suave para quem está começando, maestria de armas ligada ou não), propostas de skill dos jogadores, anotações em tópicos (⤢ Expandir abre o caderno, com busca e notas fixadas), backup e biblioteca.</dd>
      </dl>
      <p className="sutil">
        A ajuda de equilíbrio (nas skills, itens e fichas) compara com o comum do 5e e avisa quando algo está forte ou
        fraco demais. Ela só aconselha: a decisão é sempre sua.
      </p>

      <h3>Exemplo: um livro que ensina uma magia</h3>
      <ol>
        <li>Em <B>✨ Skills</B>, crie a magia.</li>
        <li>Em <B>🎒 Itens</B>, crie um consumível do tipo livro e escolha essa magia.</li>
        <li>Abra a ficha do personagem e, em <B>🎲 Mestre: ouro, XP e itens</B>, use <B>Dar item</B>.</li>
        <li>O jogador clica no livro na bolsa, usa e aprende a magia.</li>
      </ol>

      <h3>O mapa do mundo</h3>
      <p>
        A aba <B>🗺️ Jornada</B> (ao lado de <B>⚔️ Tabuleiro</B>) mostra o mapa da aventura. Gere uma imagem numa IA ou use
        um mapa que você goste, envie, e arraste marcadores: o grupo, a carroça, o navio, cidades, perigos, tesouros.
        Não tem mapa? Em <B>⚙ Ajustes → ✨ Prompts para IA</B> tem o texto pronto para colar numa IA de imagem.
        Todos veem ao vivo, com o rastro do caminho. Cidades e marcos você prende com <B>📌 Fixar</B>, e aí eles não saem do lugar.
      </p>
      <p>
        <strong>Lugares dentro do mapa:</strong> clique num marcador (uma cidade, por exemplo) e, em <B>Leva a</B>, escolha
        <B>+ Novo lugar</B>. Depois <B>🚪 Entrar</B> (ou dois cliques no marcador) leva todo mundo para dentro, e lá você envia o mapa
        da cidade. Dá para ir descendo: reino → cidade → taverna. O caminho aparece no topo, e <B>⬑ Voltar</B> sobe um nível.
        Os jogadores só veem o lugar onde o grupo está.
        Dentro de um lugar, <B>Tabuleiro deste lugar</B> liga um encontro ou um mapa salvo; na hora, <B>⚔️ Ir para o tabuleiro</B>
        monta a luta e leva todo mundo para o Tabuleiro.
      </p>

      <h3>Chamar os jogadores</h3>
      <p>
        <B>Copiar convite</B> copia só o link: quem abre entra só com o nome (ou com a conta, se tiver). Em <B>🛠 Preparar → Mesa → Jogadores da mesa</B>
        você vê quem entrou, tira alguém da mesa (os heróis ficam) e troca o link, se ele vazou: o antigo para de valer, e quem já entrou continua. Em <B>⚙ Ajustes → ✨ Prompts para IA → Personagem</B>, o <B>Copiar convite com o prompt</B> copia o link junto com o texto para eles gerarem o
        bonequinho numa IA: é o melhor para mandar no grupo.
      </p>
    </>
  );
}

function Sessao() {
  return (
    <>
      <h3>Roteiro de uma luta</h3>
      <ol>
        <li>Em <B>⚔️ Jogar</B>, posicione heróis e inimigos no tabuleiro.</li>
        <li>Abra <B>🧰 Ferramentas</B> e clique em <B>Iniciar combate</B>. A iniciativa é rolada sozinha.</li>
        <li>Na vez de um inimigo, quem joga é você: use a mesma barra de ações dos jogadores e depois <B>Passar</B>.</li>
        <li>Narre o que acontece! A crônica mostra os números; a história é com você.</li>
        <li>Quando os inimigos caem, o combate termina sozinho com um resumo, o saque e o XP.</li>
        <li><strong>Lados:</strong> em <B>Combate → 🚩 Lados</B> você cria outros lados (bandidos, lobos, a guarda) e escolhe quem luta com quem.
          Lados diferentes brigam entre si; um NPC no lado Heróis luta com o grupo. Cada boneco ganha um anel na cor do lado.</li>
      </ol>

      <h3>Ferramentas durante o jogo</h3>
      <ul>
        <li><strong>Desfazer</strong> (<K>Ctrl</K>+<K>Z</K>): voltou atrás, sem drama.</li>
        <li><strong>Testes de atributo</strong> com dificuldade (CD) e <strong>vantagem/desvantagem</strong> na próxima rolagem de alguém.</li>
        <li><strong>🛒 Loja</strong> (ao lado de Tabuleiro e Jornada): arraste equipamentos, consumíveis e skills do catálogo para a loja
          (ou use o ＋), ponha o preço em ouro e, se quiser, quantos tem. Os jogadores só veem a aba quando você marca "Aberta"; eles compram
          com o ouro do herói: item vai para a mochila, skill o herói aprende na hora. Não dá para comprar no meio da luta.</li>
        <li><strong>📋 Sessão</strong> (primeira aba do painel, ao preparar e ao jogar): o checklist do que falta (herói sem skill,
          encontro sem saque, proposta esperando, sessão sem data...), as notas fixadas do caderno, onde o grupo está com as lutas
          prontas para carregar, o que espera no baú e um <strong>NPC rápido</strong>.</li>
        <li><strong>🗝 Baú</strong> (ao lado de Jogar): prepare cenas e segredos antes da sessão (título, texto, imagem) e solte com o <B>▶</B>.
          Na hora você escolhe para quem: todos ou só alguns heróis, com um <strong>teste secreto</strong> opcional (ex.: Sabedoria CD 13).
          Só quem passa vê; quem falha nem fica sabendo que havia algo. O evento pode ter até 3 <strong>botões de escolha</strong>
          ("Pegar a chave", "Ignorar"): o jogador clica e você recebe a resposta. Para um achado especial, ligue um <strong>item</strong>
          ao evento: ele aparece como card, com a cor da raridade, e um dos botões pode entregar o item a quem clicar primeiro.</li>
        <li><strong>Ao vivo:</strong> revelar algo improvisado, clima, névoa de guerra e som ambiente. Na névoa, os heróis enxergam
          juntos em volta de si: 8 casas na fraca, 6 na média e 4 na forte. Paredes tapam a vista, e onde ninguém mais vê, a
          névoa volta.</li>
        <li><strong>Na caixa da crônica:</strong> narrar, falar como um NPC, responder sussurros e rolar dados em segredo.</li>
        <li><strong>Descanso curto e longo</strong> fora do combate (também pela paleta de comandos). O longo vale para todo mundo vivo:
          inimigos e NPCs também voltam com vida, magias e usos. Inimigo morto continua morto.</li>
        <li><strong>Ouro, XP e itens:</strong> na ficha de cada personagem (<B>🎲 Mestre: ouro, XP e itens</B>), <B>± Ouro</B>, <B>+ XP</B> e <B>Dar item</B>.</li>
      </ul>
      <p className="sutil">
        Fora da loja, a economia continua na sua mão: um mercador improvisado, uma recompensa ou um suborno se resolvem com
        <B>± Ouro</B> e <B>Dar item</B> na ficha.
      </p>

      <h3>Quando alguém sobe de nível</h3>
      <p>
        Vida, espaços de magia e ataque extra crescem sozinhos. Você recebe uma nota na crônica que só você vê, lembrando
        que é boa hora para uma skill nova: um livro, um treino, uma recompensa ou uma criação junto com o jogador.
      </p>

      <h3>Organizar a campanha</h3>
      <p>
        Ao lado da crônica ficam o <B>Diário</B> (o que aconteceu em cada sessão), a <B>Wiki</B> do mundo (com segredos
        que só você vê; o <B>🎲 NPC</B> rola uma pessoa pronta e salva escondida dos jogadores) e <B>Mesa</B> (votação e agenda da próxima sessão).
      </p>

      <h3>Checklist da primeira sessão</h3>
      <ol>
        <li>Crie um herói por jogador (ou use os de exemplo) e mande o convite (com o prompt, em <B>⚙ Ajustes → ✨ Prompts para IA</B>).</li>
        <li>Deixe cada um entrar, pegar o personagem e enviar o bonequinho.</li>
        <li>Crie uma ou duas skills por herói, ou abra as propostas e deixe eles criarem.</li>
        <li>Monte um mapa pequeno e um encontro fácil para todo mundo aprender.</li>
        <li>Se o grupo for novo em RPG, ligue a <strong>sorte suave</strong> em <B>📒 Mesa</B>.</li>
      </ol>
    </>
  );
}

function Duvidas() {
  return (
    <>
      <h3>Problemas comuns</h3>
      <dl className="guia-glossario">
        <dt>Não aparece nenhum personagem para mim</dt><dd>O mestre precisa criar um herói livre. Depois use <B>Meu lugar</B> para escolher.</dd>
        <dt>Não consigo atacar</dt><dd>Você já usou a ação neste turno, o alvo está fora de alcance ou algo bloqueia a visão. A dica sobre o alvo diz qual.</dd>
        <dt>Não aparece a aba da loja</dt><dd>O mestre ainda não abriu. Ela some quando ele fecha.</dd>
        <dt>O botão de comprar está apagado</dt><dd>Falta ouro, acabou o estoque, o herói já sabe a skill ou está no meio de uma luta.</dd>
        <dt>Não consigo atacar quem eu quero</dt><dd>Seu herói está <strong>🎯 provocado</strong>: só pode atacar quem provocou, até essa pessoa cair ou a condição acabar.</dd>
        <dt>Minha magia está apagada</dt><dd>Acabaram os espaços de magia ou os usos. Eles voltam no descanso que o mestre der.</dd>
        <dt>Meu alcance de movimento ficou menor</dt><dd>Tem <B>lama</B> 🟫 no caminho: é terreno difícil, cada casa custa o dobro. Óleo, gelo, veneno e fogo pegam até quem só passa por cima.</dd>
        <dt>A imagem do bonequinho ficou estranha</dt><dd>Peça à IA um fundo verde liso e mais espaço entre as poses. Na janela, a tolerância ajusta o recorte do fundo.</dd>
        <dt>Não ouço nada</dt><dd>Clique no 🔊 do topo. Os volumes de efeitos e ambiente ficam em <B>⚙ Ajustes</B>.</dd>
        <dt>O mapa ficou de lado</dt><dd>Você girou a sua tela com <K>Q</K>/<K>E</K>. Só você vê girado; os outros não mudam.</dd>
        <dt>Como apago uma mesa?</dt><dd>No início, em "Suas mesas", clique em <B>apagar</B>, ou dentro da mesa em <B>🛠 Preparar → Mesa → Apagar esta mesa</B>.
          Para não apagar por engano, é preciso escrever <B>confirmar</B>. Não dá para desfazer: baixe o backup antes, se quiser guardar.</dd>
        <dt>Troquei de aparelho e perdi meu lugar</dt><dd>Se você não salvou o lugar, abra o convite de novo e peça ao mestre o seu herói
          (ele fica na mesa, sem jogador). Para não acontecer de novo, use <B>💾 Salvar meu lugar</B>.</dd>
        <dt>Meu espaço acabou</dt><dd>O espaço conta só as mesas em que você é o mestre (quase tudo são as imagens). Em <B>Minha conta → Seu espaço</B>
          você vê quanto cada mesa ocupa e usa <B>Limpar imagens sem uso</B> para apagar fundos trocados e afins. Cheio, o jogo continua:
          só não dá para enviar imagens nem criar mesas. Para ter mais espaço, fale com quem cuida do servidor.</dd>
        <dt>Esqueci a senha</dt><dd>Fale com quem cuida do servidor: ele gera uma senha provisória, e você troca em <B>Minha conta</B> assim que entrar.</dd>
      </dl>

      <h3>Atalhos</h3>
      <table className="guia-atalhos">
        <tbody>
          <tr><td><K>M</K></td><td>mover</td><td><K>A</K></td><td>atacar</td></tr>
          <tr><td><K>1</K>–<K>9</K></td><td>magias e skills</td><td><K>D</K></td><td>Disparada</td></tr>
          <tr><td><K>I</K> / <K>F</K></td><td>ficha</td><td><K>P</K></td><td>passar o turno</td></tr>
          <tr><td><K>V</K></td><td>trocar a vista</td><td><K>Q</K> / <K>E</K></td><td>girar o mapa</td></tr>
          <tr><td><K>Ctrl</K>+<K>K</K></td><td>paleta de comandos</td><td><K>Esc</K></td><td>cancelar / fechar</td></tr>
        </tbody>
      </table>

      <h3>Achou um problema?</h3>
      <p>
        O app ainda está em teste, então avisos ajudam muito. Mande no grupo: o que você estava fazendo, o que esperava que
        acontecesse e o que aconteceu, de preferência com um print. As regras completas ficam no arquivo REGRAS.md do projeto.
      </p>
    </>
  );
}

const CONTEUDO: Record<SecaoGuia, () => JSX.Element> = {
  comecar: Comecar, jogador: Jogador, turno: Turno, mestre: Mestre, sessao: Sessao, duvidas: Duvidas,
};

/** Janela do guia. inicial: a seção que abre primeiro (jogador abre em "Jogador", mestre em "Mestre"). */
export function Guia({ inicial = "comecar", aoFechar }: { inicial?: SecaoGuia; aoFechar: () => void }) {
  const [secao, setSecao] = useState<SecaoGuia>(inicial);
  const Corpo = CONTEUDO[secao];
  const idx = SECOES.findIndex(([id]) => id === secao);
  return (
    <div className="modal-fundo" onClick={aoFechar}>
      <div className="modal guia-janela" role="dialog" aria-modal="true" aria-labelledby="guia-titulo" onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => { if (e.key === "Escape") aoFechar(); }}>
        <header className="guia-topo">
          <h2 id="guia-titulo">📖 Guia do RPG Tabuleiro</h2>
          <button className="ficha-fechar" onClick={aoFechar} aria-label="Fechar o guia" autoFocus>✕</button>
        </header>
        <div className="guia-corpo">
          <nav className="guia-nav" aria-label="Partes do guia">
            {SECOES.map(([id, icone, nome]) => (
              <button key={id} className={id === secao ? "ativo" : ""} aria-current={id === secao ? "page" : undefined} onClick={() => setSecao(id)}>
                <span aria-hidden>{icone}</span>{nome}
              </button>
            ))}
          </nav>
          <article className="guia-texto" key={secao}>
            <Corpo />
            <footer className="guia-rodape">
              {idx > 0 && <button className="botao" onClick={() => setSecao(SECOES[idx - 1][0])}>← {SECOES[idx - 1][2]}</button>}
              {idx < SECOES.length - 1 && <button className="botao principal" onClick={() => setSecao(SECOES[idx + 1][0])}>{SECOES[idx + 1][2]} →</button>}
            </footer>
          </article>
        </div>
      </div>
    </div>
  );
}
