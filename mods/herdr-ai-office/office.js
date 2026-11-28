// The rules of the office, with no drawing: which room each agent goes to, which seat, which figure, what the
// bubble says. Pure functions over what Herdr's `agents()` gives, so they can be tested outside the app.

export const STATUS = { working: "trabalhando", blocked: "esperando você", done: "terminou", idle: "ocioso", unknown: "sem estado" };

/** The role comes from the names the person gave (space, tab, pane): who reviews, who tests, and the rest codes. */
export function roleOf(agent) {
  const names = `${agent.space_name ?? ""} ${agent.tab_name ?? ""} ${agent.pane_name ?? ""}`.toLowerCase();
  if (/review|revis/.test(names)) return "review";
  if (/\blab\b|test|\bqa\b/.test(names)) return "test";
  return "dev";
}

/**
 * Who works, or waits for the person, stays in the room of the role: a desk of the development, a desk of the test
 * room, a chair of the meeting room. Who finished or is idle rests: lounge, kitchen, games room.
 */
export const roomOf = (agent) => (agent.status === "working" || agent.status === "blocked" ? roleOf(agent) : "idle");

/** A full room sends its people to the next one of this list. */
const OVERFLOW = { dev: ["dev", "test", "review", "idle"], test: ["test", "dev", "review", "idle"], review: ["review", "dev", "test", "idle"], idle: ["idle", "review", "test", "dev"] };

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

/** The second line of the bubble: the terminal's title while working, the place while resting, else the status. */
export function doing(agent, seat) {
  if (agent.status === "working") { const title = cleanTitle(agent.title); if (title) return short(title, 34); }
  if (agent.status === "idle" && seat?.label) return seat.label;
  return STATUS[agent.status] ?? STATUS.unknown;
}

/** The scene, whole, inside a block of `width` x `height` under a header: how wide it is drawn, and where. */
export function fit(width, height, scene, header = 30, pad = 6) {
  const w = Math.max(160, Math.floor(Math.min(width - pad * 2, (height - header - pad * 2) * (scene.w / scene.h))));
  const h = Math.round(w * (scene.h / scene.w));
  return { w, h, k: w / scene.w, left: Math.max(pad, Math.round((width - w) / 2)) };
}
