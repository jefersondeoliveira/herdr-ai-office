// Generates the mod's art: `bun build/generate.js`.
//
// The office is drawn by code (build/office-scene.js: walls, floors and furniture as boxes, an axonometric
// projection and a depth buffer). A Herdr mod cannot paint pixels, only place images, so everything is drawn here,
// once: the scene as one picture, and each figure already sitting on each seat, with the desk or the wall in front
// of it cut out against the scene's depth. The mod then only puts one image over the other.
//
// Who walks cannot be drawn beforehand in every place, so the walk has its own pieces: each figure's walking frames,
// whole, and for each spot of the floor a "cover", the bit of the scene that stands in front of someone there (a
// desk, a wall). The mod draws the walker and then the cover of where it is.
//
// There are two views of the same office, the same code drawing both: "angle" (the lab's, from a corner above) and
// "top" (from straight above, the walls and furniture showing only their front). Each has its own pictures.
//
// Out, per view: mods/herdr-ai-office/art/<view>/scene.png, people/<seat>-c<figure>[b].png,
// walk/c<figure>-<dir><frame>.png, cover/<cell>.png, and mods/herdr-ai-office/scene-<view>.js.

import { deflateSync, inflateSync } from "node:zlib";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";

// The projection of each view, in office-scene.js's own terms: where the origin is, what a step east and a step
// south are in the picture, and how tall a unit of height is. Null keeps the scene's own (the lab's).
const VIEWS = { angle: null, top: "const OX=110,OY=215,EXX=40,EXY=0,EYX=0,EYY=40,EZ=18;" };
const VIEW = process.argv[2];
const ROOT = new URL("../", import.meta.url), MOD = new URL("mods/herdr-ai-office/", ROOT);
if (!VIEW) {
  // Each view in a run of its own: the scene's code draws once, into its own buffers.
  await rm(new URL("art/", MOD), { recursive: true, force: true });
  for (const view of Object.keys(VIEWS)) { const run = Bun.spawnSync([process.execPath, import.meta.path, view], { stdout: "inherit", stderr: "inherit" }); if (run.exitCode !== 0) process.exit(run.exitCode); }
  await writeFile(new URL("art/LICENSE-pixel-agents.txt", MOD), await readFile(new URL("characters/LICENSE-pixel-agents.txt", import.meta.url)));
  process.exit(0);
}
if (!(VIEW in VIEWS)) throw new Error(`no such view: ${VIEW}`);
const ART = new URL(`art/${VIEW}/`, MOD);
const CHARS = 6, PX = 2;      // PX: scene pixels per sprite pixel
const OUT_SCALE = 2;          // the images go out twice as large, pixel for pixel: they stay sharp on a dense screen

