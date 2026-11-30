# herdr-ai-office

The agents of the Herdr window as people in a pixel-art office. Whoever works sits at a computer and types. Whoever finished walks to the meeting room to say so. Whoever is idle rests in the lounge, the kitchen or the games room, and now and then strolls to another place. Whoever waits for you blinks and hops. A click on a person opens Herdr's peek on that agent, and someone idle can be picked up with the mouse.

![herdr-ai-office](preview.png)

## What you see

Top to bottom, over a fixed `#0d1424` background (the scene is a night picture and does not follow the theme):

- **Top bar, 30 px.** On the left, "Office" in semibold and the count per status, each with a 7 px dot in the theme's colour for that status: "N working", "N waiting for you", "N done", "N idle". Text `#e8e6df`, 12 px. On the right, the word "view" and two buttons: "angled" and "top-down". The button of the current view has its border in the theme's `accent`.
- **The scene.** One image of the whole office, centred, always whole and in proportion, as large as fits under the bar. Six rooms: Development (9 desks with a computer), Lounge, Kitchen, Meeting room (a table with 10 chairs), Games room (arcade and pool table) and Test room (6 desks with a computer).
- **The people.** One pixel-art figure per agent, 44 × 86 px in the scene's own measure. There are 6 figures; from the seventh agent on they repeat.
- **The bubble**, over each person's head, up to 168 px wide: the theme's `popover` background, a 1 px border in the status colour, 10 px text. First line: a 6 px dot in the status colour and the name in semibold. Then, in up to two lines: what the agent is doing.

There are two views of the same office, with the same people in the same places: **angled** (axonometric, 1194 × 842) and **top-down** (a plan, 1028 × 834).

## How it behaves

**Per agent status:**

- `working`: the person goes to a computer in Development. With its 9 desks taken, to the 6 of the Test room. With all 15 taken, they wait in a place of rest. Seated, they type: a second frame of the figure fades in and out over the first, every 640 ms. The bubble shows what the agent is doing.
- `blocked`: stays at the computer. The whole bubble takes the theme's `blocked` colour, with dark text, says "❗" and what the agent wants (or "❗ waiting for you"), blinks (opacity 0.55 to 1, every 900 ms) and hops 5 px (every 700 ms). The "waiting for you" count in the bar blinks too.
- `done`: the person walks to a chair of the Meeting room. The bubble says "✅" and a summary of what it did, or "✅ done". When the last paragraph of the agent's last message ends in "?" or says it waits for the person (a short list of phrases in English and Portuguese, such as "waiting for you", "your ok", "let me know", "esperando o seu"), the bubble says "❓" and that paragraph, looks and moves like a blocked one, and the agent is counted under "waiting for you" and not under "done".
- `idle` (and unknown status): the person goes to one of the 12 places of rest. The bubble says the place: "🛋️ on the sofa", "🛋️ in the armchair", "💧 getting water", "🍫 at the vending machine", "☕ making coffee", "🕹️ at the arcade", "🎱 playing pool".

**The bubble.** The name is the pane's or, without one, the space's. Two agents with the same name get " · tab" added. The description comes from the terminal's screen: while working, the last line that starts with `●` or `⏺`; once stopped, the `※ recap:` line or, without one, the last `●` line. While blocked: the `msg` of the agent's report in `terminals()` (as in "approve Write: notes.txt"), with each file path cut to the file's name; without one, the last line ending in "?" right above the numbered choices at the end of the screen; with neither, "waiting for you". An agent that just got blocked is read before the others. With none of that, it falls back to the terminal's title (unless it only repeats the name) or the status.

**Walking.** When the status changes, the person walks to the new place, around walls and furniture. Whoever has work moves 3 cells a step, the idle 1. A step lasts 220 ms. A new agent comes in by the door. Whoever is already there when the mod opens starts seated. About once a minute, each idle one gets up and goes to another free place of rest; on the way the bubble says "🚶 strolling". Whoever passes behind a piece of furniture or a wall is hidden by it.

**Seats.** Each agent keeps its seat and its figure while it stays in the same room. A full room sends people to the next one. With the whole office full, two share a seat.

**Things answer** whoever stands at them: at the arcade, 12 coloured dots blink on the screen; at the pool table, the balls go back and forth (with nobody there, they rest on the table); at the water cooler, 3 bubbles rise; at the coffee, a cup appears and steams; at the vending machine, the 9 snacks and the tray light up.

**Clicks.** On a person or a bubble: `terminal.peek` on that agent. On the "angled" and "top-down" buttons: the view changes, and the choice is kept. There are no keys.

**Picking someone up.** Press and hold on someone idle and seated, then drag: the figure follows the cursor over everything, its legs kick (two walking frames fading into each other every 240 ms), two arms wave up and down (every 360 ms) and the bubble cycles "🆘 help!", "put me down!", "🆘 somebody help me!", "I was resting!" every 1400 ms. On release, the person lands at the free place of rest nearest to the cursor. If the agent stops being idle while held, a yellow "💥 paf!" bubble shows at the cursor for about a second, the person gets loose and walks to its new place. A press that moves less than 5 px is a click.

