// Films the demo. The person in it is a script, the bot is the real one.
// node tools/film.js <shard> <shards> <folder>      (needs: npm i playwright)
const { chromium } = require(process.env.PW || 'playwright'), fs = require('fs'), [, , shard, shards, dir] = process.argv, SPOT = process.env.SPOT || '24,7', SEED = +(process.env.SEED || 8);
(async () => {
  const b = await chromium.launch(), url = 'file://' + __dirname + '/../index.html', open = async (w, h, css, d) => { const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: d }); p.on('pageerror', e => { console.error(e); process.exit(1); }); await p.addInitScript(s => { window.FILM = s; }, SEED); await p.goto(url); await p.addStyleTag({ content: css }); await p.evaluate(() => document.fonts.ready); return p; };
  const p = await open(720, 720, 'body{padding:0;overflow:hidden}main{max-width:none}header,#edit,#during,footer{display:none!important}canvas{border-radius:0;outline:0!important}#stage{height:590px;background:#f2b01e}.night #stage{background:#371957}#cap{position:fixed;inset:auto 0 0;height:130px;display:grid;place-items:center;text-align:center;padding:0 40px;font:900 38px/1.05 Londrina;text-wrap:balance;background:var(--page);color:var(--ink)}#card{transform:translateX(-50%) scale(1);margin:12px 0 26px}#card button{outline:0!important}body{transition:none}', 1.5);
  await p.evaluate(spot => {
    const cap = document.createElement('p'); cap.id = 'cap'; document.body.append(cap); const say = t => { cap.textContent = t; }; scene.maxH = 590; const [hx, hy] = spot.split(',').map(Number), full = copy(HOMES[0]);
    const go = (x, y) => steer(x + .5, y + .5), T = () => G.g.t / TICKS;
    function* wait(n) { for (let i = 0; i < n; i++) yield; }
    function* until(f, speed = 1) { while (!f()) { for (let i = 0; i < speed && !f(); i++) advance(1 / 30); paint(); yield; } }
    function* film() {
      // open on the chase, then start from nothing
      plan = copy(HOMES[0]); homeId = 'film'; refresh(); say('An AI is looking for you, in a home you drew.'); lightsOut(); go(hx, hy); while (T() < 4) advance(1 / 30); for (let i = 0; i < 30; i++) paint(); SOUNDS.length = 0; for (let i = 0; i < 66; i++) { advance(1 / 30); paint(); yield; } lightsOn(); rnd = dice(window.FILM);
      // draw the home
      plan = { rooms: [], doors: [], stuff: [] }; homeId = 'film'; refresh(); scene.fit(new House(full), true); say('Draw a home.'); const show = (o = {}) => { house = new House(plan); scene.paint(house); scene.lit({ grid: true, ...o }); };
      show(); yield* wait(3);
      for (const r of full.rooms) { const n = 9; for (let i = 1; i <= n; i++) { show({ ghost: { x: r.x, y: r.y, w: Math.max(1, r.w * i / n), h: Math.max(1, r.h * i / n), text: '' } }); yield; } plan.rooms.push(r); SOUNDS.push('count'); show(); yield* wait(4); }
      plan.doors = full.doors; plan.start = full.start; SOUNDS.push('go'); show(); yield* wait(12);
      for (const s of full.stuff) { plan.stuff.push(s); SOUNDS.push('step'); show(); yield* wait(3); }
      yield* wait(26); say('Then play hide and seek in it, against an AI that has never been there.'); yield* wait(62);
      // I hide
      lightsOut(); go(hx, hy); yield* until(() => G.g.hider.cell === at(hx, hy) || G.g.t > -9); yield* until(() => G.g.t >= -TICKS * 1, 4);
      say('Pink is where it thinks you are.'); yield* until(() => T() > 7 || G.g.over); if (!G.g.over) say('It checks a place, crosses it off, and moves on.'); yield* until(() => T() > 14 || G.g.over, 2); yield* until(() => G.g.over); say('Got you.'); const first = T(); yield* until(() => G.shown); yield* until(() => 1 && (G.k = (G.k || 0) + 1) > 45);
      // same place again, and again
      round('hider'); say('Hide in the same place again...'); go(hx, hy); yield* until(() => G.g.hider.cell === at(hx, hy), 2); yield* until(() => G.g.t >= -TICKS, 5); yield* until(() => T() > 1.2 || G.g.over); say('...and it remembers.'); yield* until(() => G.g.over); window.TIMES = [first, T()]; yield* until(() => G.shown); yield* until(() => (G.k = (G.k || 0) + 1) > 40);
      // it hides
      round('seeker'); say('Then you swap. You get the torch, it hides.'); yield* until(() => G.g.t >= 0, 2);
      const me = {}, stop = () => G.g.over || T() > 60; while (!stop()) { for (let i = 0; i < (T() < 5 ? 1 : 5) && !stop(); i++) { if ((G.g.t + COUNT) % THINK === 0) Rules.seeker(G.g, me); advance(1 / 30); } paint(); yield; }
      window.LAST = [G.g.over, placeOf(G.g.hider.cell)]; say(G.g.over && G.g.over.found ? 'Found it.' : 'It got away with it.'); yield* until(() => G.time - (G.ended ?? G.time) > 1.6);
      say('Draw your own home and try it.'); yield* until(() => G.shown); yield* until(() => (G.k = (G.k || 0) + 1) > 80);
    }
    const f = film(); window.nextFrame = () => !f.next().done;
  }, SPOT);
  const marks = []; let k = 0; for (; ; k++) { const [go, ev] = await p.evaluate(() => [nextFrame(), SOUNDS.splice(0)]); if (!go || k > 4000) break; for (const s of ev) marks.push([k / 30, s]); if (k % shards == shard) await p.screenshot({ path: `${dir}/${String(k).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 93 }); }
  if (shard === 'try') console.log(SPOT, SEED, k, await p.evaluate(() => JSON.stringify([TIMES, LAST])));
  if (shard === '0') {
    console.log(k, 'frames', await p.evaluate(() => JSON.stringify([TIMES, LAST])));
    const wav = await p.evaluate(async ([marks, len]) => { const ac = new OfflineAudioContext(1, 44100 * len, 44100), last = {}; for (const [t, s] of marks) { if (t - (last[s] ?? -9) < (s === 'roll' || s === 'step' ? .12 : .25)) continue; last[s] = t; play(ac, s, t); } const d = (await ac.startRendering()).getChannelData(0); let o = ''; for (let i = 0; i < d.length; i++) { const v = Math.max(-1, Math.min(1, d[i] * 2)) * 32767 & 65535; o += String.fromCharCode(v & 255, v >> 8); } return btoa(o); }, [marks, k / 30]); fs.writeFileSync(dir + '/sound.raw', Buffer.from(wav, 'base64'));
    const c = await open(1200, 630, 'body{padding:0;overflow:hidden}main{max-width:none}header{position:fixed;z-index:2;left:40px;top:0;bottom:0;width:330px;display:flex;flex-direction:column;justify-content:center;align-items:start;gap:16px;padding:0}h1{font-size:92px;line-height:.84}header p{flex:none;font-size:25px;line-height:1.25}#edit,#during,footer,#hud,#card{display:none!important}canvas{border-radius:0;outline:0!important}#stage{margin-left:380px}', 1);
    await c.evaluate(spot => { scene.maxH = 630; const [x, y] = spot.split(',').map(Number); lightsOut(); steer(x + .5, y + .5); while (G.g.t < TICKS * 5) advance(1 / 30); for (let i = 0; i < 40; i++) paint(); say('Now the bathroom.', 9); paint(); }, SPOT); await c.waitForTimeout(800); await c.screenshot({ path: __dirname + '/../card.png' });
  }
  await b.close();
})();