// ---- PNG, the little that is needed: 8-bit RGBA, no interlace ----
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0); out.write(type, 4, "latin1"); Buffer.from(data).copy(out, 8);
  out.writeUInt32BE(crc(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
function encodePng(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}
function decodePng(buf) {
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  if (buf[24] !== 8 || buf[25] !== 6 || buf[28] !== 0) throw new Error("only 8-bit RGBA PNG without interlace is read");
  const parts = [];
  for (let o = 8; o < buf.length;) { const len = buf.readUInt32BE(o), type = buf.toString("latin1", o + 4, o + 8); if (type === "IDAT") parts.push(buf.subarray(o + 8, o + 8 + len)); o += 12 + len; }
  const raw = inflateSync(Buffer.concat(parts)), line = w * 4, data = new Uint8Array(line * h);
  for (let y = 0; y < h; y++) {
    const filter = raw[y * (line + 1)], src = y * (line + 1) + 1, dst = y * line;
    for (let x = 0; x < line; x++) {
      const a = x >= 4 ? data[dst + x - 4] : 0, b = y > 0 ? data[dst - line + x] : 0, c = x >= 4 && y > 0 ? data[dst - line + x - 4] : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const pred = filter === 0 ? 0 : filter === 1 ? a : filter === 2 ? b : filter === 3 ? (a + b) >> 1 : pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      data[dst + x] = (raw[src + x] + pred) & 255;
    }
  }
  return { width: w, height: h, data };
}
/** Each pixel becomes a square of `n` x `n`. */
function enlarge(w, h, rgba, n) {
  const out = new Uint8Array(w * n * h * n * 4);
  for (let y = 0; y < h * n; y++) for (let x = 0; x < w * n; x++) { const s = (Math.floor(y / n) * w + Math.floor(x / n)) * 4, d = (y * w * n + x) * 4; out[d] = rgba[s]; out[d + 1] = rgba[s + 1]; out[d + 2] = rgba[s + 2]; out[d + 3] = rgba[s + 3]; }
  return out;
}

// ---- The scene, drawn outside a browser ----
globalThis.window = globalThis;
globalThis.ImageData = class { constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } };
{
  let source = await readFile(new URL("office-scene.js", import.meta.url), "utf8");
  const own = "const OX=592,OY=180,EXX=36.2,EXY=7.6,EYX=-19.7,EYY=31.3,EZ=40;";
  if (!source.includes(own)) throw new Error("office-scene.js changed its projection line");
  if (VIEWS[VIEW]) source = source.replace(own, VIEWS[VIEW]);
  // The lab's call center has a payphone ("orelhão") in the test room. Here that room is one more of development.
  const phone = "for(const p of PHONES)orelhao(p[0]);";
  if (!source.includes(phone)) throw new Error("office-scene.js changed its payphone line");
  source = source.replace(phone, "");
  new Function(source)();
}
const { AW, AH, S, EZ, DA, DB, proj, depth, image, blocks, devDesks, testDesks, callDesks, attendantDesk } = globalThis.SCENE;

// Only the part of the picture that has the building, with a margin (room for the bubbles on top).
const CROP = (() => {
  let x0 = AW, y0 = AH, x1 = 0, y1 = 0;
  for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) if (depth[y * AW + x] > -1e8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const x = Math.max(0, x0 - 20), y = Math.max(0, y0 - 46);
  return { x, y, w: Math.min(AW, x1 + 20) - x, h: Math.min(AH, y1 + 14) - y };
})();

// ---- The seats (from the lab's page: where each one sits, facing where, how high the seat is) ----
const P = (x, y, dir, sit, act, front) => ({ x, y, dir, sit: sit ?? 0, act: act ?? null, front: front ?? 0.33 });
const deskSeat = (d) => P(d[0] + 0.05, d[1] - 1.2, "down", 0.4, "desk");
const MEETING = [P(22.6, 6.5, "down"), P(24.4, 6.5, "down"), P(22.3, 9.15, "up"), P(24.1, 9.15, "up"), P(20.8, 6.5, "down"), P(26.2, 6.5, "down"), P(20.5, 9.15, "up"), P(25.9, 9.15, "up"), P(19.15, 7.8, "right"), P(27.85, 7.8, "left")]
  .map((s) => ({ ...s, sit: 0.38, front: 0.3, act: "read" }));
const SOFA_L = P(11.6, -2.5, "down", 0.4, "read", 0.5), SOFA_R = P(13.1, -2.5, "down", 0.4, "read", 0.5), CHAIR_W = P(10.4, -0.45, "right", 0.4, "read", 0.5), CHAIR_E = P(14.9, -0.35, "left", 0.4, "read", 0.5);
const WATER = P(21.6, -1.85, "up", 0, "water"), VENDING = P(19.85, -1.85, "up", 0, "vending"), COFFEE = P(24.4, -1.85, "up", 0, "coffee"), ARCADE = P(1.85, 14.35, "up", 0, "arcade");
const POOL = [P(4.7, 15.2, "right", 0, "pool"), P(10.05, 15.2, "left", 0, "pool"), P(7.3, 13.35, "down", 0, "pool"), P(7.3, 17.05, "up", 0, "pool")];
const says = (place, label) => ({ ...place, label });
const ROOMS = {
  dev: devDesks.map(deskSeat),
  // the two test desks, then the call center's: the attendant's and the three in the back
  test: [...testDesks, attendantDesk, ...callDesks].map(deskSeat),
  review: MEETING,
  idle: [
    says(SOFA_L, "🛋️ on the sofa"), says(ARCADE, "🕹️ at the arcade"), says(WATER, "💧 getting water"), says(CHAIR_E, "🛋️ in the armchair"),
    says(POOL[0], "🎱 playing pool"), says(POOL[1], "🎱 playing pool"), says(SOFA_R, "🛋️ on the sofa"), says(VENDING, "🍫 at the vending machine"),
    says(CHAIR_W, "🛋️ in the armchair"), says(POOL[2], "🎱 playing pool"), says(COFFEE, "☕ making coffee"), says(POOL[3], "🎱 playing pool"),
  ],
};

// ---- One figure on one seat, against the scene's depth (the lab page's drawPerson, without what moves) ----
const LEGS = 7, LEG_ROWS = 9;      // the sprite's leg rows, and how many they take sitting (the thighs come forward)
const BOX = { left: 11 * PX, up: 32 * PX + 2, w: 22 * PX, h: 42 * PX + 2 };      // around the feet: room for the legs to the side
function person(sheet, a, alt = 0) {
  const row = a.dir === "down" ? 0 : a.dir === "up" ? 1 : 2, mirror = a.dir === "left", sit = a.sit;
  // The sheet's typing and reading frames are seated figures: at a desk the typing one, reading on a sofa or at
  // the meeting table, and whoever stands keeps the standing frame.
  const col = !sit ? 1 : (a.act === "read" ? 5 : 3) + alt;      // alt: the second frame of typing or of reading
  const px = (sx, sy) => { const o = ((row * 32 + sy) * sheet.width + col * 16 + (mirror ? 15 - sx : sx)) * 4; return sheet.data[o + 3] < 128 ? null : o; };
  const body = sit ? 32 - LEGS : 32, p = proj(a.x, a.y, sit);
  const ax = Math.round(p[0]), ay = Math.round(p[1]) + (sit ? 2 * PX : 0), d0 = DA * a.x + DB * a.y + sit + 0.25;
  const x0 = ax - BOX.left, y0 = ay - BOX.up, out = new Uint8Array(BOX.w * BOX.h * 4);
  const put = (x, y, d, o) => {
    if (x < 0 || y < 0 || x >= AW || y >= AH || d < depth[y * AW + x] - 1e-4) return;      // something of the scene stands in front
    const k = ((y - y0) * BOX.w + (x - x0)) * 4; if (x < x0 || y < y0 || x >= x0 + BOX.w || y >= y0 + BOX.h) return;
    out[k] = sheet.data[o]; out[k + 1] = sheet.data[o + 1]; out[k + 2] = sheet.data[o + 2]; out[k + 3] = 255;
  };
  for (let sy = 0; sy < body; sy++) for (let sx = 0; sx < 16; sx++) {
    const o = px(sx, sy); if (o === null) continue;
    for (let j = 0; j < PX; j++) { const y = ay - (body - sy) * PX + j, d = d0 + Math.max(0, (ay - y) / S) / EZ; for (let i = 0; i < PX; i++) put(ax - 8 * PX + sx * PX + i, y, d, o); }
  }
  if (sit && a.dir !== "up") {
    // The legs: in front of the seat's edge (so the cushion does not hide them), down to the floor.
    const side = a.dir === "right" ? 1 : a.dir === "left" ? -1 : 0;
    const dLegs = side ? DA * (a.x + side * a.front) + DB * a.y + sit + 0.2 : DA * a.x + DB * (a.y + a.front) + sit + 0.2;
    for (let r = 0; r < LEG_ROWS; r++) for (let sx = 0; sx < 16; sx++) {
      const o = px(sx, body + Math.floor((r * LEGS) / LEG_ROWS)); if (o === null) continue;
      const shift = side * Math.round((r * 3) / LEG_ROWS + 1) * PX;      // sideways, the knees point where the person faces
      for (let j = 0; j < PX; j++) for (let i = 0; i < PX; i++) put(ax - 8 * PX + sx * PX + i + shift, ay + r * PX + j, dLegs, o);
    }
  }
  return { out, box: { x: x0 - CROP.x, y: y0 - CROP.y, w: BOX.w, h: BOX.h }, head: { x: ax - CROP.x, y: ay - body * PX - CROP.y }, feet: ay };
}

// ---- Where one can walk (the lab page's grid): the floors, minus what stands on them, and only what connects to
// the entrance. A seat is inside its chair, so its way starts and ends at the free cell nearest to it. ----
const G = 0.5, GX0 = -2, GY0 = -4, GCOLS = 66, GROWS = 50, PAD = 0.16;
const FLOORS = [[0, 0, 16.2, 10.8], [7, -3.4, 17.5, 3], [18.7, -3.4, 26.6, 3], [14.6, 7.4, 16.9, 10.8], [12.7, 10.8, 16.9, 21], [16.9, 3.3, 30, 12.3], [-1, 11.4, 11.9, 18.9], [11.9, 15.2, 12.7, 16.5], [16.9, 12.8, 30, 20]];
const PASSAGES = [[17.3, 0.45, 18.9, 1.05], [11.6, 15.45, 13.3, 16.25]];
const ENTRANCE = { x: 14.8, y: 20.4 };
const inside = (r, x, y, pad) => x > r[0] - pad && x < r[2] + pad && y > r[1] - pad && y < r[3] + pad;
const cellX = (c) => GX0 + (c + 0.5) * G, cellY = (r) => GY0 + (r + 0.5) * G;
const free = new Uint8Array(GCOLS * GROWS);
for (let j = 0; j < GROWS; j++) for (let i = 0; i < GCOLS; i++) {
  const x = cellX(i), y = cellY(j);
  free[j * GCOLS + i] = PASSAGES.some((r) => inside(r, x, y, 0)) || (FLOORS.some((r) => inside(r, x, y, -0.12)) && !blocks.some((r) => inside(r, x, y, PAD))) ? 1 : 0;
}
const cellOf = (x, y) => [Math.max(0, Math.min(GCOLS - 1, Math.floor((x - GX0) / G))), Math.max(0, Math.min(GROWS - 1, Math.floor((y - GY0) / G)))];
{
  const [c, r] = cellOf(ENTRANCE.x, ENTRANCE.y), start = r * GCOLS + c, seen = new Uint8Array(GCOLS * GROWS), queue = [start];
  seen[start] = 1;
  for (let q = 0; q < queue.length; q++) {
    const k = queue[q], kc = k % GCOLS, kr = Math.floor(k / GCOLS);
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nc = kc + dc, nr = kr + dr, n = nr * GCOLS + nc; if (nc >= 0 && nr >= 0 && nc < GCOLS && nr < GROWS && free[n] && !seen[n]) { seen[n] = 1; queue.push(n); } }
  }
  for (let k = 0; k < free.length; k++) free[k] = seen[k];
}
function access(x, y) {
  const [c0, r0] = cellOf(x, y);
  if (free[r0 * GCOLS + c0]) return r0 * GCOLS + c0;
  const floor = FLOORS.find((r) => inside(r, x, y, 0.05));
  let best = null, bestD = Infinity;
  for (let r = Math.max(0, r0 - 5); r <= Math.min(GROWS - 1, r0 + 5); r++) for (let c = Math.max(0, c0 - 5); c <= Math.min(GCOLS - 1, c0 + 5); c++) {
    if (!free[r * GCOLS + c]) continue;
    const d = Math.hypot(cellX(c) - x, cellY(r) - y);
    if (d < bestD && (!floor || inside(floor, cellX(c), cellY(r), 0))) { best = r * GCOLS + c; bestD = d; }
  }
  if (best === null) throw new Error(`no free cell near ${x}, ${y}`);
  return best;
}

