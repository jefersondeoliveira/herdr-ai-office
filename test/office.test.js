import { describe, expect, test } from "bun:test";
import { CHARS, H, ROOMS, W, assign, cleanTitle, figure, fit, furniture, names, roleOf, roomOf, seatAt } from "../mods/herdr-ai-office/office.js";

const agent = (address, space, status = "working", extra = {}) =>
  ({ address, status, space_name: space, tab_name: "1", pane_name: null, title: "", ...extra });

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

  test("who works or waits for the person stays in the role's room; the others go to the copa", () => {
    expect(roomOf(agent("t1", "reviewer", "working"))).toBe("review");
    expect(roomOf(agent("t1", "reviewer", "blocked"))).toBe("review");
    expect(roomOf(agent("t1", "reviewer", "done"))).toBe("copa");
    expect(roomOf(agent("t1", "reviewer", "idle"))).toBe("copa");
    expect(roomOf(agent("t1", "reviewer", "unknown"))).toBe("copa");
  });

  test("two agents with the same name get the tab in the name", () => {
    const all = [agent("t1", "api", "working", { tab_name: "fix" }), agent("t2", "api", "working", { tab_name: "docs" }), agent("t3", "lab")];
    const n = names(all);
    expect(n.get("t1")).toBe("api · fix");
    expect(n.get("t2")).toBe("api · docs");
    expect(n.get("t3")).toBe("lab");
  });

  test("a seat is kept while the agent stays in the room, and freed when it leaves", () => {
    const seats = new Map(), looks = new Map();
    let all = [agent("t1", "a"), agent("t2", "b"), agent("t3", "c")];
    assign(all, names(all), seats, looks);
    expect([...seats.values()].map((s) => s.index)).toEqual([0, 1, 2]);
    const look2 = looks.get("t2");
    all = [agent("t2", "b"), agent("t3", "c"), agent("t4", "d")];
    assign(all, names(all), seats, looks);
    expect(seats.get("t2")).toEqual({ room: "dev", index: 1 });
    expect(seats.get("t4")).toEqual({ room: "dev", index: 0 });
    expect(looks.get("t2")).toBe(look2);
    expect(seats.has("t1")).toBe(false);
    all = [agent("t2", "b", "idle"), agent("t3", "c"), agent("t4", "d")];
    assign(all, names(all), seats, looks);
    expect(seats.get("t2")).toEqual({ room: "copa", index: 0 });
  });

  test("up to eight agents, nobody shares a figure; with more, everyone still has one", () => {
    const seats = new Map(), looks = new Map();
    const all = Array.from({ length: 11 }, (_, i) => agent(`t${i}`, `s${i}`));
    assign(all, names(all), seats, looks);
    expect(new Set([...looks.values()].slice(0, CHARS.length)).size).toBe(CHARS.length);
    for (const k of looks.values()) expect(CHARS[k]).toBeDefined();
  });

  test("every seat and every piece of furniture is inside the room's image", () => {
    for (const room of ROOMS.map((r) => r.id)) {
      for (const n of [1, 6, 13, 20]) {
        for (let i = 0; i < n; i++) {
          const { at } = seatAt(room, i, n);
          expect(at.x).toBeGreaterThan(0); expect(at.x).toBeLessThan(W);
          expect(at.y).toBeGreaterThan(0); expect(at.y).toBeLessThan(H);
        }
        for (const it of furniture(room, n)) {
          expect(it.x).toBeGreaterThan(0); expect(it.x).toBeLessThan(W);
          expect(it.height).toBeGreaterThan(0);
        }
      }
    }
  });

  test("every image the rules name exists in the mod's art folder", async () => {
    const art = new URL("../mods/herdr-ai-office/art/", import.meta.url);
    const files = new Set(ROOMS.map((r) => r.art));
    for (const r of ROOMS) for (const it of furniture(r.id, 5)) files.add(it.file);
    for (const c of CHARS) for (const d of ["ul", "ur", "dl", "dr"]) files.add(figure(c.id, d));
    for (const f of files) expect(await Bun.file(new URL(f, art)).exists(), f).toBe(true);
  });

  test("the rooms fit the block: two by two when wide, one column when narrow", () => {
    const wide = fit(1200, 800);
    expect(wide.cols).toBe(2);
    expect(wide.roomH * 2 + 30 + wide.gap * 3).toBeLessThanOrEqual(801);
    expect(wide.roomW * 2 + wide.gap * 3).toBeLessThanOrEqual(1200);
    const narrow = fit(300, 800);
    expect(narrow.cols).toBe(1);
    expect(narrow.roomW).toBe(288);
  });

  test("the title loses the status glyph the agent puts before it", () => {
    expect(cleanTitle("✳ Revisar o PR 512")).toBe("Revisar o PR 512");
    expect(cleanTitle("⠋ - medindo")).toBe("medindo");
    expect(cleanTitle("[web] login")).toBe("[web] login");
    expect(cleanTitle(undefined)).toBe("");
  });
});
