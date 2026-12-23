// Trains both players against each other in invented homes (PPO, plain node, all cores).
//   node tools/train.js 300                         writes src/brains.js
//   node tools/train.js 300 out.js src/brains.js    carries on from a finished pair
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const fs = require('fs'), path = require('path'), os = require('os');
const { W, N, House } = require('../src/house.js');
const { dice, invent } = require('../src/builder.js');
const G = require('../src/game.js');
const { HID, SF, HF, size, THINK } = G;
const K = 24, CF = 12, GAMES = 160;
const LEN = { seeker: size(SF), hider: size(HF), critic: size(CF) }, FE = { seeker: SF, hider: HF };

function initial(f, rnd) { const P = new Float32Array(size(f)), g = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.283 * rnd()); for (let i = 0; i < f * HID; i++) P[i] = g() * Math.sqrt(2 / f); const o = f * HID + HID; for (let i = 0; i < HID * HID; i++) P[o + i] = g() * Math.sqrt(2 / HID); const q = o + HID * HID + HID; for (let i = 0; i < HID; i++) P[q + i] = g() * 0.02; return P; }
// forward for n rows, keeping activations; then backward with d(loss)/d(score) per row
function forward(P, f, X, off, n, A, Z, out) {
  const b1 = f * HID, w2 = b1 + HID, b2 = w2 + HID * HID, w3 = b2 + HID, b3 = w3 + HID;
  for (let i = 0; i < n; i++) {
    const xo = off + i * f, ao = i * HID;
    for (let j = 0; j < HID; j++) { let v = P[b1 + j], q = j * f; for (let k = 0; k < f; k++) v += P[q + k] * X[xo + k]; A[ao + j] = v > 0 ? v : 0.01 * v; }
    let o = P[b3];
    for (let j = 0; j < HID; j++) { let v = P[b2 + j], q = w2 + j * HID; for (let k = 0; k < HID; k++) v += P[q + k] * A[ao + k]; v = v > 0 ? v : 0.01 * v; Z[ao + j] = v; o += P[w3 + j] * v; }
    out[i] = o;
  }
}
const da = new Float32Array(HID);
function backward(P, f, X, off, n, A, Z, dout, Gd) {
  const b1 = f * HID, w2 = b1 + HID, b2 = w2 + HID * HID, w3 = b2 + HID, b3 = w3 + HID;
  for (let i = 0; i < n; i++) {
    const d = dout[i]; if (Math.abs(d) < 1e-7) continue; const xo = off + i * f, ao = i * HID; Gd[b3] += d; da.fill(0);
    for (let j = 0; j < HID; j++) { const z = Z[ao + j]; Gd[w3 + j] += d * z; const e = d * P[w3 + j] * (z > 0 ? 1 : 0.01); Gd[b2 + j] += e; const q = w2 + j * HID; for (let k = 0; k < HID; k++) { Gd[q + k] += e * A[ao + k]; da[k] += e * P[q + k]; } }
    for (let j = 0; j < HID; j++) { const e = da[j] * (A[ao + j] > 0 ? 1 : 0.01); Gd[b1 + j] += e; const q = j * f; for (let k = 0; k < f; k++) Gd[q + k] += e * X[xo + k]; }
  }
}
const A = new Float32Array(K * HID), Z = new Float32Array(K * HID), out = new Float32Array(K), p = new Float32Array(K), dq = new Float32Array(K);

function criticView(g, ways) { // the critic may peek at the truth, the players never do
  const { h, b } = g, s = g.seeker.cell, c = g.hider.cell; let sus = b[c]; if (h.stuff[c]) { sus = 0; for (const e of h.pieces[h.stuff[c] - 1]) sus += b[e]; } let ent = 0, un = 0; for (const e of h.spots) { if (b[e] > 1e-6) ent -= b[e] * Math.log(b[e]); if (g.last[e] < 0) un++; }
  const d = ways.find(h.crawl, s).dist[c] / 160;
  return [1, Math.max(0, g.t) / g.max, Math.max(0, -g.t) / G.COUNT, Math.min(1.5, d), Math.min(1, sus * 3), h.stuff[c] ? 1 : 0, h.sees[s * G_WORDS + (c >> 5)] >>> (c & 31) & 1, ent / 6, un / h.spots.length, h.spots.length / 400, g.alert / 24, h.exposed[c] / 80];
}
const G_WORDS = require('../src/house.js').WORDS;