// ---- A walking frame, whole, in the same box as a seated figure (the feet at the same point of it) ----
function walker(sheet, dir, col) {
  const row = dir === "down" ? 0 : dir === "up" ? 1 : 2, mirror = dir === "left", out = new Uint8Array(BOX.w * BOX.h * 4);
  for (let sy = 0; sy < 32; sy++) for (let sx = 0; sx < 16; sx++) {
    const o = ((row * 32 + sy) * sheet.width + col * 16 + (mirror ? 15 - sx : sx)) * 4; if (sheet.data[o + 3] < 128) continue;
    for (let j = 0; j < PX; j++) for (let i = 0; i < PX; i++) { const k = ((BOX.up - (32 - sy) * PX + j) * BOX.w + BOX.left - 8 * PX + sx * PX + i) * 4; out[k] = sheet.data[o]; out[k + 1] = sheet.data[o + 1]; out[k + 2] = sheet.data[o + 2]; out[k + 3] = 255; }
  }
  return out;
}
// ---- The cover of a cell: the scene's pixels that stand in front of someone on their feet there. Wider than the
// figure, since the walker is drawn between two cells too. Null when nothing covers. ----
const COVER = { left: 10 * PX, up: 32 * PX, w: 20 * PX, h: 32 * PX };      // down to the feet: the floor before them covers nothing
function cover(cell) {
  const X = cellX(cell % GCOLS), Y = cellY(Math.floor(cell / GCOLS)), p = proj(X, Y, 0), ax = Math.round(p[0]), ay = Math.round(p[1]), d0 = DA * X + DB * Y + 0.25;
  const x0 = ax - COVER.left, y0 = ay - COVER.up, out = new Uint8Array(COVER.w * COVER.h * 4);
  let any = false;
  for (let j = 0; j < COVER.h; j++) for (let i = 0; i < COVER.w; i++) {
    const x = x0 + i, y = y0 + j; if (x < 0 || y < 0 || x >= AW || y >= AH) continue;
    const k = y * AW + x, d = d0 + Math.max(0, (ay - y) / S) / EZ;
    if (depth[k] <= -1e8 || d >= depth[k] - 1e-4) continue;
    out.set(image.data.subarray(k * 4, k * 4 + 3), (j * COVER.w + i) * 4); out[(j * COVER.w + i) * 4 + 3] = 255; any = true;
  }
  return any ? { out, x: x0 - CROP.x, y: y0 - CROP.y } : null;
}

