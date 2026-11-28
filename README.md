# herdr-ai-office

Um mod para o [Herdr app](https://herdr.dev/): as sessões dos agentes da sua janela aparecem como pessoas num escritório.

> Estado: primeira versão. As regras têm testes, mas o desenho ainda não foi conferido numa janela do Herdr. Se algo aparecer torto, abra uma issue com a saída do `herdr-app check` ou um `herdr-app shot`.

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

O escritório inteiro numa cena só, vista em ângulo: Desenvolvimento, Lounge, Copa, Sala de reunião, Sala de jogos e Sala de testes.

- Cada agente é uma pessoa, com um balão sobre a cabeça: o nome e o que está fazendo.
- No topo, a contagem por estado.

| Estado do agente | Onde a pessoa fica | Balão |
|---|---|---|
| trabalhando | numa mesa da sala do papel | o título do terminal |
| esperando você | numa mesa da sala do papel | "esperando você", piscando |
| terminou | descansando | "terminou" |
| ocioso | descansando | o lugar: no sofá, na sinuca, fazendo um café… |

**O papel** sai do nome que você deu ao espaço, à aba ou ao pane:

- com `review` ou `revis`: Sala de reunião;
- com `lab`, `test` ou `qa`: Sala de testes;
- qualquer outro nome: Desenvolvimento.

**Descansar** é ir para o lounge, a copa ou a sala de jogos.

**Clique** numa pessoa ou no balão: o Herdr mostra aquele agente.

**Lugares:** 9 mesas no desenvolvimento, 6 na sala de testes, 10 cadeiras na reunião e 12 lugares de descanso. Sala cheia manda a pessoa para a sala seguinte. Há 6 figuras: do sétimo agente em diante, elas se repetem.

As pessoas ficam paradas no lugar: não andam nem digitam.

## O que o mod acessa

Só a lista de agentes do próprio Herdr (`agents()`). Não usa rede, não roda programa e não lê arquivo fora da pasta dele.

## Mexer no mod

- `mods/herdr-ai-office/office.js`: as regras (sala, assento, figura, nomes). Sem desenho, para poder testar fora do Herdr.
- `mods/herdr-ai-office/main.js`: o desenho.
- `mods/herdr-ai-office/mod.json`: as entradas da paleta.
- `mods/herdr-ai-office/scene.js` e `mods/herdr-ai-office/art/`: gerados, não edite.

Se renomear a pasta do mod, troque também o caminho `ART` no `main.js` e os nomes no `mod.json`.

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
- `build/generate.js` grava a cena numa imagem e cada figura já sentada em cada assento, com a mesa ou a parede da frente recortada. Os assentos e as salas estão nesse arquivo.

Rode de novo depois de mexer na cena, nos assentos ou nas figuras, e commite o resultado.

## Arte

- A cena é desenhada pelo código deste repositório.
- As seis figuras são do projeto [Pixel Agents](https://github.com/pablodelucca/pixel-agents), de Pablo De Lucca, sob a licença MIT, baseadas no pacote [Metro City](https://jik-a-4.itch.io/metrocity-free-topdown-character-pack), de JIK-A-4. O texto da licença está em `mods/herdr-ai-office/art/LICENSE-pixel-agents.txt`.
