import './style.css';
import * as E from './engine';
import { FACES } from './faces';
import { isMuted, setMuted, sounds } from './audio';

interface Game {
  layout: string;
  tiles: E.Tile[];
  /** The faces as first dealt, for restarting. */
  start: number[];
  /** A known way to clear the board, as couples of tile indexes. */
  solution?: [number, number][];
  startSolution?: [number, number][];
  history: [number, number][];
  elapsed: number;
  hints: number;
  shuffles: number;
  done: boolean;
}
interface Stats { won: Record<string, number>; best: Record<string, number>; last?: string }

const GAME_KEY = 'mahjong-solitaire.game';
const STATS_KEY = 'mahjong-solitaire.stats';
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

function load<T>(key: string): T | null {
  try { return JSON.parse(localStorage.getItem(key) || 'null') as T | null; } catch { return null; }
}
function store(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
}

const stats: Stats = { won: {}, best: {}, ...load<Stats>(STATS_KEY) };
let game: Game | null = null;
let selected = -1;
let paused = false;
let hinted: number[] = [];

const layoutOf = (id: string) => E.LAYOUTS.find(l => l.id === id) ?? E.LAYOUTS[0];
const time = (s: number) => {
  const m = Math.floor(s / 60), h = Math.floor(m / 60);
  return h ? `${h}:${String(m % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${m}:${String(s % 60).padStart(2, '0')}`;
};
const say = (text: string) => { $('tip').textContent = text; };
const persist = () => { if (game) store(GAME_KEY, game); };

// ---------- board ----------
const stage = $('stage');
const board = $('board');
let els: HTMLButtonElement[] = [];

function build() {
  const g = game!;
  els = g.tiles.map((_, i) => {
    const b = document.createElement('button');
    b.className = 'tile';
    b.dataset.i = String(i);
    b.addEventListener('click', () => tap(i));
    return b;
  });
  board.replaceChildren(...els);
  size();
  render();
}

/** Fits the layout into the space available. */
function size() {
  const g = game;
  if (!g) return;
  const maxY = Math.max(...g.tiles.map(t => t.y)) + 2;
  const maxZ = Math.max(...g.tiles.map(t => t.z));
  const cols = E.WIDTH / 2, rows = maxY / 2;
  const W = stage.clientWidth, H = stage.clientHeight;
  const DEPTH = 0.12, RATIO = 1.3;
  const extra = (maxZ + 1) * DEPTH;
  let w = Math.min(W / (cols + extra), 76);
  const h = Math.min(w * RATIO, H / (rows + extra / RATIO));
  // When height is short, narrow the tile to keep it upright, but not below a comfortable tap size.
  if (h < w * 1.25) w = Math.max(h / 1.25, Math.min(36, h));
  const d = w * DEPTH;
  board.style.width = `${w * cols + d * (maxZ + 1)}px`;
  board.style.height = `${h * rows + d * (maxZ + 1)}px`;
  board.style.setProperty('--d', `${d}px`);
  board.style.setProperty('--r', `${w * 0.15}px`);
  g.tiles.forEach((t, i) => {
    const s = els[i].style;
    s.left = `${(t.x / 2) * w + (maxZ - t.z) * d}px`;
    s.top = `${(t.y / 2) * h + (maxZ - t.z) * d}px`;
    s.width = `${w}px`;
    s.height = `${h}px`;
    s.zIndex = String(t.z * 1000 + t.y * 20 + t.x);
    s.setProperty('--z', String(t.z));
  });
}
new ResizeObserver(size).observe(stage);

function render() {
  const g = game;
  if (!g) return;
  const free = new Set(E.freeTiles(g.tiles));
  g.tiles.forEach((t, i) => {
    const el = els[i];
    const face = FACES[t.face];
    if (el.dataset.face !== String(t.face)) {
      el.dataset.face = String(t.face);
      el.style.color = face.color;
      el.innerHTML = `<svg viewBox="0 0 100 100" fill="currentColor" aria-hidden="true">${face.art}</svg>`;
    }
    el.classList.toggle('gone', t.gone);
    el.classList.toggle('blocked', !free.has(t));
    el.classList.toggle('sel', i === selected);
    el.classList.toggle('hint', hinted.includes(i));
    el.tabIndex = t.gone || !free.has(t) ? -1 : 0;
    el.setAttribute('aria-label', `${face.name}${free.has(t) ? '' : ', blocked'}`);
    el.setAttribute('aria-hidden', String(t.gone));
  });
  $('name').textContent = layoutOf(g.layout).name;
  $('clock').textContent = time(g.elapsed);
  $('left').textContent = String(E.remaining(g.tiles).length);
  ($('undo-btn') as HTMLButtonElement).disabled = !g.history.length || g.done;
}

