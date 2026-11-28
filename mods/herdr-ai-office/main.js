// herdr-ai-office: the agents of this Herdr window as people in an office. Who works sits at a computer of the room of
// the role; who finished goes to the meeting room to say so; who is idle rests in the lounge, the kitchen or the games
// room, and now and then walks to another place. Who waits for you blinks. A click on a person opens the chat: what
// the agent's terminal says, and a box to send it a message.
//
// What it uses of Herdr: `agents()` for the people; `hc read` and `hc send` (herdr-core's own commands) for the chat,
// only with the agent you clicked. No network, no files.
//
// The scene and the figures are images made beforehand (build/generate.js): each figure is already drawn sitting on
// its seat, with the desk or the wall in front of it cut out. Who walks is a whole figure, and the bit of the scene
// that stands in front of it (its cell's "cover") is drawn again over it.

import { View, div, image } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { agents, theme, run, settings, hc, checking, props, shared, setShared, openOverlay, closeOverlay, window as appWindow } from "herdr";
import { STATUS, names, assign, doing, gist, fit, short, floor, head, advance, wander, spot, tail } from "./office.js";
import { VIEWS, VIEW_NAMES } from "./scene.js";

// The folder of this mod under ~/.config/herdr-app. Renamed the folder? Rename it here too.
const MOD = "herdr-ai-office", ART = `mods/${MOD}/art`;
const BUBBLE_W = 168, BUBBLE_H = 46, HEADER = 30, LINE = 14;
// The scene is a night picture of its own: its colours do not follow the theme.
const NIGHT = "#0d1424", TAG = "#0a0c14", TAG_TEXT = "#e8e6df";
// The office has two views, the angled one and the one from above (scene.js). The rooms, the seats and the floor's
// cells are the same in both; only where they are in the picture changes. The choice is kept by Herdr (`shared`).
const VIEW_KEY = `${MOD}.view`, { SEATS, GRID, SCENE } = VIEWS.angle;
const CAPACITY = Object.fromEntries(Object.entries(SEATS).map(([room, seats]) => [room, seats.length]));
const FREE = floor(GRID), BOX = SCENE.box;
// The walk: a step every STEP ms, and Herdr slides the figure from one cell to the next by itself. Every WANDER
// steps each idle one has a small chance of going somewhere else (about once a minute each). With the chat open,
// the terminal is read again every READ steps.
// Every GIST steps the screen of one agent, each in turn, is read for the line of its bubble.
const STEP = 220, MOVE = { duration: STEP, easing: "linear" }, WANDER = 23, CHANCE = 0.08, READ = 14, GIST = 9;
const WALK = [0, 1, 2, 1];

export default class Office extends View {
  init(given, cx) {
    // The same mod is the title bar of the window that shows an agent's terminal (see `terminal`).
    this.bar = (given ?? props())?.bar ?? null;
    if (this.bar) return;
    this.seats = new Map();
    this.looks = new Map();
    this.moves = new Map();
    this.first = true;
    this.size = null;
    this.ticks = 0;
    this.said = new Map();  // address -> what its screen says it is doing
    this.turn = 0;
    this.open = null;       // the address of the agent whose chat is open
    this.screen = null;     // what its terminal shows
    this.note = "";
    this.input = InputState.new({ placeholder: "O que esse agente deve fazer?" });
    this.input.on("submit", (_e, cx) => this.send(cx));
    if (checking()) return;
    cx.timer.every(STEP, (cx) => this.tick(cx));
  }

  tick(cx) {
    if (appWindow()?.visible === false) return;
    this.ticks++;
    let changed = advance(this.moves, GRID);
    if (this.ticks % WANDER === 0 && wander(agents(), this.seats, this.moves, CAPACITY.idle, CHANCE)) changed = true;
    if (this.open && this.ticks % READ === 0) this.read(cx);
    if (this.ticks % GIST === 0) this.listen(cx);
    if (changed) cx.notify();
  }

