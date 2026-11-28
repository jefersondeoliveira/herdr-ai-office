import { describe, expect, test } from "bun:test";
import { advance, assign, cleanTitle, doing, fit, floor, gist, head, names, nearest, pending, question, roomOf, route, spot, wander, wants } from "../mods/herdr-ai-office/office.js";
import { VIEWS, VIEW_NAMES } from "../mods/herdr-ai-office/scene.js";

const { COVERS, GRID, SCENE, SEATS } = VIEWS.angle;

const agent = (address, space, status = "working", extra = {}) =>
  ({ address, status, space_name: space, tab_name: "1", pane_name: null, title: "", ...extra });
const CAPACITY = Object.fromEntries(Object.entries(SEATS).map(([room, seats]) => [room, seats.length]));
const seat = (agents, seats = new Map(), looks = new Map(), capacity = CAPACITY) => { assign(agents, names(agents), seats, looks, capacity, SCENE.figures); return { seats, looks }; };

describe("the office rules", () => {
  test("who works or waits for the person is at a computer, whatever the name; who finished goes to the meeting room; the idle rest", () => {
    for (const name of ["reviewer", "lab", "builder A"]) {
      expect(roomOf(agent("t1", name, "working"))).toBe("dev");
      expect(roomOf(agent("t1", name, "blocked"))).toBe("dev");
      expect(roomOf(agent("t1", name, "done"))).toBe("review");
      expect(roomOf(agent("t1", name, "idle"))).toBe("idle");
      expect(roomOf(agent("t1", name, "unknown"))).toBe("idle");
    }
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

  test("the computers of the development fill first, then the test room's; with all taken one waits resting, never in the meeting room", () => {
    const all = Array.from({ length: 20 }, (_, i) => agent(`t${i}`, `s${i}`));
    const { seats } = seat(all);
    const where = [...seats.values()].map((s) => `${s.room}${s.index}`);
    expect(new Set(where).size).toBe(20);
    expect(where.slice(0, CAPACITY.dev).every((w) => w.startsWith("dev"))).toBe(true);
    expect(where.filter((w) => w.startsWith("test")).length).toBe(CAPACITY.test);
    expect(where.filter((w) => w.startsWith("idle")).length).toBe(20 - CAPACITY.dev - CAPACITY.test);
    expect(where.some((w) => w.startsWith("review"))).toBe(false);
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

  test("the bubble's second line: what the agent does at work, what it did when done, the place while idle", () => {
    expect(doing(agent("t1", "a", "working", { title: "✳ Review PR 512" }), {}, "a")).toBe("Review PR 512");
    expect(doing(agent("t1", "a", "working", { title: "✳ Review PR 512" }), {}, "a", "Bash(bun test)")).toBe("Bash(bun test)");
    // the title that only repeats the name says nothing
    expect(doing(agent("t1", "builder A", "working", { title: "✳ Builder A" }), {}, "builder A")).toBe("working");
    expect(doing(agent("t1", "a", "working"), {}, "a")).toBe("working");
    expect(doing(agent("t1", "a", "blocked", { title: "✳ something" }), {}, "a", "something said")).toBe("❗ waiting for you");
    expect(doing(agent("t1", "a", "done"), SEATS.review[0], "a")).toBe("✅ done");
    expect(doing(agent("t1", "a", "done"), SEATS.review[0], "a", "Pushed the PR")).toBe("✅ Pushed the PR");
    expect(doing(agent("t1", "a", "idle"), SEATS.idle[0], "a", "Pushed the PR")).toBe(SEATS.idle[0].label);
    expect(doing(agent("t1", "a", "idle"), SEATS.dev[0], "a")).toBe("idle");
  });

  test("who waits for you says what it wants: Herdr's word for it, or the question on its screen", () => {
    const screen = ["● Write(hello.txt)", "", "────────", " Create file", " hello.txt", "╌╌╌╌", "  1 hi", "╌╌╌╌", " Do you want to create hello.txt?", " ❯ 1. Yes", "   2. Yes, and switch to accept edits", "   3. No", "", " Esc to cancel · Tab to amend"].join("\n");
    expect(question(screen)).toBe("Do you want to create hello.txt?");
    expect(question("│ Do you want to proceed?   │\n│ ❯ 1. Yes                  │\n│   2. No                   │")).toBe("Do you want to proceed?");
    expect(question("● Is it done?\n● Bash(bun test)\n❯ ")).toBe(null);
    expect(question(null)).toBe(null);
    expect(wants({ msg: "approve Write: /home/someone/project/src/hello.txt" }, "Do you want to create hello.txt?")).toBe("approve Write: hello.txt");
    expect(wants({ msg: "approve Bash: git push origin/main" })).toBe("approve Bash: git push origin/main");
    expect(wants({ msg: "trust this folder" })).toBe("trust this folder");
    expect(wants({ app: "pi" }, "Which one?")).toBe("Which one?");
    expect(wants(null, null)).toBe(null);
    expect(doing(agent("t1", "a", "blocked"), {}, "a", "something said", "approve Write: hello.txt")).toBe("❗ approve Write: hello.txt");
  });

  test("who finished with a question left for you still waits for you", () => {
    const tail = ["", "✻ Sautéed for 12s · done 1:38 PM", "──────── a ─", "❯ ", "────────", "  ⏵⏵ auto mode on"];
    const screen = (...message) => ["● Bash(bun test)", "  ⎿  ok", "", ...message, ...tail].join("\n");
    expect(pending(screen("● The tests pass.", "", "  Can I push", "  it now?"))).toBe("Can I push it now?");
    expect(pending(screen("● Done with the fix.", "", "  Still waiting for your ok on the push."))).toBe("Still waiting for your ok on the push.");
    expect(pending(screen("● Sigo esperando o seu ok dos quatro itens."))).toBe("Sigo esperando o seu ok dos quatro itens.");
    expect(pending(screen("● Is it right? Yes.", "", "  Pushed the fix."))).toBe(null);
    expect(pending(["● All good?", "", "● Bash(bun test)", "  ⎿  ok", ...tail].join("\n"))).toBe(null);
    expect(pending("$ ls\nfoo?")).toBe(null);
    expect(pending(null)).toBe(null);
    expect(doing(agent("t1", "a", "done"), SEATS.review[0], "a", "Pushed", "Can I push it now?")).toBe("❓ Can I push it now?");
  });

  test("what the agent is doing is read from its screen: the last thing it said, or its recap once it stopped", () => {
    const screen = ["● Read the card.", "  detail", "● Bash(bun test)", "  ⎿  ok", "✶ Simmering… (7m)", "● How is Claude doing this session? (optional)", "※ recap: Taking the PR to dev.", "❯ ", "  ● main"].join("\n");
    expect(gist(screen, true)).toBe("Bash(bun test)");
    expect(gist(screen, false)).toBe("Taking the PR to dev.");
    expect(gist("● Just this", false)).toBe("Just this");
    expect(gist("$ ls\nfoo", true)).toBe(null);
    expect(gist(null, true)).toBe(null);
  });

  test("the title loses the status glyph the agent puts before it", () => {
    expect(cleanTitle("⠋ - measuring")).toBe("measuring");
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
    const { SCENE, SEATS, ITEMS } = VIEWS[view];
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
    const inside = ([x, y]) => { expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(SCENE.w); expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(SCENE.h); };
    [...ITEMS.arcade, ITEMS.water, ITEMS.coffee, ...ITEMS.vending.snacks, ITEMS.vending.tray, ...ITEMS.pool].forEach(inside);
    for (const act of ["arcade", "water", "coffee", "vending", "pool"]) expect(SEATS.idle.some((s) => s.act === act), act).toBe(true);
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

  test("who is dropped lands on the free place of rest nearest to the cursor", () => {
    const idle = SEATS.idle, mid = (s) => [s.x + s.w / 2, s.y + s.h / 2];
    expect(nearest(idle, new Set(), ...mid(idle[3]))).toBe(3);
    const second = nearest(idle, new Set([3]), ...mid(idle[3]));
    expect(second).not.toBe(3); expect(second).not.toBe(null);
    expect(nearest(idle, new Set(idle.keys()), 0, 0)).toBe(null);
  });
});
