# Plano

O que falta fazer, as decisões que guiam o projeto e o que já foi feito.
As regras em si estão no [REGRAS.md](REGRAS.md).

## O que falta

Em ordem de prioridade (dá para mudar):

1. **Usos por descanso** no D&D: golpes e magias que podem ser usados N vezes por descanso curto ou longo,
   além do truque (à vontade) e do espaço de magia. É o que mais combina com guerreiro ("1 vez por descanso curto").
2. **Classes e níveis** (segunda versão do D&D): o que cada classe ganha por nível, proficiências por classe
   e espaços de magia calculados pela classe em vez de escritos à mão.
3. **Atacar herói caído** no D&D: hoje não dá para mirar nele. No D&D, cada dano em quem está caído conta
   uma falha nos testes contra a morte (duas se for crítico).
4. **Suavizar a sorte** como opção de mesa no D&D (por exemplo, dano mínimo garantido), para quem está começando.
5. **Terminar o Preparar**: listas em mestre-detalhe (lista à esquerda, formulário à direita), formulários
   padronizados (rótulo em cima, ajuda curta embaixo, um botão principal) e "Nova magia" / "Novo personagem"
   direto pela paleta.
6. **Construtor de skill**: hitbox centrada no alvo, padrões prontos (cruz, anel, T), copiar o formato de outra
   skill, casas com efeitos diferentes (centro cheio, bordas metade) e girar em 8 direções.
7. **Animações que faltam**: pulinho na esquiva e tombo ao cair.
8. **Sons que faltam**: dados e ambiente (chuva, taverna...) ainda são gerados na hora. Para trocar, basta pôr
   arquivos CC0 em `web/public/sons/` e listar em `sons.json`.
9. **Crônica**: filtro "Só os meus".
10. **Girar o mapa**: opção do mestre para travar a mesma rotação para todos.

## Decisões

**Sistema de regras**
- A escolha do sistema é **por mesa**, feita pelo mestre na aba Mesa, só fora do combate. Todos jogam no mesmo.
- O **D&D é o padrão** das mesas novas. O **Legado está arquivado**: continua funcionando nas mesas antigas e
  dá para voltar a ele, mas não recebe novidades. Mesas que já existiam continuam no Legado.
- Do D&D vem **só a mecânica**, inspirada no SRD 5.1 (CC-BY 4.0, com o crédito no README).
  **Nenhum conteúdo pronto é importado** (magias, itens, monstros): tudo é criado pela mesa, com uma ajuda que
  compara com as faixas comuns do D&D e avisa quando algo foge muito.
- Nenhuma skill do Legado vai para o D&D: a mesa D&D começa sem magias.

**Escolhas pequenas que eu assumi (dá para mudar)**
- Proficiência pelo nível (+2 a +6), sem classes por enquanto: todo mundo é proficiente com as próprias armas.
- A diagonal continua alternada (1, 2, 1...), como no Legado.
- Iniciativa: 1d20 + DES.
- Vantagem quando o alvo está atordoado ou congelado; desvantagem ao atirar com inimigo colado.
  O mestre também pode dar uma ou outra para a próxima rolagem.
- Mapa do D&D: 24×16 na mesa nova, mínimo 18×12 (cada um anda 6 casas, 12 com a Disparada).

**Som e imagem**
- Sons gravados só de licença livre (CC0), com os créditos em `web/public/sons/CREDITOS.txt`.
- Nada de quadros de animação: o boneco ganha movimentos simples e, se o jogador quiser, 3 poses numa imagem só
  (parado, golpe, conjurando), que o navegador separa e alinha.
- Girar o mapa muda só a tela de cada um; o servidor não sabe da rotação.

**Repositório**
- O link do mestre nunca vai para os jogadores.
- A pasta `data/` (mesas, imagens enviadas, log de erros) fica fora do git.

## Feito

**Mesa e telas**
- Preparar × Jogar para o mestre, com menu vertical no Preparar e a gaveta "Ferramentas" no Jogar.
- Paleta de comandos (Ctrl+K ou `/`).
- Mapas salvos: guardar o cenário com nome, abrir, atualizar, renomear e apagar (até 40).
- Girar o mapa de 90 em 90 graus nas duas vistas (⟲ ⟳ ou Q / E), com o tabuleiro virando animado e uma rosa dos
  ventos mostrando onde era o topo.

**Crônica, animação e som**
- Crônica limpa: uma linha por ação, detalhe ao clicar, selos (crítico, aparo, por um fio, explosão, saque),
  separadores de rodada e de vez, filtros Tudo · Ações · Conversa · Destaques, e ela sempre desce quando chega
  coisa nova.
- Poses e movimentos: bote no ataque, brilho ao conjurar, tremida e número de dano em quem apanha, faísca no aparo,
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