function tap(i: number) {
  const g = game;
  if (!g || g.done || paused) return;
  const t = g.tiles[i];
  if (t.gone) return;
  const here = E.remaining(g.tiles);
  if (!E.isFree(t, here)) {
    els[i].classList.remove('shake');
    void els[i].offsetWidth;
    els[i].classList.add('shake');
    sounds.wrong();
    say(here.some(o => o.z > t.z && Math.abs(o.x - t.x) < 2 && Math.abs(o.y - t.y) < 2)
      ? 'Blocked: another tile is lying on it.'
      : 'Blocked: it needs an open left or right side.');
    return;
  }
  hinted = [];
  if (selected === i) { selected = -1; say(''); render(); return; }
  const first = selected >= 0 ? g.tiles[selected] : null;
  if (!first || first.face !== t.face) {
    selected = i;
    sounds.note();
    const mates = E.freeTiles(g.tiles).filter(o => o !== t && o.face === t.face).length;
    say(mates ? '' : `No other free ${FACES[t.face].name} yet.`);
    render();
    return;
  }
  first.gone = t.gone = true;
  g.history.push([selected, i]);
  selected = -1;
  say('');
  sounds.unit();
  persist();
  render();
  after();
}

/** Checks for a win or a dead end. */
function after() {
  const g = game!;
  if (!E.remaining(g.tiles).length) win();
  else if (!E.pairs(g.tiles).length) {
    $('stuck-text').textContent = `${E.remaining(g.tiles).length} tiles left and no free pair. Shuffle them or take a move back.`;
    setTimeout(() => { if (game === g && !E.pairs(g.tiles).length) $('stuck').hidden = false; }, 500);
  }
}

function undo() {
  const g = game;
  if (!g || g.done || paused) return;
  const last = g.history.pop();
  if (!last) return;
  for (const i of last) g.tiles[i].gone = false;
  selected = -1;
  hinted = [];
  say('');
  persist();
  render();
}

function showHint() {
  const g = game;
  if (!g || g.done || paused) return;
  if (!E.pairs(g.tiles).length) { after(); return; }
  g.hints++;
  selected = -1;
  // Only suggest a pair that is on a known way to clear the board.
  let pair = g.solution ? E.nextInSolution(g.tiles, g.solution) : null;
  let checked = true;
  if (!pair) {
    const search = E.findSolution(g.tiles);
    if (search.result === 'solved') {
      // The pairs already removed plus the ones found make a new full solution.
      g.solution = [...g.history, ...search.moves];
      pair = search.moves[0];
    } else if (search.result === 'dead') {
      hinted = [];
      say('The board cannot be cleared from here. Undo a few pairs, or shuffle.');
      persist();
      render();
      return;
    } else {
      checked = false;
      pair = E.hint(g.tiles)!.map(t => g.tiles.indexOf(t)) as [number, number];
    }
  }
  hinted = [...pair];
  const name = FACES[g.tiles[pair[0]].face].name;
  say(checked ? `Take these two ${name} tiles. The board can still be cleared after.`
    : `These two ${name} tiles are free, but it is too early to tell whether the board can still be cleared.`);
  persist();
  render();
}

function shuffleTiles(): boolean {
  const g = game;
  if (!g || g.done) return false;
  const order = E.reshuffle(g.tiles);
  if (!order) {
    const text = 'The tiles left are stacked so that no shuffle can clear them. Undo a few pairs first.';
    $('stuck-text').textContent = text;
    say(text);
    return false;
  }
  g.shuffles++;
  g.solution = [...g.history, ...order];
  selected = -1;
  hinted = [];
  say('Shuffled. This arrangement can be cleared.');
  sounds.win();
  persist();
  render();
  board.classList.remove('deal');
  void board.offsetWidth;
  board.classList.add('deal');
  return true;
}

function win() {
  const g = game!;
  g.done = true;
  const clean = !g.hints && !g.shuffles;
  const best = stats.best[g.layout];
  const record = clean && (best === undefined || g.elapsed < best);
  if (record) stats.best[g.layout] = g.elapsed;
  stats.won[g.layout] = (stats.won[g.layout] ?? 0) + 1;
  store(STATS_KEY, stats);
  persist();
  sounds.win();
  const parts = [`${layoutOf(g.layout).name} in ${time(g.elapsed)}.`];
  if (!clean) parts.push([g.hints && `${g.hints} hint${g.hints > 1 ? 's' : ''}`, g.shuffles && `${g.shuffles} shuffle${g.shuffles > 1 ? 's' : ''}`].filter(Boolean).join(' and ') + ' used.');
  else if (record && best !== undefined) parts.push('New best time.');
  else if (best !== undefined) parts.push(`Best: ${time(best)}.`);
  $('won-text').textContent = parts.join(' ');
  setTimeout(() => { if (game === g) $('won').hidden = false; }, 600);
}

// ---------- screens ----------
function closeOverlays() { for (const id of ['menu', 'paused', 'stuck', 'won']) $(id).hidden = true; }

function fresh(id: string): Game {
  const d = E.deal(layoutOf(id));
  return {
    layout: id, tiles: d.tiles, start: d.tiles.map(t => t.face), solution: d.solution, startSolution: d.solution,
    history: [], elapsed: 0, hints: 0, shuffles: 0, done: false,
  };
}