**Palette.** Two entries: "Office: open in a tab" and "Office: open on top".

## Built from

One mod, `mods/herdr-ai-office/`, with no layout of its own and no `props`:

- `mod.json`: `"place": "none"`, the title "Office" and the two palette entries (`tab.new {name, mod}` and `mod.open {name}`).
- `main.js`: the drawing and the mouse. Exports a class that extends `View`.
- `office.js`: the rules, as pure functions (room, seat, figure, names, description, path, strolling, nearest place, fitting the scene).
- `scene.js`: the list of the two views. `scene-angle.js` and `scene-top.js`: generated, with the scene's size, the seats, the floor's grid, the covers and the places of the animated things.
- `art/<view>/`: `scene.png` (the scene, at twice the size), `people/<seat>-c<figure>.png` and `…b.png` (each figure already sitting on each seat, with its second frame), `walk/c<figure>-<direction><frame>.png` (walking, 4 directions × 3 frames) and `cover/<cell>.png` (the covers).

**From Herdr:** `agents()`, `terminals()` (only each one's `report.msg`), `theme()`, `settings()` (zoom), `shared()` and `setShared()` (the view, under the key `herdr-ai-office.view`), `checking()`, `window()` (pauses while the window is hidden), `hc(["read", <agent>, "--json"])` and `run("terminal.peek", { terminal })`.

**Programs:** only herdr-core's `hc read`, one agent every 2 seconds, in turn, for the bubble's description. No network, no writing to any terminal, no file read outside the mod's folder.

**Motion, all native:** `.transition("left" | "top", { duration: 220, easing: "linear" })` on people and bubbles, `.loop("opacity" | "left" | "top", …)` and `.frames(…)` for the rest. One `cx.timer.every(220)` gives the steps and only calls `cx.notify()` when someone moved.

**Mouse:** `.on_mouse_down("left", …)` on an idle person starts the hold; `.on_window_mouse_move(…)` and `.on_window_mouse_up("left", …)` on the scene follow and end it, with `local_position` divided by the zoom.

**Art.** The scene is drawn in code in the source repository (`build/office-scene.js`, a rasteriser with a depth per pixel) and written to images by `build/generate.js`. The six figures are from Pixel Agents, by Pablo De Lucca, MIT licence (the text is in `art/LICENSE-pixel-agents.txt`). Without this ready art, a build from scratch has to draw its own scene and figures.

## Watch out

- **A mod places images, it does not paint pixels.** So each figure is written beforehand, already sitting on each seat, with the furniture in front cut out: 37 seats × 6 figures, with two frames for whoever sits.
- **Whoever walks has no cut-out image.** The walking figure is whole. To hide it behind furniture, each cell of the floor has a "cover": the bit of the scene that stands in front of someone there. The mod draws the person and, right after, the covers of the cells it went through in that step.
- **Drawing order matters.** People are sorted by depth (whoever is nearer the viewer last), and each one's covers come with it. Bubbles are drawn after all people, in the same order, except: the bubbles of whoever waits for you come last (always on top), and among the others the one under the mouse (`.on_hover`) is raised over its neighbours.
- **`.transition` needs a fixed `.id()`** per agent, or nothing slides. The seated figure and the walking one use the same box, with the feet at the same point, so the image swap does not jump.
- **An element with `.loop("top")` cannot also have `.transition("top")`.** The bubble of whoever waits hops; the others slide.
- **No timer for animation.** The timer only gives the walking step. Blinking, typing and the things of the room are `.loop`.
- **A person that can be picked up has no `on_click`:** the mouse-up handler decides between a click and a drop, or both would fire.
- **`on_size_change` and mouse positions come in window pixels:** divide by `settings().zoom`.
- **The art's path** is relative to Herdr's home (`mods/herdr-ai-office/art/…`). Renamed the mod's folder? Change the `MOD` constant in `main.js` and the names in `mod.json`.
- **The bubble's description follows Claude Code's screen** (`●` and `※ recap:`). For another agent it falls back to the terminal's title or the status.
- **Limits:** 15 computers, 10 meeting chairs, 12 places of rest, 6 figures. Pool is not a game: the balls only go back and forth.

## Done when

- `herdr-app check mods/herdr-ai-office` passes.
- The palette shows the two entries, and each opens the office.
- With a wide or a narrow window, the scene shows whole and in proportion.
- Each agent of the window has a person and a bubble with its name.
- An agent that starts working walks to a computer and types; when it finishes without you looking, it walks to the meeting room; after you look, it goes to rest.
- An agent that waits for you has its bubble in the alert colour, blinking and hopping, and the count in the bar blinks. The bubble says what it wants, as in "❗ approve Write: notes.txt".
- Whoever passes behind a desk or a wall is hidden by it.
- The bubble of whoever works shows the last thing said on the terminal's screen.
- With someone at the arcade, the pool table, the water, the coffee or the vending machine, the thing moves.
- A click on a person opens the peek on that agent.
- Dragging someone idle lifts them, kicking and asking for help, and dropping lands them at the nearest free place of rest.
- The "angled" and "top-down" buttons change the view, and the choice is still there after closing and opening.
