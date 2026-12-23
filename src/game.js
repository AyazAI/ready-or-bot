// The rules of hide and seek, the seeker's suspicion, and the two small networks that play.
(function (root) {
'use strict';
const { W, N, WORDS, DX, DY } = typeof module !== 'undefined' ? require('./house.js') : root;
const TICKS = 8;            // per second
const SPEED = 0.42;         // cells per tick, the same for both players
const COUNT = 10 * TICKS;    // the seeker counts, the hider hides
const THINK = 4;            // the AI thinks twice a second
const PEEK = 7;             // ticks next to a piece of furniture before you have looked under it
const EAR = 6;              // steps closer than this are heard, walls or not
const CONE = Math.cos(75 * Math.PI / 180);
const HABIT = 0.1;          // how much one round in the same place counts next time
const STEP = [10, 14, 10, 14, 10, 14, 10, 14];
const FAR = 30000;

// Shortest ways from one cell to everywhere. order = cells by distance, from[c] = the cell before c.
class Ways {
  constructor() { this.dist = new Int16Array(N); this.from = new Int16Array(N); this.order = new Int16Array(N); this.n = 0; this.q = Array.from({ length: 15 }, () => []); }
  find(links, a) {
    const { dist, from, order, q } = this; dist.fill(FAR); for (const l of q) l.length = 0;
    dist[a] = 0; from[a] = -1; q[0].push(a); let left = 1, k = 0;
    for (let d = 0; left; d++) {
      const l = q[d % 15];
      for (let i = 0; i < l.length; i++) {
        const c = l[i]; left--; if (dist[c] !== d) continue; if (from[c] === -2) continue;
        order[k++] = c;
        for (let j = 0; j < 8; j++) { const e = links[c * 8 + j]; if (e < 0) continue; const t = d + STEP[j]; if (t < dist[e]) { dist[e] = t; from[e] = c; q[t % 15].push(e); left++; } }
      }
      l.length = 0;
    }
    this.n = k; return this;
  }
  path(to) { const p = []; if (this.dist[to] === FAR) return p; for (let c = to; this.from[c] >= 0; c = this.from[c]) p.push(c); return p.reverse(); }
}

class Mover {
  constructor(c, links) { this.c = c; this.next = -1; this.p = 0; this.links = links; this.path = []; this.goal = c; this.dir = 2; this.still = 99; }
  get cell() { return this.next >= 0 && this.p >= 0.5 ? this.next : this.c; }
  get base() { return this.next >= 0 ? this.next : this.c; }  // where a new route has to start
  go(path, goal) { this.path = path; this.goal = goal; }
  push(d) { // human keys: a direction, or -1 to stop
    this.path = []; if (d < 0) return; const b = this.base;
    for (const t of [d, (d + 1) & 7, (d + 7) & 7]) { const e = this.links[b * 8 + t]; if (e >= 0) { this.path = [e]; break; } }
  }
  step(speed) {
    let left = speed;
    while (left > 1e-6) {
      if (this.next < 0) {
        if (!this.path.length) { this.still++; return false; }
        const e = this.path.shift(); let d = -1; for (let j = 0; j < 8; j++) if (this.links[this.c * 8 + j] === e) d = j;
        if (d < 0) { this.path = []; this.still++; return false; }
        this.next = e; this.dir = d; this.p = 0;
      }
      const len = this.dir & 1 ? 1.414 : 1, need = (1 - this.p) * len;
      if (left >= need) { left -= need; this.c = this.next; this.next = -1; this.p = 0; } else { this.p += left / len; left = 0; }
    }
    this.still = 0; return true;
  }
}

const roundTicks = house => Math.round(Math.min(90, Math.max(35, 12 + house.floors.length * 0.24)) * TICKS);

class Game {
  // habits: Float32Array(N) of extra suspicion from earlier rounds, or null
  constructor(house, rnd, habits = null) {
    this.h = house; this.rnd = rnd; this.t = -COUNT; this.max = roundTicks(house);
    this.seeker = new Mover(house.start, house.walk); this.hider = new Mover(house.start, house.crawl);
    this.over = null; this.glimpse = 0; this.noise = null; this.alert = 0;
    this.seen = new Uint8Array(N); this.peek = new Uint8Array(house.pieces.length); this.last = new Int16Array(N).fill(-999); // when each cell was last looked at
    this.first = prior(house, habits); this.b = this.first.slice(); this.tmp = new Float32Array(N);
    this.sw = new Ways(); this.hw = new Ways();
  }
  get hiding() { return this.t < 0; }
  // what the seeker can see right now
  view() {
    const { h, seen, seeker, peek } = this; seen.fill(0); if (this.t < 0) return seen;
    const c = seeker.cell, l = h.list[c], x = c % W, y = (c / W) | 0, all = seeker.still > 3, fx = DX[seeker.dir], fy = DY[seeker.dir], fl = seeker.dir & 1 ? 1.4142 : 1;
    for (let i = 0; i < l.length; i++) {
      const b = l[i], s = h.stuff[b]; if (s) { if (peek[s - 1] >= PEEK) seen[b] = 1; continue; }
      const dx = b % W - x, dy = ((b / W) | 0) - y;
      if (all || dx * dx + dy * dy < 2.5 || dx * fx + dy * fy >= CONE * fl * Math.sqrt(dx * dx + dy * dy)) seen[b] = 1;
    }
    return seen;
  }
  tick() {
    if (this.over) return;
    const { h, b } = this; this.t++;
    const moved = this.hider.step(SPEED), hc = this.hider.cell; if (this.t > 0) this.seeker.step(SPEED);
    if (this.t < 0) return;
    const sc = this.seeker.cell;
    for (let i = 0; i < h.touch.length; i++) this.peek[i] = h.touch[i].includes(sc) ? Math.min(99, this.peek[i] + 1) : 0;
    const seen = this.view();
    this.noise = null; if (this.alert) this.alert--;
    if (seen[hc]) {
      if (++this.glimpse >= 2) { this.over = { found: true, t: this.t }; b.fill(0); b[hc] = 1; return; }
      b.fill(0); b[hc] = 1; this.alert = 24;
    } else {
      this.glimpse = 0;
      let s = 0; for (const c of h.spots) { if (seen[c]) { b[c] = 0; this.last[c] = this.t; } s += b[c]; }
      const dx = hc % W - sc % W, dy = ((hc / W) | 0) - ((sc / W) | 0);
      if (moved && dx * dx + dy * dy <= EAR * EAR) { // creak: heard to within a cell or two
        const nx = Math.round(hc % W + (this.rnd() - 0.5) * 3), ny = Math.round(((hc / W) | 0) + (this.rnd() - 0.5) * 3);
        this.noise = [nx, ny]; this.alert = 24; let near = 0, far = 0;
        for (const c of h.spots) { const d = Math.max(Math.abs(c % W - nx), Math.abs(((c / W) | 0) - ny)); if (d <= 2 && !seen[c]) near += b[c] + 0.004; else far += b[c]; }
        if (near) for (const c of h.spots) { const d = Math.max(Math.abs(c % W - nx), Math.abs(((c / W) | 0) - ny)); b[c] = d <= 2 && !seen[c] ? (b[c] + 0.004) / near * 0.95 : b[c] / (far || 1) * 0.05; }
        s = 1;
      }
      if (s < 1e-7) { for (const c of h.spots) b[c] = seen[c] ? 0 : this.first[c]; }
      if ((this.t & 3) === 0) this.spread(sc);
    }
    if (this.t >= this.max) this.over = { found: false, t: this.t };
  }
  // the hider may have moved: let suspicion leak to neighbouring cells, except where steps would have been heard
  spread(sc) {
    const { h, b, tmp } = this, links = h.crawl, rate = this.alert ? 0.3 : 0.035, sx = sc % W, sy = (sc / W) | 0; let s = 0;
    tmp.fill(0);
    for (const c of h.spots) {
      const v = b[c]; if (!v) continue;
      const dx = c % W - sx, dy = ((c / W) | 0) - sy;
      if (!this.alert && dx * dx + dy * dy <= EAR * EAR) { tmp[c] += v; continue; }
      let n = 0; for (let j = 0; j < 8; j++) if (links[c * 8 + j] >= 0) n++;
      const out = v * rate * (h.stuff[c] ? 0.5 : 1); tmp[c] += v - out; for (let j = 0; j < 8; j++) { const e = links[c * 8 + j]; if (e >= 0) tmp[e] += out / n; }
    }
    for (const c of h.spots) { if (this.seen[c]) tmp[c] = 0; s += tmp[c]; }
    if (s > 0) for (const c of h.spots) b[c] = tmp[c] / s;
  }
}
// where people hide before you know anything about them: mostly in, under and behind furniture
function prior(h, habits) {
  const p = new Float32Array(N), live = h.pieces.filter(l => l.length); let s = 0;
  for (const l of live) for (const c of l) p[c] += 1 / l.length;
  let f = 0; const k = 0.25 * Math.max(3, live.length);
  for (const c of h.floors) f += 1 / (4 + h.exposed[c]);
  for (const c of h.floors) p[c] += k / (4 + h.exposed[c]) / f;
  if (habits) for (const c of h.spots) p[c] += habits[c] * Math.max(3, live.length);
  for (const c of h.spots) s += p[c]; for (const c of h.spots) p[c] /= s;
  return p;
}
// what a finished round teaches: raise suspicion where the hider spent the time, and let older rounds fade
function remember(h, habits, cell) {
  const out = new Float32Array(N); if (habits) for (let c = 0; c < N; c++) out[c] = habits[c] * 0.75;
  const s = h.stuff[cell];
  if (s) for (const c of h.pieces[s - 1]) out[c] += HABIT / h.pieces[s - 1].length;
  else { const l = h.spots.filter(c => !h.stuff[c] && Math.hypot(c % W - cell % W, ((c / W) | 0) - ((cell / W) | 0)) < 1.6 && h.room[c] === h.room[cell]); for (const c of l) out[c] += HABIT / l.length; }
  return out;
}

// the bot as hider doesn't go back to where it hid in earlier rounds: last = those cells, newest at the end
// and has a random mood about every piece of furniture, or everybody's first round would end behind the same plant
function stale(h, last, rnd) {
  const out = new Float32Array(N), mood = h.pieces.map(() => rnd() * 4); let k = 6;
  for (const c of h.spots) out[c] = h.stuff[c] ? mood[h.stuff[c] - 1] : 2;
  for (const c of last.slice().reverse()) { for (const e of h.spots) if (e === c || h.stuff[c] && h.stuff[e] === h.stuff[c] || Math.hypot(e % W - c % W, ((e / W) | 0) - ((c / W) | 0)) < 2.5) out[e] += k; k *= 0.7; }
  return out;
}
// ---- What the networks are told about each place they could go ----
const SF = 16, HF = 18;
class Senses {
  constructor() { this.acc = new Int32Array(N * WORDS); this.gain = new Float32Array(N); this.here = new Float32Array(N); this.expo = new Float32Array(N); this.cone = new Float32Array(N); this.loud = new Float32Array(N); this.room = new Float32Array(64); this.left = new Float32Array(64); this.w = new Ways(); }
  // cells: the candidates. Returns a flat array of SF numbers per candidate.
  seeker(g, cells, X, ways) {
    const { h, b } = g, { acc, gain, here, room, left } = this, m = g.seeker, S = h.sees;
    ways.find(h.walk, m.base); room.fill(0); left.fill(0);
    for (const c of h.spots) { room[h.room[c]] += b[c]; if (b[c] > 0.002) left[h.room[c]] += 1; }
    const nz = []; for (const c of h.spots) if (b[c] > 1e-5) nz.push(c);
    const k0 = m.base * WORDS; for (let i = 0; i < WORDS; i++) acc[k0 + i] = S[k0 + i];
    let base = 0, top = 0, tc = m.base; for (const c of nz) { if (acc[k0 + (c >> 5)] >>> (c & 31) & 1) base += b[c]; if (b[c] > top) { top = b[c]; tc = c; } }
    gain[m.base] = base;
    for (let i = 1; i < ways.n; i++) {
      const c = ways.order[i], f = ways.from[c]; let v = gain[f];
      const k = c * WORDS, q = f * WORDS;
      for (let j = 0; j < WORDS; j++) { let add = S[k + j] & ~acc[q + j]; acc[k + j] = acc[q + j] | add; while (add) { const bit = 31 - Math.clz32(add & -add); v += b[j * 32 + bit]; add &= add - 1; } }
      gain[c] = v;
    }
    const T = 1 - g.t / g.max;
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i], o = i * SF, d = ways.dist[c] / 10; let hs = 0; const l = h.list[c]; for (let j = 0; j < l.length; j++) hs += b[l[j]];
      const dx = c % W - tc % W, dy = ((c / W) | 0) - ((tc / W) | 0);
      X[o] = 1; X[o + 1] = d / 16; X[o + 2] = gain[c]; X[o + 3] = gain[c] / (d + 2) * 6; X[o + 4] = hs; X[o + 5] = hs / (d + 4) * 8;
      X[o + 6] = c === m.base ? 1 : 0; X[o + 7] = c === m.goal ? 1 : 0; X[o + 8] = T; X[o + 9] = room[h.room[c]]; X[o + 10] = left[h.room[c]] / 20;
      X[o + 11] = Math.sqrt(dx * dx + dy * dy) / 14; X[o + 12] = Math.min(1, (g.t - g.last[c]) / 160); X[o + 13] = g.alert / 24;
      X[o + 14] = l.length / 80; X[o + 15] = h.room[c] === h.room[m.base] ? 1 : 0;
    }
  }
  hider(g, cells, X, ways) {
    const { h, b } = g, { expo, cone, loud, w } = this, m = g.hider, s = g.seeker.cell, S = h.sees, seen = g.seen;
    ways.find(h.crawl, m.base); w.find(h.crawl, s);
    const sx = s % W, sy = (s / W) | 0, on = g.t < 0 ? 0 : 1, q = m.base; expo[q] = cone[q] = loud[q] = 0;
    for (let i = 1; i < ways.n; i++) { const c = ways.order[i], f = ways.from[c], dx = c % W - sx, dy = ((c / W) | 0) - sy; expo[c] = expo[f] + (S[s * WORDS + (c >> 5)] >>> (c & 31) & 1); cone[c] = cone[f] + seen[c]; loud[c] = loud[f] + (dx * dx + dy * dy <= EAR * EAR ? 1 : 0); }
    const T = 1 - Math.max(0, g.t) / g.max, C = Math.max(0, -g.t) / COUNT, mine = w.dist[m.base] / 10;
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i], o = i * HF, d = ways.dist[c] / 10, dx = c % W - sx, dy = ((c / W) | 0) - sy;
      let sus = b[c]; if (h.stuff[c]) { sus = 0; for (const e of h.pieces[h.stuff[c] - 1]) sus += b[e]; } else for (let j = 0; j < 8; j++) { const e = h.crawl[c * 8 + j]; if (e >= 0) sus += b[e]; }
      X[o] = 1; X[o + 1] = d / 16; X[o + 2] = w.dist[c] / 160; X[o + 3] = h.stuff[c] ? 1 : 0; X[o + 4] = Math.min(1, sus * 4); X[o + 5] = Math.min(1, Math.hypot(dx, dy) / 14);
      X[o + 6] = S[s * WORDS + (c >> 5)] >>> (c & 31) & 1; X[o + 7] = on * Math.min(1, expo[c] / 6); X[o + 8] = Math.min(1, cone[c] / 4); X[o + 9] = on * Math.min(1, loud[c] / 6);
      X[o + 10] = h.exposed[c] / 80; X[o + 11] = c === m.base ? 1 : 0; X[o + 12] = c === m.goal ? 1 : 0; X[o + 13] = C; X[o + 14] = T;
      X[o + 15] = Math.min(1, (Math.max(0, g.t) - g.last[c]) / 160); X[o + 16] = h.stuff[m.base] ? 1 : 0; X[o + 17] = Math.min(1, mine / 16);
    }
  }
}