function begin(id: string) {
  game = fresh(id);
  stats.last = id;
  store(STATS_KEY, stats);
  selected = -1;
  hinted = [];
  paused = false;
  closeOverlays();
  say(Object.keys(stats.won).length ? '' : 'Tap two matching bright tiles. Dim tiles are still blocked.');
  persist();
  build();
  board.classList.remove('deal');
  void board.offsetWidth;
  board.classList.add('deal');
}

/** A little picture of the layout for the menu. */
function preview(layout: E.Layout) {
  const h = Math.max(...layout.positions.map(p => p.y)) + 2;
  const rects = layout.positions.slice().sort((a, b) => a.z - b.z || a.y - b.y)
    .map(p => `<rect x="${p.x - p.z * 0.35}" y="${p.y * 1.25 - p.z * 0.35}" width="1.85" height="2.35" rx=".35" fill="hsl(44 45% ${46 + p.z * 15}%)"/>`);
  return `<svg class="preview" viewBox="-1.5 -1.5 ${E.WIDTH + 2.5} ${h * 1.25 + 2.5}" aria-hidden="true">${rects.join('')}</svg>`;
}

function showMenu() {
  closeOverlays();
  const g = game;
  const running = !!g && !g.done;
  paused = true;
  const resumeBtn = $('resume-btn');
  resumeBtn.hidden = !running;
  if (running) resumeBtn.textContent = `Continue ${layoutOf(g!.layout).name} · ${E.remaining(g!.tiles).length} tiles left`;
  $('layouts').replaceChildren(...E.LAYOUTS.map(l => {
    const b = document.createElement('button');
    b.className = 'btn layout';
    b.dataset.layout = l.id;
    const best = stats.best[l.id];
    b.innerHTML = `${preview(l)}<b>${l.name}</b><small>${l.positions.length} tiles</small><em>${best === undefined ? l.blurb : `Best ${time(best)}`}</em>`;
    b.addEventListener('click', () => begin(l.id));
    return b;
  }));
  $('menu').hidden = false;
}

function resume() {
  paused = false;
  closeOverlays();
  render();
  if (game && !game.done && !E.pairs(game.tiles).length) after();
}

function pause() {
  if (!game || game.done || paused) return;
  paused = true;
  persist();
  $('stuck').hidden = true;
  $('paused').hidden = false;
}

$('menu-btn').addEventListener('click', showMenu);
$('resume-btn').addEventListener('click', resume);
$('pause-btn').addEventListener('click', pause);
$('unpause-btn').addEventListener('click', resume);
$('newgame-btn').addEventListener('click', showMenu);
$('restart-btn').addEventListener('click', () => {
  const g = game!;
  g.tiles.forEach((t, i) => { t.gone = false; t.face = g.start[i]; });
  g.history = [];
  g.solution = g.startSolution;
  g.elapsed = 0;
  g.hints = 0;
  g.shuffles = 0;
  selected = -1;
  hinted = [];
  say('');
  persist();
  resume();
});
$('undo-btn').addEventListener('click', undo);
$('hint-btn').addEventListener('click', showHint);
$('shuffle-btn').addEventListener('click', () => { if (!paused) shuffleTiles(); });
$('stuck-shuffle').addEventListener('click', () => { if (shuffleTiles()) $('stuck').hidden = true; });
$('stuck-undo').addEventListener('click', () => { $('stuck').hidden = true; undo(); });
$('stuck-new').addEventListener('click', showMenu);
$('again-btn').addEventListener('click', () => begin(game!.layout));
$('change-btn').addEventListener('click', showMenu);

const muteButton = $('mute-btn');
const showMute = () => {
  muteButton.setAttribute('aria-pressed', String(isMuted()));
  muteButton.setAttribute('aria-label', isMuted() ? 'Unmute' : 'Mute');
};
muteButton.addEventListener('click', () => { setMuted(!isMuted()); showMute(); });
showMute();

document.addEventListener('keydown', e => {
  if (e.altKey || e.metaKey) return;
  const k = e.key.toLowerCase();
  if (k === 'm') { muteButton.click(); return; }
  if (!$('menu').hidden || !$('won').hidden || !$('stuck').hidden) return;
  if (k === 'p' || k === 'escape') { if (paused) resume(); else pause(); return; }
  if (paused) return;
  if (k === 'u' || (e.ctrlKey && k === 'z')) { e.preventDefault(); undo(); }
  else if (e.ctrlKey) return;
  else if (k === 'h') showHint();
  else if (k === 's') shuffleTiles();
});

setInterval(() => {
  if (!game || game.done || paused || document.hidden) return;
  game.elapsed++;
  $('clock').textContent = time(game.elapsed);
  if (game.elapsed % 5 === 0) persist();
}, 1000);
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); persist(); } });
window.addEventListener('pagehide', persist);

// ---------- start ----------
const saved = load<Game>(GAME_KEY);
if (saved && !saved.done && saved.tiles?.length && saved.start?.length === saved.tiles.length) {
  game = saved;
  build();
  after();
} else {
  // A board behind the menu, so the screen is never empty.
  game = { ...fresh(stats.last ?? 'lantern'), done: true };
  build();
  showMenu();
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { void navigator.serviceWorker.register('./sw.js').catch(() => {}); });
}
