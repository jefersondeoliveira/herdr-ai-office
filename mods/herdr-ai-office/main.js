// Escritório virtual: the agents of this Herdr window as people in an office. Who works sits in the room of the
// role, who waits for you stays there with a blinking bubble, who finished or is idle goes to the copa. A click on
// a person takes you to the agent. Everything comes from Herdr's own `agents()`: no server, no network, no files.

import { View, div, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { agents, theme, run, settings } from "herdr";
import { ROOMS, CHARS, PERSON_H, STATUS, W, roomOf, names, assign, seatAt, furniture, figure, fit, cleanTitle, short } from "./office.js";

// The folder of this mod under ~/.config/herdr-app. Renamed the folder? Rename it here too.
const ART = "mods/herdr-ai-office/art";
const BUBBLE_W = 132;

export default class Escritorio extends View {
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
    assign(all, labels, this.seats, this.looks);
    const f = fit(size.width, size.height);
    const count = (status) => all.filter((a) => a.status === status).length;

    const header = h_flex().h(30).flex_none().px(10).gap(12).items_center().text_size(12)
      .child(div().font_semibold().text_color(t.foreground).child("Escritório"))
      .children(["working", "blocked", "done", "idle"].map((s) =>
        h_flex().gap(5).items_center()
          .child(div().w(7).h(7).rounded(4).bg(t[s]))
          .child(div().text_color(t.muted).child(`${count(s)} ${STATUS[s]}`))));

    const rooms = ROOMS.map((room) => this.room(room, all.filter((a) => roomOf(a) === room.id), labels, f, t));
    const rows = [];
    for (let i = 0; i < rooms.length; i += f.cols) rows.push(h_flex().gap(f.gap).flex_none().children(rooms.slice(i, i + f.cols)));

    return v_flex().id("escritorio-root").size_full().bg(t.canvas)
      .on_size_change((s, cx) => { this.size = s; cx.notify(); })
      .child(header)
      .child(v_flex().id("escritorio-rooms").flex_1().overflow_y_scrollbar().px(f.gap).pb(f.gap).gap(f.gap).children(rows));
  }

  room(room, people, labels, f, t) {
    const k = f.roomW / W;
    // What stands lower on the floor is drawn later, over what stands behind it.
    const things = furniture(room.id, people.length).map((it) => ({ y: it.y, el: this.sprite(`${ART}/${it.file}`, it, it.height, k) }));
    const bubbles = [];
    for (const a of people) {
      const seat = this.seats.get(a.address), spot = seatAt(room.id, seat.index, people.length);
      const char = CHARS[this.looks.get(a.address)];
      const go = () => run("agent.focus", { terminal: a.address });
      things.push({
        y: spot.at.y,
        el: this.box(div().id(`p-${a.address}`).cursor_pointer().on_click(go), { ...char, ...spot.at }, PERSON_H, k)
          .child(image(`${ART}/${figure(char.id, spot.dir)}`).size_full()),
      });
      bubbles.push({ y: spot.at.y, el: this.bubble(a, labels.get(a.address), spot.at, f, k, t, go) });
    }
    const byDepth = (a, b) => a.y - b.y;
    return div().relative().flex_none().w(f.roomW).h(f.roomH).rounded(8).overflow_hidden().bg(t.surface)
      .child(image(`${ART}/${room.art}`).absolute().top(0).left(0).w(f.roomW).h(f.roomH))
      .children(things.sort(byDepth).map((x) => x.el))
      .children(bubbles.sort(byDepth).map((x) => x.el))
      .child(h_flex().absolute().top(6).left(8).gap(6).px(6).rounded(4).bg(t.popover).text_size(11)
        .child(div().font_semibold().text_color(t.foreground).child(room.name))
        .child(div().text_color(t.muted).child(String(people.length))));
  }

  /** An image standing on the floor: (x, y) is where its feet are, in the room's own pixels. */
  sprite(path, it, height, k) {
    return this.box(image(path), it, height, k);
  }

  /** Puts an element where an image of `it.w` x `it.h`, drawn `height` tall, stands with its feet on (x, y). */
  box(el, it, height, k) {
    const w = (it.w * height) / it.h;
    return el.absolute().left(Math.round((it.x - w / 2) * k)).top(Math.round((it.y - height) * k)).w(Math.round(w * k)).h(Math.round(height * k));
  }

  /** The name and what the agent is doing, over the head. */
  bubble(a, name, at, f, k, t, go) {
    const color = t[a.status] ?? t.unknown;
    const title = a.status === "working" ? cleanTitle(a.title) : "";
    const doing = title ? short(title, 34) : (STATUS[a.status] ?? STATUS.unknown);
    const left = Math.max(2, Math.min(f.roomW - BUBBLE_W - 2, Math.round(at.x * k - BUBBLE_W / 2)));
    const bottom = Math.min(f.roomH - 34, Math.round(f.roomH - (at.y - PERSON_H) * k + 2));
    return h_flex().absolute().left(left).bottom(bottom).w(BUBBLE_W).justify_center()
      .child(v_flex().id(`b-${a.address}`).max_w(BUBBLE_W).px(6).py(2).rounded(6).bg(t.popover).border(1).border_color(color).text_size(10)
        .cursor_pointer().on_click(go).hover((s) => s.bg(t.hover))
        .when(a.status === "blocked", (el) => el.loop("opacity", { from: 0.45, to: 1, period: 900 }))
        .child(h_flex().gap(4).items_center()
          .child(div().w(6).h(6).rounded(3).flex_none().bg(color))
          .child(div().font_semibold().text_color(t.foreground).truncate().child(short(name, 22))))
        .child(div().text_color(t.muted).truncate().child(doing)));
  }
}
