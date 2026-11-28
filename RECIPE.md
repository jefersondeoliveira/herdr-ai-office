# herdr-ai-office

Os agentes da janela do Herdr como pessoas num escritório em pixel art. Quem trabalha senta num computador e digita. Quem terminou vai à sala de reunião avisar. Quem está ocioso descansa no lounge, na copa ou na sala de jogos, e de vez em quando passeia. Quem espera você pisca e pula. Um clique na pessoa abre a espiada do Herdr naquele agente.

![herdr-ai-office](preview.png)

## O que você vê

De cima para baixo, sobre um fundo fixo `#0d1424` (a cena é noturna e não segue o tema):

- **Barra do topo, 30 px.** À esquerda, "Escritório" em negrito e a contagem por estado, cada uma com uma bolinha de 7 px na cor do tema para aquele estado: "N trabalhando", "N esperando você", "N terminou", "N ocioso". Texto `#e8e6df`, 12 px. À direita, a palavra "vista" e dois botões: "em ângulo" e "de cima". O botão da vista atual tem a borda na cor `accent` do tema.
- **A cena.** Uma imagem só do escritório inteiro, centralizada, sempre inteira e na proporção certa, do tamanho que couber abaixo da barra. Seis ambientes: Desenvolvimento (9 mesas com computador), Lounge, Copa, Sala de reunião (mesa com 10 cadeiras), Sala de jogos (fliperama e sinuca) e Sala de testes (6 mesas com computador).
- **As pessoas.** Uma figura de pixel art por agente, de 44 × 86 px na medida da cena. Há 6 figuras; do sétimo agente em diante elas se repetem.
- **O balão**, sobre a cabeça de cada pessoa, com até 168 px de largura: fundo `popover` do tema, borda de 1 px na cor do estado, texto de 10 px. Primeira linha: uma bolinha de 6 px na cor do estado e o nome em negrito. Segunda parte, em até duas linhas: o que o agente está fazendo.

Há duas vistas do mesmo escritório, com as mesmas pessoas nos mesmos lugares: **em ângulo** (axonométrica, 1194 × 842) e **de cima** (planta, 1028 × 834).

## Como se comporta

**Por estado do agente:**

- `working`: a pessoa vai a um computador do Desenvolvimento. Com as 9 mesas ocupadas, vai para as 6 da Sala de testes. Com as 15 ocupadas, espera num lugar de descanso. Sentada, digita: um segundo quadro da figura aparece e some sobre o primeiro, a cada 640 ms. O balão mostra o que ela faz.
- `blocked`: fica no computador. O balão inteiro toma a cor `blocked` do tema, com texto escuro, diz "❗ esperando você", pisca (opacidade de 0,55 a 1, a cada 900 ms) e pula 5 px (a cada 700 ms). A contagem "esperando você" da barra também pisca.
- `done`: a pessoa vai a uma cadeira da Sala de reunião. O balão diz "✅" e o resumo do que fez, ou "✅ terminou".
- `idle` (e estado desconhecido): a pessoa vai a um dos 12 lugares de descanso. O balão diz o lugar: "🛋️ no sofá", "🛋️ na poltrona", "💧 pegando água", "🍫 na máquina de lanches", "☕ fazendo um café", "🕹️ no fliperama", "🎱 na sinuca".

**O balão.** O nome é o do pane ou, sem ele, o do espaço. Dois agentes com o mesmo nome ganham " · aba". A descrição sai da tela do terminal: trabalhando, a última linha que começa com `●` ou `⏺`; parado, a linha `※ recap:` ou, sem ela, a última linha com `●`. Sem nada disso, cai no título do terminal (se não repetir o nome) ou no estado.

**Andar.** Quando o estado muda, a pessoa caminha até o lugar novo, desviando de parede e móvel. Quem tem trabalho anda 3 células por passo, quem está ocioso anda 1. Um passo dura 220 ms. Agente novo entra pela porta. Quem já estava lá quando o mod abre começa sentado. Mais ou menos uma vez por minuto, cada ocioso levanta e vai para outro lugar de descanso livre; no caminho o balão diz "🚶 passeando". Quem passa atrás de um móvel ou de uma parede fica escondido por ele.

**Lugares.** Cada agente guarda o lugar e a figura enquanto não muda de sala. Sala cheia manda para a seguinte. Com o escritório inteiro cheio, dois dividem um lugar.

**As coisas respondem** a quem está parado nelas: no fliperama, 12 pontos coloridos piscam na tela; na sinuca, as bolas vão e voltam (sem ninguém, ficam paradas na mesa); na água, 3 bolhas sobem; no café, uma xícara aparece e solta vapor; na máquina de lanches, os 9 lanches e a bandeja acendem.

**Cliques.** Na pessoa ou no balão: `terminal.peek` naquele agente. Nos botões "em ângulo" e "de cima": troca a vista, e a escolha fica guardada. Não há teclas.

**Paleta.** Duas entradas: "Escritório virtual: abrir numa aba" e "Escritório virtual: abrir por cima".

## Feito de

