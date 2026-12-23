// node test/page.js : draws a home with the mouse, plays both rounds, on a computer and on a phone. Needs playwright.
const { chromium } = require(process.env.PW || 'playwright'), assert = require('assert'), path = require('path'), shots = process.argv[2];
(async () => {
  const b = await chromium.launch();
  for (const [name, w, h, touch] of [['computer', 1100, 900, false], ['phone', 390, 844, true]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 }), p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.stack || e.message)); const out = []; p.on('request', r => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:')) out.push(r.url()); });
    await p.addInitScript(() => { window.FILM = 7; }); await p.goto('file://' + path.join(__dirname, '../index.html'));
    const xy = async (x, y) => p.evaluate(([x, y]) => { const r = view.getBoundingClientRect(), [a, b] = scene.onPage(x, y); return [r.left + a, r.top + b]; }, [x, y]);
    const drag = async (a, b) => { await p.evaluate(() => scrollTo(0, 0)); await p.mouse.move(...await xy(a[0] + .5, a[1] + .5)); await p.mouse.down(); await p.mouse.move(...await xy(b[0] + .5, b[1] + .5), { steps: 4 }); await p.mouse.up(); }, tap = async (x, y) => { await p.evaluate(() => scrollTo(0, 0)); await p.mouse.click(...await xy(x + .5, y + .5)); };
    await p.click('text=Empty board'); assert(await p.isDisabled('#play'));
    await drag([3, 3], [11, 9]); await drag([12, 3], [18, 9]); await drag([3, 10], [9, 15]); await drag([10, 10], [18, 12]);
    let s = await p.evaluate(() => ({ rooms: plan.rooms.map(r => r.name), doors: plan.doors.length, lost: house.lost.length })); assert.equal(s.rooms.length, 4); assert.equal(s.lost, 0); assert.equal(s.doors, 6);
    await p.click('#tool-bed'); await tap(5, 5); await p.click('#tool-wardrobe'); await tap(15, 3); await tap(15, 3);
    s = await p.evaluate(() => plan.stuff); assert.equal(s.length, 2); assert(s[1].h > s[1].w, 'second tap turns it');
    await p.click('#tool-move'); await drag([5, 5], [8, 6]); assert.notDeepEqual((await p.evaluate(() => plan.stuff[0])), s[0]);
    await tap(6, 13); await p.fill('#rename', 'Den'); await p.keyboard.press('Enter'); assert(await p.evaluate(() => plan.rooms.some(r => r.name === 'Den')));
    await p.click('#undo'); assert(!await p.evaluate(() => plan.rooms.some(r => r.name === 'Den')));
    await p.click('#tool-door'); const n = await p.evaluate(() => plan.doors.length), d = await p.evaluate(() => plan.doors[0]); await p.evaluate(() => scrollTo(0, 0)); await p.mouse.click(...await xy(d.d ? d.x + .5 : d.x + 1, d.d ? d.y + 1 : d.y + .5)); assert(await p.evaluate(() => plan.doors.length) < n, 'tap removes a door');
    await p.click('#undo'); await p.click('#furnish'); assert(await p.evaluate(() => plan.stuff.length) > 3); if (shots) await p.screenshot({ path: `${shots}/${name}-draw.png` });
    await p.reload(); assert.equal(await p.evaluate(() => homeId), 'mine'); assert(await p.evaluate(() => plan.stuff.length) > 3, 'the home is remembered');
    await p.click('#play'); await p.evaluate(() => { for (let i = 0; i < 30; i++) advance(1 / 30); paint(); });
    const [x, y] = await p.evaluate(() => { const c = house.pieces.filter(q => q.length).at(-1)[0]; return [c % W, Math.floor(c / W)]; }); await p.mouse.click(...await xy(x + .5, y + .5)); await p.evaluate(() => { for (let i = 0; i < 30 * 8; i++) advance(1 / 30); }); assert.deepEqual(await p.evaluate(() => [G.g.hider.cell % W, Math.floor(G.g.hider.cell / W)]), [x, y]);
    await p.click('#skip'); await p.evaluate(() => { for (let i = 0; i < 30 * 7; i++) { advance(1 / 30); if (i > 180) paint(); } }); await p.waitForTimeout(750); if (shots) await p.screenshot({ path: `${shots}/${name}-hide.png` });
    await p.evaluate(() => { for (let i = 0; i < 30 * 100; i++) advance(1 / 30); paint(); }); assert.match(await p.textContent('#card h2'), /found you/); assert.equal(await p.evaluate(() => past().length), 1); if (shots) await p.screenshot({ path: `${shots}/${name}-found.png` });
    await p.click('#card button'); await p.evaluate(() => { for (let i = 0; i < 30 * 5; i++) advance(1 / 30); paint(); }); await p.focus('#view'); const c0 = await p.evaluate(() => G.g.seeker.cell); await p.keyboard.down('ArrowLeft'); await p.evaluate(() => { for (let i = 0; i < 20; i++) advance(1 / 30); }); await p.keyboard.up('ArrowLeft'); await p.keyboard.down('ArrowUp'); await p.evaluate(() => { for (let i = 0; i < 20; i++) advance(1 / 30); paint(); }); await p.keyboard.up('ArrowUp'); assert.notEqual(await p.evaluate(() => G.g.seeker.cell), c0, 'arrow keys walk'); if (shots) await p.screenshot({ path: `${shots}/${name}-seek.png` });
    await p.evaluate(() => { for (let i = 0; i < 30 * 100; i++) advance(1 / 30); paint(); }); assert.match(await p.textContent('#card h2'), /win|draw/i); if (shots) await p.screenshot({ path: `${shots}/${name}-end.png` });
    await p.click('text=Make it forget'); assert.equal(await p.evaluate(() => past().length), 0); await p.click('text=Change the home'); assert(await p.isVisible('#edit'));
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll'); assert.deepEqual(errors, []); assert.deepEqual(out, [], 'nothing is sent anywhere'); console.log('ok', name); await c.close();
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