  /** Reads one agent's screen, each in turn, for what it is doing (the bubble's second line). */
  listen(cx) {
    const all = agents(); if (all.length === 0 || this.listening) return;
    for (const id of [...this.said.keys()]) if (!all.some((a) => a.address === id)) this.said.delete(id);
    const a = all[this.turn++ % all.length];
    this.listening = true;
    cx.spawn(async (cx) => {
      let said = null;
      try { const r = await hc(["read", a.address, "--json"]); if (r.code === 0) said = gist(JSON.parse(r.stdout).text, a.status === "working"); } catch { /* no screen to read: the bubble says the status */ }
      this.listening = false;
      if ((this.said.get(a.address) ?? null) !== said) { this.said.set(a.address, said); cx.notify(); }
    });
  }

  // ---- The chat ----
  pick(address, cx) {
    this.open = address; this.screen = null; this.note = "";
    this.input.set_value(""); this.input.focus();
    this.read(cx); cx.notify();
  }

  shut(cx) { this.open = null; this.screen = null; this.input.blur(); cx.notify(); }

  /** What the agent's terminal shows now (`hc read`). */
  read(cx) {
    const to = this.open; if (!to || this.reading) return;
    this.reading = true;
    cx.spawn(async (cx) => {
      let text;
      try {
        const r = await hc(["read", to, "--json"]);
        if (r.code !== 0) text = `(não deu para ler o terminal: ${first(r.stderr || r.stdout)})`;
        else try { text = JSON.parse(r.stdout).text ?? ""; } catch { text = r.stdout; }
      } catch (e) { text = `(não deu para ler o terminal: ${first(String(e))})`; }
      this.reading = false;
      if (this.open === to && text !== this.screen) { this.screen = text; cx.notify(); }
    });
  }

  /** The text of the box goes to the agent as `hc send` does it: pasted in its terminal, then Enter. */
  send(cx) {
    const to = this.open, text = this.input.value().trim();
    if (!to || !text || this.sending) return;
    const a = agents().find((x) => x.address === to);
    if (!a) return;
    // A blocked agent has a question open in its terminal: text typed there would answer it. That is for the person
    // to do, looking at the question.
    if (a.status === "blocked") { this.note = "Ele espera uma resposta no terminal: abra o terminal para responder."; cx.notify(); return; }
    this.sending = true; this.note = "enviando…"; cx.notify();
    cx.spawn(async (cx) => {
      try {
        const r = await hc(["send", to, text]);
        if (r.code === 0) { this.note = "✅ entregue"; if (this.open === to) this.input.set_value(""); }
        else this.note = `⚠️ ${first(r.stderr || r.stdout) || "não foi entregue"}`;
      } catch (e) { this.note = `⚠️ ${first(String(e))}`; }
      this.sending = false;
      cx.notify();
      this.read(cx);
    });
  }

  /** The agent's real terminal in a window beside the office: one types there as in its pane. */
  terminal(a, name) {
    openOverlay({ kind: "window", key: `${MOD}-${a.address}`, width: 760, height: 480,
      layout: { type: "column", children: [
        { type: "block", size: { px: 28 }, content: { mod: MOD, props: { bar: a.address, name } } },
        { type: "block", content: { terminal: a.address } }] } });
  }

