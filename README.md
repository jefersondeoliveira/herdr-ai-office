# herdr-ai-office

Um mod para o [Herdr app](https://herdr.dev/): as sessões dos agentes da sua janela aparecem como pessoas num escritório.

> Estado: a cena já foi conferida numa janela do Herdr. O andar, o chat e o terminal em janela têm testes das regras, mas ainda não foram conferidos numa janela. Se algo aparecer torto, abra uma issue com a saída do `herdr-app check` ou um `herdr-app shot`.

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

- Cada agente é uma pessoa, com um balão sobre a cabeça: o nome e o que está fazendo.
- No topo, a contagem por estado.

| Estado do agente | Onde a pessoa fica | Balão |
|---|---|---|
| trabalhando | num computador da sala do papel, digitando | o título do terminal |
| esperando você | no lugar de trabalho | "❗ esperando você", na cor de alerta, piscando e pulando |
| terminou | vai à sala de reunião avisar | "✅ terminou" |
| ocioso | descansando | o lugar: no sofá, na sinuca, fazendo um café… |

"Terminou" é o estado do Herdr para quem acabou sem você ver. Quando você olha o agente, o Herdr passa a chamá-lo de ocioso, e a pessoa sai da reunião para descansar.

**O papel** sai do nome que você deu ao espaço, à aba ou ao pane:

- com `review` ou `revis`: Sala de reunião;
- com `lab`, `test` ou `qa`: Sala de testes;
- qualquer outro nome: Desenvolvimento.

**Descansar** é ir para o lounge, a copa ou a sala de jogos.

**Andar:** quando o estado muda, a pessoa caminha até o lugar novo, desviando de parede e móvel. Quem tem trabalho vai depressa, quem está ocioso passeia. Agente novo entra pela porta. De vez em quando (mais ou menos uma vez por minuto, cada um), um ocioso levanta e vai para outro lugar de descanso livre.

**Atenção:** além do balão, o contador "esperando você" do topo pisca enquanto houver alguém esperando.

**Lugares:** 9 mesas no desenvolvimento, 6 na sala de testes, 10 cadeiras na reunião e 12 lugares de descanso. Sala cheia manda a pessoa para a sala seguinte. Há 6 figuras: do sétimo agente em diante, elas se repetem.

### Conversar com um agente

Clique numa pessoa ou no balão. Abre o chat ao lado da cena:

- **O que ele diz:** as últimas linhas da tela do terminal do agente, relidas a cada 3 segundos.
- **Mandar um comando:** escreva na caixa e aperte Enter (ou "Enviar"). O texto é colado no terminal do agente, seguido de Enter, como o `hc send` faz.
- **Terminal em janela:** abre o terminal de verdade do agente numa janela solta, ao lado do escritório. Dá para digitar nele. Arraste pela barra do título.
- **Espiar:** a espiada do próprio Herdr sobre a aba.
- **Ir até ele:** o Herdr mostra o pane do agente.

Agente que está **esperando você** tem uma pergunta aberta no terminal. O chat não envia texto para ele, porque o texto responderia a pergunta às cegas: abra o terminal e responda lá.

### O que ficou de fora, em relação à página do lab

O jogo de sinuca, o fliperama aceso, arrastar as pessoas com o mouse, o quadro do Linear e o call center.

## O que o mod acessa

- A lista de agentes do próprio Herdr (`agents()`).
- Com o chat aberto, o `hc` do Herdr (herdr-core), só para o agente clicado: `hc read` para ler a tela do terminal e `hc send` para entregar o que você escreveu.

Não usa rede e não lê arquivo fora da pasta dele. Quem instala o mod pode mandar texto aos próprios agentes por ele: é o mesmo que digitar no terminal.

## Mexer no mod

- `mods/herdr-ai-office/office.js`: as regras (sala, assento, figura, nomes, caminho, passeio). Sem desenho, para poder testar fora do Herdr.
- `mods/herdr-ai-office/main.js`: o desenho e o chat.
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
