// Invents homes. The AI trained in these; the page uses the furnisher for "Furnish it for me".
(function (root) {
'use strict';
const { W, H, KINDS, DX, DY, at, House } = typeof module !== 'undefined' ? require('./house.js') : root;
function dice(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// every stretch of wall shared by two rooms: {a,b,d,cells:[[x,y]..]}
function sharedWalls(rooms) {
  const g = new Uint8Array(W * H), m = new Map();
  rooms.forEach((r, i) => { for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) g[at(x, y)] = i + 1; });
  const add = (p, q, x, y, d) => { if (p && q && p !== q) { const a = Math.min(p, q) - 1, b = Math.max(p, q) - 1, k = a + ',' + b + ',' + d + ',' + (d ? y : x); if (!m.has(k)) m.set(k, { a, b, d, cells: [] }); m.get(k).cells.push([x, y]); } };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (x < W - 1) add(g[at(x, y)], g[at(x + 1, y)], x, y, 0); if (y < H - 1) add(g[at(x, y)], g[at(x, y + 1)], x, y, 1); }
  return [...m.values()];
}
function doorIn(wall, rnd) { // two cells wide where it fits
  const n = wall.cells.length, i = n < 3 ? 0 : 1 + Math.floor(rnd() * (n - 3 + 1e-9));
  return wall.cells.slice(Math.min(i, Math.max(0, n - 2)), Math.min(i, Math.max(0, n - 2)) + 2).map(([x, y]) => ({ x, y, d: wall.d }));
}
// adds doors until every room that touches another can be reached
function connect(rooms, doors, rnd, extra = 0) {
  const walls = sharedWalls(rooms), up = rooms.map((_, i) => i), top = i => { while (up[i] !== i) i = up[i]; return i; };
  const has = w => w.cells.some(([x, y]) => doors.some(d => d.x === x && d.y === y && d.d === w.d));
  for (const w of walls) if (has(w)) up[top(w.a)] = top(w.b);
  const order = walls.map(w => [rnd() - (w.cells.length > 1 ? 1 : 0), w]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
  const out = doors.slice();
  for (const w of order) if (top(w.a) !== top(w.b)) { up[top(w.a)] = top(w.b); out.push(...doorIn(w, rnd)); } else if (!has(w) && rnd() < extra) out.push(...doorIn(w, rnd));
  return out;
}
const FITS = { bedroom: ['bed', 'wardrobe', 'plant'], living: ['sofa', 'table', 'plant', 'sofa'], kitchen: ['table', 'wardrobe', 'plant'], bathroom: ['bath', 'plant'], hall: ['plant', 'wardrobe'], any: ['bed', 'sofa', 'table', 'wardrobe', 'plant', 'bath'] };
const kindOf = name => { const n = (name || '').toLowerCase(); return /bed|kid|guest/.test(n) ? 'bedroom' : /liv|loung|sitting/.test(n) ? 'living' : /kitch|din/.test(n) ? 'kitchen' : /bath|wc|toilet|shower/.test(n) ? 'bathroom' : /hall|corr|entr/.test(n) ? 'hall' : 'any'; };
function furnish(plan, rnd, much = 1) {
  const out = { ...plan, stuff: plan.stuff.slice() };
  const count = p => new House(p, false).floors.length;
  const doorCells = new Set(); for (const d of plan.doors) { doorCells.add(at(d.x, d.y)); doorCells.add(d.d ? at(d.x, d.y + 1) : at(d.x + 1, d.y)); }
  const used = new Set(); for (const s of out.stuff) for (let y = s.y; y < s.y + s.h; y++) for (let x = s.x; x < s.x + s.w; x++) used.add(at(x, y));
  const empty = p => p.rooms.filter(r => { for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (used.has(at(x, y))) return false; return true; });
  let floors = count(out);
  for (const r of empty(plan)) {
    const list = FITS[kindOf(r.name)], want = Math.max(1, Math.round(r.w * r.h / 20 * much * (0.6 + rnd() * 0.8)));
    const start = Math.floor(rnd() * 2);
    for (let k = 0, tries = 0, got = 0; got < want && tries < 24; tries++) {
      const kind = got < 1 && FITS[kindOf(r.name)] !== FITS.any ? list[(tries > 8 ? tries : 0) % list.length] : list[Math.floor(rnd() * list.length)], K = KINDS[kind];
      let [w, h] = rnd() < 0.5 ? [K.w, K.h] : [K.h, K.w];
      if (w >= r.w || h >= r.h) { if (w < r.h && h < r.w) [w, h] = [h, w]; else continue; }
      const middle = kind === 'table' && r.w >= w + 3 && r.h >= h + 3 && rnd() < 0.7;
      let x = r.x + Math.floor(rnd() * (r.w - w + 1)), y = r.y + Math.floor(rnd() * (r.h - h + 1));
      if (middle) { x = r.x + ((r.w - w) >> 1); y = r.y + ((r.h - h) >> 1); }
      else if (kind === 'plant') { x = rnd() < 0.5 ? r.x : r.x + r.w - 1; y = rnd() < 0.5 ? r.y : r.y + r.h - 1; }
      else if (w > h ? rnd() < 0.85 : rnd() < 0.15) y = rnd() < 0.5 ? r.y : r.y + r.h - h; else x = rnd() < 0.5 ? r.x : r.x + r.w - w;
      let bad = false; for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (used.has(at(i, j)) || doorCells.has(at(i, j))) bad = true;
      if (bad || out.start && out.start[0] >= x && out.start[0] < x + w && out.start[1] >= y && out.start[1] < y + h) continue;
      out.stuff.push({ kind, x, y, w, h });
      const f = count(out);
      if (f !== floors - w * h) { out.stuff.pop(); continue; } // it cut the home in two
      floors = f; got++; for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) used.add(at(i, j));
    }
  }
  return out;
}
// Style A: slice a big rectangle into rooms, sometimes with a corridor, sometimes with a corner missing.
function sliced(rnd) {
  const w = 12 + Math.floor(rnd() * 17), h = 9 + Math.floor(rnd() * 12), ox = (W - w) >> 1, oy = (H - h) >> 1;
  let rooms = [];
  const cut = (x, y, a, b, deep) => {
    const canX = a >= 8, canY = b >= 8;
    if (!canX && !canY || a * b < 90 && rnd() < 0.35 + deep * 0.1) { rooms.push({ x, y, w: a, h: b }); return; }
    const vert = canX && (!canY || rnd() < a / (a + b)), L = vert ? a : b;
    if (L >= 11 && deep < 2 && rnd() < 0.35) { // corridor
      const hw = 2 + (rnd() < 0.3 ? 1 : 0), p = 4 + Math.floor(rnd() * (L - hw - 7));
      if (vert) { cut(x, y, p, b, deep + 1); rooms.push({ x: x + p, y, w: hw, h: b, name: 'Hall' }); cut(x + p + hw, y, a - p - hw, b, deep + 1); }
      else { cut(x, y, a, p, deep + 1); rooms.push({ x, y: y + p, w: a, h: hw, name: 'Hall' }); cut(x, y + p + hw, a, b - p - hw, deep + 1); }
      return;
    }
    const p = 4 + Math.floor(rnd() * (L - 7));
    if (vert) { cut(x, y, p, b, deep + 1); cut(x + p, y, a - p, b, deep + 1); } else { cut(x, y, a, p, deep + 1); cut(x, y + p, a, b - p, deep + 1); }
  };
  cut(ox, oy, w, h, 0);
  if (rooms.length > 3 && rnd() < 0.4) rooms.splice(Math.floor(rnd() * rooms.length), 1);
  return rooms;
}
// Style B, never used in training: start with one room and stick more on, the way people draw.
function stuck(rnd) {
  const size = () => 4 + Math.floor(rnd() * 6), rooms = [{ x: 9, y: 7, w: 5 + Math.floor(rnd() * 6), h: 4 + Math.floor(rnd() * 4) }], want = 3 + Math.floor(rnd() * 5);
  for (let t = 0; t < 200 && rooms.length < want; t++) {
    const r = rooms[Math.floor(rnd() * rooms.length)], w = rnd() < 0.15 ? 2 : size(), h = rnd() < 0.15 ? 2 : size(), s = Math.floor(rnd() * 4), off = Math.floor(rnd() * 5) - 2;
    const q = s === 0 ? { x: r.x + r.w, y: r.y + off } : s === 1 ? { x: r.x - w, y: r.y + off } : s === 2 ? { x: r.x + off, y: r.y + r.h } : { x: r.x + off, y: r.y - h };
    q.w = w; q.h = h;
    if (q.x < 0 || q.y < 0 || q.x + w > W || q.y + h > H || rooms.some(p => q.x < p.x + p.w && p.x < q.x + w && q.y < p.y + p.h && p.y < q.y + h)) continue;
    rooms.push(q);
  }
  return rooms;
}
const NAMES = ['Living room', 'Kitchen', 'Bedroom', 'Bathroom', 'Bedroom', 'Study', 'Dining room', 'Guest room'];
function invent(rnd, style = sliced) {
  for (;;) {
    let rooms = style(rnd);
    if (rooms.length < 2) continue;
    const order = rooms.map((_, i) => i).sort((a, b) => rooms[b].w * rooms[b].h - rooms[a].w * rooms[a].h); let k = 0;
    for (const i of order) if (!rooms[i].name) rooms[i].name = NAMES[k++ % NAMES.length];
    const doors = connect(rooms, [], rnd, 0.25);
    const r = rooms[Math.floor(rnd() * rooms.length)];
    const plan = furnish({ rooms, doors, stuff: [], start: [r.x + (r.w >> 1), r.y + (r.h >> 1)] }, rnd, 0.5 + rnd());
    const h = new House(plan);
    if (h.lost.length || h.floors.length < 50 || h.pieces.filter(p => p.length).length < 3) continue;
    return plan;
  }
}
const api = { dice, sharedWalls, connect, furnish, invent, sliced, stuck, kindOf };
if (typeof module !== 'undefined') module.exports = api; else Object.assign(root, api);
})(typeof window === 'undefined' ? globalThis : window);
