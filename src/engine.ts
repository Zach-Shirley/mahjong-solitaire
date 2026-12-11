// Pure Mahjong Solitaire rules. Positions are in half-tile units, so a tile covers 2 x 2.

export interface Pos { x: number; y: number; z: number }
export interface Tile extends Pos { face: number; gone: boolean }
export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const WIDTH = 16; // every layout is 8 tiles wide, so it reads well on a phone

/** Centred rows of the given widths (in tiles), starting at height `top`. */
function rows(z: number, top: number, widths: number[]): Pos[] {
  return widths.flatMap((w, r) =>
    Array.from({ length: w }, (_, i) => ({ x: (WIDTH - w * 2) / 2 + i * 2, y: top + r * 2, z })));
}
function block(z: number, x: number, y: number, w: number, h: number): Pos[] {
  const out: Pos[] = [];
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) out.push({ x: x + c * 2, y: y + r * 2, z });
  return out;
}
const full = (n: number, w: number) => new Array<number>(n).fill(w);

export interface Layout { id: string; name: string; blurb: string; positions: Pos[] }

export const LAYOUTS: Layout[] = [
  {
    id: 'lantern', name: 'Lantern', blurb: 'Short and gentle',
    positions: [...rows(0, 0, [4, 6, 8, 8, 8, 6, 4]), ...rows(1, 2, full(5, 4)), ...rows(2, 3, full(4, 2))],
  },
  {
    id: 'towers', name: 'Twin Towers', blurb: 'Two stacks to dig through',
    positions: [
      ...rows(0, 0, full(8, 8)),
      ...block(1, 0, 2, 3, 6), ...block(1, 10, 2, 3, 6),
      ...block(2, 2, 4, 1, 4), ...block(2, 12, 4, 1, 4),
    ],
  },
  {
    id: 'summit', name: 'Summit', blurb: 'The full set, four layers',
    positions: [
      ...rows(0, 0, [6, ...full(9, 8), 6]),
      ...rows(1, 4, full(7, 6)),
      ...rows(2, 8, full(3, 4)),
      ...rows(3, 8, full(3, 2)),
    ],
  },
];

const overlap = (a: Pos, b: Pos) => Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2;

/** Free means nothing lies on top, and the left or the right side is open. */
export function isFree(t: Pos, present: Pos[]): boolean {
  let left = false, right = false;
  for (const o of present) {
    if (o === t) continue;
    if (o.z > t.z && overlap(o, t)) return false;
    if (o.z === t.z && Math.abs(o.y - t.y) < 2) {
      if (o.x === t.x - 2) left = true;
      if (o.x === t.x + 2) right = true;
    }
  }
  return !(left && right);
}

export const remaining = (tiles: Tile[]) => tiles.filter(t => !t.gone);
export function freeTiles(tiles: Tile[]): Tile[] {
  const here = remaining(tiles);
  return here.filter(t => isFree(t, here));
}

export function pairs(tiles: Tile[]): [Tile, Tile][] {
  const free = freeTiles(tiles);
  const out: [Tile, Tile][] = [];
  for (let i = 0; i < free.length; i++) {
    for (let j = i + 1; j < free.length; j++) {
      if (free[i].face === free[j].face) out.push([free[i], free[j]]);
    }
  }
  return out;
}