  render(_cx) {
    const t = theme();
    if (this.bar) return this.titleBar(t);
    const zoom = Number(settings()?.zoom) || 1;
    const size = this.size ? { width: this.size.width / zoom, height: this.size.height / zoom } : { width: 900, height: 640 };
    const all = agents();
    const labels = names(all);
    assign(all, labels, this.seats, this.looks, CAPACITY, SCENE.figures);
    head(all, this.seats, this.moves, (room, i) => SEATS[room][i], GRID, FREE, this.first);
    this.first = false;
    const chat = this.open ? all.find((a) => a.address === this.open) : null;
    if (this.open && !chat) { this.open = null; this.screen = null; }
    const panel = chat ? Math.max(300, Math.min(560, Math.round(size.width * 0.4))) : 0;
    const view = VIEWS[shared(VIEW_KEY)] ? shared(VIEW_KEY) : "angle", V = { ...VIEWS[view], art: `${ART}/${view}` };
    const f = fit(size.width - panel, size.height, V.SCENE, HEADER);
    const count = (status) => all.filter((a) => a.status === status).length;
    const px = (n) => Math.round(n * f.k);

    const header = h_flex().h(HEADER).flex_none().px(10).gap(12).items_center().text_size(12)
      .child(div().font_semibold().text_color(TAG_TEXT).child("Escritório"))
      .children(["working", "blocked", "done", "idle"].map((s) =>
        h_flex().gap(5).items_center()
          .when(s === "blocked" && count(s) > 0, (el) => el.loop("opacity", { from: 0.4, to: 1, period: 900 }))
          .child(div().w(7).h(7).rounded(4).bg(t[s]))
          .child(div().text_color(TAG_TEXT).opacity(s === "blocked" && count(s) > 0 ? 1 : 0.7).child(`${count(s)} ${STATUS[s]}`))))
      .child(div().flex_1())
      .child(div().text_color(TAG_TEXT).opacity(0.6).child("vista"))
      .children(Object.keys(VIEWS).map((v) => div().id(`view-${v}`).px(7).rounded(5).cursor_pointer().border(1).border_color(v === view ? t.accent : TAG)
        .bg(TAG).text_color(TAG_TEXT).opacity(v === view ? 1 : 0.7).hover((st) => st.opacity(1))
        .on_click(() => setShared(VIEW_KEY, v)).child(VIEW_NAMES[v])));

    // Each one where they are: on the seat, or on a cell of the floor on the way to it. Who stands nearer the viewer
    // is drawn later, over who stands behind.
    const people = all.map((a) => {
      const s = this.seats.get(a.address), seat = V.SEATS[s.room][s.index], m = this.moves.get(a.address);
      if (m.seat !== null) return { a, seat, m: null, x: seat.x, y: seat.y, hx: seat.hx, hy: seat.hy, d: seat.d };
      const p = spot(V.GRID, m.cell);
      return { a, seat, m, x: p.x - BOX.left, y: p.y - BOX.up, hx: p.x, hy: p.y - 64, d: p.d };
    }).sort((p, q) => p.d - q.d);

    const scene = div().relative().flex_none().w(f.w).h(f.h)
      .child(image(`${V.art}/scene.png`).absolute().top(0).left(0).w(f.w).h(f.h))
      .children(this.things(V.ITEMS, new Set(people.filter((p) => !p.m && p.seat.act).map((p) => p.seat.act)), f))
      .children(people.flatMap((p) => this.person(p, V, f, px)))
      .children(people.map((p) => this.bubble(p, labels.get(p.a.address), f, t)));

    return v_flex().id("office-root").size_full().bg(NIGHT)
      .on_size_change((s, cx) => { this.size = s; cx.notify(); })
      .child(header)
      .child(h_flex().flex_1().min_h(0).items_start()
        .child(h_flex().flex_1().min_w(0).justify_center().child(scene))
        .when(Boolean(chat), (el) => el.child(this.chat(chat, labels.get(chat.address), panel, size.height - HEADER, t))));
  }

