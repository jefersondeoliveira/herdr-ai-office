// The rules of the office, with no drawing: which room each agent goes to, which seat, which figure, what the
// bubble says. Pure functions over what Herdr's `agents()` gives, so they can be tested outside the app.

/** Every room image is 1508 x 1126, with the same isometric floor. */
export const W = 1508, H = 1126;

/** A point of the floor: u runs from the back corner to the right corner, v to the left corner (both 0 to 1). */
export const iso = (u, v) => ({ x: 655 + 790 * u - 605 * v, y: 400 + 315 * u + 300 * v });

export const ROOMS = [
  { id: "dev", name: "Desenvolvimento", art: "rooms/office-day.png" },
  { id: "review", name: "Sala de revisão", art: "rooms/meeting-room-day.webp" },
  { id: "test", name: "Sala de testes", art: "rooms/server-room-day.webp" },
  { id: "copa", name: "Copa", art: "rooms/lunch-room-day.webp" },
];

/** The figures, with the size of their images (the four ways of one figure share it). */
export const CHARS = [
  { id: "dev-1", w: 102, h: 287 },
  { id: "dev-2", w: 124, h: 343 },
  { id: "Frontend-dev-1", w: 134, h: 281 },
  { id: "employee-1", w: 144, h: 293 },
  { id: "employee-2", w: 108, h: 281 },
  { id: "employee-3", w: 107, h: 304 },
  { id: "explore-1", w: 122, h: 341 },
  { id: "security-audit-1", w: 123, h: 339 },
];
/** How tall a person is drawn, in the room's own pixels. */
export const PERSON_H = 199;

/** The art names its figures by where the camera is: "rear-right" is seen from behind, looking up and to the left. */
const STANDING = { ul: "rear-right", ur: "rear-left", dl: "front-right", dr: "front-left" };
export const figure = (char, dir) => `characters/${char}-${STANDING[dir]}.png`;

export const STATUS = { working: "trabalhando", blocked: "esperando você", done: "terminou", idle: "ocioso", unknown: "sem estado" };

/** The role comes from the names the person gave (space, tab, pane): who reviews, who tests, and the rest codes. */
export function roleOf(agent) {
  const names = `${agent.space_name ?? ""} ${agent.tab_name ?? ""} ${agent.pane_name ?? ""}`.toLowerCase();
  if (/review|revis/.test(names)) return "review";
  if (/\blab\b|test|\bqa\b/.test(names)) return "test";
  return "dev";
}

/** Who works, or waits for the person, stays in the room of the role. Who finished or is idle goes to the copa. */
export const roomOf = (agent) => (agent.status === "working" || agent.status === "blocked" ? roleOf(agent) : "copa");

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
 * Keeps each agent's seat and figure while it stays in the same room, so nobody jumps around when another one
 * arrives or leaves. `seats`: address -> { room, index }; `looks`: address -> index in CHARS. Both are changed.
 */
export function assign(agents, labels, seats, looks) {
  const here = new Set(agents.map((a) => a.address));
  for (const id of [...seats.keys()]) if (!here.has(id)) { seats.delete(id); looks.delete(id); }
  for (const a of agents) {
    const room = roomOf(a), seat = seats.get(a.address);
    if (!seat || seat.room !== room) {
      const taken = new Set([...seats.values()].filter((s) => s.room === room).map((s) => s.index));
      let i = 0; while (taken.has(i)) i++;
      seats.set(a.address, { room, index: i });
    }
    if (!looks.has(a.address)) {
      const used = new Set(looks.values());
      let k = hash(labels.get(a.address) ?? a.address) % CHARS.length;
      for (let t = 0; t < CHARS.length && used.has(k); t++) k = (k + 1) % CHARS.length;
      looks.set(a.address, k);
    }
  }
}

/** The development floor grows by rows of four desks, never fewer than three rows. */
export const devRows = (n) => Math.max(3, Math.ceil(n / 4));

// The desk's screens face down and to the right, with the keyboard before them: the person stands there, seen from
// behind, looking up and to the left at the screens.
const inFront = (desk) => ({ x: desk.x + 34, y: desk.y + 36 });