function shuffle<T>(a: T[], rng: Rng): T[] {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/**
 * Takes the layout apart two free tiles at a time and gives each couple the same face.
 * Playing the couples in that order clears the board, so the deal is always solvable.
 * Returns the couples (as indexes into `positions`) in solution order, or null if
 * these positions cannot be taken apart.
 */
export function peel(positions: Pos[], rng: Rng, tries = 400): [number, number][] | null {
  for (let n = 0; n < tries; n++) {
    let here = positions.slice();
    const order: [number, number][] = [];
    while (here.length) {
      const free = here.filter(p => isFree(p, here));
      if (free.length < 2) break;
      // Taking tiles from the upper layers first avoids leaving a tall stack at the end.
      const weight = free.map(p => 1 + p.z * 2);
      const pick = () => {
        let r = rng() * weight.reduce((a, b) => a + b, 0);
        let i = 0;
        while ((r -= weight[i]) > 0) i++;
        weight[i] = 0;
        return free[i];
      };
      const a = pick(), b = pick();
      order.push([positions.indexOf(a), positions.indexOf(b)]);
      here = here.filter(p => p !== a && p !== b);
    }
    if (!here.length) return order;
  }
  return null;
}

export interface Deal { tiles: Tile[]; solution: [number, number][] }

export function deal(layout: Layout, rng: Rng = Math.random): Deal {
  const solution = peel(layout.positions, rng, 2000)!;
  // Each face appears on four tiles (two couples).
  const kinds = shuffle(Array.from({ length: 36 }, (_, i) => i), rng).slice(0, Math.ceil(solution.length / 2));
  const faces = shuffle(Array.from({ length: solution.length }, (_, i) => kinds[Math.floor(i / 2)]), rng);
  const tiles = layout.positions.map(p => ({ ...p, face: -1, gone: false }));
  solution.forEach(([a, b], i) => { tiles[a].face = faces[i]; tiles[b].face = faces[i]; });
  return { tiles, solution };
}

/**
 * Rearranges the faces still on the board so that it can be cleared again.
 * Returns the couples (indexes into `tiles`) in an order that clears it, or null (changing
 * nothing) when the remaining shape cannot be cleared at all, for example two tiles stacked
 * directly on each other.
 */
export function reshuffle(tiles: Tile[], rng: Rng = Math.random): [number, number][] | null {
  const here = remaining(tiles);
  const order = peel(here, rng);
  if (!order) return null;
  const count = new Map<number, number>();
  for (const t of here) count.set(t.face, (count.get(t.face) ?? 0) + 1);
  const faces: number[] = [];
  for (const [face, n] of count) for (let i = 0; i < n / 2; i++) faces.push(face);
  shuffle(faces, rng);
  order.forEach(([a, b], i) => { here[a].face = faces[i]; here[b].face = faces[i]; });
  return order.map(([a, b]) => [tiles.indexOf(here[a]), tiles.indexOf(here[b])]);
}

/**
 * The next couple of a known solution, if that solution still applies. It applies as long as
 * every couple in it has been removed whole or not at all: taking tiles away never blocks
 * another, so the couples left can still be removed in the same order.
 */
export function nextInSolution(tiles: Tile[], solution: [number, number][]): [number, number] | null {
  let next: [number, number] | null = null;
  let covered = 0;
  for (const [a, b] of solution) {
    const s = tiles[a], t = tiles[b];
    if (s.gone !== t.gone) return null;
    if (s.gone) continue;
    if (s.face !== t.face) return null;
    covered += 2;
    next ??= [a, b];
  }
  return covered === remaining(tiles).length ? next : null;
}

export type Search =
  | { result: 'solved'; moves: [number, number][] }
  /** Searched everything: the board cannot be cleared from here. */
  | { result: 'dead' }
  /** Ran out of effort before finding out. */
  | { result: 'unknown' };

/** Looks for a way to clear the board from this position. */
export function findSolution(tiles: Tile[], budget = 30000, rng: Rng = mulberry32(1)): Search {
  const all = tiles.map((t, i) => ({ t, i })).filter(x => !x.t.gone).map(x => x.i);
  const near = (i: number, test: (o: Tile, t: Tile) => boolean) =>
    all.filter(j => j !== i && test(tiles[j], tiles[i]));
  const above: number[][] = [], left: number[][] = [], right: number[][] = [];
  for (const i of all) {
    above[i] = near(i, (o, t) => o.z > t.z && overlap(o, t));
    left[i] = near(i, (o, t) => o.z === t.z && o.x === t.x - 2 && Math.abs(o.y - t.y) < 2);
    right[i] = near(i, (o, t) => o.z === t.z && o.x === t.x + 2 && Math.abs(o.y - t.y) < 2);
  }
  const here: boolean[] = tiles.map(t => !t.gone);
  const clear = (list: number[]) => { for (const j of list) if (here[j]) return false; return true; };
  const isOpen = (i: number) => clear(above[i]) && (clear(left[i]) || clear(right[i]));

  // Two last tiles of a kind with one lying on the other can never be removed together.
  const stuckForGood = () => {
    const kinds = new Map<number, number[]>();
    for (const i of all) if (here[i]) kinds.set(tiles[i].face, [...(kinds.get(tiles[i].face) ?? []), i]);
    return [...kinds.values()].some(k => k.length === 2 && (above[k[0]].includes(k[1]) || above[k[1]].includes(k[0])));
  };
  if (stuckForGood()) return { result: 'dead' };

  const failed = new Set<string>();
  const moves: [number, number][] = [];
  let nodes = 0, left_ = all.length, cut = false, limit = 0;

  const take = (a: number, b: number) => { here[a] = here[b] = false; left_ -= 2; moves.push([a, b]); };
  const back = () => { const [a, b] = moves.pop()!; here[a] = here[b] = true; left_ += 2; };

  const go = (): boolean => {
    if (!left_) return true;
    if (++nodes > limit) { cut = true; return false; }
    const key = all.map(i => (here[i] ? '1' : '0')).join('');
    if (failed.has(key)) return false;
    const total = new Map<number, number>();
    const open = new Map<number, number[]>();
    for (const i of all) {
      if (!here[i]) continue;
      const f = tiles[i].face;
      total.set(f, (total.get(f) ?? 0) + 1);
      if (isOpen(i)) open.set(f, [...(open.get(f) ?? []), i]);
    }
    // When every tile left of a kind is free, taking them can only help, so just do it.
    for (const [f, list] of open) {
      if (list.length >= 2 && list.length === total.get(f)) {
        take(list[0], list[1]);
        if (go()) return true;
        back();
        if (!cut) failed.add(key);
        return false;
      }
    }
    const options: { a: number; b: number; s: number }[] = [];
    for (const list of open.values()) {
      for (let x = 0; x < list.length; x++) {
        for (let y = x + 1; y < list.length; y++) {
          const a = list[x], b = list[y];
          // Prefer high tiles and tiles in long rows, with some luck so retries differ.
          const weight = (i: number) => tiles[i].z * 4 + (left[i].some(j => here[j]) || right[i].some(j => here[j]) ? 2 : 0);
          options.push({ a, b, s: weight(a) + weight(b) + rng() * 5 });
        }
      }
    }
    options.sort((p, q) => q.s - p.s);
    for (const o of options) {
      take(o.a, o.b);
      if (go()) return true;
      back();
      if (nodes > limit) return false;
    }
    if (!cut) failed.add(key);
    return false;
  };

  // Several shorter tries in different orders find a route far more often than one long one.
  for (let attempt = 0; attempt < 6; attempt++) {
    limit = nodes + budget / 6;
    cut = false;
    if (go()) return { result: 'solved', moves: moves.slice() };
    if (!cut) return { result: 'dead' };
  }
  return { result: 'unknown' };
}

/** A good pair to suggest: all four copies free if possible, otherwise the one that opens the most tiles. */
export function hint(tiles: Tile[]): [Tile, Tile] | null {
  const options = pairs(tiles);
  if (!options.length) return null;
  const free = freeTiles(tiles);
  const here = remaining(tiles);
  const score = ([a, b]: [Tile, Tile]) => {
    if (free.filter(t => t.face === a.face).length === 4) return 1000;
    const rest = here.filter(t => t !== a && t !== b);
    return rest.filter(t => isFree(t, rest)).length * 10 + a.z + b.z;
  };
  return options.map(p => ({ p, s: score(p) })).sort((x, y) => y.s - x.s)[0].p;
}