  /**
   * The things that answer whoever uses them, as the lab's page does it: the arcade's screen plays, the pool's balls
   * roll, the water bubbles, the coffee steams, the snack machine's lights run. Little squares that Herdr blinks and
   * moves by itself; with nobody there, only the balls, at rest.
   */
  things(items, used, f) {
    const k = f.k, dot = (x, y, w, h, color) => div().absolute().left(x * k).top(y * k).w(Math.max(1, w * k)).h(Math.max(1, h * k)).bg(color);
    const out = [];
    if (used.has("arcade")) items.arcade.forEach(([x, y, color], i) => out.push(dot(x, y, 2, 2, color).loop("opacity", { from: 0, to: 1, period: 260 + ((i * 97) % 520) })));
    if (used.has("water")) { const [x, y] = items.water; [0, 1, 2].forEach((i) => out.push(dot(x - 3 + i * 2, y - 4, 2, 2, "#d6ecff").loop("top", { from: (y - 4) * k, to: (y - 15) * k, period: 900 + i * 380, easing: "linear" }).loop("opacity", { from: 1, to: 0, period: 900 + i * 380 }))); }
    if (used.has("coffee")) {
      const [x, y] = items.coffee;
      out.push(dot(x - 4, y - 6, 6, 5, "#2a2228"), dot(x - 3, y - 5, 4, 1, "#6b4a3a"));
      [0, 1].forEach((i) => out.push(dot(x - 2 + i * 2, y - 9, 1, 2, "#e8e8e8").loop("top", { from: (y - 9) * k, to: (y - 19) * k, period: 1300 + i * 500, easing: "linear" }).loop("opacity", { from: 0.9, to: 0, period: 1300 + i * 500 })));
    }
    if (used.has("vending")) {
      items.vending.snacks.forEach(([x, y, w, h], i) => out.push(dot(x, y, w, h, "#ffffff").loop("opacity", { from: 0, to: 0.75, period: 500 + ((i * 211) % 900) })));
      const [x, y, w, h] = items.vending.tray; out.push(dot(x, y, w, h, "#ffd75a").loop("opacity", { from: 0, to: 0.9, period: 2400 }));
    }
    const play = used.has("pool");
    items.pool.forEach(([x, y, tx, ty, color], i) => {
      const ball = div().absolute().left((x - 3) * k).top((y - 6) * k).w(6 * k).h(6 * k).rounded(3 * k).bg(color).border(1).border_color("#3a3a3a");
      out.push(play && (tx !== x || ty !== y) ? ball.loop("left", { from: (x - 3) * k, to: (tx - 3) * k, period: 2600 + i * 700 }).loop("top", { from: (y - 6) * k, to: (ty - 6) * k, period: 2600 + i * 700 }) : ball);
    });
    return out;
  }

  /** One person: the figure, and for who walks the covers of the cells it goes through. */
  person({ a, seat, m, x, y }, V, f, px) {
    const look = this.looks.get(a.address), busy = a.status === "working";
    const src = m ? `${V.art}/walk/c${look}-${m.dir}${m.path.length === 0 && m.trail.length === 0 ? 1 : WALK[m.frame % 4]}.png` : `${V.art}/people/${seat.id}-c${look}.png`;
    const figure = div().id(`p-${a.address}`).absolute().left(px(x)).top(px(y)).w(px(BOX.w)).h(px(BOX.h))
      .transition("left", MOVE).transition("top", MOVE)
      .cursor_pointer().on_click((_e, cx) => this.pick(a.address, cx))
      .child(image(src).size_full())
      // At work the hands move: the second frame comes and goes over the first.
      .when(!m && busy && Boolean(seat.sit), (el) => el.child(image(`${V.art}/people/${seat.id}-c${look}b.png`).absolute().top(0).left(0).w(px(BOX.w)).h(px(BOX.h))
        .loop("opacity", { from: 0, to: 1, period: seat.id.startsWith("review") ? 1500 : 640, easing: "linear" })));
    if (!m) return [figure];
    const cells = [...new Set([...m.trail, m.cell])].filter((c) => V.COVERS[c]);
    return [figure, ...cells.map((c) => image(`${V.art}/cover/${c}.png`).absolute().left(V.COVERS[c][0] * f.k).top(V.COVERS[c][1] * f.k).w(SCENE.cover.w * f.k).h(SCENE.cover.h * f.k))];
  }

  /** The name and what the agent is doing, over the head. Who waits for you blinks and hops. */
  bubble({ a, seat, m, hx, hy }, name, f, t) {
    const color = t[a.status] ?? t.unknown, blocked = a.status === "blocked", open = this.open === a.address;
    const left = Math.max(2, Math.min(f.w - BUBBLE_W - 2, Math.round(hx * f.k - BUBBLE_W / 2)));
    const top = Math.max(0, Math.round(hy * f.k - BUBBLE_H - 2));
    return h_flex().id(`bw-${a.address}`).absolute().left(left).top(top).w(BUBBLE_W).h(BUBBLE_H).justify_center().items_end()
      .when(!blocked || Boolean(m), (el) => el.transition("left", MOVE).transition("top", MOVE))
      .when(blocked && !m, (el) => el.loop("top", { from: top, to: top - 5, period: 700 }))
      .child(v_flex().id(`b-${a.address}`).max_w(BUBBLE_W).px(6).py(2).rounded(6).bg(blocked ? t.blocked : t.popover).border(open ? 2 : 1).border_color(open ? t.accent : color).text_size(10)
        .cursor_pointer().on_click((_e, cx) => this.pick(a.address, cx)).hover((s) => s.opacity(0.85))
        .when(blocked, (el) => el.loop("opacity", { from: 0.55, to: 1, period: 900 }))
        .child(h_flex().gap(4).items_center()
          .child(div().w(6).h(6).rounded(3).flex_none().bg(blocked ? NIGHT : color))
          .child(div().font_semibold().text_color(blocked ? NIGHT : t.foreground).truncate().child(short(name, 26))))
        // Up to two lines: what the agent is doing is a sentence.
        .child(div().max_h(24).overflow_hidden().line_height("12px").text_color(blocked ? NIGHT : t.muted).child(short(m && a.status === "idle" ? "🚶 passeando" : doing(a, seat, name, this.said.get(a.address) ?? null), 64))));
  }

