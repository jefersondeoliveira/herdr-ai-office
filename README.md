# herdr-ai-office

A mod for the [Herdr app](https://herdr.dev/): the agents of your window show up as people in a pixel-art office.

![herdr-ai-office](preview.png)

## Install

The mod goes on the computer where the Herdr **window** runs (not on the server where the agents run).

**With your agent:** in Herdr, give your agent this line:

```
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/jefersondeoliveira/herdr-ai-office/tree/main
```

It is the same line the [Herdr mods gallery](https://herdr.dev/mods) gives for each mod. The agent reads Herdr's own guide and copies the mod into place.

**By hand:**

Clone the repository and run the installer:

```sh
git clone https://github.com/jefersondeoliveira/herdr-ai-office.git
cd herdr-ai-office
./install.sh
```

No restart needed: Herdr loads the folder by itself.

### Open

The mod does not open by itself and adds no button to the window. In Herdr, open the command palette (**Cmd+Shift+P** on macOS, **Ctrl+Shift+P** on Linux), type "Office" and pick one:

- **Office: open in a tab**: the office becomes a tab, beside your terminals. Close it like any tab.
- **Office: open on top**: the office covers the window. Calling it again closes it.

It shows the agents of that Herdr window. For a key of your own, see "Keyboard shortcut" below.

### Update

Herdr does not update mods by itself: an installed mod is a copy of the files, and it stays as it is. New versions show up in this repository.

**Installed with your agent:** give it this line. Saying "replacing" matters: by Herdr's guide an agent never overwrites a mod, so the plain install line would add a second copy under another name.

```
Update the herdr-ai-office mod from https://github.com/jefersondeoliveira/herdr-ai-office/tree/main, replacing the installed folder.
```

Or delete `~/.config/herdr-app/mods/herdr-ai-office` and add the mod again.

**Installed by hand:**

```sh
./install.sh --update
```

Pulls the latest version (`git pull`) and replaces the installed one.

Either way the whole folder is replaced, so a change made to the installed files is lost.

### Remove

```sh
./install.sh --remove
```

### What the installer does

- Copies `mods/herdr-ai-office` into Herdr's mods folder: `~/.config/herdr-app/mods/` (or the one under `HERDR_APP_HOME`, if you use it).
- Swaps the whole folder at once, so no old file is left behind.
- Runs `herdr-app check` at the end, when the command exists, and tells you if the mod did not load.

It is a `bash` script (macOS and Linux). On Windows, copy the `mods\herdr-ai-office` folder by hand into Herdr's mods folder.

### Keyboard shortcut (optional)

In `~/.config/herdr-app/keys.json`, in the `global` section, point a free key at the mod. For example:

```json
"ctrl-alt-o": "mod.open:herdr-ai-office"
```

## What you see

The whole office in one scene: Development, Lounge, Kitchen, Meeting room, Games room and Test room.

**Two views**, switched with the "view" buttons at the top right: **angled** and **top-down**. It is the same office, with the same people in the same places. Herdr remembers the choice.

- Each agent is a person, with a bubble over the head.
- At the top, the count per status.

| Agent status | Where the person is | Second line of the bubble |
|---|---|---|
| working | at a computer, typing | what it is doing |
| blocked | at the computer | "❗" and what it wants from you ("approve Write: notes.txt"), in the alert colour, blinking and hopping |
| done | walks to the meeting room to say so | "✅" and a summary of what it did. If it left you a question: "❓" and the question, in the alert colour, blinking and hopping |
| idle | resting | the place: on the sofa, playing pool, making coffee… |

"Done" is Herdr's status for an agent that finished while you were not looking. Once you look at it, Herdr calls it idle, and the person leaves the meeting room to rest.

**The bubble** has two parts:

- **Title:** the name you gave the pane or, without one, the space's.
- **Description:** read from the agent's terminal screen. While working, the last thing it said or did (the last line that starts with `●`). Once stopped, the summary it writes itself (the `※ recap:` line) or, without one, the last thing it said. While it waits for you: what Herdr says it wants (the permission or question it reported) or, without that, the question on its screen; with neither, "waiting for you". This follows Claude Code's screen. For another agent, or with none of that on screen, the description falls back to the terminal's title or the status.

**Computers:** whoever works sits in Development. With its 9 desks taken, they go to the 6 of the Test room, which counts as more development. Nobody works in the meeting room: with every computer taken, the person waits in a place of rest.

**Resting** means the lounge, the kitchen or the games room.

**Walking:** when the status changes, the person walks to the new place, around walls and furniture. Whoever has work hurries, the idle stroll. A new agent comes in by the door. Now and then (about once a minute each), someone idle gets up and goes to another free place of rest.

**Overlapping bubbles:** the bubble of whoever waits for you is always drawn over the others. Of the rest, the one under the mouse comes to the front, so you can read it.

**Attention:** Herdr only calls an agent blocked when a dialog is on its screen. An agent that ends its turn asking you something ("Can I push?", "waiting for your ok") is "done" for Herdr, so the mod reads the last paragraph of its last message: when it ends in a question or says it waits for you (English or Portuguese), that agent counts as waiting for you, in the meeting room, until you look at it. Besides the bubble, the "waiting for you" count at the top blinks while anyone is waiting.

**Things answer** whoever uses them: with someone at the arcade, the screen plays; at the pool table, the balls roll; the water bubbles, the coffee steams and the vending machine lights up. It is a simple version: lights that blink and balls that go back and forth.

**Seats:** 15 computers, 10 chairs in the meeting room and 12 places of rest. There are 6 figures: from the seventh agent on, they repeat.

### Talking to an agent

Click a person or a bubble. Herdr opens its peek on that agent: its real terminal, over the office. You read what it says and type there. The peek has its own buttons to close and to keep as a tab.

### Picking someone up

Press and hold on someone **idle** and drag: they come off the floor, kick, wave their arms and ask for help. Let go, and they land at the free place of rest nearest to the cursor. If work arrives while you hold them, they slap the cursor ("💥 paf!"), get loose and walk to a computer. Whoever works cannot be picked up. A press that does not move is a click.

### Not here

A real game of pool (with a cue and a shot), a kanban board and a call center. The rooms have no name tags.

## What the mod accesses

- Herdr's own list of agents (`agents()`) and, for whoever waits for you, what the agent reported it wants (`terminals()`).
- Each agent's terminal screen, through Herdr's `hc read` (herdr-core): one agent every 2 seconds, in turn, while the window is visible. Only the bubble's description line is taken from it. Whoever starts waiting for you is read first.

It uses no network, reads no file outside its own folder and writes to no terminal.

## Working on the mod

- `mods/herdr-ai-office/office.js`: the rules (room, seat, figure, names, description, path, strolling). No drawing, so they can be tested outside Herdr.
- `mods/herdr-ai-office/main.js`: the drawing and the mouse.
- `mods/herdr-ai-office/mod.json`: the palette entries.
- `mods/herdr-ai-office/scene.js`: the list of views.
- `mods/herdr-ai-office/scene-angle.js`, `scene-top.js` and `mods/herdr-ai-office/art/`: generated, do not edit.

If you rename the mod's folder, change the `MOD` name in `main.js` and the names in `mod.json` too.

Tests of the rules (needs [Bun](https://bun.sh)):

```sh
bun test
```

### The scene

A Herdr mod only places images, it does not paint pixels. So the art is generated beforehand:

```sh
bun build/generate.js
```

- `build/office-scene.js` draws the office in code (walls, floors and furniture, with a depth per pixel).
- Both views come from that same drawing: the generator only changes the projection (the `VIEWS` line of `build/generate.js`). Each view has its folder under `art/`.
- `build/generate.js` writes the scene as one image, and each figure already sitting on each seat, with the desk or wall in front of it cut out. The seats and rooms are in that file.
- Whoever walks cannot be drawn beforehand at every point. So the generator writes the walking frames whole and, for each cell of the floor, a "cover": the bit of the scene that stands in front of someone there. The mod draws the person and, over it, the cover of the cell.
- The floor is a grid of half-unit cells. The generator marks the free ones and the mod finds the way between them.

Run it again after changing the scene, the seats or the figures, and commit the result.

## Art

- The scene is drawn by the code of this repository.
- The six figures are from [Pixel Agents](https://github.com/pablodelucca/pixel-agents), by Pablo De Lucca, under the MIT licence, based on the [Metro City](https://jik-a-4.itch.io/metrocity-free-topdown-character-pack) pack by JIK-A-4. The licence text is in `mods/herdr-ai-office/art/LICENSE-pixel-agents.txt`.

## Herdr mods gallery

The repository follows the format of Herdr's mods gallery: the `mods/herdr-ai-office/` folder, `RECIPE.md` (the brief for an agent to build the mod from scratch) and `preview.png`.

## Licence

MIT, in `LICENSE`. The figures have their own licence, also MIT (see "Art").
