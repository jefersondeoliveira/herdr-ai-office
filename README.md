# herdr-ai-office

Um mod para o [Herdr app](https://herdr.dev/): as sessões dos agentes da sua janela aparecem como pessoas num escritório.

> Estado: primeira versão. As regras têm testes, mas o desenho ainda não foi conferido numa janela do Herdr. Se algo aparecer torto, abra uma issue com a saída do `herdr-app check` ou um `herdr-app shot`.

## Como usar

O mod vai no computador onde a **janela** do Herdr roda (não no servidor onde os agentes rodam).

1. Baixe o repositório:

   ```sh
   git clone git@github.com:jefersondeoliveira/herdr-ai-office.git
   cd herdr-ai-office
   ```

2. Copie a pasta do mod para a pasta de mods do Herdr:

   ```sh
   mkdir -p ~/.config/herdr-app/mods
   cp -R mods/herdr-ai-office ~/.config/herdr-app/mods/
   ```

3. Confira se o mod carrega:

   ```sh
   herdr-app check ~/.config/herdr-app/mods/herdr-ai-office
   ```

4. No Herdr, abra a paleta de comandos e escolha uma das entradas:

   - **Escritório virtual: abrir numa aba**
   - **Escritório virtual: abrir por cima** (chamar de novo fecha)

Não precisa reiniciar o Herdr: ele carrega a pasta sozinho.

### Atualizar

```sh
git pull
cp -R mods/herdr-ai-office ~/.config/herdr-app/mods/
```

### Remover

```sh
rm -r ~/.config/herdr-app/mods/herdr-ai-office
```

### Atalho de teclado (opcional)

No `~/.config/herdr-app/keys.json`, na seção `global`, aponte uma tecla livre para o mod. Exemplo:

```json
"ctrl-alt-o": "mod.open:herdr-ai-office"
```

## O que aparece

- Quatro salas: **Desenvolvimento**, **Sala de revisão**, **Sala de testes** e **Copa**.
- Cada agente é uma pessoa, com um balão sobre a cabeça: o nome e o que está fazendo.
- No topo, a contagem por estado.

| Estado do agente | Onde a pessoa fica | Balão |
|---|---|---|
| trabalhando | na sala do papel | o título do terminal |
| esperando você | na sala do papel | "esperando você", piscando |
| terminou | na copa | "terminou" |
| ocioso | na copa | "ocioso" |

**O papel** sai do nome que você deu ao espaço, à aba ou ao pane:

- com `review` ou `revis`: Sala de revisão;
- com `lab`, `test` ou `qa`: Sala de testes;
- qualquer outro nome: Desenvolvimento.

**Clique** numa pessoa ou no balão: o Herdr mostra aquele agente.

Em painel estreito (menos de 520 px), as salas ficam uma embaixo da outra, com rolagem.

## O que o mod acessa

Só a lista de agentes do próprio Herdr (`agents()`). Não usa rede, não roda programa e não lê arquivo fora da pasta dele.

## Mexer no mod

- `mods/herdr-ai-office/office.js`: as regras (sala, assento, figura, nomes). Sem desenho, para poder testar fora do Herdr.
- `mods/herdr-ai-office/main.js`: o desenho.
- `mods/herdr-ai-office/mod.json`: as entradas da paleta.

Se renomear a pasta do mod, troque também o caminho `ART` no `main.js` e os nomes no `mod.json`.

Testes das regras (precisa do [Bun](https://bun.sh)):

```sh
bun test
```

## Arte

As salas, os móveis e os personagens são do projeto [Claude Office](https://github.com/W17ant/Claude-Office), de W17ANT, sob a licença MIT. O texto da licença está em `mods/herdr-ai-office/art/LICENSE-claude-office.txt`.
