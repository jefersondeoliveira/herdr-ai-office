// The rules of the office, with no drawing: which room each agent goes to, which seat, which figure, what the
// bubble says. Pure functions over what Herdr's `agents()` gives, so they can be tested outside the app.

export const STATUS = { working: "working", blocked: "waiting for you", done: "done", idle: "idle", unknown: "no status" };

/**
 * Who works, or waits for the person, is at a computer: the development's first, then the test room's (the two are
 * one development). Who finished goes to the meeting room to say so, and stays there until the person looks (Herdr
 * then calls it idle). Who is idle rests: lounge, kitchen, games room.
 */
export const roomOf = (agent) => (agent.status === "working" || agent.status === "blocked" ? "dev" : agent.status === "done" ? "review" : "idle");

/** A full room sends its people to the next one of this list. */
// Nobody at work is sent to the meeting room: with every computer taken, one waits in a place of rest.
const OVERFLOW = { dev: ["dev", "test", "idle"], review: ["review", "idle", "test", "dev"], idle: ["idle", "review", "test", "dev"] };

/** The name over the head: the pane's, else the space's; with the tab when two agents would have the same name. */
export function names(agents) {
  const base = (a) => a.pane_name || a.space_name || a.address;
  const count = new Map();
  for (const a of agents) count.set(base(a), (count.get(base(a)) ?? 0) + 1);
  return new Map(agents.map((a) => [a.address, count.get(base(a)) > 1 && a.tab_name ? `${base(a)} · ${a.tab_name}` : base(a)]));
}

/** Drops the status glyph or spinner an agent puts before its terminal title. */
export const cleanTitle = (s) => (s ?? "").replace(/^[^\p{L}\p{N}\p{Ps}\p{Pi}]+/u, "").trim();
export const short = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

/**
 * Keeps each agent's seat and figure while the room it should be in does not change, so nobody jumps around when
 * another one arrives or leaves. `seats`: address -> { want, room, index }; `looks`: address -> figure. Both are
 * changed. `capacity`: how many seats each room has. `figures`: how many figures there are.
 */
export function assign(agents, labels, seats, looks, capacity, figures) {
  const here = new Set(agents.map((a) => a.address));
  for (const id of [...seats.keys()]) if (!here.has(id)) { seats.delete(id); looks.delete(id); }
  for (const a of agents) {
    const want = roomOf(a), seat = seats.get(a.address);
    if (!seat || seat.want !== want) {
      seats.delete(a.address);
      const taken = (room) => new Set([...seats.values()].filter((s) => s.room === room).map((s) => s.index));
      let place = null;
      for (const room of OVERFLOW[want]) {
        const used = taken(room);
        let i = 0; while (used.has(i)) i++;
        if (i < capacity[room]) { place = { want, room, index: i }; break; }
      }
      // The whole office is full: two share a seat of the room they should be in.
      seats.set(a.address, place ?? { want, room: want, index: hash(a.address) % capacity[want] });
    }
    if (!looks.has(a.address)) {
      const used = new Set(looks.values());
      let k = hash(labels.get(a.address) ?? a.address) % figures;
      for (let t = 0; t < figures && used.has(k); t++) k = (k + 1) % figures;
      looks.set(a.address, k);
    }
  }
}

/**
 * What an agent is doing, read from its terminal's screen: the last thing it said or did (a line that starts with
 * the agent's bullet) and, once it stopped, the recap it wrote when there is one. Null when the screen shows neither.
 */
export function gist(text, working) {
  const lines = (text ?? "").split("\n");
  let said = null, recap = null;
  for (const line of lines) {
    const m = /^[●⏺]\s+(.+)/u.exec(line);
    if (m && !/^How is Claude doing/.test(m[1])) said = m[1].trim();
    const r = /^※\s*recap:\s*(.+)/u.exec(line);
    if (r) recap = r[1].trim();
  }
  return (working ? said : recap ?? said) || null;
}

/** The question an agent's screen ends with: the last line with a "?" right above a list of numbered choices. Null
 *  when the screen is not asking. */
export function question(text) {
  const lines = (text ?? "").split("\n").slice(-40).map((l) => l.replace(/[│╭╮╰╯─╌]/gu, "").trim());
  const choices = lines.findLastIndex((l) => /^(?:[❯>]\s*)?1\.\s+\S/u.test(l));
  for (let i = choices - 1; i >= 0 && i >= choices - 12; i--) if (lines[i].endsWith("?")) return lines[i];
  return null;
}