  /** The chat with one agent: its terminal's last lines, the box, and the ways to its real terminal. */
  chat(a, name, w, h, t) {
    const color = t[a.status] ?? t.unknown, font = settings()?.font_family;
    const rows = Math.max(4, Math.floor((h - 176) / LINE));
    const lines = this.screen === null ? ["lendo o terminal…"] : tail(this.screen, rows);
    const button = (id, text, action) => h_flex().id(id).h(24).px(8).flex_none().items_center().rounded(6).border(1).border_color(t.border).bg(t.raised)
      .text_size(11).text_color(t.foreground).cursor_pointer().hover((s) => s.bg(t.hover)).on_click(action).child(text);
    return v_flex().id("office-chat").flex_none().w(w).h(h).p(10).gap(8).bg(t.popover).border(1).border_color(t.border).text_color(t.foreground)
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .child(h_flex().flex_none().gap(6).items_center()
        .child(div().w(8).h(8).rounded(4).flex_none().bg(color))
        .child(div().flex_1().min_w(0).truncate().text_size(13).font_semibold().child(name))
        .child(div().flex_none().text_size(11).text_color(t.muted).child(STATUS[a.status] ?? STATUS.unknown))
        .child(button("chat-close", "✕", (_e, cx) => this.shut(cx))))
      .child(h_flex().flex_none().gap(6)
        .child(button("chat-window", "Terminal em janela", () => this.terminal(a, name)))
        .child(button("chat-peek", "Espiar", () => run("terminal.peek", { terminal: a.address })))
        .child(button("chat-go", "Ir até ele", () => run("agent.focus", { terminal: a.address }))))
      .child(v_flex().flex_1().min_h(0).overflow_hidden().justify_end().p(8).rounded(6).bg(t.background).text_size(10.5)
        .when(Boolean(font), (el) => el.font_family(font))
        .children(lines.map((l) => div().h(LINE).flex_none().truncate().text_color(t.foreground).child(l || " "))))
      .child(Input.new(this.input).flex_none().h(32).px(8).rounded(6).border(1).border_color(t.input).bg(t.background).text_size(12).text_color(t.foreground))
      .child(h_flex().flex_none().gap(8).items_center()
        .child(button("chat-send", "Enviar", (_e, cx) => this.send(cx)))
        .child(div().flex_1().min_w(0).truncate().text_size(11).text_color(t.muted).child(this.note || "Enter envia. Chega colado no terminal do agente.")));
  }

  /** The bar of the window that shows an agent's terminal: the name, and the way to close it. The window is dragged by it. */
  titleBar(t) {
    const p = props() ?? {};
    return h_flex().size_full().px(8).gap(8).items_center().bg(t.chrome).text_size(12).text_color(t.foreground)
      .child(div().flex_1().min_w(0).truncate().font_semibold().child(p.name ?? p.bar ?? ""))
      .child(div().id("bar-go").px(6).rounded(4).cursor_pointer().text_color(t.muted).hover((s) => s.bg(t.hover))
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .on_click(() => { run("agent.focus", { terminal: p.bar }); closeOverlay(p.overlay); }).child("ir até ele"))
      .child(div().id("bar-close").px(6).rounded(4).cursor_pointer().hover((s) => s.bg(t.hover))
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .on_click(() => closeOverlay(p.overlay)).child("✕"));
  }
}

const first = (s) => (s ?? "").trim().split("\n")[0].slice(0, 120);