// ---- A small network: features -> 24 -> 24 -> one score ----
const HID = 24;
const size = f => f * HID + HID + HID * HID + HID + HID + 1;
function score(P, f, X, n, out) {
  const a = new Float32Array(HID), z = new Float32Array(HID), b1 = f * HID, w2 = b1 + HID, b2 = w2 + HID * HID, w3 = b2 + HID, b3 = w3 + HID;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < HID; j++) { let v = P[b1 + j]; for (let k = 0; k < f; k++) v += P[j * f + k] * X[i * f + k]; a[j] = v > 0 ? v : 0.01 * v; }
    let o = P[b3];
    for (let j = 0; j < HID; j++) { let v = P[b2 + j]; for (let k = 0; k < HID; k++) v += P[w2 + j * HID + k] * a[k]; o += P[w3 + j] * (v > 0 ? v : 0.01 * v); }
    out[i] = o;
  }
  return out;
}
// One AI player. role: 'seeker' or 'hider'. heat 0 = always the best-looking place, 1 = as in training.
// At 0 the seeker sometimes dithers between two places until time runs out, so it plays at 1.
class Player {
  constructor(role, P, heat = role === 'seeker' ? 1 : 0.6) { this.role = role; this.P = P; this.avoid = null; this.heat = heat; this.f = role === 'seeker' ? SF : HF; this.s = new Senses(); this.ways = new Ways(); this.X = new Float32Array(N * 18); this.o = new Float32Array(N); }
  act(g) {
    const m = g[this.role], cells = this.role === 'seeker' ? g.h.floors : g.h.spots;
    this.s[this.role](g, cells, this.X, this.ways); score(this.P, this.f, this.X, cells.length, this.o);
    const heat = this.heat; let best = -1, bv = -1e9;
    for (let i = 0; i < cells.length; i++) { const v = this.o[i] - (this.avoid ? this.avoid[cells[i]] : 0) + (heat ? -Math.log(-Math.log(g.rnd() + 1e-12) + 1e-12) * heat : 0); if (v > bv) { bv = v; best = cells[i]; } }
    m.go(this.ways.path(best), best); return best;
  }
}
// ---- Hand-written players to compare with ----
const Rules = {
  // go where the most suspicion per step can be cleared. The wobble stops it dithering; 0.5 is the best value I found
  seeker(g, me) { const cells = g.h.floors, m = g.seeker; me.s = me.s || new Senses(); me.w = me.w || new Ways(); me.X = me.X || new Float32Array(N * 18); me.s.seeker(g, cells, me.X, me.w); let best = m.base, bv = -1; for (let i = 0; i < cells.length; i++) { const v = me.X[i * SF + 2] / (me.X[i * SF + 1] * 16 + 3) * (cells[i] === m.goal ? 1.3 : 1) * (1 + (me.wobble ?? 0.5) * g.rnd()); if (v > bv) { bv = v; best = cells[i]; } } m.go(me.w.path(best), best); },
  // visit the furniture in a random order
  wanderer(g, me) { const m = g.seeker; me.w = me.w || new Ways(); if (!me.todo) me.todo = g.h.touch.filter(t => t.length).map(t => t[Math.floor(g.rnd() * t.length)]).sort(() => g.rnd() - 0.5); if (g.t < 1) return; if (m.path.length || m.next >= 0) return; if (!me.todo.length) { me.todo = null; return; } const c = me.todo.pop(); m.go(me.w.find(g.h.walk, m.base).path(c), c); },
  // pick a place at random (or the one given) and stay there
  hider(g, me) { if (me.done) return; const l = g.h.pieces.filter(p => p.length); let c = me.cell; if (c === undefined) { if (l.length && g.rnd() < 0.8) { const p = l[Math.floor(g.rnd() * l.length)]; c = p[Math.floor(g.rnd() * p.length)]; } else c = g.h.spots[Math.floor(g.rnd() * g.h.spots.length)]; } g.hider.go(new Ways().find(g.h.crawl, g.hider.base).path(c), c); me.done = true; me.cell = c; },
};
const api = { TICKS, SPEED, COUNT, PEEK, THINK, EAR, FAR, Ways, Mover, Game, Senses, Player, Rules, prior, remember, stale, score, size, SF, HF, HID, roundTicks };
if (typeof module !== 'undefined') module.exports = api; else Object.assign(root, api);
})(typeof window === 'undefined' ? globalThis : window);
