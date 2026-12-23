'use strict';
const $ = id => document.getElementById(id), scene = new Scene($('view')), view = $('view');
const NAMES = ['Living room', 'Kitchen', 'Bedroom', 'Bathroom', 'Hall', 'Kids’ room', 'Study', 'Guest room', 'Dining room', 'Pantry', 'Office', 'Laundry'];
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('rob-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('rob-' + k, JSON.stringify(v)); } catch {} } };
const copy = p => JSON.parse(JSON.stringify(p));
let plan, homeId, house, tool = 'move', undo = [], drag = null, G = null, rnd = window.FILM ? dice(window.FILM) : Math.random;

// ---- sound ----
let ac = null, muted = store.get('muted', false); const SOUNDS = [];
function sfx(name) { SOUNDS.push(name); if (SOUNDS.length > 200) SOUNDS.length = 0; if (muted || window.FILM) return; ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); play(ac, name, ac.currentTime); }

// ---- the drawing board ----
const TOOLS = [['move', 'Move'], ['room', 'Room'], ['door', 'Door'], ['bed', 'Bed'], ['sofa', 'Sofa'], ['table', 'Table'], ['wardrobe', 'Wardrobe'], ['bath', 'Bath'], ['plant', 'Plant'], ['start', 'Doormat'], ['rub', 'Rub out']];
const HINTS = { move: 'Drag a room or a piece of furniture. Tap furniture to turn it, or a room to rename it.', room: 'Drag on the board to draw a room. One square is about half a metre.', door: 'Tap a wall between two rooms to add a door, or a door to take it away.', start: 'Tap where the seeker should stand and count.', rub: 'Tap furniture or a room to remove it.' };
const ICON = { move: '<path d="M12 3v18M3 12h18M12 3l-3 3m3-3 3 3M12 21l-3-3m3 3 3-3M3 12l3-3m-3 3 3 3M21 12l-3-3m3 3-3 3"/>', room: '<path d="M4 5h16v14H4z"/>', door: '<path d="M6 21V4h10v17M3 21h18M13 12.5v.5"/>', bed: '<path d="M6 3h12v18H6zM6 9h12M9 6h6"/>', sofa: '<path d="M3 11h3v4h12v-4h3v8H3zM6 11V6h12v5"/>', table: '<path d="M3 8h18M6 8v11M18 8v11"/>', wardrobe: '<path d="M5 3h14v18H5zM12 3v18M10 12v1M14 12v1"/>', bath: '<path d="M3 11h18v4a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4zM6 11V5h3v2"/>', plant: '<path d="M8 15h8l-1 6H9zM12 15V8M12 10C8 10 6 7 6 4c4 0 6 3 6 6zM12 9c0-3 2-5 6-5 0 3-2 5-6 5z"/>', start: '<path d="M3 8h18v8H3zM6 11h12M6 13h12"/>', rub: '<path d="m5 15 9-10 6 5-9 10H8zM10 10l6 5"/>' };
TOOLS.forEach(([id, name]) => { const b = document.createElement('button'); b.id = 'tool-' + id; b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[id]}</svg>`; b.append(name); b.onclick = () => choose(id); $('tools').append(b); });
function choose(id) { tool = id; for (const [t] of TOOLS) $('tool-' + t).setAttribute('aria-pressed', t === id); hint(); }
function hint(bad) { const h = $('hint'); h.className = bad ? 'bad' : ''; h.textContent = bad || HINTS[tool] || `Tap the floor to put down a ${tool}. Tap it again to turn it.`; }
const mine = () => store.get('homes', {});
function homeButtons() {
  const row = $('homes'); row.textContent = '';
  const add = (name, id, f) => { const b = document.createElement('button'); b.textContent = name; if (id) b.setAttribute('aria-pressed', homeId === id); b.onclick = f; row.append(b); };
  if (mine().mine) add('My home', 'mine', () => open('mine', mine().mine));
  HOMES.forEach((h, i) => add(h.name, 'sample' + i, () => open('sample' + i, h)));
  add('Invent one', '', () => open('new' + Math.floor(rnd() * 1e9), invent(dice(Math.floor(rnd() * 1e9)))));
  add('Empty board', 'blank', () => { open('blank', { rooms: [], doors: [], stuff: [] }); choose('room'); });
}
function open(id, p) { homeId = id; plan = copy(p); undo = []; refresh(); hint(); homeButtons(); }
// after a change by the person: it is their home now
function changed(before) { undo.push(before); if (undo.length > 60) undo.shift(); keep(); }
function keep() { homeId = 'mine'; const m = mine(); m.mine = plan; store.set('homes', m); homeButtons(); refresh(); hint(house.lost.length ? `There’s no way into the ${house.lost[0].name.toLowerCase()} yet. Add a door, or move what’s in the way.` : ''); }
function refresh() {
  plan.stuff = plan.stuff.filter(s => roomsAt(s)); const seen = new Set(); plan.rooms.forEach((r, i) => { for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) seen.add(roomAt(x, y)); });
  if (plan.rooms.some((_, i) => !seen.has(i))) plan.rooms = plan.rooms.filter((_, i) => seen.has(i));
  if (plan.start && roomAt(...plan.start) < 0) delete plan.start;
  house = new House(plan); scene.fit(house, true); draw(); $('undo').disabled = !undo.length; $('play').disabled = house.floors.length < 25; $('furnish').disabled = !plan.rooms.length;
}
const roomAt = (x, y) => { for (let i = plan.rooms.length - 1; i >= 0; i--) { const r = plan.rooms[i]; if (x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h) return i; } return -1; };
const over = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const stuffAt = (x, y) => plan.stuff.findIndex(s => x >= s.x && y >= s.y && x < s.x + s.w && y < s.y + s.h);
// furniture has to sit in one room
function roomsAt(s) { const r = roomAt(s.x, s.y); if (r < 0) return false; for (let y = s.y; y < s.y + s.h; y++) for (let x = s.x; x < s.x + s.w; x++) if (!inGrid(x, y) || roomAt(x, y) !== r) return false; return true; }
const fits = (s, i = -1) => roomsAt(s) && !plan.stuff.some((o, j) => j !== i && over(o, s));
const rooms = () => { plan.doors = plan.doors.filter(d => { const a = roomAt(d.x, d.y), b = d.d ? roomAt(d.x, d.y + 1) : roomAt(d.x + 1, d.y); return a >= 0 && b >= 0 && a !== b; }); const g = plan.rooms.map((r, i) => r); plan.doors = connect(g, plan.doors, rnd); };
function nearestWall(px, py) { let best = null, bd = 0.9; for (const w of sharedWalls(plan.rooms)) w.cells.forEach(([x, y], i) => { const dx = w.d ? px - x - 0.5 : px - x - 1, dy = w.d ? py - y - 1 : py - y - 0.5, d = w.d ? Math.hypot(Math.max(0, Math.abs(dx) - 0.5), dy) : Math.hypot(dx, Math.max(0, Math.abs(dy) - 0.5)); if (d < bd) { bd = d; const j = i + 1 < w.cells.length ? i + 1 : i - 1; best = { w, list: [i, j].filter(k => k >= 0).map(k => ({ x: w.cells[k][0], y: w.cells[k][1], d: w.d })) }; } }); return best; }
const isDoor = d => plan.doors.findIndex(e => e.x === d.x && e.y === d.y && e.d === d.d);

view.addEventListener('pointerdown', e => {
  $('rename').blur(); const [px, py] = scene.where(e), x = Math.floor(px), y = Math.floor(py); if (G) { steer(px, py); return; }
  e.preventDefault(); view.setPointerCapture(e.pointerId); const before = copy(plan);
  if (tool === 'room') drag = { kind: 'draw', x: Math.max(0, Math.min(W - 1, x)), y: Math.max(0, Math.min(H - 1, y)), before };
  else if (tool === 'move') { const s = stuffAt(x, y), r = roomAt(x, y); if (s >= 0) drag = { kind: 'stuff', i: s, dx: x - plan.stuff[s].x, dy: y - plan.stuff[s].y, x, y, before }; else if (r >= 0) drag = { kind: 'room', i: r, dx: x - plan.rooms[r].x, dy: y - plan.rooms[r].y, x, y, before }; }
  else if (tool === 'door') { const w = nearestWall(px, py); if (!w) return hint('Doors go in a wall between two rooms.'); const open = w.list.some(d => isDoor(d) >= 0); if (open) { let again = true; while (again) { again = false; for (const d of w.list) { const i = isDoor(d); if (i >= 0) { plan.doors.splice(i, 1); again = true; } } } } else plan.doors.push(...w.list); changed(before); }
  else if (tool === 'rub') { const s = stuffAt(x, y), r = roomAt(x, y); if (s >= 0) plan.stuff.splice(s, 1); else if (r >= 0) { const gone = plan.rooms.splice(r, 1)[0]; plan.stuff = plan.stuff.filter(q => !over(q, gone) || roomsAt(q)); rooms(); } else return; changed(before); }
  else if (tool === 'start') { if (roomAt(x, y) < 0 || stuffAt(x, y) >= 0) return hint('The doormat needs a free spot on the floor.'); plan.start = [x, y]; changed(before); }
  else { const s = stuffAt(x, y); if (s >= 0) return turnPiece(s, before); const p = place(tool, x, y); if (!p) return hint(`There’s no space for a ${tool} there.`); plan.stuff.push(p); changed(before); }
});
// try the piece both ways round, sliding it a little so that it fits
function place(kind, x, y) { const K = KINDS[kind]; for (const [w, h] of [[K.w, K.h], [K.h, K.w]]) for (const o of [0, 1, 2, 3]) for (let dy = 0; dy <= o; dy++) for (let dx = 0; dx <= o; dx++) for (const [a, b] of [[-dx, -dy], [dx, dy], [-dx, dy], [dx, -dy]]) { if (Math.max(dx, dy) !== o) continue; const s = { kind, x: x - ((w - 1) >> 1) + a, y: y - ((h - 1) >> 1) + b, w, h }; if (x >= s.x && y >= s.y && x < s.x + w && y < s.y + h && fits(s)) return s; } return null; }
function turnPiece(i, before) { const s = plan.stuff[i], cx = s.x + s.w / 2, cy = s.y + s.h / 2; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const t = { kind: s.kind, w: s.h, h: s.w, x: Math.floor(cx - s.h / 2) + a, y: Math.floor(cy - s.w / 2) + b }; if (fits(t, i)) { plan.stuff[i] = t; return changed(before); } } hint(`There’s no space to turn the ${s.kind}.`); }
view.addEventListener('pointermove', e => {
  const [px, py] = scene.where(e), x = Math.floor(px), y = Math.floor(py);
  if (G) { if (e.buttons || e.pointerType === 'touch') steer(px, py); return; }
  if (!drag) { if (tool === 'door' && e.pointerType === 'mouse') { const w = nearestWall(px, py); draw({ wall: w && w.list }); } return; }
  if (drag.kind === 'draw') { const X = Math.max(0, Math.min(W - 1, x)), Y = Math.max(0, Math.min(H - 1, y)); const r = drag.r = { x: Math.min(X, drag.x), y: Math.min(Y, drag.y), w: Math.abs(X - drag.x) + 1, h: Math.abs(Y - drag.y) + 1 }; r.bad = r.w < 2 || r.h < 2; r.text = `${(r.w / 2).toFixed(1)} × ${(r.h / 2).toFixed(1)} m`; draw({ ghost: r }); }
  else { if (x !== drag.x || y !== drag.y) drag.moved = true; if (!drag.moved) return; const o = (drag.kind === 'stuff' ? plan.stuff : plan.rooms)[drag.i], q = drag.to = { ...o, x: Math.max(0, Math.min(W - o.w, x - drag.dx)), y: Math.max(0, Math.min(H - o.h, y - drag.dy)) }; q.bad = drag.kind === 'stuff' ? !fits(q, drag.i) : false; draw({ ghost: { ...q, text: '' } }); }
});
view.addEventListener('pointerup', e => {
  if (!drag) return; const d = drag; drag = null; const [px, py] = scene.where(e);
  if (d.kind === 'draw') { if (!d.r || d.r.bad) { draw(); return hint('Drag further. A room is at least 1 metre each way.'); } const used = plan.rooms.map(r => r.name), { x, y, w, h } = d.r; plan.rooms.push({ name: (w <= 3 || h <= 3) && !used.includes('Hall') && plan.rooms.length ? 'Hall' : NAMES.find(n => !used.includes(n) && n !== 'Hall') || 'Room', x, y, w, h }); rooms(); return changed(d.before); }
  if (!d.moved) { if (d.kind === 'stuff') turnPiece(d.i, d.before); else rename(d.i); return; }
  if (d.kind === 'stuff') { if (d.to.bad) { draw(); return hint('That doesn’t fit there.'); } const { bad, ...s } = d.to; plan.stuff[d.i] = s; return changed(d.before); }
  const r = plan.rooms[d.i], mx = d.to.x - r.x, my = d.to.y - r.y; if (!mx && !my) return draw(); // furniture comes along
  for (const s of plan.stuff) if (roomAt(s.x, s.y) === d.i) { s.x += mx; s.y += my; } r.x += mx; r.y += my; if (plan.start) delete plan.start; rooms(); changed(d.before);
});
view.addEventListener('pointercancel', () => { drag = null; if (!G) draw(); });
function rename(i) {
  const r = plan.rooms[i], box = $('rename'), [x, y] = scene.onPage(r.x + r.w / 2, r.y + r.h / 2); let done = false; box.hidden = false; box.value = r.name; box.style.left = Math.max(80, Math.min(view.clientWidth - 80, x)) + 'px'; box.style.top = y + 'px'; box.focus(); box.select();
  const end = ok => { if (done) return; done = true; box.hidden = true; const v = box.value.trim(); if (ok && v && v !== r.name) { const b = copy(plan); plan.rooms[i].name = v; changed(b); } };
  box.onblur = () => end(true); box.onkeydown = e => { if (e.key === 'Enter') end(true); if (e.key === 'Escape') end(false); e.stopPropagation(); };
}
$('undo').onclick = () => { if (undo.length) { plan = undo.pop(); keep(); } };
$('furnish').onclick = () => { const b = copy(plan), p = furnish(plan, rnd, 1); if (p.stuff.length === plan.stuff.length) return hint('Every room already has furniture. Rub some out first.'); plan = p; changed(b); };
function draw(extra = {}) { scene.lit({ grid: true, ...extra }); }

// ---- playing ----
// What the AI remembers: where you ended up in this home, round by round. Stays in this browser.
const past = () => store.get('past', {})[homeId] || [];
function habitsNow() { let h = null; for (const c of past()) if (house.spot[c]) h = remember(house, h, c); return h; }
const roomName = i => (house.plan.rooms[i - 1] || {}).name || 'room', the = s => 'the ' + s.toLowerCase();
const placeOf = c => house.stuff[c] ? KINDS[house.plan.stuff[house.stuff[c] - 1].kind].where + ' in ' + the(roomName(house.room[c])) : 'in ' + the(roomName(house.room[c]));
let match = null, last = 0, raf = 0, keys = new Set();
function lightsOut() { if (house.floors.length < 25) return; if (house.lost.length) hint(); match = {}; document.body.classList.add('night'); $('edit').hidden = true; $('during').hidden = false; sfx('off'); round('hider'); if (!window.FILM) scrollTo({ top: Math.max(0, $('stage').offsetTop - 8), behavior: 'smooth' }); view.focus({ preventScroll: true }); }
function round(you) {
  const g = new Game(house, rnd, you === 'hider' ? habitsNow() : null), role = you === 'hider' ? 'seeker' : 'hider';
  G = { g, you, me: g[you], ai: new Player(role, BRAINS[role]), acc: 0, time: 0, rings: [], bubble: '', until: 0, stay: new Map(), trail: [], said: {}, rounds: past().length };
  if (role === 'hider') G.ai.avoid = stale(house, (store.get('bot', {})[homeId] || []).filter(c => house.spot[c]), rnd);
  scene.trail = null; scene.open = undefined; scene.heat.fill(0); scene.fit(house, false); $('card').hidden = true; $('hud').hidden = false; $('skip').hidden = you !== 'hider'; $('mind').hidden = you !== 'hider';
  $('role').textContent = you === 'hider' ? 'You hide' : 'You seek'; $('how').textContent = you === 'hider' ? 'Tap where you want to go, or use the arrow keys. Get in, under or behind furniture. It hears you if you move close by. Pink dots are where it thinks you are.' : 'Tap where you want to go, or use the arrow keys. Stop next to furniture to look inside. Rings show where you hear footsteps.';
  last = performance.now(); if (!window.FILM) { cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); }
}
function say(text, secs = 1.6, at = 'seeker') { G.bubble = text; G.until = G.time + secs; G.bubbleAt = at; }
function steer(px, py) {
  if (!G || G.g.over || G.you === 'seeker' && G.g.t < 0) return; const { g, me, you } = G; let best = -1, bd = 9; const w = G.ways = (G.ways || new Ways()).find(me.links, me.base), x = Math.floor(px), y = Math.floor(py);
  const s = inGrid(x, y) ? house.stuff[at(x, y)] : 0;
  if (you === 'seeker' && s) for (const c of house.touch[s - 1]) if (w.dist[c] < FAR && (best < 0 || w.dist[c] < w.dist[best])) best = c;
  if (best < 0) for (const c of you === 'hider' ? house.spots : house.floors) { const d = Math.hypot(c % W + 0.5 - px, ((c / W) | 0) + 0.5 - py); if (d < bd && w.dist[c] < FAR) { bd = d; best = c; } }
  if (best >= 0) me.go(w.path(best), best);
}
const KEY = { ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowUp: [0, -1], d: [1, 0], s: [0, 1], a: [-1, 0], w: [0, -1] };
addEventListener('keydown', e => { if (!G || e.ctrlKey || e.metaKey) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (KEY[k]) { keys.add(k); e.preventDefault(); } if (k === ' ' && e.target === view) { e.preventDefault(); if (!$('skip').hidden) $('skip').click(); } });
addEventListener('keyup', e => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key)); addEventListener('blur', () => keys.clear());
function tick() {
  const { g, you, me, ai } = G, before = g.t; if (g.over) return;
  if (keys.size && !(you === 'seeker' && g.t < 0)) { let x = 0, y = 0; for (const k of keys) { x += KEY[k][0]; y += KEY[k][1]; } let d = -1; for (let i = 0; i < 8; i++) if (DX[i] === Math.sign(x) && DY[i] === Math.sign(y)) d = i; if ((x || y) && d >= 0) me.push(d); }
  if ((g.t + COUNT) % THINK === 0 && (you === 'seeker' || g.t >= 0)) { if (g.t < 0) g.view(); ai.act(g); if (you === 'hider') talk(); }
  g.tick();
  if (g.t < 0) { if (g.t % TICKS === 0 && you === 'hider') { say(String(-g.t / TICKS), 1.1); sfx('count'); } }
  else if (before < 0) { say(you === 'hider' ? 'Ready or not!' : 'Ready or not!', 1.8); sfx('go'); if (you === 'hider') { $('skip').hidden = true; if (G.rounds > 1) G.next = [g.t + 16, 'I remember this house.']; } }
  if (g.noise) { if (!G.ring || G.time - G.ring > 0.35) { G.ring = G.time; G.rings.push({ x: g.noise[0], y: g.noise[1], t: G.time }); G.rings = G.rings.filter(r => G.time - r.t < 1); sfx('creak'); } if (you === 'hider' && !(G.said.noise > g.t)) { say('I heard that.'); G.said.noise = g.t + 50; } }
  if (g.t > 0) {
    const c = g.hider.cell; G.stay.set(c, (G.stay.get(c) || 0) + 1); const p = spotOf(g.seeker, 0); G.trail.push([p[0] + 0.5, p[1] + 0.5]);
    if (g.seeker.next >= 0 && g.t % 3 === 0) sfx(you === 'hider' ? 'roll' : 'step');
    if (you === 'hider') { const d = Math.hypot(g.seeker.cell % W - c % W, ((g.seeker.cell / W) | 0) - ((c / W) | 0)); if (d < 4 && g.t % 7 === 0) sfx('heart'); }
  }
  if (G.next && g.t >= G.next[0]) { say(G.next[1], 2); G.next = null; }
  if (g.over) finish();
}
function talk() { // says what it is really doing: where it is headed, and what it is looking into
  const { g } = G, m = g.seeker; if (G.time < G.until + 0.6) return; let p = -1; g.peek.forEach((v, i) => { if (v > 1 && v < PEEK) p = i; });
  if (p >= 0 && house.pieces[p].some(c => g.b[c] > 0.002)) { const w = KINDS[house.plan.stuff[p].kind].where; if (G.said.peek !== p) { G.said.peek = p; say(w[0].toUpperCase() + w.slice(1) + '?', 1.1); } return; }
  const r = house.room[m.goal]; if (r && r !== house.room[m.base] && G.said.room !== r) { G.said.room = r; say(`Now ${the(roomName(r))}.`, 1.5); }
}
function finish() {
  const { g, you } = G, secs = g.t / TICKS, c = g.hider.cell; sfx(g.over.found === (you === 'seeker') ? 'safe' : 'found'); if (!g.over.found && you === 'hider') sfx('safe');
  match[you === 'hider' ? 'me' : 'bot'] = { secs, found: g.over.found, max: g.max / TICKS, c }; scene.trail = G.trail; G.ended = G.time;
  say(g.over.found ? 'Found you!' : 'OK, I give up.', 9, 'seeker');
  if (you === 'seeker') { const all = store.get('bot', {}); all[homeId] = [...(all[homeId] || []), c].slice(-8); store.set('bot', all); }
  if (you === 'hider') { let b = c, n = 0; for (const [q, k] of G.stay) if (k > n) { n = k; b = q; } const all = store.get('past', {}); all[homeId] = [...(all[homeId] || []), b].slice(-12); store.set('past', all); }
}
const s1 = v => v.toFixed(1) + ' s';
function card() {
  const box = $('card'), { you } = G, r = match[you === 'hider' ? 'me' : 'bot'], add = (t, text, cls) => { const e = document.createElement(t); if (text) e.textContent = text; if (cls) e.className = cls; box.append(e); return e; }; box.textContent = ''; box.hidden = false; const low = scene.onPage(0, (r.c / W) | 0)[1] > view.clientHeight / 2; box.style.top = low ? '10px' : 'auto'; box.style.bottom = low ? 'auto' : '10px'; // keep clear of where the hider was
  $('hud').hidden = true;
  const row = l => { const d = document.createElement('div'); d.className = 'row'; for (const [t, f, alt] of l) { const b = document.createElement('button'); b.textContent = t; if (alt) b.className = 'alt'; b.onclick = f; d.append(b); } box.append(d); d.firstChild.focus({ preventScroll: true }); };
  if (you === 'hider') { add('h2', r.found ? `It found you in ${s1(r.secs)}` : 'It never found you'); add('p', r.found ? `You were ${placeOf(r.c)}. The dotted line is the way it went.` : `You lasted the full ${Math.round(r.secs)} seconds ${placeOf(r.c)}.`); row([['Now it hides', () => round('seeker')]]); }
  else {
    const a = match.me, b = match.bot, win = a.secs - b.secs; add('h2', Math.abs(win) < 0.05 ? 'A draw' : win > 0 ? 'You win' : 'The bot wins'); add('p', r.found ? `You found it ${placeOf(r.c)}.` : `It was ${placeOf(r.c)} when time ran out.`);
    const m = Math.max(a.secs, b.secs), bars = add('div', '', 'bars'); for (const [t, q, me] of [['You', a, 1], ['Bot', b, 0]]) { const l = document.createElement('span'), w = document.createElement('i'), v = document.createElement('span'); l.textContent = t; w.style.width = q.secs / m * 100 + '%'; if (me) w.className = 'me'; v.textContent = s1(q.secs); bars.append(l, w, v); }
    add('p', 'Longest time hidden wins. It now remembers where you hid in this home.'); row([['Play again', () => { match = {}; round('hider'); }], ['Make it forget', e => { for (const k of ['past', 'bot']) { const p = store.get(k, {}); delete p[homeId]; store.set(k, p); } e.target.disabled = true; e.target.textContent = 'Forgotten'; }, 1], ['Change the home', lightsOn, 1]]);
  }
}
function lightsOn() { G = null; keys.clear(); cancelAnimationFrame(raf); document.body.classList.remove('night'); $('edit').hidden = false; $('during').hidden = true; $('card').hidden = true; $('hud').hidden = true; refresh(); }
function advance(dt) {
  G.time += dt; const { g } = G, rate = G.you === 'seeker' && g.t < 0 ? 3 : 1; // the bot hides while you count, at three times the speed
  if (!g.over) { G.acc += dt * TICKS * rate; while (G.acc >= 1 && !g.over) { G.acc -= 1; tick(); } }
  if (g.over && !G.shown && G.time - G.ended > 1.7) { G.shown = true; card(); }
}
function paint() {
  const { g, you } = G, t = Math.max(0, g.t), left = Math.max(0, (g.max - t) / TICKS);
  scene.dark({ game: g, frac: g.over ? 0 : G.acc, you, mind: $('mind').getAttribute('aria-pressed') === 'true', time: G.time, rings: G.rings, bubble: G.time < G.until ? G.bubble : '', bubbleAt: G.bubbleAt, reveal: !!g.over });
  $('clock').querySelector('b').textContent = g.t < 0 ? (you === 'hider' ? 'Hide!' : String(Math.ceil(-g.t / TICKS))) : Math.ceil(left) + ' s'; $('clock').querySelector('i').style.setProperty('--left', left / (g.max / TICKS) * 100 + '%');
}
function loop(now) { if (!G) return; const dt = Math.min(0.1, (now - last) / 1000); last = now; advance(dt); if (!G) return; paint(); raf = requestAnimationFrame(loop); }
$('play').onclick = lightsOut; $('quit').onclick = lightsOn; $('skip').onclick = () => { if (G && G.g.t < -TICKS) { G.g.t = -TICKS - (G.g.t + COUNT) % THINK; G.me.path = []; } view.focus({ preventScroll: true }); };
$('mind').onclick = e => { const b = $('mind'); b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); if (G) paint(); };
$('sound').setAttribute('aria-pressed', !muted); $('sound').onclick = () => { muted = !muted; store.set('muted', muted); $('sound').setAttribute('aria-pressed', !muted); };
let wide = 0; new ResizeObserver(() => { const w = view.clientWidth; if (w === wide) return; wide = w; scene.fit(house, !G); G ? paint() : draw(); }).observe(view);
document.addEventListener('visibilitychange', () => { last = performance.now(); });

choose('move'); const m0 = mine().mine; open(m0 ? 'mine' : 'sample0', m0 || HOMES[0]); document.fonts.ready.then(() => G || draw());
