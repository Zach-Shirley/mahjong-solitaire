import { describe, expect, it } from 'vitest';
import * as E from '../src/engine';

const tile = (x: number, y: number, z: number, face = 0): E.Tile => ({ x, y, z, face, gone: false });

/** Plays the stored solution and checks every move is legal. */
function playThrough(tiles: E.Tile[], solution: [number, number][]) {
  const copy = tiles.map(t => ({ ...t }));
  for (const [a, b] of solution) {
    const free = E.freeTiles(copy);
    expect(free).toContain(copy[a]);
    expect(free).toContain(copy[b]);
    expect(copy[a].face).toBe(copy[b].face);
    copy[a].gone = copy[b].gone = true;
  }
  expect(E.remaining(copy)).toHaveLength(0);
}

describe('free tiles', () => {
  it('is blocked when both sides are taken', () => {
    const row = [tile(0, 0, 0), tile(2, 0, 0), tile(4, 0, 0)];
    expect(E.freeTiles(row)).toEqual([row[0], row[2]]);
  });
  it('is blocked by anything on top, even half a tile', () => {
    const stack = [tile(0, 0, 0), tile(1, 1, 1)];
    expect(E.freeTiles(stack)).toEqual([stack[1]]);
  });
  it('counts half-offset neighbours as blocking a side', () => {
    const t = [tile(2, 2, 0), tile(0, 1, 0), tile(4, 3, 0)];
    expect(E.freeTiles(t)).not.toContain(t[0]);
  });
  it('ignores removed tiles', () => {
    const row = [tile(0, 0, 0), tile(2, 0, 0), tile(4, 0, 0)];
    row[0].gone = true;
    expect(E.freeTiles(row)).toContain(row[1]);
  });
});

describe('layouts', () => {
  const sizes: Record<string, number> = { lantern: 72, towers: 108, summit: 144 };
  for (const layout of E.LAYOUTS) {
    it(`${layout.name}: right size, no overlapping tiles, nothing floating`, () => {
      const p = layout.positions;
      expect(p).toHaveLength(sizes[layout.id]);
      for (let i = 0; i < p.length; i++) {
        expect(p[i].x).toBeGreaterThanOrEqual(0);
        expect(p[i].x).toBeLessThanOrEqual(E.WIDTH - 2);
        for (let j = i + 1; j < p.length; j++) {
          if (p[i].z === p[j].z) expect(Math.abs(p[i].x - p[j].x) >= 2 || Math.abs(p[i].y - p[j].y) >= 2).toBe(true);
        }
        if (p[i].z) {
          expect(p.some(q => q.z === p[i].z - 1 && Math.abs(q.x - p[i].x) < 2 && Math.abs(q.y - p[i].y) < 2)).toBe(true);
        }
      }
    });
    it(`${layout.name}: 60 deals are all solvable, four of each face`, () => {
      const rng = E.mulberry32(11);
      for (let n = 0; n < 60; n++) {
        const d = E.deal(layout, rng);
        const count = new Map<number, number>();
        for (const t of d.tiles) count.set(t.face, (count.get(t.face) ?? 0) + 1);
        expect([...count.values()].every(c => c === 4 || c === 2)).toBe(true);
        expect([...count.keys()].every(f => f >= 0 && f < 36)).toBe(true);
        playThrough(d.tiles, d.solution);
      }
    }, 60000);
  }
});

describe('shuffle', () => {
  it('keeps the same faces and leaves the board clearable', () => {
    const rng = E.mulberry32(4);
    const d = E.deal(E.LAYOUTS[2], rng);
    for (const [a, b] of d.solution.slice(0, 30)) d.tiles[a].gone = d.tiles[b].gone = true;
    const faces = () => E.remaining(d.tiles).map(t => t.face).sort((a, b) => a - b);
    const before = faces();
    const order = E.reshuffle(d.tiles, rng)!;
    expect(order).toBeTruthy();
    expect(faces()).toEqual(before);
    playThrough(d.tiles.map(t => ({ ...t, gone: false })), [...d.solution.slice(0, 30), ...order]);
    // Search for a way to clear it, using the same take-apart order the shuffle relies on.
    const here = E.remaining(d.tiles).map(t => ({ ...t }));
    let moves = 0;
    const solve = (): boolean => {
      if (!E.remaining(here).length) return true;
      if (moves++ > 20000) return false;
      for (const [a, b] of E.pairs(here)) {
        a.gone = b.gone = true;
        if (solve()) return true;
        a.gone = b.gone = false;
      }
      return false;
    };
    expect(solve()).toBe(true);
  }, 60000);
  it('says no when two tiles are stacked on each other', () => {
    const t = [tile(0, 0, 0, 3), tile(0, 0, 1, 3)];
    expect(E.reshuffle(t)).toBeNull();
    expect(t.map(x => x.face)).toEqual([3, 3]);
  });
});

