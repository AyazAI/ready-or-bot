// The numbers in the README. node tools/measure.js [shard] [shards] prints raw sums; tools/table.js adds them up.
const { House } = require('../src/house.js'), { dice, invent, stuck, sliced } = require('../src/builder.js'), G = require('../src/game.js'), B = require(process.env.BRAINS || '../src/brains.js'), HOMES = require('../src/homes.js');
const [, , shard = 0, shards = 1, count = 120] = process.argv, out = {};
const add = (k, g) => { const o = out[k] = out[k] || { n: 0, found: 0, secs: 0, share: 0 }; o.n++; o.found += g.over.found; o.secs += g.t / G.TICKS; o.share += g.t / g.max; };
function game(h, seed, seeker, hider, habits, cell) {
  const g = new G.Game(h, dice(seed), habits), s = { wobble: +(process.env.WOBBLE || 0.5) }, S = seeker === 'net' && new G.Player('seeker', B.seeker), Q = hider === 'net' && new G.Player('hider', B.hider);
  let q = { cell };
  while (!g.over) { if ((g.t + G.COUNT) % G.THINK === 0) { if (g.t < 0) g.view(); if (Q) Q.act(g); else { if (hider === 'restless' && q.done && g.t > 0 && g.rnd() < 0.05) q = {}; G.Rules.hider(g, q); } if (g.t >= 0) S ? S.act(g) : G.Rules[seeker](g, s); } g.tick(); }
  return g;
}
for (let i = +shard; i < count; i += +shards) {
  const kinds = [['sliced', new House(invent(dice(700000 + i), sliced))], ['stuck', new House(invent(dice(800000 + i), stuck))]]; if (i < 3) kinds.push(['samples', new House(HOMES[i])]);
  for (const [kind, h] of kinds) for (let k = 0; k < (kind === 'samples' ? 40 : 3); k++) {
    const seed = i * 1000 + k * 7 + 13;
    for (const s of ['wanderer', 'seeker', 'net']) for (const q of ['still', 'restless', 'net']) add(`${kind}|${s}|${q}`, game(h, seed, s, q));
    if (k === 0) { const r = dice(seed), live = h.pieces.filter(p => p.length), p = live[Math.floor(r() * live.length)], c = p[Math.floor(r() * p.length)]; let hab = null; for (let round = 1; round <= 5; round++) { add(`habit|same|${round}`, game(h, seed + round, 'net', 'still', hab, c)); hab = G.remember(h, hab, c); }
      hab = null; for (let round = 1; round <= 5; round++) { const p = live[Math.floor(r() * live.length)], c = p[Math.floor(r() * p.length)]; add(`habit|changing|${round}`, game(h, seed + round, 'net', 'still', hab, c)); hab = G.remember(h, hab, c); } }
  }
}
console.log(JSON.stringify(out));
