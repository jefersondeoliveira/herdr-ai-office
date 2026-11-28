import { describe, expect, test } from "bun:test";
import { assign, cleanTitle, doing, fit, names, roleOf, roomOf } from "../mods/herdr-ai-office/office.js";
import { LABELS, SCENE, SEATS } from "../mods/herdr-ai-office/scene.js";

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

  test("who works or waits for the person stays in the role's room; the others rest", () => {
    expect(roomOf(agent("t1", "reviewer", "working"))).toBe("review");
    expect(roomOf(agent("t1", "reviewer", "blocked"))).toBe("review");
    expect(roomOf(agent("t1", "reviewer", "done"))).toBe("idle");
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
    expect(doing(agent("t1", "a", "blocked", { title: "✳ algo" }), {})).toBe("esperando você");
    expect(doing(agent("t1", "a", "done"), SEATS.idle[0])).toBe("terminou");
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
  test("every seat is inside the picture and has an image for every figure", async () => {
    const art = new URL("../mods/herdr-ai-office/art/", import.meta.url);
    expect(await Bun.file(new URL("scene.png", art)).exists()).toBe(true);
    for (const seats of Object.values(SEATS)) for (const s of seats) {
      expect(s.hx).toBeGreaterThan(0); expect(s.hx).toBeLessThan(SCENE.w);
      expect(s.hy).toBeGreaterThan(0); expect(s.hy).toBeLessThan(SCENE.h);
      for (let c = 0; c < SCENE.figures; c++) expect(await Bun.file(new URL(`people/${s.id}-c${c}.png`, art)).exists(), `${s.id}-c${c}`).toBe(true);
    }
    for (const l of LABELS) { expect(l.x).toBeGreaterThan(0); expect(l.x).toBeLessThan(SCENE.w); }
  });

  test("every resting place says what the person does there", () => {
    for (const s of SEATS.idle) expect(s.label).toBeTruthy();
  });
});