Um mod só, `mods/herdr-ai-office/`, sem layout próprio e sem `props`:

- `mod.json`: `"place": "none"`, título "Escritório" e as duas entradas da paleta (`tab.new {name, mod}` e `mod.open {name}`).
- `main.js`: o desenho. Exporta uma classe que estende `View`.
- `office.js`: as regras, em funções puras (sala, lugar, figura, nomes, descrição, caminho, passeio, encaixe da cena).
- `scene.js`: a lista das duas vistas. `scene-angle.js` e `scene-top.js`: gerados, com o tamanho da cena, os lugares, a grade do chão, as tampas e as posições das coisas animadas.
- `art/<vista>/`: `scene.png` (a cena, no dobro do tamanho), `people/<lugar>-c<figura>.png` e `…b.png` (cada figura já sentada em cada lugar, com o segundo quadro), `walk/c<figura>-<direção><quadro>.png` (caminhada, 4 direções × 3 quadros) e `cover/<célula>.png` (as tampas).

**Do Herdr:** `agents()`, `theme()`, `settings()` (zoom), `shared()` e `setShared()` (a vista, na chave `herdr-ai-office.view`), `checking()`, `window()` (pausa com a janela escondida), `hc(["read", <agente>, "--json"])` e `run("terminal.peek", { terminal })`.

**Programas:** só o `hc read` do herdr-core, um agente a cada 2 segundos, em rodízio, para a descrição do balão. Não usa rede, não escreve em terminal e não lê arquivo fora da pasta do mod.

**Movimento, tudo nativo:** `.transition("left" | "top", { duration: 220, easing: "linear" })` nas pessoas e nos balões, `.loop("opacity" | "left" | "top", …)` no resto. Um `cx.timer.every(220)` dá os passos e só chama `cx.notify()` quando alguém andou.

**Arte.** A cena é desenhada por código no repositório de origem (`build/office-scene.js`, um rasterizador com profundidade por pixel) e gravada em imagens por `build/generate.js`. As seis figuras são do Pixel Agents, de Pablo De Lucca, licença MIT (o texto está em `art/LICENSE-pixel-agents.txt`). Sem essa arte pronta, uma construção do zero precisa desenhar a própria cena e as próprias figuras.

## Cuidado com

- **Um mod não pinta pixels, só posiciona imagens.** Por isso cada figura é gravada antes, já sentada em cada lugar, com o móvel da frente recortado. São 37 lugares × 6 figuras, com dois quadros para quem senta.
- **Quem anda não tem imagem recortada.** A figura de caminhada é inteira. Para escondê-la atrás dos móveis, cada célula do chão tem uma "tampa": o pedaço da cena que fica na frente de quem está ali. O mod desenha a pessoa e, logo depois, as tampas das células por onde ela passou naquele passo.
- **A ordem do desenho importa.** As pessoas são ordenadas por profundidade (quem está mais perto do observador por último), e as tampas de cada uma vêm junto com ela.
- **`.transition` precisa de `.id()` fixo** por agente, senão não há deslize. A figura sentada e a de caminhada usam a mesma caixa, com os pés no mesmo ponto, para a troca de imagem não dar salto.
- **Um elemento com `.loop("top")` não pode ter também `.transition("top")`.** O balão de quem espera pula; os outros deslizam.
- **Nada de timer para animar.** O timer só dá o passo da caminhada. Piscar, digitar e as coisas da sala são `.loop`.
- **`on_size_change` vem em pixels da janela:** divida por `settings().zoom`.
- **O caminho da arte** é relativo à pasta do Herdr (`mods/herdr-ai-office/art/…`). Renomeou a pasta do mod? Troque a constante `MOD` no `main.js` e os nomes no `mod.json`.
- **A descrição do balão segue o formato da tela do Claude Code** (`●` e `※ recap:`). Para outro agente, ela cai no título do terminal ou no estado.
- **Limites:** 15 computadores, 10 cadeiras de reunião, 12 lugares de descanso, 6 figuras. A sinuca não é uma partida: as bolas só vão e voltam.
- **Textos em português do Brasil.**

## Pronto quando

- `herdr-app check mods/herdr-ai-office` passa.
- A paleta mostra as duas entradas, e cada uma abre o escritório.
- Com a janela larga ou estreita, a cena aparece inteira e na proporção.
- Cada agente da janela tem uma pessoa e um balão com o nome dele.
- Um agente que começa a trabalhar caminha até um computador e digita; ao terminar sem você olhar, vai à sala de reunião; depois que você olha, vai descansar.
- Um agente que espera você tem o balão na cor de alerta, piscando e pulando, e a contagem da barra pisca.
- Quem passa atrás de uma mesa ou de uma parede fica escondido por ela.
- O balão de quem trabalha mostra a última fala da tela do terminal.
- Com alguém no fliperama, na sinuca, na água, no café ou na máquina de lanches, a coisa se mexe.
- Um clique numa pessoa abre a espiada naquele agente.
- Os botões "em ângulo" e "de cima" trocam a vista, e a escolha continua depois de fechar e abrir.