if (!isMainThread) {
  const rnd = dice(workerData.seed), senses = new G.Senses(), ways = new G.Ways(), cw = new G.Ways();
  let net, homes = [], data = {}, old = [], round = 0;
  const pick = (role, P, g, store, C) => {
    const f = FE[role], all = role === 'seeker' ? g.h.floors : g.h.spots, m = g[role];
    const c = [m.base]; if (m.goal !== m.base && all.includes(m.goal)) c.push(m.goal);
    while (c.length < K) { const e = all[Math.floor(rnd() * all.length)]; c.push(e); }
    const X = new Float32Array(K * f); senses[role](g, c, X, ways); forward(P, f, X, 0, K, A, Z, out);
    let mx = -1e9, s = 0; for (let i = 0; i < K; i++) if (out[i] > mx) mx = out[i]; for (let i = 0; i < K; i++) s += p[i] = Math.exp(out[i] - mx);
    let r = rnd() * s, a = 0; while (a < K - 1 && (r -= p[a]) > 0) a++;
    m.go(ways.path(c[a]), c[a]); if (store) store.push({ X, a, lp: Math.log(p[a] / s), C });
  };
  const play = () => {
    round++; if (homes.length < 40) homes.push(new House(invent(rnd))); else if (rnd() < 0.5) homes[Math.floor(rnd() * 40)] = new House(invent(rnd));
    const h = homes[Math.floor(rnd() * homes.length)];
    let sk = rnd(), hk = rnd(); sk = sk < 0.8 ? 'net' : sk < 0.88 ? 'old' : sk < 0.95 ? 'seeker' : 'wanderer'; hk = hk < 0.5 ? 'net' : hk < 0.6 ? 'old' : 'hider'; if (sk !== 'net' && hk !== 'net') sk = 'net';
    let habits = null; const me = {}, sm = {}, live = h.pieces.filter(q => q.length);
    if (rnd() < 0.4) { let c; for (let i = 0, n = 1 + rnd() * 4; i < n; i++) { if (!i || rnd() < 0.4) { const q = live[Math.floor(rnd() * live.length)]; c = rnd() < 0.8 ? q[0] : h.spots[Math.floor(rnd() * h.spots.length)]; } habits = G.remember(h, habits, c); } if (hk === 'hider' && rnd() < 0.6) me.cell = c; }
    const restless = hk === 'hider' && rnd() < 0.5 ? 0.02 + rnd() * 0.08 : 0, g = new G.Game(h, rnd, habits), S = [], Hd = [];
    const o = old.length ? old[Math.floor(rnd() * old.length)] : net;
    while (!g.over) {
      if (((g.t + G.COUNT) % THINK) === 0) {
        const C = sk === 'net' && g.t >= 0 || hk === 'net' ? criticView(g, cw) : null; if (g.t < 0) g.view();
        if (hk === 'net') pick('hider', net.hider, g, Hd, C); else if (hk === 'old') pick('hider', o.hider, g); else { if (me.done && g.t > 0 && rnd() < restless) { me.done = false; me.cell = undefined; } G.Rules.hider(g, me); }
        if (g.t >= 0) { if (sk === 'net') pick('seeker', net.seeker, g, S, C); else if (sk === 'old') pick('seeker', o.seeker, g); else G.Rules[sk](g, sm); }
      }
      g.tick();
    }
    const R = g.over.found ? 1 - 0.6 * g.over.t / g.max : 0;
    for (const [role, L, sign] of [['seeker', S, 1], ['hider', Hd, -1]]) {
      let adv = 0, nv = R; for (let i = L.length - 1; i >= 0; i--) { const s = L[i]; forward(net.critic, CF, s.C, 0, 1, A, Z, out); const v = out[0]; adv = nv - v + 0.96 * (i === L.length - 1 ? 0 : adv); s.adv = adv * sign; s.ret = v + adv; nv = v; data[role].push(s); }
    }
    return [sk, hk, g.over.found, g.over.t / g.max];
  };
  let orders = {};
  parentPort.on('message', m => {
    if (m.net) net = m.net;
    if (m.snap) { old.push({ seeker: net.seeker.slice(), hider: net.hider.slice() }); if (old.length > 12) old.splice(Math.floor(rnd() * 11), 1); }
    if (m.do === 'play') {
      data = { seeker: [], hider: [] }; const res = []; for (let i = 0; i < GAMES; i++) res.push(play());
      for (const r of ['seeker', 'hider']) { let s = 0, q = 0; const d = data[r]; for (const e of d) { s += e.adv; q += e.adv ** 2; } s /= d.length; q = Math.sqrt(q / d.length - s * s) + 1e-6; for (const e of d) e.adv = (e.adv - s) / q; }
      parentPort.postMessage({ res });
    } else if (m.do === 'grad') {
      const g = { seeker: new Float32Array(LEN.seeker), hider: new Float32Array(LEN.hider), critic: new Float32Array(LEN.critic) }; let ent = 0, en = 0;
      for (const role of ['seeker', 'hider']) {
        const d = data[role], f = FE[role]; if (m.k === 0) { orders[role] = Uint32Array.from(d.keys()); for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), t = orders[role][i]; orders[role][i] = orders[role][j]; orders[role][j] = t; } }
        const a = Math.floor(d.length * m.k / m.n), b = Math.floor(d.length * (m.k + 1) / m.n), w = 1 / (b - a);
        for (let q = a; q < b; q++) {
          const s = d[orders[role][q]]; forward(net[role], f, s.X, 0, K, A, Z, out);
          let mx = -1e9, t = 0; for (let i = 0; i < K; i++) if (out[i] > mx) mx = out[i]; for (let i = 0; i < K; i++) t += p[i] = Math.exp(out[i] - mx); let H = 0; for (let i = 0; i < K; i++) { p[i] /= t; H -= p[i] * Math.log(p[i] + 1e-9); }
          ent += H; en++;
          const r = Math.exp(Math.log(p[s.a] + 1e-9) - s.lp), clip = s.adv > 0 ? r > 1.2 : r < 0.8, c = clip ? 0 : -s.adv * r * w, e = 0.004 * w;
          for (let i = 0; i < K; i++) dq[i] = c * ((i === s.a ? 1 : 0) - p[i]) + e * p[i] * (Math.log(p[i] + 1e-9) + H);
          backward(net[role], f, s.X, 0, K, A, Z, dq, g[role]);
          forward(net.critic, CF, s.C, 0, 1, A, Z, out); dq[0] = (out[0] - s.ret) * w; backward(net.critic, CF, s.C, 0, 1, A, Z, dq, g.critic);
        }
      }
      parentPort.postMessage({ g, ent: ent / en });
    }
  });
} else {
  const iters = +process.argv[2] || 300, rnd = dice(1), cores = os.cpus().length, save = process.argv[3] || path.join(__dirname, '../src/brains.js');
  const net = { seeker: initial(SF, rnd), hider: initial(HF, rnd), critic: initial(CF, rnd) };
  if (process.argv[4]) { const b = require(path.resolve(process.argv[4])); net.seeker = Float32Array.from(b.seeker); net.hider = Float32Array.from(b.hider); } // carry on from earlier
  const ws = Array.from({ length: cores }, (_, i) => new Worker(__filename, { workerData: { seed: 1000 + i } }));
  const all = m => Promise.all(ws.map(w => new Promise(r => { w.once('message', r); w.postMessage(m); })));
  const M = {}, V = {}; for (const k in net) { M[k] = new Float32Array(net[k].length); V[k] = new Float32Array(net[k].length); } let step = 0, games = 0;
  const write = () => { const s = P => '[' + Array.from(P, v => +v.toFixed(3)).join(',') + ']'; fs.writeFileSync(save, `// Written by tools/train.js after ${games} practice games.\nconst BRAINS={games:${games},seeker:${s(net.seeker)},\nhider:${s(net.hider)}};\nif(typeof module!=='undefined')module.exports=BRAINS;\n`); };
  (async () => {
    const t0 = Date.now();
    for (let it = 0; it < iters; it++) {
      const res = (await all({ do: 'play', net, snap: it % 15 === 14 })).flatMap(r => r.res); games += res.length; let ent = 0;
      const B = 8, E = 1, lr = 1.5e-3 * (1 - 0.9 * it / iters);
      for (let e = 0; e < E; e++) for (let k = 0; k < B; k++) {
        const gs = await all({ do: 'grad', net, k, n: B }); step++; ent = gs.reduce((s, g) => s + g.ent, 0) / cores;
        for (const q in net) { if (process.argv[4] && it < 4 && q !== 'critic') continue; const P = net[q], g = new Float32Array(P.length); for (const r of gs) for (let i = 0; i < g.length; i++) g[i] += r.g[q][i] / cores; let nn = 0; for (const v of g) nn += v * v; nn = Math.sqrt(nn); const c = nn > 0.5 ? 0.5 / nn : 1; for (let i = 0; i < P.length; i++) { const v = g[i] * c; M[q][i] = 0.9 * M[q][i] + 0.1 * v; V[q][i] = 0.999 * V[q][i] + 0.001 * v * v; P[i] -= lr * M[q][i] / (1 - 0.9 ** step) / (Math.sqrt(V[q][i] / (1 - 0.999 ** step)) + 1e-6); } }
      }
      const f = (a, b) => { const r = res.filter(q => q[0] === a && q[1] === b); return r.length ? `${(r.filter(q => q[2]).length / r.length).toFixed(2)}/${(r.reduce((s, q) => s + q[3], 0) / r.length).toFixed(2)}` : '-'; };
      if (it % 5 === 0 || it === iters - 1) { console.log(it, Math.round((Date.now() - t0) / 1000) + 's', 'net-net', f('net', 'net'), 'net-ruleHider', f('net', 'hider'), 'ruleSeeker-net', f('seeker', 'net'), 'wander-net', f('wanderer', 'net'), 'ent', ent.toFixed(2)); write(); }
    }
    write(); process.exit();
  })();
}