/** Where seat `i` of a room is, and which way the person faces there. `n`: how many people the room has. */
export function seatAt(room, i, n) {
  if (room === "dev") {
    const rows = devRows(n), c = i % 4, r = Math.floor(i / 4);
    const u = 0.14 + c * 0.22, v = 0.14 + r * (0.68 / (rows - 1));
    return { desk: iso(u, v), at: inFront(iso(u, v)), dir: "ul" };
  }
  if (room === "review") {
    const s = [[0.27, 0.5, "dr"], [0.5, 0.25, "dl"], [0.74, 0.5, "ul"], [0.5, 0.78, "ur"], [0.3, 0.3, "dr"], [0.72, 0.74, "ul"]][i % 6];
    return { at: iso(s[0], s[1]), dir: s[2] };
  }
  if (room === "test") {
    const u = 0.22 + (i % 3) * 0.26, v = 0.3 + (Math.floor(i / 3) % 2) * 0.24;
    return { desk: iso(u, v), at: inFront(iso(u, v)), dir: "ul" };
  }
  const s = [[0.2, 0.42, "dr"], [0.42, 0.44, "ul"], [0.55, 0.62, "dr"], [0.77, 0.64, "ul"], [0.3, 0.26, "dl"], [0.66, 0.8, "ur"]][i % 6];
  return { at: iso(s[0], s[1]), dir: s[2] };
}

const DESK = { file: "furniture/standing-desk-left-front.png", w: 580, h: 728 };
const item = (file, w, h, at, height, dy = 0) => ({ file: `furniture/${file}`, w, h, x: at.x, y: at.y + dy, height });

/** The furniture of a room: each with its image, the image's size, where its feet are and how tall it is drawn. */
export function furniture(room, people) {
  if (room === "dev") {
    const n = devRows(people) * 4;
    return Array.from({ length: n }, (_, i) => { const d = seatAt("dev", i, n).desk; return { ...DESK, x: d.x, y: d.y + 22, height: 190 }; });
  }
  if (room === "review") return [item("meeting-table.webp", 468, 320, iso(0.5, 0.5), 300, 110)];
  if (room === "test") return [
    item("server-rack-1.webp", 133, 250, iso(0.03, 0.2), 249), item("server-rack-2.webp", 134, 250, iso(0.03, 0.42), 249),
    item("server-rack-3.webp", 135, 250, iso(0.03, 0.64), 249), item("network-cabinet.webp", 137, 200, iso(0.2, 0.03), 199),
    ...[0, 1, 2].map((k) => ({ ...DESK, x: iso(0.22 + k * 0.26, 0.3).x, y: iso(0.22 + k * 0.26, 0.3).y + 22, height: 190 })),
    ...[0, 1, 2].map((k) => ({ ...DESK, x: iso(0.22 + k * 0.26, 0.54).x, y: iso(0.22 + k * 0.26, 0.54).y + 22, height: 190 })),
  ];
  return [
    item("cafe-table.webp", 129, 116, iso(0.31, 0.44), 115, 30), item("cafe-table.webp", 129, 116, iso(0.66, 0.63), 115, 30),
    item("vending-machine.webp", 111, 168, iso(0.93, 0.03), 167), item("water-cooler.webp", 48, 124, iso(0.8, 0.02), 123),
    item("kitchen-counter.webp", 264, 162, iso(0.4, 0.0), 161, 20), item("fridge.webp", 88, 164, iso(0.6, 0.0), 163, 6),
  ];
}

/** How the rooms fit a block of `width` x `height`: two by two when it is wide, one under the other (scrolling) when narrow. */
export function fit(width, height, header = 30, gap = 6) {
  const cols = width < 520 ? 1 : 2;
  const byWidth = (width - gap * (cols + 1)) / cols;
  const byHeight = cols === 2 ? ((height - header - gap * 3) / 2) * (W / H) : Infinity;
  const roomW = Math.max(120, Math.floor(Math.min(byWidth, byHeight)));
  return { cols, roomW, roomH: Math.round(roomW * (H / W)), gap };
}