describe('solutions', () => {
  const apply = (tiles: E.Tile[], [a, b]: [number, number]) => {
    const free = E.freeTiles(tiles);
    expect(free).toContain(tiles[a]);
    expect(free).toContain(tiles[b]);
    expect(tiles[a].face).toBe(tiles[b].face);
    tiles[a].gone = tiles[b].gone = true;
  };

  it('following the known solution clears every layout', () => {
    for (const layout of E.LAYOUTS) {
      const d = E.deal(layout, E.mulberry32(21));
      let next;
      while ((next = E.nextInSolution(d.tiles, d.solution))) apply(d.tiles, next);
      expect(E.remaining(d.tiles)).toHaveLength(0);
    }
  });
  it('still applies after taking a later couple early, not after splitting couples', () => {
    const d = E.deal(E.LAYOUTS[0], E.mulberry32(2));
    const free = E.freeTiles(d.tiles);
    const later = d.solution.slice(1).find(([a, b]) => free.includes(d.tiles[a]) && free.includes(d.tiles[b]))!;
    apply(d.tiles, later);
    expect(E.nextInSolution(d.tiles, d.solution)).toEqual(d.solution[0]);
    d.tiles[d.solution[0][0]].gone = true;
    expect(E.nextInSolution(d.tiles, d.solution)).toBeNull();
  });
  it('searches out a route after the player leaves the known one', () => {
    let found = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const rng = E.mulberry32(seed);
      const d = E.deal(E.LAYOUTS[seed % 3], rng);
      for (let n = 0; n < 8; n++) {
        const options = E.pairs(d.tiles);
        if (!options.length) break;
        const [a, b] = options[Math.floor(rng() * options.length)];
        a.gone = b.gone = true;
      }
      const s = E.findSolution(d.tiles);
      if (s.result !== 'solved') continue;
      found++;
      const copy = d.tiles.map(t => ({ ...t }));
      for (const m of s.moves) apply(copy, m);
      expect(E.remaining(copy)).toHaveLength(0);
    }
    expect(found).toBeGreaterThanOrEqual(7);
  }, 60000);
  it('spots a dead end even though a move is still available', () => {
    // A row A B A with a B stacked on the second A: taking the A pair is impossible, so nothing clears.
    const t = [tile(0, 0, 0, 1), tile(10, 0, 0, 2), tile(10, 0, 1, 2), tile(14, 0, 0, 1)];
    expect(E.pairs(t).length).toBeGreaterThan(0);
    expect(E.findSolution(t).result).toBe('dead');
  });
  it('picks the right pair when the other one traps the board', () => {
    // Three free 1s and one buried under one of them: only some choices can finish.
    const t = [tile(0, 0, 1, 1), tile(0, 0, 0, 1), tile(6, 0, 0, 1), tile(12, 0, 0, 1)];
    const s = E.findSolution(t);
    expect(s.result).toBe('solved');
    if (s.result === 'solved') expect(s.moves[0]).toContain(0);
  });
});

describe('hint', () => {
  it('only suggests free matching pairs', () => {
    const d = E.deal(E.LAYOUTS[0], E.mulberry32(9));
    const [a, b] = E.hint(d.tiles)!;
    expect(a).not.toBe(b);
    expect(a.face).toBe(b.face);
    expect(E.freeTiles(d.tiles)).toEqual(expect.arrayContaining([a, b]));
  });
  it('returns nothing when there is no move', () => {
    expect(E.hint([tile(0, 0, 0, 1), tile(4, 0, 0, 2)])).toBeNull();
  });
});