// ---- Out ----
await rm(ART, { recursive: true, force: true });
await mkdir(new URL("people/", ART), { recursive: true });
await mkdir(new URL("walk/", ART), { recursive: true });
await mkdir(new URL("cover/", ART), { recursive: true });

const scene = new Uint8Array(CROP.w * CROP.h * 4);
for (let y = 0; y < CROP.h; y++) scene.set(image.data.subarray(((y + CROP.y) * AW + CROP.x) * 4, ((y + CROP.y) * AW + CROP.x + CROP.w) * 4), y * CROP.w * 4);
// The ground around the building is not part of the picture: it is left clear, and the mod's own background shows
// there, all the way to the edges of the window.
for (let y = 0; y < CROP.h; y++) for (let x = 0; x < CROP.w; x++) if (depth[(y + CROP.y) * AW + x + CROP.x] <= -1e8) scene.fill(0, (y * CROP.w + x) * 4, (y * CROP.w + x) * 4 + 4);
await writeFile(new URL("scene.png", ART), encodePng(CROP.w * OUT_SCALE, CROP.h * OUT_SCALE, enlarge(CROP.w, CROP.h, scene, OUT_SCALE)));

const sheets = [];
for (let c = 0; c < CHARS; c++) sheets.push(decodePng(await readFile(new URL(`characters/char_${c}.png`, import.meta.url))));
// The colour of each figure's face, for the arms it waves when picked up the commonest warm colour of the
// face.
const skins = sheets.map((sheet) => {
  const count = new Map();
  for (let sy = 11; sy < 16; sy++) for (let sx = 4; sx < 12; sx++) {
    const o = (sy * sheet.width + 16 + sx) * 4, [r, g, b] = sheet.data.subarray(o, o + 3);
    if (sheet.data[o + 3] < 128 || r * 0.3 + g * 0.6 + b * 0.1 < 70 || r <= b) continue;      // not the hair, the eyes or the glasses
    const c = "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join(""); count.set(c, (count.get(c) ?? 0) + 1);
  }
  return [...count].sort((p, q) => q[1] - p[1])[0]?.[0] ?? "#e0c0a0";
});
const seats = {};
let files = 0;
for (const [room, places] of Object.entries(ROOMS)) {
  seats[room] = [];
  for (const [i, place] of places.entries()) {
    let shape = null;
    for (const [c, sheet] of sheets.entries()) {
      const drawn = person(sheet, place); shape = drawn;
      await writeFile(new URL(`people/${room}${i}-c${c}.png`, ART), encodePng(BOX.w * OUT_SCALE, BOX.h * OUT_SCALE, enlarge(BOX.w, BOX.h, drawn.out, OUT_SCALE)));
      files++;
      // Who sits has a second frame: the hands on the keyboard, the page of the book.
      if (place.sit) { await writeFile(new URL(`people/${room}${i}-c${c}b.png`, ART), encodePng(BOX.w * OUT_SCALE, BOX.h * OUT_SCALE, enlarge(BOX.w, BOX.h, person(sheet, place, 1).out, OUT_SCALE))); files++; }
    }
    seats[room].push({ id: `${room}${i}`, ...shape.box, hx: shape.head.x, hy: shape.head.y, d: +(DA * place.x + DB * place.y).toFixed(3), cell: access(place.x, place.y), ...(place.sit ? { sit: 1 } : {}), ...(place.act && !place.sit ? { act: place.act } : {}), ...(place.label ? { label: place.label } : {}) });
  }
}
let walks = 0, covers = 0;
for (const [c, sheet] of sheets.entries()) for (const dir of ["down", "up", "right", "left"]) for (let f = 0; f < 3; f++) {
  await writeFile(new URL(`walk/c${c}-${dir}${f}.png`, ART), encodePng(BOX.w * OUT_SCALE, BOX.h * OUT_SCALE, enlarge(BOX.w, BOX.h, walker(sheet, dir, f), OUT_SCALE))); walks++;
}
const covered = {};
for (let cell = 0; cell < free.length; cell++) {
  if (!free[cell]) continue;
  const cv = cover(cell); if (!cv) continue;
  await writeFile(new URL(`cover/${cell}.png`, ART), encodePng(COVER.w * OUT_SCALE, COVER.h * OUT_SCALE, enlarge(COVER.w, COVER.h, cv.out, OUT_SCALE)));
  covered[cell] = [cv.x, cv.y]; covers++;
}
// Where a point of the floor is in the picture: the projection is a plane, so three numbers a side say it all.
const o = proj(0, 0, 0), ux = proj(1, 0, 0), uy = proj(0, 1, 0);
const grid = { g: G, x0: GX0, y0: GY0, cols: GCOLS, rows: GROWS, door: access(ENTRANCE.x, ENTRANCE.y), free: [...free].join(""),
  ox: o[0] - CROP.x, oy: o[1] - CROP.y, xx: ux[0] - o[0], xy: ux[1] - o[1], yx: uy[0] - o[0], yy: uy[1] - o[1], da: DA, db: DB };
