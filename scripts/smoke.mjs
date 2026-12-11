// Plays the built game in a muted headless browser. Usage: node scripts/smoke.mjs <folder-with-playwright> [url]
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
const req = createRequire(path.resolve(process.argv[2] || '.', 'package.json'));
const { chromium } = req('playwright');
const url = process.argv[3] || 'http://127.0.0.1:5442/';
fs.mkdirSync('test-shots', { recursive: true });
let failed = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++; };
const b = await chromium.launch({ args: ['--mute-audio'] });

const free = tiles => {
  const here = tiles.map((t, i) => ({ ...t, i })).filter(t => !t.gone);
  return here.filter(t => {
    if (here.some(o => o.z > t.z && Math.abs(o.x - t.x) < 2 && Math.abs(o.y - t.y) < 2)) return false;
    const side = dx => here.some(o => o.z === t.z && o.x === t.x + dx && Math.abs(o.y - t.y) < 2);
    return !(side(-2) && side(2));
  });
};
const movesIn = tiles => {
  const f = free(tiles), out = [];
  for (let i = 0; i < f.length; i++) for (let j = i + 1; j < f.length; j++) if (f[i].face === f[j].face) out.push([f[i], f[j]]);
  return out;
};

const sizes = [
  ['phone', { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true }, ['lantern', 'towers', 'summit']],
  ['desktop', { viewport: { width: 1280, height: 720 } }, ['summit', 'lantern']],
  ['small', { viewport: { width: 360, height: 560 }, hasTouch: true, isMobile: true }, ['lantern']],
];
for (const [name, opts, layouts] of sizes) {
  const ctx = await b.newContext(opts);
  const p = await ctx.newPage();
  p.setDefaultTimeout(30000);
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const press = sel => (opts.hasTouch ? p.tap(sel) : p.click(sel));
  const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('mahjong-solitaire.game')));
  const tapTile = i => press(`.tile[data-i="${i}"]`);

  await p.goto(url);
  await p.waitForSelector('#menu:not([hidden])');
  await p.waitForTimeout(600);
  await p.screenshot({ path: `test-shots/${name}-menu.png` });

  for (const layout of layouts) {
    if (await p.isHidden('#menu')) await press('#menu-btn');
    await press(`.layout[data-layout="${layout}"]`);
    await p.waitForTimeout(600);
    check(await p.isHidden('#menu'), `${name} ${layout}: one tap starts`);
    const box = await p.evaluate(() => {
      const r = [...document.querySelectorAll('.tile')].map(e => e.getBoundingClientRect());
      const s = document.getElementById('stage').getBoundingClientRect();
      return {
        w: Math.round(r[0].width), h: Math.round(r[0].height),
        inside: r.every(x => x.left >= -1 && x.right <= innerWidth + 1 && x.top >= s.top - 3 && x.bottom <= s.bottom + 3),
        scroll: document.documentElement.scrollWidth <= innerWidth,
      };
    });
    check(box.inside && box.scroll, `${name} ${layout}: board fits, tiles ${box.w}x${box.h}px`);
    await p.screenshot({ path: `test-shots/${name}-${layout}.png` });

    let g = await saved();
    const open = new Set(free(g.tiles).map(t => t.i));
    const blocked = g.tiles.findIndex((t, i) => !open.has(i) && t.z === 0 && !g.tiles.some(o => o.z > 0 && Math.abs(o.x - t.x) < 2 && Math.abs(o.y - t.y) < 2));
    if (blocked >= 0) {
      await p.click(`.tile[data-i="${blocked}"]`, { force: true });
      check((await p.textContent('#tip')).startsWith('Blocked'), `${name} ${layout}: blocked tile explains why`);
    }
    await press('#hint-btn');
    check(await p.locator('.tile.hint').count() === 2, `${name} ${layout}: hint lights two tiles`);
    await p.screenshot({ path: `test-shots/${name}-${layout}-hint.png` });

    let [a, c] = movesIn(g.tiles)[0];
    await tapTile(a.i); await tapTile(c.i);
    check((await saved()).history.length === 1, `${name} ${layout}: matching pair clears`);
    await press('#undo-btn');
    check((await saved()).tiles.every(t => !t.gone), `${name} ${layout}: undo brings it back`);
    await tapTile(a.i); await tapTile(c.i);
    await press('#pause-btn');
    check(await p.isVisible('#paused'), `${name} ${layout}: pause`);
    await press('#unpause-btn');
    await p.reload();
    await p.waitForSelector('.tile');
    await p.waitForTimeout(300);
    check((await saved()).history.length === 1 && await p.isHidden('#menu'), `${name} ${layout}: reload resumes`);

    // Clear the whole board, shuffling or undoing when stuck.
    let shuffles = 0, undos = 0, turns = 0, shot = false;
    while (turns++ < 400) {
      g = await saved();
      if (g.done) break;
      const moves = movesIn(g.tiles);
      if (!moves.length) {
        await p.waitForSelector('#stuck:not([hidden])');
        if (!shot) { shot = true; await p.waitForTimeout(400); await p.screenshot({ path: `test-shots/${name}-stuck.png` }); }
        const before = g.shuffles;
        await press('#stuck-shuffle');
        if ((await saved()).shuffles > before) shuffles++;
        else { await press('#stuck-undo'); undos++; await press('#shuffle-btn'); }
        continue;
      }
      // Prefer pairs high up and far to the sides, which is roughly how a careful player digs.
      moves.sort((x, y) => (y[0].z + y[1].z) - (x[0].z + x[1].z) || Math.random() - 0.5);
      [a, c] = moves[0];
      await tapTile(a.i); await tapTile(c.i);
    }
    g = await saved();
    check(g.done && g.tiles.every(t => t.gone), `${name} ${layout}: board cleared (${shuffles} shuffles, ${undos} undos when stuck)`);
    await p.waitForSelector('#won:not([hidden])');
    await p.waitForTimeout(500);
    await p.screenshot({ path: `test-shots/${name}-won.png` });
    await press('#change-btn');
  }

  const toMenu = async () => {
    if (!(await p.isHidden('#menu'))) return;
    const d = await saved();
    if (d.done) { await p.waitForSelector('#won:not([hidden])'); await press('#change-btn'); }
    else if (await p.isVisible('#stuck')) await press('#stuck-new');
    else await press('#menu-btn');
  };

  // Hints alone should clear a board, from the start and after some moves of our own.
  for (const own of [0, 8]) {
    await toMenu();
    await press('.layout[data-layout="summit"]');
    for (let n = 0; n < own; n++) {
      const moves = movesIn((await saved()).tiles);
      if (!moves.length) break;
      const [a, c] = moves[Math.floor(Math.random() * moves.length)];
      await tapTile(a.i); await tapTile(c.i);
    }
    let turns = 0, said = '';
    while (turns++ < 90 && !(await saved()).done && await p.isHidden('#stuck')) {
      await press('#hint-btn');
      said = await p.textContent('#tip');
      const lit = await p.$$eval('.tile.hint', e => e.map(x => Number(x.dataset.i)));
      if (lit.length !== 2) break;
      await tapTile(lit[0]); await tapTile(lit[1]);
    }
    const g = await saved();
    const left = g.tiles.filter(t => !t.gone).length;
    if (own === 0) check(g.done && g.shuffles === 0, `${name}: following hints from the deal clears Summit (${left} left)`);
    else check(g.done || said.includes('cannot be cleared') || !movesIn(g.tiles).length, `${name}: after ${own} random pairs, hints ${g.done ? 'clear the board' : `stop with ${left} left: "${said}"`}`);
    await p.waitForTimeout(700);
  }
  await toMenu();

  // A position no shuffle can save: two tiles stacked on each other.
  await press('.layout[data-layout="lantern"]');
  await p.evaluate(() => {
    const k = 'mahjong-solitaire.game';
    const g = JSON.parse(localStorage.getItem(k));
    const top = g.tiles.find(t => t.z === 2);
    const under = g.tiles.find(t => t.z === 1 && Math.abs(t.x - top.x) < 2 && Math.abs(t.y - top.y) < 2);
    g.tiles.forEach(t => { t.gone = t !== top && t !== under; });
    under.face = top.face;
    const gone = g.tiles.map((t, i) => (t.gone ? i : -1)).filter(i => i >= 0);
    g.history = [[gone[0], gone[1]]];
    // Applied on the next load, after the page's own save-on-exit has run.
    sessionStorage.setItem('inject', JSON.stringify(g));
  });
  await p.addInitScript(() => {
    const g = sessionStorage.getItem('inject');
    if (g) { localStorage.setItem('mahjong-solitaire.game', g); sessionStorage.removeItem('inject'); }
  });
  await p.reload();
  await p.waitForSelector('#stuck:not([hidden])');
  await press('#stuck-shuffle');
  check((await p.textContent('#stuck-text')).includes('Undo'), `${name}: impossible shuffle says to undo`);
  await press('#stuck-undo');

  await press('#mute-btn');
  await p.reload();
  check(await p.getAttribute('#mute-btn', 'aria-pressed') === 'true', `${name}: mute survives reload`);

  if (name === 'phone') {
    await p.evaluate(() => navigator.serviceWorker.ready);
    await p.waitForTimeout(1500);
    await ctx.setOffline(true);
    await p.reload();
    check(await p.isVisible('#board'), `${name}: works offline`);
    await ctx.setOffline(false);
  }
  check(errors.length === 0, `${name}: no console errors ${errors.join(' | ')}`);
  await ctx.close();
}
await b.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
