import { describe, expect, test } from "bun:test";
import { advance, assign, cleanTitle, doing, fit, floor, head, names, roleOf, roomOf, route, spot, tail, wander } from "../mods/herdr-ai-office/office.js";
import { VIEWS, VIEW_NAMES } from "../mods/herdr-ai-office/scene.js";

const { COVERS, GRID, LABELS, SCENE, SEATS } = VIEWS.angle;

const agent = (address, space, status = "working", extra = {}) =>
  ({ address, status, space_name: space, tab_name: "1", pane_name: null, title: "", ...extra });
const CAPACITY = Object.fromEntries(Object.entries(SEATS).map(([room, seats]) => [room, seats.length]));
const seat = (agents, seats = new Map(), looks = new Map(), capacity = CAPACITY) => { assign(agents, names(agents), seats, looks, capacity, SCENE.figures); return { seats, looks }; };

describe("the office rules", () => {
  test("the role comes from the names: review, test, and the rest codes", () => {
    expect(roleOf(agent("t1", "reviewer"))).toBe("review");
    expect(roleOf(agent("t2", "revisão"))).toBe("review");
    expect(roleOf(agent("t3", "lab"))).toBe("test");
    expect(roleOf(agent("t4", "QA"))).toBe("test");
    expect(roleOf(agent("t5", "builder A"))).toBe("dev");
    expect(roleOf(agent("t6", "planner"))).toBe("dev");
    // "lab" inside another word is not the lab
    expect(roleOf(agent("t7", "colaboracao"))).toBe("dev");
    expect(roleOf(agent("t8", "workspace", "working", { pane_name: "review do PR" }))).toBe("review");
  });

  test("who works or waits for the person stays in the role's room; who finished goes to the meeting room; the idle rest", () => {
    expect(roomOf(agent("t1", "reviewer", "working"))).toBe("review");
    expect(roomOf(agent("t1", "reviewer", "blocked"))).toBe("review");
    expect(roomOf(agent("t1", "reviewer", "done"))).toBe("review");
    expect(roomOf(agent("t2", "builder A", "done"))).toBe("review");
    expect(roomOf(agent("t2", "builder A", "working"))).toBe("dev");
    expect(roomOf(agent("t1", "reviewer", "idle"))).toBe("idle");
    expect(roomOf(agent("t1", "reviewer", "unknown"))).toBe("idle");
  });

  test("two agents with the same name get the tab in the name", () => {
    const all = [agent("t1", "api", "working", { tab_name: "fix" }), agent("t2", "api", "working", { tab_name: "docs" }), agent("t3", "lab")];
    const n = names(all);
    expect(n.get("t1")).toBe("api · fix");
    expect(n.get("t2")).toBe("api · docs");
    expect(n.get("t3")).toBe("lab");
  });

  test("a seat is kept while the agent stays in the room, and freed when it leaves", () => {
    const { seats, looks } = seat([agent("t1", "a"), agent("t2", "b"), agent("t3", "c")]);
    expect([...seats.values()].map((s) => `${s.room}${s.index}`)).toEqual(["dev0", "dev1", "dev2"]);
    const look2 = looks.get("t2");
    seat([agent("t2", "b"), agent("t3", "c"), agent("t4", "d")], seats, looks);
    expect(seats.get("t2")).toMatchObject({ room: "dev", index: 1 });
    expect(seats.get("t4")).toMatchObject({ room: "dev", index: 0 });
    expect(looks.get("t2")).toBe(look2);
    expect(seats.has("t1")).toBe(false);
    seat([agent("t2", "b", "idle"), agent("t3", "c"), agent("t4", "d")], seats, looks);
    expect(seats.get("t2")).toMatchObject({ room: "idle", index: 0 });
    // back to work: a desk again, the first one free
    seat([agent("t2", "b", "working"), agent("t3", "c"), agent("t4", "d")], seats, looks);
    expect(seats.get("t2")).toMatchObject({ room: "dev", index: 1 });
  });

  test("a full room sends its people to the next one, and nobody shares a seat while there is one free", () => {
    const all = Array.from({ length: 30 }, (_, i) => agent(`t${i}`, `s${i}`));
    const { seats } = seat(all);
    const where = [...seats.values()].map((s) => `${s.room}${s.index}`);
    expect(new Set(where).size).toBe(30);
    expect(where.filter((w) => w.startsWith("dev")).length).toBe(CAPACITY.dev);
    expect(where.filter((w) => w.startsWith("test")).length).toBe(CAPACITY.test);
    for (const s of seats.values()) expect(SEATS[s.room][s.index]).toBeDefined();
  });

  test("with the whole office full, everyone still has a seat that exists", () => {
    const total = Object.values(CAPACITY).reduce((a, b) => a + b, 0);
    const all = Array.from({ length: total + 5 }, (_, i) => agent(`t${i}`, `s${i}`));
    const { seats, looks } = seat(all);
    expect(seats.size).toBe(total + 5);
    for (const s of seats.values()) expect(SEATS[s.room][s.index]).toBeDefined();
    for (const k of looks.values()) { expect(k).toBeGreaterThanOrEqual(0); expect(k).toBeLessThan(SCENE.figures); }
  });

  test("up to six agents, nobody shares a figure", () => {
    const { looks } = seat(Array.from({ length: SCENE.figures }, (_, i) => agent(`t${i}`, `s${i}`)));
    expect(new Set(looks.values()).size).toBe(SCENE.figures);
  });

  test("the bubble says the title while working, the place while idle, else the status", () => {
    expect(doing(agent("t1", "a", "working", { title: "✳ Revisar o PR 512" }), {})).toBe("Revisar o PR 512");
    expect(doing(agent("t1", "a", "working"), {})).toBe("trabalhando");
    expect(doing(agent("t1", "a", "blocked", { title: "✳ algo" }), {})).toBe("❗ esperando você");
    expect(doing(agent("t1", "a", "done"), SEATS.review[0])).toBe("✅ terminou");
    expect(doing(agent("t1", "a", "blocked"), SEATS.dev[0])).toBe("❗ esperando você");
    expect(doing(agent("t1", "a", "idle"), SEATS.idle[0])).toBe(SEATS.idle[0].label);
    expect(doing(agent("t1", "a", "idle"), SEATS.dev[0])).toBe("ocioso");
  });

  test("the title loses the status glyph the agent puts before it", () => {
    expect(cleanTitle("⠋ - medindo")).toBe("medindo");
    expect(cleanTitle("[web] login")).toBe("[web] login");
    expect(cleanTitle(undefined)).toBe("");
  });

  test("the scene fits the block whole, wide or narrow", () => {
    for (const [w, h] of [[1200, 800], [300, 900], [2000, 500]]) {
      const f = fit(w, h, SCENE);
      if (f.w > 160) { expect(f.w).toBeLessThanOrEqual(w - 12); expect(f.h).toBeLessThanOrEqual(h - 30 - 11); }
      expect(Math.abs(f.w / f.h - SCENE.w / SCENE.h)).toBeLessThan(0.02);
      expect(f.left).toBeGreaterThanOrEqual(6);
    }
  });
});

