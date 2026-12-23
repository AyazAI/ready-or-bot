// A home on a grid: rooms, thin walls, doors, furniture. Works in the page and in node.
(function (root) {
'use strict';
const W = 28, H = 20, N = W * H, WORDS = Math.ceil(N / 32);
// tall furniture blocks the view; you can hide in, under or behind every piece
const KINDS = {
  bed:      { w: 3, h: 4, tall: 0, where: 'under the bed' },
  sofa:     { w: 4, h: 2, tall: 0, where: 'under the sofa' },
  table:    { w: 3, h: 2, tall: 0, where: 'under the table' },
  wardrobe: { w: 3, h: 1, tall: 1, where: 'in the wardrobe' },
  plant:    { w: 1, h: 1, tall: 1, where: 'behind the plant' },
  bath:     { w: 4, h: 2, tall: 0, where: 'in the bath' },
};
const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1];
const at = (x, y) => y * W + x;
const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

// plan = { rooms:[{x,y,w,h,name,floor}], doors:[{x,y,d}], stuff:[{kind,x,y,w,h}], start:[x,y] }
// A door {x,y,d:0} opens the wall between (x,y) and (x+1,y); d:1 the one between (x,y) and (x,y+1).
class House {
  constructor(plan, look = true) {
    this.plan = plan;
    const room = this.room = new Uint8Array(N), stuff = this.stuff = new Uint8Array(N);
    this.tall = new Uint8Array(N);
    plan.rooms.forEach((r, i) => { for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (inside(x, y)) room[at(x, y)] = i + 1; });
    const right = this.right = new Uint8Array(N), down = this.down = new Uint8Array(N); // 1 = wall
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = at(x, y);
      right[c] = x === W - 1 ? 1 : +(room[c] !== room[c + 1]);
      down[c] = y === H - 1 ? 1 : +(room[c] !== room[c + W]);
    }
    for (const d of plan.doors) {
      const c = at(d.x, d.y);
      if (d.d === 0) { if (d.x < W - 1 && room[c] && room[c + 1]) right[c] = 0; }
      else if (d.y < H - 1 && room[c] && room[c + W]) down[c] = 0;
    }
    plan.stuff.forEach((s, i) => { for (let y = s.y; y < s.y + s.h; y++) for (let x = s.x; x < s.x + s.w; x++) if (inside(x, y) && room[at(x, y)]) { stuff[at(x, y)] = i + 1; this.tall[at(x, y)] = KINDS[s.kind].tall; } });
    this.walk = this.links(c => room[c] && !stuff[c]); // the seeker
    this.crawl = this.links(c => room[c]);             // the hider, who fits under things
    this.start = this.findStart();
    this.keepReachable();
    if (look) this.look();
  }
  // can you step from a to its neighbour in one of the four straight directions?
  open(c, d) {
    const x = c % W, y = (c / W) | 0;
    if (d === 0) return x < W - 1 && !this.right[c];
    if (d === 2) return y < H - 1 && !this.down[c];
    if (d === 4) return x > 0 && !this.right[c - 1];
    return y > 0 && !this.down[c - W];
  }
  links(ok) {
    const out = new Int16Array(N * 8).fill(-1);
    for (let c = 0; c < N; c++) {
      if (!ok(c)) continue;
      for (let d = 0; d < 8; d += 2) { const e = c + DX[d] + DY[d] * W; if (this.open(c, d) && ok(e)) out[c * 8 + d] = e; }
    }
    for (let c = 0; c < N; c++) for (let d = 1; d < 8; d += 2) {
      const a = out[c * 8 + d - 1], b = out[c * 8 + ((d + 1) & 7)];
      if (a < 0 || b < 0) continue;
      const e = out[a * 8 + ((d + 1) & 7)];
      if (e >= 0 && e === out[b * 8 + d - 1]) out[c * 8 + d] = e;
    }
    return out;
  }
  findStart() {
    const free = c => this.room[c] && !this.stuff[c];
    let [sx, sy] = this.plan.start || [-1, -1];
    if (sx < 0) { // middle of the biggest room
      let b = null; for (const r of this.plan.rooms) if (!b || r.w * r.h > b.w * b.h) b = r;
      if (!b) return -1;
      sx = b.x + (b.w >> 1); sy = b.y + (b.h >> 1);
    }
    let best = -1, bd = 1e9;
    for (let c = 0; c < N; c++) if (free(c)) { const d = (c % W - sx) ** 2 + (((c / W) | 0) - sy) ** 2; if (d < bd) { bd = d; best = c; } }
    return best;
  }
  keepReachable() {
    const flood = (links) => { const s = new Uint8Array(N); if (this.start < 0) return s; const q = [this.start]; s[this.start] = 1; while (q.length) { const c = q.pop(); for (let d = 0; d < 8; d++) { const e = links[c * 8 + d]; if (e >= 0 && !s[e]) { s[e] = 1; q.push(e); } } } return s; };
    this.floor = flood(this.walk);
    // furniture counts only if the seeker can walk up to it
    this.touch = this.plan.stuff.map(() => []);
    for (let c = 0; c < N; c++) if (this.floor[c]) for (let d = 0; d < 8; d += 2) if (this.open(c, d)) { const e = c + DX[d] + DY[d] * W, s = this.stuff[e]; if (s && !this.touch[s - 1].includes(c)) this.touch[s - 1].push(c); }
    this.spot = new Uint8Array(N); // places a hider can be
    for (let c = 0; c < N; c++) this.spot[c] = this.floor[c] || (this.stuff[c] && this.touch[this.stuff[c] - 1].length) ? 1 : 0;
    for (let i = 0; i < N * 8; i++) { const c = i >> 3; if (this.crawl[i] >= 0 && !(this.spot[c] && this.spot[this.crawl[i]])) this.crawl[i] = -1; }
    this.spots = []; this.floors = [];
    for (let c = 0; c < N; c++) { if (this.spot[c]) this.spots.push(c); if (this.floor[c]) this.floors.push(c); }
    this.pieces = this.plan.stuff.map(() => []);
    for (const c of this.spots) if (this.stuff[c]) this.pieces[this.stuff[c] - 1].push(c);
    this.lost = this.plan.rooms.filter((r, i) => !this.floors.some(c => this.room[c] === i + 1));
  }
  // straight line of sight between the centres of two cells
  clear(a, b) {
    let x = a % W, y = (a / W) | 0; const X = b % W, Y = (b / W) | 0;
    const dx = Math.abs(X - x), dy = Math.abs(Y - y), hx = X > x ? 0 : 4, hy = Y > y ? 2 : 6, sx = X > x ? 1 : -1, sy = Y > y ? 1 : -1;
    let ix = 0, iy = 0;
    while (ix < dx || iy < dy) {
      const c = at(x, y), t = (1 + 2 * ix) * dy - (1 + 2 * iy) * dx;
      if (t === 0) { // exactly through a corner
        const e = c + sx, f = c + sy * W;
        if (!(this.open(c, hx) && this.open(e, hy) && !this.tall[e]) && !(this.open(c, hy) && this.open(f, hx) && !this.tall[f])) return false;
        if (!(this.open(c, hx) && this.open(e, hy)) || !(this.open(c, hy) && this.open(f, hx))) return false;
        x += sx; y += sy; ix++; iy++;
      } else if (t < 0) { if (!this.open(c, hx)) return false; x += sx; ix++; }
      else { if (!this.open(c, hy)) return false; y += sy; iy++; }
      if (this.tall[at(x, y)] && (ix < dx || iy < dy)) return false;
    }
    return true;
  }
  // sees[c] = bit set of every place you would find someone in, standing at c and looking all around
  look() {
    this.sees = new Int32Array(N * WORDS); this.list = new Array(N); this.exposed = new Uint16Array(N);
    const F = this.floors;
    const put = (a, b) => { this.sees[a * WORDS + (b >> 5)] |= 1 << (b & 31); };
    for (let i = 0; i < F.length; i++) { put(F[i], F[i]); for (let j = i + 1; j < F.length; j++) if (this.clear(F[i], F[j])) { put(F[i], F[j]); put(F[j], F[i]); } }
    this.touch.forEach((t, i) => { for (const c of t) for (const p of this.pieces[i]) put(c, p); });
    for (const c of F) { const l = []; for (const b of this.spots) if (this.sees[c * WORDS + (b >> 5)] >>> (b & 31) & 1) { l.push(b); this.exposed[b]++; } this.list[c] = Int16Array.from(l); }
  }
}
const api = { W, H, N, WORDS, KINDS, DX, DY, at, House };
if (typeof module !== 'undefined') module.exports = api; else Object.assign(root, api);
})(typeof window === 'undefined' ? globalThis : window);