// ---- The things that answer whoever uses them (the lab page's): the arcade's screen, the pool's balls, the water's
// bubbles, the coffee's steam, the snack machine's lights. The mod draws them as little squares that blink and move;
// here, only where each one is in the picture. ----
const at = (X, Y, Z) => { const [x, y] = proj(X, Y, Z); return [Math.round(x - CROP.x), Math.round(y - CROP.y)]; };
const ARCADE_COLORS = ["#f4f8ff", "#f0c030", "#e04a3a", "#3fc0e0", "#4ade80"], SNACKS = ["#d94a3a", "#3fae6a", "#f0c030", "#3f8fe0", "#e07ab0", "#f08a2a"];
const face = (u, w) => at(19.1 + u * 1.5, -2.45, w * 1.75);      // a point of the snack machine's front
const snack = (iu, iw) => { const [x0, y1] = face(0.08 + (iu + 0.2) * 0.58 / 3, 0.3 + (iw + 0.12) * 0.62 / 3), [x1, y0] = face(0.08 + (iu + 0.8) * 0.58 / 3, 0.3 + (iw + 0.8) * 0.62 / 3); return [x0, y0, Math.max(2, x1 - x0), Math.max(2, y1 - y0), SNACKS[(iu * 3 + iw * 5) % SNACKS.length]]; };
const TABLE = { x0: 5.2, y0: 13.9, x1: 9.5, y1: 16.5, edge: 0.42, z: 0.8 };
// Each ball: where it rests, where it rolls to while someone plays, and its colour.
const BALLS = [[8.3, 15.2, 6.7, 15.2, "#f4f4ee"], [6.5, 15.2, 5.9, 14.5, "#f0c030"], [6.25, 15.05, 7.6, 14.5, "#d9342a"], [6.25, 15.35, 7.9, 15.95, "#f09a2a"], [6.0, 14.9, 6.0, 14.9, "#2f4fb0"], [6.0, 15.5, 5.8, 15.9, "#1c1c20"]];
const items = {
  arcade: Array.from({ length: 12 }, (_, k) => [...at(1.2 + (0.16 + 0.68 * (((k * 37) % 100) / 100)) * 1.3, 13.45, 1.12 + 0.66 * (((k * 61) % 100) / 100)), ARCADE_COLORS[k % 5]]),
  water: at(21.6, -2.78, 1.2), coffee: at(24.4, -2.9, 1.0),
  vending: { snacks: [0, 1, 2].flatMap((iu) => [0, 1, 2].map((iw) => snack(iu, iw))), tray: (() => { const [x0, y1] = face(0.08, 0.08), [x1, y0] = face(0.66, 0.22); return [x0, y0, x1 - x0, Math.max(2, y1 - y0)]; })() },
  pool: BALLS.map(([x, y, tx, ty, color]) => [...at(x, y, TABLE.z), ...at(tx, ty, TABLE.z), color]),
};
await writeFile(new URL(`scene-${VIEW}.js`, MOD), `// Generated by build/generate.js: do not edit. Sizes and places are in the scene's own pixels (the picture is ${CROP.w} x ${CROP.h}).
export const SCENE = ${JSON.stringify({ w: CROP.w, h: CROP.h, figures: CHARS, box: BOX, cover: { w: COVER.w, h: COVER.h }, skins })};
/** Each seat: the box of its figure's image (x, y, w, h), the top of the head (hx, hy), how near the viewer it is (d),
 *  the cell of the floor one walks to (cell), and whether one sits there (then the figure has a second frame). */
export const SEATS = ${JSON.stringify(seats, null, 1).replace(/\n\s+(?="|\})/g, " ").replace(/\{ /g, "{ ")};
/** The things that move while someone uses them: where their lights, balls and bubbles are. */
export const ITEMS = ${JSON.stringify(items)};
/** The floor in cells of \`g\`: which are free (a digit each, row by row), the door's cell, and where a point of the
 *  floor is in the picture: x = ox + X * xx + Y * yx, y = oy + X * xy + Y * yy; how near the viewer: X * da + Y * db. */
export const GRID = ${JSON.stringify(grid)};
/** The cells with a cover (art/cover/<cell>.png) and where its top left corner goes. */
export const COVERS = ${JSON.stringify(covered)};
`);
console.log(`${VIEW}: scene ${CROP.w}x${CROP.h} (x${OUT_SCALE}), ${files} seated figures, ${walks} walking frames, ${covers} covers of ${free.reduce((a, b) => a + b, 0)} free cells, seats:`, Object.fromEntries(Object.entries(seats).map(([k, v]) => [k, v.length])));