/**
 * What an agent that stopped left for the person to answer: the last paragraph of its last message, when that ends in
 * a question or says it waits for a go-ahead (in English or Portuguese). Null when it just finished. Herdr calls such
 * an agent "done", not "blocked": only a dialog on the screen blocks.
 */
export function pending(text) {
  const lines = (text ?? "").split("\n");
  const start = lines.findLastIndex((l) => /^[●⏺]\s+\S/u.test(l) && !/^[●⏺]\s+How is Claude doing/u.test(l));
  if (start < 0) return null;
  const paragraphs = [[]];
  for (let i = start; i < lines.length; i++) {
    const line = i === start ? lines[i].replace(/^[●⏺]\s+/u, "  ") : lines[i];
    if (line.trim() === "") { paragraphs.push([]); continue; }
    if (!/^\s{2}/.test(line)) break;                 // the message is indented; anything else is the screen below it
    if (/^\s*⎿/u.test(line)) return null;            // a tool's output: the last thing was a step, not a message
    paragraphs.at(-1).push(line.trim());
  }
  const last = paragraphs.filter((p) => p.length).at(-1)?.join(" ") ?? "";
  const asks = /\?$/.test(last) || /\b(?:waiting (?:for|on) you|awaiting your|need your|your (?:ok|okay|go-ahead|approval|call|decision)|let me know|esperando (?:o )?(?:seu|sua|você)|aguard\w+ (?:o )?(?:seu|sua|você)|seu ok|sua aprovação|me avis[ea])\b/iu.test(last);
  return asks ? last : null;
}

/**
 * What a waiting agent wants from the person. First Herdr's own word for it (the `msg` of the agent's report, as in
 * "approve Write: notes.txt"), with each file's path cut to its name. Without one, the question on its screen.
 */
