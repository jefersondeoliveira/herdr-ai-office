// herdr-ai-office: the agents of this Herdr window as people in an office. Who works sits at a computer of the room of
// the role; who finished goes to the meeting room to say so; who is idle rests in the lounge, the kitchen or the games
// room, and now and then walks to another place. Who waits for you blinks. A click on a person opens Herdr's peek
// on that agent: its real terminal over the office, to read and to type in.
//
// What it uses of Herdr: `agents()` for the people, and `hc read` (herdr-core's own command) for the line each
// bubble shows of what its agent is doing. No network, no files.
//
// The scene and the figures are images made beforehand (build/generate.js): each figure is already drawn sitting on
// its seat, with the desk or the wall in front of it cut out. Who walks is a whole figure, and the bit of the scene
// that stands in front of it (its cell's "cover") is drawn again over it.

import { View, div, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { agents, terminals, theme, run, settings, hc, checking, shared, setShared, window as appWindow } from "herdr";
import { STATUS, names, assign, doing, gist, question, wants, pending, fit, short, floor, head, advance, wander, spot, nearest } from "./office.js";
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
// steps each idle one has a small chance of going somewhere else (about once a minute each).
// Every GIST steps the screen of one agent, each in turn, is read for the line of its bubble.
const STEP = 220, MOVE = { duration: STEP, easing: "linear" }, WANDER = 23, CHANCE = 0.08, GIST = 9;
const WALK = [0, 1, 2, 1];
// What someone picked up by the mouse says, in turn.
const HELP = ["🆘 help!", "put me down!", "🆘 somebody help me!", "I was resting!"];

export default class Office extends View {
  init(_props, cx) {
    this.seats = new Map();
    this.looks = new Map();
    this.moves = new Map();
    this.first = true;
    this.size = null;
    this.ticks = 0;
    this.said = new Map();  // address -> what its screen says it is doing
    this.asked = new Map(); // address -> the question on its screen, while it waits for the person
    this.over = null;       // address of the bubble under the mouse: it is drawn over its neighbours
    this.left = new Map();  // address -> what it left for the person to answer, while it is done
    this.turn = 0;
    this.hold = null;       // who is in the air, carried by the mouse: { address, x, y, sx, sy, moved, t0 }
    this.paf = null;        // the slap of who got loose: { x, y, until }
    this.last = null;       // the view and the fit of the last render, for the mouse
    if (checking()) return;
    cx.timer.every(STEP, (cx) => this.tick(cx));
  }

  tick(cx) {
    if (appWindow()?.visible === false) return;
    this.ticks++;
    let changed = advance(this.moves, GRID);
    if (this.ticks % WANDER === 0 && wander(agents().filter((a) => a.address !== this.hold?.address), this.seats, this.moves, CAPACITY.idle, CHANCE)) changed = true;
    if (this.paf && this.ticks >= this.paf.until) { this.paf = null; changed = true; }
    if (this.ticks % GIST === 0) this.listen(cx);
    if (changed) cx.notify();
  }

  // ---- Picking someone up, as on the lab's page: who is idle can be taken by the mouse and carried to another place
  // of rest. In the air they kick, wave and ask for help. Let go, they land at the free place of rest nearest to the
  // cursor. If work comes while they are held, they slap the cursor, get loose and go to it. A press that does not
  // move is a click: the peek. ----
  grab(address) { this.hold = { address, x: null, y: null, sx: null, sy: null, moved: false, t0: this.ticks }; }

  drag(e, cx) {
    const h = this.hold; if (!h || !e.local_position) return;
    if (e.pressed_button !== "left") { this.drop(cx); return; }      // let go outside the window
    const x = e.local_position.x / this.zoom, y = e.local_position.y / this.zoom;
    if (h.sx === null) { h.sx = x; h.sy = y; }
    if (Math.hypot(x - h.sx, y - h.sy) > 5) h.moved = true;
    h.x = x; h.y = y;
    if (h.moved) cx.notify();
  }

  drop(cx) {
    const h = this.hold; if (!h) return;
    this.hold = null;
    if (!h.moved) { if (this.ticks - h.t0 <= 2) this.peek(h.address); return; }
    const s = this.seats.get(h.address), m = this.moves.get(h.address);
    if (s && m && this.last) {
      const { V, f } = this.last, taken = new Set([...this.seats].filter(([id, x]) => id !== h.address && x.room === "idle").map(([, x]) => x.index));
      const i = nearest(V.SEATS.idle, taken, h.x / f.k, h.y / f.k);
      if (i !== null) { const seat = V.SEATS.idle[i]; s.room = "idle"; s.index = i; Object.assign(m, { cell: seat.cell, path: [], goal: seat.id, seat: seat.id, trail: [] }); }
    }
    cx.notify();
  }

  /** Reads one agent's screen, each in turn, for what it is doing (the bubble's second line). */
  listen(cx) {
    const all = agents(); if (all.length === 0 || this.listening) return;
    for (const id of [...this.said.keys()]) if (!all.some((a) => a.address === id)) this.said.delete(id);
    for (const id of [...this.asked.keys()]) if (all.find((a) => a.address === id)?.status !== "blocked") this.asked.delete(id);
    for (const id of [...this.left.keys()]) if (all.find((a) => a.address === id)?.status !== "done") this.left.delete(id);
    // Whoever just started waiting, or just finished, is read first: the person should see what it wants at once.
    const a = all.find((a) => (a.status === "blocked" && !this.asked.has(a.address)) || (a.status === "done" && !this.left.has(a.address))) ?? all[this.turn++ % all.length];
    this.listening = true;
    cx.spawn(async (cx) => {
      let said = null, asked = null, left = null;
      try {
        const r = await hc(["read", a.address, "--json"]);
        if (r.code === 0) { const text = JSON.parse(r.stdout).text; said = gist(text, a.status === "working"); asked = question(text); left = pending(text); }
      } catch { /* no screen to read: the bubble says the status */ }
      this.listening = false;
      let changed = false;
      if ((this.said.get(a.address) ?? null) !== said) { this.said.set(a.address, said); changed = true; }
      if (a.status === "blocked" && this.asked.get(a.address) !== asked) { this.asked.set(a.address, asked); changed = true; }
      if (a.status === "done" && this.left.get(a.address) !== left) { this.left.set(a.address, left); changed = true; }
      if (changed) cx.notify();
    });
  }

  /** A click on a person: Herdr's peek on that agent, its real terminal over the office. */
  peek(address) { run("terminal.peek", { terminal: address }); }

  render(_cx) {
    const t = theme();
    const zoom = this.zoom = Number(settings()?.zoom) || 1;
    const size = this.size ? { width: this.size.width / zoom, height: this.size.height / zoom } : { width: 900, height: 640 };
    const all = agents();
    const labels = names(all);
    assign(all, labels, this.seats, this.looks, CAPACITY, SCENE.figures);
    head(all, this.seats, this.moves, (room, i) => SEATS[room][i], GRID, FREE, this.first);
    this.first = false;
    const view = VIEWS[shared(VIEW_KEY)] ? shared(VIEW_KEY) : "angle", V = { ...VIEWS[view], art: `${ART}/${view}` };
    const f = fit(size.width, size.height, V.SCENE, HEADER);
    // Waiting for the person: blocked on a dialog, or done with a question left to answer.
    const calls = (a) => a.status === "blocked" || (a.status === "done" && Boolean(this.left.get(a.address)));
    const count = (status) => all.filter((a) => (status === "blocked" ? calls(a) : a.status === status && !calls(a))).length;
    const px = (n) => Math.round(n * f.k);

    const header = h_flex().h(HEADER).flex_none().px(10).gap(12).items_center().text_size(12)
      .child(div().font_semibold().text_color(TAG_TEXT).child("Office"))
      .children(["working", "blocked", "done", "idle"].map((s) =>
        h_flex().gap(5).items_center()
          .when(s === "blocked" && count(s) > 0, (el) => el.loop("opacity", { from: 0.4, to: 1, period: 900 }))
          .child(div().w(7).h(7).rounded(4).bg(t[s]))
          .child(div().text_color(TAG_TEXT).opacity(s === "blocked" && count(s) > 0 ? 1 : 0.7).child(`${count(s)} ${STATUS[s]}`))))
      .child(div().flex_1())
      .child(div().text_color(TAG_TEXT).opacity(0.6).child("view"))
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
    this.last = { V, f };
    // Work came for who is in the air (or the agent is gone): a slap on the cursor, and off they go.
    if (this.hold) { const a = all.find((x) => x.address === this.hold.address); if (!a || a.status !== "idle") { if (a && this.hold.moved) this.paf = { x: this.hold.x, y: this.hold.y, until: this.ticks + 4 }; this.hold = null; } }
    const flying = this.hold?.moved ? people.find((p) => p.a.address === this.hold.address) : null, ground = people.filter((p) => p !== flying);

    // Bubbles overlap. Whoever waits for you is drawn last, over the others; of the rest, the one under the mouse.
    const rank = (p) => (calls(p.a) ? 2 : 0) + (p.a.address === this.over ? 1 : 0);
    const front = ground.map((p, i) => [p, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([p]) => p);

    const scene = div().id("office-scene").relative().flex_none().w(f.w).h(f.h)
      .on_window_mouse_move((e, cx) => this.drag(e, cx)).on_window_mouse_up("left", (_e, cx) => this.drop(cx))
      .child(image(`${V.art}/scene.png`).absolute().top(0).left(0).w(f.w).h(f.h))
      .children(this.things(V.ITEMS, new Set(ground.filter((p) => !p.m && p.seat.act).map((p) => p.seat.act)), f))
      .children(ground.flatMap((p) => this.person(p, V, f, px)))
      .children(front.map((p) => this.bubble(p, labels.get(p.a.address), f, t)))
      .when(Boolean(flying), (el) => el.children(this.carried(flying.a, labels.get(flying.a.address), V, f, t)))
      .when(Boolean(this.paf), (el) => el.child(div().absolute().left(this.paf.x - 30).top(this.paf.y - 36 * f.k - 24).px(8).py(2).rounded(6).bg("#ffd166")
        .text_size(13).font_semibold().text_color(NIGHT).child("💥 paf!")));

    return v_flex().id("office-root").size_full().bg(NIGHT)
      .on_size_change((s, cx) => { this.size = s; cx.notify(); })
      .child(header)
      .child(h_flex().flex_1().min_h(0).items_start()
        .child(h_flex().flex_1().min_w(0).justify_center().child(scene)));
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
      .cursor_pointer()
      // Who rests can be picked up: the press starts it, and a press that does not move is the click.
      .when(!m && a.status === "idle", (el) => el.on_mouse_down("left", () => this.grab(a.address)))
      .when(Boolean(m) || a.status !== "idle", (el) => el.on_click(() => this.peek(a.address)))
      .child(image(src).size_full())
      // At work the hands move: the second frame comes and goes over the first.
      .when(!m && busy && Boolean(seat.sit), (el) => el.child(image(`${V.art}/people/${seat.id}-c${look}b.png`).absolute().top(0).left(0).w(px(BOX.w)).h(px(BOX.h))
        .loop("opacity", { from: 0, to: 1, period: seat.id.startsWith("review") ? 1500 : 640, easing: "linear" })));
    if (!m) return [figure];
    const cells = [...new Set([...m.trail, m.cell])].filter((c) => V.COVERS[c]);
    return [figure, ...cells.map((c) => image(`${V.art}/cover/${c}.png`).absolute().left(V.COVERS[c][0] * f.k).top(V.COVERS[c][1] * f.k).w(SCENE.cover.w * f.k).h(SCENE.cover.h * f.k))];
  }

  /** Who is in the air, at the cursor and over everything: the legs kick, the arms wave, the bubble asks for help. */
  carried(a, name, V, f, t) {
    const h = this.hold, k = f.k, look = this.looks.get(a.address), ax = h.x, ay = h.y + 36 * k;      // held by the middle: the feet hang below
    const frame = (n) => image(`${V.art}/walk/c${look}-down${n}.png`).absolute().left(ax - BOX.left * k).top(ay - BOX.up * k).w(BOX.w * k).h(BOX.h * k);
    const arm = (side, from, to) => div().absolute().left(ax + side * 18 * k - (side < 0 ? 4 * k : 0)).top(from).w(4 * k).h(10 * k).bg(SCENE.skins[look])
      .loop("top", { from, to, period: 360, easing: "linear" });
    const left = Math.max(2, Math.min(f.w - BUBBLE_W - 2, Math.round(ax - BUBBLE_W / 2)));
    return [
      frame(0), frame(2).loop("opacity", { from: 0, to: 1, period: 240, easing: "linear" }),
      arm(-1, ay - 48 * k, ay - 34 * k), arm(1, ay - 34 * k, ay - 48 * k),
      h_flex().absolute().left(left).top(Math.max(0, Math.round(ay - 72 * k - BUBBLE_H))).w(BUBBLE_W).h(BUBBLE_H).justify_center().items_end()
        .child(v_flex().max_w(BUBBLE_W).px(6).py(2).rounded(6).bg(t.popover).border(1).border_color(t.blocked).text_size(10)
          .child(div().font_semibold().text_color(t.foreground).truncate().child(short(name, 26)))
          .child(div().text_color(t.muted).frames(HELP, 1400))),
    ];
  }

  /** The name and what the agent is doing, over the head. Who waits for you blinks and hops: blocked on a dialog, or
   *  done with a question left for you. */
  bubble({ a, seat, m, hx, hy }, name, f, t) {
    const owed = a.status === "done" ? this.left.get(a.address) ?? null : null;
    const blocked = a.status === "blocked" || Boolean(owed), color = blocked ? t.blocked : t[a.status] ?? t.unknown;
    const asked = owed ?? (blocked ? wants(terminals().find((x) => x.address === a.address)?.report, this.asked.get(a.address)) : null);
    const left = Math.max(2, Math.min(f.w - BUBBLE_W - 2, Math.round(hx * f.k - BUBBLE_W / 2)));
    const top = Math.max(0, Math.round(hy * f.k - BUBBLE_H - 2));
    return h_flex().id(`bw-${a.address}`).absolute().left(left).top(top).w(BUBBLE_W).h(BUBBLE_H).justify_center().items_end()
      .when(!blocked || Boolean(m), (el) => el.transition("left", MOVE).transition("top", MOVE))
      .when(blocked && !m, (el) => el.loop("top", { from: top, to: top - 5, period: 700 }))
      .child(v_flex().id(`b-${a.address}`).max_w(BUBBLE_W).px(6).py(2).rounded(6).bg(blocked ? t.blocked : t.popover).border(1).border_color(color).text_size(10)
        .cursor_pointer().on_click(() => this.peek(a.address)).hover((s) => s.opacity(0.85))
        .on_hover((hovered, cx) => { const over = hovered ? a.address : this.over === a.address ? null : this.over; if (over !== this.over) { this.over = over; cx.notify(); } })
        .when(blocked, (el) => el.loop("opacity", { from: 0.55, to: 1, period: 900 }))
        .child(h_flex().gap(4).items_center()
          .child(div().w(6).h(6).rounded(3).flex_none().bg(blocked ? NIGHT : color))
          .child(div().font_semibold().text_color(blocked ? NIGHT : t.foreground).truncate().child(short(name, 26))))
        // Up to two lines: what the agent is doing is a sentence.
        .child(div().max_h(24).overflow_hidden().line_height("12px").text_color(blocked ? NIGHT : t.muted).child(short(m && a.status === "idle" ? "🚶 strolling" : doing(a, seat, name, this.said.get(a.address) ?? null, asked), 64))));
  }
}
