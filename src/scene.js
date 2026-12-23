// Draws the home. One picture with the lights on, one with the lights off, and a torch that shows the first through the second.
class Scene {
  constructor(canvas) { this.cv = canvas; this.g = canvas.getContext('2d'); this.day = document.createElement('canvas'); this.night = document.createElement('canvas'); this.tops = document.createElement('canvas'); this.heat = new Float32Array(N); this.trail = null; }
  // fit the grid, or only the home, into the canvas
  fit(house, whole) {
    let a = 0, b = 0, c = W, d = H;
    if (!whole && house.spots.length) { a = W; b = H; c = d = 0; for (const s of house.spots) { const x = s % W, y = (s / W) | 0; a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x + 1); d = Math.max(d, y + 1); } }
    this.box = [a - 0.6, b - (whole ? 0.6 : 2.3), c - a + 1.2, d - b + (whole ? 1.2 : 2.9)];
    const css = this.cv.clientWidth, dpr = this.dpr || Math.min(2, window.devicePixelRatio || 1), max = this.maxH || Math.max(320, innerHeight * (whole ? 0.62 : 0.76));
    let h = css * this.box[3] / this.box[2]; if (h > max) h = max;
    this.cv.style.height = h + 'px'; this.cv.width = Math.round(css * dpr); this.cv.height = Math.round(h * dpr);
    this.s = Math.min(this.cv.width / this.box[2], this.cv.height / this.box[3]);
    this.ox = (this.cv.width - this.s * this.box[2]) / 2 - this.box[0] * this.s; this.oy = (this.cv.height - this.s * this.box[3]) / 2 - this.box[1] * this.s;
    this.paint(house);
  }
  where(e) { const r = this.cv.getBoundingClientRect(), k = this.cv.width / r.width; return [((e.clientX - r.left) * k - this.ox) / this.s, ((e.clientY - r.top) * k - this.oy) / this.s]; }
  onPage(x, y) { const k = this.cv.width / this.cv.clientWidth; return [(x * this.s + this.ox) / k, (y * this.s + this.oy) / k]; }
  layer(c) { c.width = this.cv.width; c.height = this.cv.height; const g = c.getContext('2d'); g.setTransform(this.s, 0, 0, this.s, this.ox, this.oy); return g; }
  paint(house) {
    this.house = house; const g = this.layer(this.day), n = this.layer(this.night), t = this.layer(this.tops);
    for (let c = 0; c < N; c++) if (house.room[c]) floorTile(g, house, c);
    for (const r of house.plan.rooms) rug(g, r, house);
    g.fillStyle = '#2c133826'; // shade under the walls on the light side
    for (let c = 0; c < N; c++) if (house.room[c]) { const x = c % W, y = (c / W) | 0; if (!house.open(c, 6)) g.fillRect(x, y + 0.42, 1, 0.3); if (!house.open(c, 4)) g.fillRect(x, y, 0.32, 1); }
    walls(g, house, 0); house.plan.stuff.slice().sort((a, b) => a.y + a.h - b.y - b.h).forEach(s => piece(g, s, house)); walls(g, house, 1);
    walls(t, house, 1, '#1d0d2b'); this.edges = sightEdges(house);
    n.setTransform(1, 0, 0, 1, 0, 0); n.drawImage(this.day, 0, 0); n.globalCompositeOperation = 'source-atop'; n.fillStyle = '#23105ccc'; n.fillRect(0, 0, n.canvas.width, n.canvas.height);
  }
  base(img) { const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.cv.width, this.cv.height); g.fillStyle = this.ground; g.fillRect(0, 0, this.cv.width, this.cv.height); g.drawImage(img, 0, 0); g.setTransform(this.s, 0, 0, this.s, this.ox, this.oy); return g; }
  // the editor
  lit(state) {
    this.ground = '#f2b01e'; const g = this.base(this.day), h = this.house;
    if (state.grid) { g.fillStyle = '#2c13382e'; for (let y = 0; y <= H; y++) for (let x = 0; x <= W; x++) if (!(x < W && y < H && h.room[at(x, y)])) g.fillRect(x - 0.05, y - 0.05, 0.1, 0.1); }
    if (h.start >= 0) mat(g, h.start % W, (h.start / W) | 0);
    if (state.names !== false) for (const l of labels(h)) label(g, l, this.s);
    if (state.ghost) { const r = state.ghost; g.fillStyle = r.bad ? '#ff3d6e88' : '#ffffff99'; g.strokeStyle = r.bad ? '#a80f3c' : '#2c1338'; g.lineWidth = 0.14; g.beginPath(); g.roundRect(r.x, r.y, r.w, r.h, 0.2); g.fill(); g.stroke(); if (r.text) label(g, { x: r.x + r.w / 2, y: r.y + r.h / 2, text: r.text }, this.s); }
    if (state.wall) { g.strokeStyle = '#ff3d6e'; g.lineWidth = 0.35; g.lineCap = 'round'; for (const d of state.wall) { g.beginPath(); if (d.d) { g.moveTo(d.x, d.y + 1); g.lineTo(d.x + 1, d.y + 1); } else { g.moveTo(d.x + 1, d.y); g.lineTo(d.x + 1, d.y + 1); } g.stroke(); } }
  }
  // the game. o = {game, frac, you:'hider'|'seeker', mind, time, bubble, reveal}
  dark(o) {
    this.ground = '#371957'; const g = this.base(this.night), { game, time } = o, h = this.house, sp = spotOf(game.seeker, o.frac), hp = spotOf(game.hider, o.frac), hc = game.hider.cell, tucked = h.stuff[hc] && game.hider.next < 0;
    mat(g, h.start % W, (h.start / W) | 0, true);
    if (game.t >= 0 || o.torch) this.beam(g, sp, game, o);
    if (o.mind && o.you === 'hider') { // suspicion
      const k = h.spots.length / 14; g.fillStyle = '#ff3d6e';
      for (const c of h.spots) { const want = Math.min(1, Math.sqrt(game.b[c] * k)); this.heat[c] += (want - this.heat[c]) * (o.fast ? 1 : 0.22); const v = this.heat[c]; if (v < 0.13) continue; g.globalAlpha = 0.25 + 0.7 * v; g.beginPath(); g.arc(c % W + 0.5, ((c / W) | 0) + 0.5, 0.08 + 0.37 * v, 0, 7); g.fill(); }
      g.globalAlpha = 1;
    }
    if (this.trail && o.reveal) { g.strokeStyle = '#ffe9a8'; g.lineWidth = 0.13; g.lineJoin = 'round'; g.setLineDash([0.3, 0.3]); g.beginPath(); this.trail.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.setLineDash([]); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.tops, 0, 0); g.setTransform(this.s, 0, 0, this.s, this.ox, this.oy);
    for (const r of o.rings || []) { const a = (time - r.t) / 0.9; if (a < 0 || a > 1) continue; g.strokeStyle = `rgba(255,241,214,${0.9 * (1 - a)})`; g.lineWidth = 0.12; for (const k of [1, 0.55]) { g.beginPath(); g.arc(r.x + 0.5, r.y + 0.5, 0.3 + 1.7 * a * k, 0, 7); g.stroke(); } }
    const showH = o.you === 'hider' || o.reveal || game.glimpse || game.over && game.over.found, two = [];
    if (showH) two.push([hp, game.hider, o.you === 'hider' ? 'kid' : 'bot', tucked]); two.push([sp, game.seeker, o.you === 'hider' ? 'bot' : 'kid', false]);
    two.sort((a, b) => a[0][1] - b[0][1]);
    for (const [p, m, who, tuck] of two) { const eyes = m === game.seeker && game.t < 0; (who === 'kid' ? kid : robot)(g, p[0], p[1], m, time, { tuck: tuck && !o.reveal && !(game.over && game.over.found), eyes, found: game.over && game.over.found && m === game.hider, look: m === game.seeker && game.looking }); }
    if (o.bubble) bubble(g, o.bubble, o.bubbleAt === 'hider' ? hp : sp, this);
  }
  beam(g, [px, py], game, o) {
    const m = game.seeker, all = m.still > 3, want = all ? Math.PI : 75 * Math.PI / 180, dir = Math.atan2(DY[m.dir], DX[m.dir]);
    if (this.open === undefined || o.fast) { this.open = want; this.dir = dir; }
    this.open += (want - this.open) * 0.16; let turn = (dir - this.dir + Math.PI * 3) % (Math.PI * 2) - Math.PI; if (turn < -Math.PI) turn += 2 * Math.PI; this.dir += turn * 0.3;
    const x = px + 0.5, y = py + 0.5;
    const rays = (from, to, n, far) => { const pts = []; for (let i = 0; i <= n; i++) { const a = from + (to - from) * i / n, cx = Math.cos(a), cy = Math.sin(a); let r = far; for (const [x1, y1, x2, y2] of this.edges) { const ex = x2 - x1, ey = y2 - y1, den = cx * ey - cy * ex; if (Math.abs(den) < 1e-9) continue; const t = ((x1 - x) * ey - (y1 - y) * ex) / den, u = ((x1 - x) * cy - (y1 - y) * cx) / den; if (t > 0.05 && t < r && u >= -0.001 && u <= 1.001) r = t; } pts.push([x + cx * (r + 0.12), y + cy * (r + 0.12)]); } return pts; };
    g.save(); g.beginPath(); g.moveTo(x, y); for (const p of rays(this.dir - this.open, this.dir + this.open, 260, 40)) g.lineTo(p[0], p[1]); g.closePath(); rays(0, 2 * Math.PI, 40, 1.2).forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.clip();
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.day, 0, 0); g.setTransform(this.s, 0, 0, this.s, this.ox, this.oy);
    const gr = g.createRadialGradient(x, y, 0.5, x, y, 15); gr.addColorStop(0, '#ffe27a55'); gr.addColorStop(0.35, '#ffd86a18'); gr.addColorStop(1, '#23105ca0'); g.fillStyle = gr; g.fillRect(this.box[0], this.box[1], this.box[2], this.box[3]); g.restore();
  }
}
const spotOf = (m, f) => { let x = m.c % W, y = (m.c / W) | 0; if (m.next >= 0) { const len = m.dir & 1 ? 1.414 : 1, p = Math.min(1, m.p + f * SPEED / len); x += DX[m.dir] * p; y += DY[m.dir] * p; } return [x, y]; };
const FLOORS = { living: ['#f2a65a', '#ea9a4b'], bedroom: ['#7fc4e8', '#74bae0'], kitchen: ['#fff3dc', '#f7c9bf'], bathroom: ['#e9fbf6', '#a9e2d6'], hall: ['#e2c08e', '#d8b480'], any: ['#c9a9ea', '#bf9de3'] };
const RUGS = { living: ['#d9434f', '#ffd9a0'], bedroom: ['#fff1d6', '#e77fa3'], any: ['#6d3fb0', '#f4dcff'] };
function floorTile(g, h, c) {
  const x = c % W, y = (c / W) | 0, k = kindOf(h.plan.rooms[h.room[c] - 1].name), [a, b] = FLOORS[k];
  g.fillStyle = a; g.fillRect(x - 0.01, y - 0.01, 1.02, 1.02); g.fillStyle = b;
  if (k === 'kitchen' || k === 'bathroom') { if (x + y & 1) g.fillRect(x, y, 1, 1); }
  else if (k === 'living' || k === 'hall') { g.fillStyle = '#7a3b1230'; g.fillRect(x, y + 0.47, 1, 0.05); g.fillRect(x, y + 0.97, 1, 0.05); g.fillRect(x + (y % 2 ? 0.2 : 0.7), y, 0.05, 0.5); g.fillRect(x + (y % 2 ? 0.6 : 0.1), y + 0.5, 0.05, 0.5); }
  else { g.beginPath(); g.arc(x + 0.25, y + 0.25, 0.09, 0, 7); g.arc(x + 0.75, y + 0.75, 0.09, 0, 7); g.fill(); }
}
function rug(g, r, h) {
  const k = kindOf(r.name), R = RUGS[k]; if (!R || r.w < 6 || r.h < 5) return; const i = h.plan.rooms.indexOf(r) + 1;
  for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) if (h.room[at(x, y)] !== i) return;
  const w = Math.min(7, r.w - 3), d = Math.min(4.6, r.h - 2.6), x = r.x + (r.w - w) / 2, y = r.y + (r.h - d) / 2 + 0.3;
  g.fillStyle = R[0]; g.beginPath(); g.roundRect(x, y, w, d, k === 'bedroom' ? d / 2 : 0.3); g.fill(); g.strokeStyle = R[1]; g.lineWidth = 0.16; g.beginPath(); g.roundRect(x + 0.4, y + 0.4, w - 0.8, d - 0.8, k === 'bedroom' ? d / 2 : 0.2); g.stroke();
}
// runs of wall; pass 0 paints their front faces, pass 1 the tops
function walls(g, h, pass, top = '#2c1338') {
  const line = (x1, y1, x2, y2) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }, full = (a, b) => a || b;
  const solidD = (x, y) => { const a = y >= 0 ? h.room[at(x, y)] : 0, b = y < H - 1 ? h.room[at(x, y + 1)] : 0; return full(a, b) && (y < 0 || y === H - 1 || h.down[at(x, y)]) && (a || b); };
  const solidR = (x, y) => { const a = x >= 0 ? h.room[at(x, y)] : 0, b = x < W - 1 ? h.room[at(x + 1, y)] : 0; return full(a, b) && (x < 0 || x === W - 1 || h.right[at(x, y)]) && (a || b); };
  if (!pass) { for (let y = -1; y < H; y++) for (let x = 0; x < W; x++) if (solidD(x, y) && y < H - 1 && h.room[at(x, y + 1)]) { g.fillStyle = '#fff6dc'; g.fillRect(x - 0.01, y + 1, 1.02, 0.5); g.fillStyle = '#e2c9a4'; g.fillRect(x - 0.01, y + 1.42, 1.02, 0.1); } return; }
  g.strokeStyle = top; g.lineWidth = 0.3; g.lineCap = 'round';
  for (let y = -1; y < H; y++) for (let x = 0, s = -1; x <= W; x++) { const on = x < W && solidD(x, y); if (on && s < 0) s = x; if (!on && s >= 0) { line(s, y + 1, x, y + 1); s = -1; } }
  for (let x = -1; x < W; x++) for (let y = 0, s = -1; y <= H; y++) { const on = y < H && solidR(x, y); if (on && s < 0) s = y; if (!on && s >= 0) { line(x + 1, s, x + 1, y); s = -1; } }
}
function sightEdges(h) {
  const out = [[-2, -3, W + 2, -3], [-2, H + 2, W + 2, H + 2], [-2, -3, -2, H + 2], [W + 2, -3, W + 2, H + 2]];
  const run = (on, n, m, put) => { for (let i = -1; i < n; i++) for (let j = 0, s = -1; j <= m; j++) { const o = j < m && on(i, j); if (o && s < 0) s = j; if (!o && s >= 0) { put(i + 1, s, j); s = -1; } } };
  const R = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? 0 : h.room[at(x, y)], T = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? 0 : h.tall[at(x, y)];
  run((y, x) => R(x, y) !== R(x, y + 1) && (y < 0 || y === H - 1 || h.down[at(x, y)]), H, W, (y, a, b) => out.push([a, y, b, y]));
  run((x, y) => R(x, y) !== R(x + 1, y) && (x < 0 || x === W - 1 || h.right[at(x, y)]), W, H, (x, a, b) => out.push([x, a, x, b]));
  // light reaches the near face of tall furniture and stops at its middle
  h.plan.stuff.forEach(s => { if (KINDS[s.kind].tall) { const m = 0.35; out.push([s.x + m, s.y + m, s.x + s.w - m, s.y + m], [s.x + m, s.y + s.h - m, s.x + s.w - m, s.y + s.h - m], [s.x + m, s.y + m, s.x + m, s.y + s.h - m], [s.x + s.w - m, s.y + m, s.x + s.w - m, s.y + s.h - m]); } });
  return out;
}
const box = (g, x, y, w, h, r, f) => { g.fillStyle = f; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
// which side of a piece is against a wall: 0 top, 1 right, 2 bottom, 3 left
function back(s, h, sides) { const wall = [() => !h.open(at(s.x, s.y), 6), () => !h.open(at(s.x + s.w - 1, s.y), 0), () => !h.open(at(s.x, s.y + s.h - 1), 2), () => !h.open(at(s.x, s.y), 4)]; for (const i of sides) if (wall[i]()) return i; return sides[0]; }
function piece(g, s, h) {
  const { x, y, w, h: d } = s, wide = w >= d; g.save();
  if (s.kind !== 'plant') box(g, x + 0.12, y + 0.2, w - 0.06, d - 0.06, 0.25, '#2c133840');
  // draw as if the back or head is at the top, in a box a wide and b deep
  const turn = i => { g.translate(x + w / 2, y + d / 2); g.rotate(i * Math.PI / 2); const [a, b] = i & 1 ? [d, w] : [w, d]; g.translate(-a / 2, -b / 2); return [a, b]; };
  if (s.kind === 'bed') {
    const [a, b] = turn(back(s, h, wide ? [3, 1] : [0, 2]));
    box(g, 0.1, 0.05, a - 0.2, b - 0.15, 0.2, '#8a4b2a'); box(g, 0.22, 0.35, a - 0.44, b - 0.6, 0.2, '#fffaf0');
    const n = a > 2.5 ? 2 : 1; for (let i = 0; i < n; i++) box(g, 0.4 + i * (a - 0.7) / n, 0.45, (a - 0.9) / n - 0.1, 0.75, 0.25, '#ffd3de');
    box(g, 0.16, 1.45, a - 0.32, b - 1.65, 0.22, '#ef4f6b'); box(g, 0.16, 1.45, a - 0.32, 0.45, 0.2, '#ffe9c2'); g.fillStyle = '#ffffff66'; for (let j = 2.3; j < b - 0.5; j += 0.7) for (let i = 0.6 + (Math.round(j * 10) % 2) * 0.3; i < a - 0.4; i += 0.7) { g.beginPath(); g.arc(i, j, 0.1, 0, 7); g.fill(); }
  } else if (s.kind === 'sofa') {
    const [a, b] = turn(back(s, h, wide ? [0, 2] : [3, 1]));
    box(g, 0.05, 0.05, a - 0.1, b - 0.2, 0.4, '#176b62'); box(g, 0.05, 0.05, a - 0.1, 0.7, 0.32, '#1f8a7d'); const n = Math.max(1, Math.round((a - 0.9) / 1.4)), q = (a - 1) / n; for (let i = 0; i < n; i++) box(g, 0.5 + i * q + 0.04, 0.72, q - 0.08, b - 1, 0.2, '#35ab9b');
    box(g, 0.05, 0.4, 0.45, b - 0.6, 0.22, '#1f8a7d'); box(g, a - 0.5, 0.4, 0.45, b - 0.6, 0.22, '#1f8a7d'); box(g, 0.62, 0.62, 0.7, 0.6, 0.15, '#ffc93c');
  } else if (s.kind === 'table') {
    const [a, b] = turn(wide ? 0 : 1); box(g, 0.1, 0.1, a - 0.2, b - 0.25, 0.3, '#8a4b2a'); box(g, 0.18, 0.15, a - 0.36, b - 0.42, 0.25, '#b66a3c');
    for (const [i, j] of [[0.28, 0.5], [0.72, 0.5]]) { g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(a * i, b * j - 0.05, 0.36, 0, 7); g.fill(); g.fillStyle = '#ffb7a1'; g.beginPath(); g.arc(a * i, b * j - 0.05, 0.2, 0, 7); g.fill(); } box(g, a / 2 - 0.12, b / 2 - 0.3, 0.24, 0.42, 0.1, '#ff8a1f');
  } else if (s.kind === 'wardrobe') {
    const [a, b] = turn(back(s, h, wide ? [0, 2] : [3, 1])); box(g, 0.05, -0.15, a - 0.1, b + 0.05, 0.12, '#6b3a86'); box(g, 0.05, -0.15, a - 0.1, 0.45, 0.12, '#8e56ad'); g.fillStyle = '#4c2463'; const n = Math.max(2, Math.round(a / 1.5)); for (let i = 1; i < n; i++) g.fillRect(a * i / n - 0.03, 0.3, 0.06, b - 0.42); g.fillStyle = '#ffc93c'; for (let i = 0; i < n; i++) { g.beginPath(); g.arc(a * (i + (i % 2 ? 0.2 : 0.8)) / n, 0.58, 0.09, 0, 7); g.fill(); }
  } else if (s.kind === 'bath') {
    const [a, b] = turn(wide ? 0 : 1); box(g, 0.08, 0.08, a - 0.16, b - 0.25, 0.6, '#ffffff'); box(g, 0.3, 0.28, a - 0.6, b - 0.68, 0.45, '#8fd8ee'); g.fillStyle = '#ffffffcc'; for (const [i, j, r] of [[0.9, 0.7, 0.24], [1.25, 0.95, 0.3], [0.8, 1.1, 0.22], [1.7, 0.75, 0.2]]) { g.beginPath(); g.arc(i, j, r, 0, 7); g.fill(); } box(g, a - 0.5, b / 2 - 0.2, 0.36, 0.2, 0.06, '#9aa3b5');
    g.fillStyle = '#ffc93c'; g.beginPath(); g.arc(a - 1.2, b / 2 - 0.05, 0.2, 0, 7); g.arc(a - 1.02, b / 2 - 0.2, 0.13, 0, 7); g.fill();
  } else {
    g.translate(x + 0.5, y + 0.5); g.fillStyle = '#2c133840'; g.beginPath(); g.ellipse(0.1, 0.32, 0.42, 0.2, 0, 0, 7); g.fill(); box(g, -0.27, 0, 0.54, 0.42, 0.1, '#e0603a'); for (let i = 0; i < 7; i++) { const a = i * 0.9 - 2.7; g.fillStyle = i & 1 ? '#2f9e57' : '#1f7f45'; g.beginPath(); g.ellipse(Math.cos(a) * 0.27, -0.16 + Math.sin(a) * 0.24, 0.3, 0.15, a, 0, 7); g.fill(); }
  }
  g.restore();
}
function mat(g, x, y, dim) { g.globalAlpha = dim ? 0.35 : 1; box(g, x - 0.3, y + 0.1, 1.6, 0.9, 0.12, '#2c1338'); g.strokeStyle = '#ffc93c'; g.lineWidth = 0.07; g.beginPath(); g.roundRect(x - 0.17, y + 0.23, 1.34, 0.64, 0.06); g.stroke(); g.globalAlpha = 1; }
function labels(h) { return h.plan.rooms.map((r, i) => { let n = 0, sx = 0, sy = 0; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (inGrid(x, y) && h.room[at(x, y)] === i + 1) { n++; sx += x; sy += y; } return n && { x: sx / n + 0.5, y: sy / n + 0.5, text: r.name, w: r.w, i }; }).filter(Boolean); }
const inGrid = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
function label(g, l, s) { const px = Math.max(0.62, 12.5 * (window.devicePixelRatio || 1) / s); g.font = `900 ${px}px Londrina`; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(l.text).width + px * 0.7; box(g, l.x - w / 2, l.y - px * 0.65, w, px * 1.3, px * 0.4, '#2c1338e0'); g.fillStyle = '#fff6dc'; g.fillText(l.text, l.x, l.y + px * 0.05); }
function shadow(g) { g.fillStyle = '#1a0b2670'; g.beginPath(); g.ellipse(0, 0.42, 0.5, 0.2, 0, 0, 7); g.fill(); }
function kid(g, x, y, m, t, o) {
  const go = m.next >= 0, b = go ? Math.abs(Math.sin(t * 13)) * 0.12 : 0, fx = DX[m.dir] * 0.12, up = DY[m.dir] < 0 && !DX[m.dir] && !o.found;
  g.save(); g.translate(x + 0.5, y + 0.5); if (o.tuck) { g.strokeStyle = '#fff1d6'; g.lineWidth = 0.1; g.setLineDash([0.22, 0.18]); g.beginPath(); g.arc(0, -0.15, 0.95, 0, 7); g.stroke(); g.setLineDash([]); g.globalAlpha = 0.8; } else shadow(g);
  g.scale(1.15, 1.15); g.translate(0, -b); const step = go ? Math.sin(t * 13) * 0.12 : 0;
  box(g, -0.27, 0.2 + step, 0.22, 0.24, 0.1, '#ff5d7d'); box(g, 0.05, 0.2 - step, 0.22, 0.24, 0.1, '#ff5d7d');
  box(g, -0.34, -0.3, 0.68, 0.66, 0.24, '#ff8a1f'); g.fillStyle = '#fff1d6'; g.fillRect(-0.34, -0.06, 0.68, 0.1); g.fillRect(-0.34, 0.13, 0.68, 0.1);
  g.fillStyle = '#4a2413'; g.beginPath(); g.arc(0, -0.68, 0.47, 0, 7); g.fill(); g.beginPath(); g.arc(0.1, -1.14, 0.17, 0, 7); g.fill();
  if (!up) { g.fillStyle = '#c98253'; g.beginPath(); g.ellipse(fx, -0.6, 0.38, 0.35, 0, 0, 7); g.fill(); if (o.eyes) { g.fillStyle = '#b06f43'; for (const i of [-1, 1]) { g.beginPath(); g.ellipse(i * 0.17, -0.62, 0.17, 0.14, i * 0.4, 0, 7); g.fill(); } } else { g.fillStyle = '#2c1338'; for (const i of [-1, 1]) { g.beginPath(); g.ellipse(fx * 1.6 + i * 0.15, -0.62, 0.06, o.found ? 0.1 : 0.075, 0, 0, 7); g.fill(); } g.strokeStyle = '#2c1338'; g.lineWidth = 0.05; g.beginPath(); if (o.found) g.arc(fx * 1.6, -0.4, 0.08, 0, 7); else g.arc(fx * 1.6, -0.52, 0.12, 0.4, 2.7); g.stroke(); } }
  g.restore();
}
function robot(g, x, y, m, t, o) {
  const go = m.next >= 0, b = go ? Math.sin(t * 16) * 0.03 : Math.sin(t * 3) * 0.03, fx = DX[m.dir] * 0.16, fy = DY[m.dir] * 0.08;
  g.save(); g.translate(x + 0.5, y + 0.5); if (o.tuck) g.globalAlpha = 0.85; shadow(g); g.scale(1.15, 1.15);
  box(g, -0.4, 0.16, 0.8, 0.28, 0.14, '#2c1338'); g.fillStyle = '#8f79a8'; for (let i = -1; i < 2; i++) { g.beginPath(); g.arc(i * 0.24, 0.3, 0.07, 0, 7); g.fill(); } g.translate(0, b);
  box(g, -0.32, -0.32, 0.64, 0.54, 0.16, '#cfd9ee'); box(g, -0.32, -0.02, 0.64, 0.24, 0.14, '#a9b7d6'); g.fillStyle = '#ff3d6e'; g.beginPath(); g.arc(0.14, -0.08, 0.07, 0, 7); g.fill();
  g.strokeStyle = '#a9b7d6'; g.lineWidth = 0.08; g.beginPath(); g.moveTo(0, -1.05); g.lineTo(0, -1.35); g.stroke(); g.fillStyle = '#ff3d6e'; g.beginPath(); g.arc(0, -1.4, 0.11, 0, 7); g.fill();
  box(g, -0.52, -1.08, 1.04, 0.82, 0.3, '#f6f9ff'); box(g, -0.52, -0.6, 1.04, 0.34, 0.24, '#d5deef'); box(g, -0.4, -0.96, 0.8, 0.56, 0.22, '#2c1338');
  if (o.eyes) { g.strokeStyle = '#5ff0e0'; g.lineWidth = 0.09; g.lineCap = 'round'; g.beginPath(); g.arc(0, -0.72, 0.17, 0.3, 2.84); g.stroke(); }
  else { g.fillStyle = '#5ff0e0'; g.beginPath(); g.arc(fx, -0.68 + fy, o.found ? 0.14 : 0.2, 0, 7); g.fill(); g.fillStyle = '#2c1338'; g.beginPath(); g.arc(fx * 1.35, -0.68 + fy * 1.4, 0.09, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(fx * 1.35 - 0.05, -0.74 + fy * 1.4, 0.035, 0, 7); g.fill(); }
  g.restore();
}
function bubble(g, text, [x, y], sc) {
  const px = Math.max(0.95, 15 * sc.cv.width / sc.cv.clientWidth / sc.s); g.font = `900 ${px}px Londrina`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = g.measureText(text).width + px, h = px * 1.55, [bx, , bw] = sc.box, cx = Math.max(bx + w / 2 + 0.2, Math.min(bx + bw - w / 2 - 0.2, x + 0.5)); let cy = y - 1.45 - h / 2, low = false; if (cy - h / 2 < sc.box[1]) { cy = y + 1.35 + h / 2; low = true; }
  g.fillStyle = '#fff6dc'; g.beginPath(); g.roundRect(cx - w / 2, cy - h / 2, w, h, px * 0.5); g.fill(); g.beginPath(); const e = low ? -1 : 1, by = cy + e * h / 2; g.moveTo(x + 0.2, by - e * 0.05); g.lineTo(x + 0.5, by + e * 0.4); g.lineTo(x + 0.9, by - e * 0.05); g.fill(); g.fillStyle = '#2c1338'; g.fillText(text, cx, cy + px * 0.04);
}