export function wants(report, asked = null) {
  const msg = typeof report?.msg === "string" ? report.msg.trim().replace(/(^|[\s:=("'])(?:~|\.{1,2})?\/(?:[^\s/]+\/)+([^\s/]+)/gu, "$1$2") : "";
  return msg || asked || null;
}

/**
 * The second line of the bubble. At work: what the agent is doing (`said`, from its screen), else the terminal's
 * title when it is not the name again. Finished: what it did. Resting: the place. Waiting for the person: what it
 * wants (`asked`), or just that it waits. Finished with something left for the person to answer: that.
 */
export function doing(agent, seat, name = "", said = null, asked = null) {
  const same = (s) => s.toLowerCase() === name.toLowerCase();
  if (agent.status === "blocked") return `❗ ${asked ?? STATUS.blocked}`;
  if (agent.status === "done") return asked ? `❓ ${asked}` : `✅ ${said ?? "done"}`;
  if (agent.status === "working") { const title = cleanTitle(agent.title); return said ?? (title && !same(title) ? title : STATUS.working); }
  if (agent.status === "idle") return seat?.label ?? STATUS.idle;
  return STATUS[agent.status] ?? STATUS.unknown;
}

// ---- Walking. The floor is a grid of cells (scene.js: GRID); a way goes from cell to cell around walls and furniture. ----

/** The free cells of the grid, one byte each. */
export const floor = (grid) => Uint8Array.from(grid.free, (c) => +c);

/** The cells to walk through from one cell to another, the last one included (breadth-first, a diagonal only between
 *  free cells). Empty when already there, or when there is no way. */
export function route(grid, free, from, to) {
  if (from === to) return [];
  const prev = new Int32Array(free.length).fill(-2); prev[from] = -1;
  const queue = [from];
  for (let q = 0; q < queue.length && prev[to] === -2; q++) {
    const k = queue[q], c = k % grid.cols, r = Math.floor(k / grid.cols);
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nc = c + dc, nr = r + dr; if (nc < 0 || nr < 0 || nc >= grid.cols || nr >= grid.rows) continue;
      const n = nr * grid.cols + nc; if (prev[n] !== -2 || !free[n]) continue;
      if (dc && dr && !(free[nr * grid.cols + c] && free[r * grid.cols + nc])) continue;
      prev[n] = k; queue.push(n);
    }
  }
  if (prev[to] === -2) return [];
  const path = [];
  for (let k = to; k !== from; k = prev[k]) path.unshift(k);
  return path;
}

/** Where the feet of someone on a cell are in the picture, and how near the viewer they stand. */
export function spot(grid, cell) {
  const X = grid.x0 + ((cell % grid.cols) + 0.5) * grid.g, Y = grid.y0 + (Math.floor(cell / grid.cols) + 0.5) * grid.g;
  return { x: Math.round(grid.ox + X * grid.xx + Y * grid.yx), y: Math.round(grid.oy + X * grid.xy + Y * grid.yy), d: X * grid.da + Y * grid.db };
}

/**
 * Sets each agent on the way to its seat. `moves`: address -> { cell, path, goal, seat, dir, frame, trail, run },
 * changed here. `seat` is the seat the agent sits on now, null while on the way to `goal`. Who is already there at
 * the first look starts seated; who comes later walks in by the door. Who works hurries, the idle stroll.
 */
export function head(agents, seats, moves, seatOf, grid, free, first) {
  const here = new Set(agents.map((a) => a.address));
  for (const id of [...moves.keys()]) if (!here.has(id)) moves.delete(id);
  for (const a of agents) {
    const s = seats.get(a.address), seat = seatOf(s.room, s.index);
    let m = moves.get(a.address);
    if (!m) { m = first ? { cell: seat.cell, path: [], goal: seat.id, seat: seat.id } : { cell: grid.door, path: [], goal: null, seat: null }; Object.assign(m, { dir: "down", frame: 0, trail: [] }); moves.set(a.address, m); }
    m.run = a.status !== "idle";
    if (m.goal === seat.id) continue;
    m.goal = seat.id; m.seat = null; m.path = route(grid, free, m.cell, seat.cell); m.trail = [];
  }
}

/** One step of the walk for everybody on the way: a cell for who strolls, three for who hurries. Arrived, one sits
 *  at the next step. True when anything moved. */
export function advance(moves, grid) {
  let moved = false;
  for (const m of moves.values()) {
    if (m.seat !== null) continue;
    moved = true;
    if (m.path.length === 0) { m.seat = m.goal; m.trail = []; continue; }
    const from = m.cell, passed = m.path.splice(0, m.run ? 3 : 1), to = passed[passed.length - 1];
    const dx = (to % grid.cols) - (from % grid.cols), dy = Math.floor(to / grid.cols) - Math.floor(from / grid.cols);
    m.dir = Math.abs(dy) >= Math.abs(dx) ? (dy > 0 ? "down" : "up") : dx > 0 ? "right" : "left";
    m.trail = [from, ...passed]; m.cell = to; m.frame++;
  }
  return moved;
}

/** Now and then someone idle and settled gets up and goes to another free place of rest. True when anyone did. */
export function wander(agents, seats, moves, capacity, chance, random = Math.random) {
  let went = false;
  for (const a of agents) {
    const s = seats.get(a.address), m = moves.get(a.address);
    if (a.status !== "idle" || !s || s.room !== "idle" || !m || m.seat === null || random() >= chance) continue;
    const taken = new Set([...seats.values()].filter((x) => x.room === "idle").map((x) => x.index));
    const open = [...Array(capacity).keys()].filter((i) => !taken.has(i));
    if (open.length === 0) continue;
    s.index = open[Math.floor(random() * open.length)]; went = true;
  }
  return went;
}

/** The free place of rest nearest to a point of the picture (someone carried by the mouse is dropped there), or
 *  null when all are taken. `taken`: the indexes in use. */
export function nearest(seats, taken, x, y) {
  let best = null, near = Infinity;
  seats.forEach((s, i) => { const d = Math.hypot(s.x + s.w / 2 - x, s.y + s.h / 2 - y); if (!taken.has(i) && d < near) { near = d; best = i; } });
  return best;
}

/** The scene, whole, inside a block of `width` x `height` under a header: how wide it is drawn, and where. */
export function fit(width, height, scene, header = 30, pad = 6) {
  const w = Math.max(160, Math.floor(Math.min(width - pad * 2, (height - header - pad * 2) * (scene.w / scene.h))));
  const h = Math.round(w * (scene.h / scene.w));
  return { w, h, k: w / scene.w, left: Math.max(pad, Math.round((width - w) / 2)) };
}
