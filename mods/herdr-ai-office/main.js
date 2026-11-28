// herdr-ai-office: the agents of this Herdr window as people in an office. Who works sits at a desk of the room of
// the role, who waits for you stays there with a blinking bubble, who finished or is idle rests in the lounge, the
// kitchen or the games room. A click on a person takes you to the agent. Everything comes from Herdr's own
// `agents()`: no server, no network, no files.
//
// The scene and the figures are images made beforehand (build/generate.js): each figure is already drawn sitting on
// its seat, with the desk or the wall in front of it cut out. Here one image only goes over the other.

import { View, div, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { agents, theme, run, settings } from "herdr";
import { STATUS, names, assign, doing, fit, short } from "./office.js";
import { SCENE, SEATS, LABELS } from "./scene.js";

// The folder of this mod under ~/.config/herdr-app. Renamed the folder? Rename it here too.
const ART = "mods/herdr-ai-office/art";
const BUBBLE_W = 140;
// The scene is a night picture of its own: its colours do not follow the theme.
const NIGHT = "#0d1424", TAG = "#0a0c14", TAG_TEXT = "#e8e6df";
const CAPACITY = Object.fromEntries(Object.entries(SEATS).map(([room, seats]) => [room, seats.length]));

export default class Office extends View {
  init(_props, _cx) {
    this.seats = new Map();
    this.looks = new Map();
    this.size = null;
  }

  render(_cx) {
    const t = theme();
    const zoom = Number(settings()?.zoom) || 1;
    const size = this.size ? { width: this.size.width / zoom, height: this.size.height / zoom } : { width: 900, height: 640 };
    const all = agents();
    const labels = names(all);
    assign(all, labels, this.seats, this.looks, CAPACITY, SCENE.figures);
    const f = fit(size.width, size.height, SCENE);
    const count = (status) => all.filter((a) => a.status === status).length;

    const header = h_flex().h(30).flex_none().px(10).gap(12).items_center().text_size(12)
      .child(div().font_semibold().text_color(TAG_TEXT).child("Escritório"))
      .children(["working", "blocked", "done", "idle"].map((s) =>
        h_flex().gap(5).items_center()
          .child(div().w(7).h(7).rounded(4).bg(t[s]))
          .child(div().text_color(TAG_TEXT).opacity(0.7).child(`${count(s)} ${STATUS[s]}`))));

    // Who stands lower in the picture is drawn later, over who stands behind.
    const people = all.map((a) => { const s = this.seats.get(a.address); return { a, seat: SEATS[s.room][s.index] }; }).sort((p, q) => p.seat.feet - q.seat.feet);
    const px = (n) => Math.round(n * f.k);

    const scene = div().relative().flex_none().w(f.w).h(f.h)
      .child(image(`${ART}/scene.png`).absolute().top(0).left(0).w(f.w).h(f.h))
      .children(LABELS.map((l) => div().absolute().left(px(l.x)).top(px(l.y)).px(5).rounded(4).bg(TAG).opacity(0.85)
        .text_size(10).font_semibold().text_color(TAG_TEXT).child(l.text)))
      .children(people.map(({ a, seat }) =>
        div().id(`p-${a.address}`).absolute().left(px(seat.x)).top(px(seat.y)).w(px(seat.w)).h(px(seat.h))
          .cursor_pointer().on_click(() => run("agent.focus", { terminal: a.address }))
          .child(image(`${ART}/people/${seat.id}-c${this.looks.get(a.address)}.png`).size_full())))
      .children(people.map(({ a, seat }) => this.bubble(a, labels.get(a.address), seat, f, t)));

    return v_flex().id("office-root").size_full().bg(NIGHT)
      .on_size_change((s, cx) => { this.size = s; cx.notify(); })
      .child(header)
      .child(h_flex().flex_none().justify_center().child(scene));
  }

  /** The name and what the agent is doing, over the head. */
  bubble(a, name, seat, f, t) {
    const color = t[a.status] ?? t.unknown;
    const left = Math.max(2, Math.min(f.w - BUBBLE_W - 2, Math.round(seat.hx * f.k - BUBBLE_W / 2)));
    const bottom = Math.min(f.h - 30, Math.round(f.h - seat.hy * f.k + 2));
    return h_flex().absolute().left(left).bottom(bottom).w(BUBBLE_W).justify_center()
      .child(v_flex().id(`b-${a.address}`).max_w(BUBBLE_W).px(6).py(2).rounded(6).bg(t.popover).border(1).border_color(color).text_size(10)
        .cursor_pointer().on_click(() => run("agent.focus", { terminal: a.address })).hover((s) => s.bg(t.hover))
        .when(a.status === "blocked", (el) => el.loop("opacity", { from: 0.45, to: 1, period: 900 }))
        .child(h_flex().gap(4).items_center()
          .child(div().w(6).h(6).rounded(3).flex_none().bg(color))
          .child(div().font_semibold().text_color(t.foreground).truncate().child(short(name, 22))))
        .child(div().text_color(t.muted).truncate().child(doing(a, seat))));
  }
}
