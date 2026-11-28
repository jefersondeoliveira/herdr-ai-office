# herdr-ai-office

Um mod para o [Herdr app](https://herdr.dev/): as sessões dos agentes da sua janela aparecem como pessoas num escritório.

> Estado: a cena já foi conferida numa janela do Herdr.  Se algo aparecer torto, abra uma issue com a saída do `herdr-app check` ou um `herdr-app shot`.

## Como usar

O mod vai no computador onde a **janela** do Herdr roda (não no servidor onde os agentes rodam).

1. Baixe o repositório e rode o instalador:

   ```sh
   git clone git@github.com:jefersondeoliveira/herdr-ai-office.git
   cd herdr-ai-office
   ./install.sh
   ```

2. No Herdr, abra a paleta de comandos (**Cmd+Shift+P** no Mac, **Ctrl+Shift+P** no Linux) e escolha uma das entradas:

   - **Escritório virtual: abrir numa aba**
   - **Escritório virtual: abrir por cima** (chamar de novo fecha)

Não precisa reiniciar o Herdr: ele carrega a pasta sozinho.

### Atualizar

```sh
./install.sh --update
```

Baixa a última versão (`git pull`) e troca a instalada.

### Remover

```sh
./install.sh --remove
```

### O que o instalador faz

- Copia `mods/herdr-ai-office` para a pasta de mods do Herdr: `~/.config/herdr-app/mods/` (ou a de `HERDR_APP_HOME`, se você usa).
- Troca a pasta inteira de uma vez, então arquivo antigo não sobra.
- Roda o `herdr-app check` no fim, quando o comando existe, e avisa se o mod não carregou.

Ele é um script de `bash` (Mac e Linux). No Windows, copie a pasta `mods\herdr-ai-office` à mão para a pasta de mods do Herdr.

### Atalho de teclado (opcional)

No `~/.config/herdr-app/keys.json`, na seção `global`, aponte uma tecla livre para o mod. Exemplo:

```json
"ctrl-alt-o": "mod.open:herdr-ai-office"
```

## O que aparece

O escritório inteiro numa cena só: Desenvolvimento, Lounge, Copa, Sala de reunião, Sala de jogos e Sala de testes.

**Duas vistas**, trocadas pelos botões "vista" no topo, à direita: **em ângulo** (a do lab) e **de cima** (a planta em 2D). É o mesmo escritório, com as mesmas pessoas nos mesmos lugares. O Herdr guarda a escolha.

- Cada agente é uma pessoa, com um balão sobre a cabeça.
- No topo, a contagem por estado.

| Estado do agente | Onde a pessoa fica | Segunda linha do balão |
|---|---|---|
| trabalhando | num computador, digitando | o que ele está fazendo |
| esperando você | no computador | "❗ esperando você", na cor de alerta, piscando e pulando |
| terminou | vai à sala de reunião avisar | "✅" e o resumo do que fez |
| ocioso | descansando | o lugar: no sofá, na sinuca, fazendo um café… |

"Terminou" é o estado do Herdr para quem acabou sem você ver. Quando você olha o agente, o Herdr passa a chamá-lo de ocioso, e a pessoa sai da reunião para descansar.

**O balão** tem duas partes:

- **Título:** o nome que você deu ao pane ou, sem ele, o do espaço.
- **Descrição:** sai da tela do terminal do agente. Trabalhando, é a última coisa que ele disse ou fez (a última linha que começa com `●`). Parado, é o resumo que ele mesmo escreve (a linha `※ recap:`) ou, sem resumo, a última fala. Isso segue o formato do Claude Code. Para outro agente, ou sem nada disso na tela, a descrição cai no título do terminal ou no estado.

**Computadores:** quem trabalha senta no Desenvolvimento. Com as 9 mesas ocupadas, vai para as 6 da Sala de testes, que conta como mais desenvolvimento. Ninguém trabalha na sala de reunião: com todos os computadores ocupados, a pessoa espera num lugar de descanso.

**Descansar** é ir para o lounge, a copa ou a sala de jogos.

**Andar:** quando o estado muda, a pessoa caminha até o lugar novo, desviando de parede e móvel. Quem tem trabalho vai depressa, quem está ocioso passeia. Agente novo entra pela porta. De vez em quando (mais ou menos uma vez por minuto, cada um), um ocioso levanta e vai para outro lugar de descanso livre.

**Atenção:** além do balão, o contador "esperando você" do topo pisca enquanto houver alguém esperando.

**As coisas respondem**, como na página do lab: com alguém no fliperama, a tela joga; na sinuca, as bolas rolam; a água borbulha, o café solta vapor e a máquina de lanches acende. É uma versão simples: luzes que piscam e bolas que vão e voltam.

**Lugares:** 15 computadores, 10 cadeiras na reunião e 12 lugares de descanso. Há 6 figuras: do sétimo agente em diante, elas se repetem.

### Falar com um agente

Clique numa pessoa ou no balão. O Herdr abre a espiada naquele agente: o terminal de verdade dele, por cima do escritório. Dá para ler o que ele diz e digitar ali. A própria espiada tem os botões de fechar e de manter como aba.

### O que ficou de fora, em relação à página do lab

A partida de sinuca de verdade (com taco e tacada), arrastar as pessoas com o mouse, o quadro do Linear e o call center. Os nomes das salas também não aparecem.

## O que o mod acessa

- A lista de agentes do próprio Herdr (`agents()`).
- A tela do terminal de cada agente, pelo `hc read` do Herdr (herdr-core): um agente a cada 2 segundos, em rodízio, com a janela visível. Dela sai só a linha da descrição do balão.

Não usa rede, não lê arquivo fora da pasta dele e não escreve em terminal nenhum.

## Mexer no mod

- `mods/herdr-ai-office/office.js`: as regras (sala, assento, figura, nomes, caminho, passeio). Sem desenho, para poder testar fora do Herdr.
- `mods/herdr-ai-office/main.js`: o desenho.
- `mods/herdr-ai-office/mod.json`: as entradas da paleta.
- `mods/herdr-ai-office/scene.js`: a lista das vistas.
- `mods/herdr-ai-office/scene-angle.js`, `scene-top.js` e `mods/herdr-ai-office/art/`: gerados, não edite.

Se renomear a pasta do mod, troque também o nome `MOD` no `main.js` e os nomes no `mod.json`.

Testes das regras (precisa do [Bun](https://bun.sh)):

```sh
bun test
```

### A cena

Um mod do Herdr só posiciona imagens, não pinta pixels. Por isso a arte é gerada antes:

```sh
bun build/generate.js
```

- `build/office-scene.js` desenha o escritório por código (paredes, pisos e móveis, com profundidade por pixel).
- As duas vistas saem desse mesmo desenho: o gerador só troca a projeção (a linha `VIEWS` do `build/generate.js`). Cada vista tem a sua pasta em `art/`.
- `build/generate.js` grava a cena numa imagem e cada figura já sentada em cada assento, com a mesa ou a parede da frente recortada. Os assentos e as salas estão nesse arquivo.
- Quem anda não tem como ser desenhado antes em cada ponto. Então o gerador grava os quadros de caminhada inteiros e, para cada célula do chão, uma "tampa": o pedaço da cena que fica na frente de quem está ali. O mod desenha a pessoa e, por cima, a tampa da célula.
- O chão é uma grade de células de meio metro. O gerador marca as livres e o mod acha o caminho entre elas.

Rode de novo depois de mexer na cena, nos assentos ou nas figuras, e commite o resultado.

## Arte

- A cena é desenhada pelo código deste repositório.
- As seis figuras são do projeto [Pixel Agents](https://github.com/pablodelucca/pixel-agents), de Pablo De Lucca, sob a licença MIT, baseadas no pacote [Metro City](https://jik-a-4.itch.io/metrocity-free-topdown-character-pack), de JIK-A-4. O texto da licença está em `mods/herdr-ai-office/art/LICENSE-pixel-agents.txt`.

## Galeria do Herdr

O repositório segue o formato da galeria de mods do Herdr: a pasta `mods/herdr-ai-office/`, o `RECIPE.md` (o roteiro para um agente reconstruir o mod do zero) e o `preview.png`. Quem usa o Herdr pode pedir ao próprio agente para adicionar o mod a partir do endereço da galeria ou deste repositório.

## Licença

MIT, em `LICENSE`. As figuras têm a licença própria, também MIT (veja "Arte").