describe("the generated art", () => {
  test("the two views have the same seats and the same floor", () => {
    expect(Object.keys(VIEWS)).toEqual(Object.keys(VIEW_NAMES));
    const { angle, top } = VIEWS, plan = (v) => Object.fromEntries(Object.entries(v.SEATS).map(([room, seats]) => [room, seats.map((s) => [s.id, s.cell, s.sit ?? 0, s.label ?? ""])]));
    expect(plan(top)).toEqual(plan(angle));
    expect(top.GRID.free).toBe(angle.GRID.free); expect(top.GRID.door).toBe(angle.GRID.door); expect(top.GRID.cols).toBe(angle.GRID.cols);
    expect(top.SCENE.box).toEqual(angle.SCENE.box); expect(top.SCENE.figures).toBe(angle.SCENE.figures);
  });

  test.each(Object.keys(VIEWS))("%s: every seat is inside the picture and has an image for every figure", async (view) => {
    const { SCENE, SEATS, LABELS } = VIEWS[view];
    const art = new URL(`../mods/herdr-ai-office/art/${view}/`, import.meta.url);
    expect(await Bun.file(new URL("scene.png", art)).exists()).toBe(true);
    for (const seats of Object.values(SEATS)) for (const s of seats) {
      expect(s.hx).toBeGreaterThan(0); expect(s.hx).toBeLessThan(SCENE.w);
      expect(s.hy).toBeGreaterThan(0); expect(s.hy).toBeLessThan(SCENE.h);
      for (let c = 0; c < SCENE.figures; c++) {
        expect(await Bun.file(new URL(`people/${s.id}-c${c}.png`, art)).exists(), `${s.id}-c${c}`).toBe(true);
        if (s.sit) expect(await Bun.file(new URL(`people/${s.id}-c${c}b.png`, art)).exists(), `${s.id}-c${c}b`).toBe(true);
      }
    }
    for (const l of LABELS) { expect(l.x).toBeGreaterThan(0); expect(l.x).toBeLessThan(SCENE.w); }
  });

  test("every resting place says what the person does there", () => {
    for (const s of SEATS.idle) expect(s.label).toBeTruthy();
  });
});

describe("walking", () => {
  const FREE = floor(GRID), seatOf = (room, i) => SEATS[room][i];
  const settle = (moves) => { let n = 0; while (advance(moves, GRID)) n++; return n; };
  const place = (agents, seats, looks, moves, first) => { assign(agents, names(agents), seats, looks, CAPACITY, SCENE.figures); head(agents, seats, moves, seatOf, GRID, FREE, first); };

  test("there is a way from the door to every seat, over free cells only, one cell at a time", () => {
    for (const seats of Object.values(SEATS)) for (const s of seats) {
      expect(FREE[s.cell], s.id).toBe(1);
      const path = route(GRID, FREE, GRID.door, s.cell);
      expect(path.length, s.id).toBeGreaterThan(0);
      expect(path[path.length - 1]).toBe(s.cell);
      let at = GRID.door;
      for (const c of path) {
        expect(FREE[c]).toBe(1);
        expect(Math.abs((c % GRID.cols) - (at % GRID.cols))).toBeLessThanOrEqual(1);
        expect(Math.abs(Math.floor(c / GRID.cols) - Math.floor(at / GRID.cols))).toBeLessThanOrEqual(1);
        at = c;
      }
    }
    expect(route(GRID, FREE, GRID.door, GRID.door)).toEqual([]);
  });

  test.each(Object.keys(VIEWS))("%s: every free cell is inside the picture, and every cover has its image", async (view) => {
    const { SCENE, GRID, COVERS } = VIEWS[view];
    const art = new URL(`../mods/herdr-ai-office/art/${view}/`, import.meta.url);
    for (let c = 0; c < FREE.length; c++) if (FREE[c]) { const p = spot(GRID, c); expect(p.x).toBeGreaterThan(0); expect(p.x).toBeLessThan(SCENE.w); expect(p.y).toBeGreaterThan(0); expect(p.y).toBeLessThanOrEqual(SCENE.h); }
    for (const c of Object.keys(COVERS)) { expect(FREE[c]).toBe(1); expect(await Bun.file(new URL(`cover/${c}.png`, art)).exists(), c).toBe(true); }
    for (let c = 0; c < SCENE.figures; c++) for (const dir of ["down", "up", "right", "left"]) for (let f = 0; f < 3; f++) expect(await Bun.file(new URL(`walk/c${c}-${dir}${f}.png`, art)).exists()).toBe(true);
  });

  test("who is there at the first look starts seated; who comes later walks in by the door", () => {
    const seats = new Map(), looks = new Map(), moves = new Map();
    place([agent("t1", "a")], seats, looks, moves, true);
    expect(moves.get("t1").seat).toBe("dev0");
    expect(advance(moves, GRID)).toBe(false);
    place([agent("t1", "a"), agent("t2", "b")], seats, looks, moves, false);
    const m = moves.get("t2");
    expect(m.seat).toBe(null); expect(m.cell).toBe(GRID.door); expect(m.path.length).toBeGreaterThan(0);
    settle(moves);
    expect(m.seat).toBe("dev1"); expect(m.cell).toBe(SEATS.dev[1].cell);
  });

  test("a change of status sends the agent walking to the new room: work to a computer, done to the meeting room, idle to rest", () => {
    const seats = new Map(), looks = new Map(), moves = new Map();
    place([agent("t1", "a", "idle")], seats, looks, moves, true);
    expect(moves.get("t1").seat).toBe("idle0");
    place([agent("t1", "a", "working")], seats, looks, moves, false);
    expect(moves.get("t1").seat).toBe(null); expect(moves.get("t1").run).toBe(true);
    const hurried = settle(moves);
    expect(moves.get("t1").seat).toBe("dev0");
    place([agent("t1", "a", "done")], seats, looks, moves, false); settle(moves);
    expect(moves.get("t1").seat).toBe("review0");
    place([agent("t1", "a", "idle")], seats, looks, moves, false);
    expect(moves.get("t1").run).toBe(false);
    const strolled = settle(moves);
    expect(moves.get("t1").seat).toBe("idle0");
    expect(strolled).toBeGreaterThan(hurried);
    // the same status again changes nothing: nobody gets up
    place([agent("t1", "a", "idle")], seats, looks, moves, false);
    expect(advance(moves, GRID)).toBe(false);
  });

  test("a new call on the way turns the agent around from where it is", () => {
    const seats = new Map(), looks = new Map(), moves = new Map();
    place([agent("t1", "a", "idle")], seats, looks, moves, true);
    place([agent("t1", "a", "working")], seats, looks, moves, false);
    advance(moves, GRID); advance(moves, GRID);
    const at = moves.get("t1").cell;
    expect(at).not.toBe(SEATS.idle[0].cell);
    place([agent("t1", "a", "idle")], seats, looks, moves, false);
    expect(moves.get("t1").cell).toBe(at); expect(moves.get("t1").goal).toBe("idle0");
    settle(moves);
    expect(moves.get("t1").seat).toBe("idle0");
  });

  test("only who is idle and settled wanders, and to a free place of rest", () => {
    const seats = new Map(), looks = new Map(), moves = new Map();
    const all = [agent("t1", "a", "idle"), agent("t2", "b", "idle"), agent("t3", "c", "working"), agent("t4", "d", "done")];
    place(all, seats, looks, moves, true);
    expect(wander(all, seats, moves, CAPACITY.idle, 0.5, () => 0.9)).toBe(false);
    expect(wander(all, seats, moves, CAPACITY.idle, 1, () => 0)).toBe(true);
    expect(seats.get("t1").index).not.toBe(0);
    expect(seats.get("t1").index).not.toBe(seats.get("t2").index);
    expect(seats.get("t3")).toEqual({ want: "dev", room: "dev", index: 0 });
    expect(seats.get("t4").room).toBe("review");
    place(all, seats, looks, moves, false);
    expect(moves.get("t1").seat).toBe(null);
    // on the way, one does not change their mind
    const before = seats.get("t1").index;
    wander(all, seats, moves, CAPACITY.idle, 1, () => 0);
    expect(seats.get("t1").index).toBe(before);
  });

  test("the chat shows the end of the terminal's screen, without its empty tail", () => {
    expect(tail("a\n\n  b  \n\n\n", 5)).toEqual(["a", "", "  b"]);
    expect(tail("1\n2\n3\n4", 2)).toEqual(["3", "4"]);
    expect(tail(null, 3)).toEqual([]);
  });
});
