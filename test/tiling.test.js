import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FORMS, pentagon, pentagonIn, segment, tiles } from '../src/tiling.js';

const EPS = 1e-9;
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < EPS, `${msg ?? ''} ${a} != ${b}`);
const area = (p) => p.reduce((s, [x, y], k) => {
  const [u, v] = p[(k + 1) % p.length];
  return s + (x * v - u * y) / 2;
}, 0);
const sides = (p) => p.map(([x, y], k) => Math.hypot(p[(k + 1) % 5][0] - x, p[(k + 1) % 5][1] - y));
const angles = (p) => p.map(([x, y], k) => {
  const [px, py] = p[(k + 4) % 5];
  const [nx, ny] = p[(k + 1) % 5];
  const t = Math.atan2(py - y, px - x) - Math.atan2(ny - y, nx - x);
  return ((t * 180) / Math.PI + 360) % 360;
});
const SAMPLE = [0.05, FORMS.snubDual, FORMS.equilateral, FORMS.paving, 0.45];

test('every tile is counter-clockwise and has area 1/2, for any a', () => {
  // Two grid edges per unit cell, so tiles of equal area must each cover 1/2.
  for (const a of [0, ...SAMPLE, 0.5]) for (const t of tiles(4, 4, a)) near(area(t.points), 0.5, `a=${a}`);
});

test('tiles cover the plane once: no gaps, no overlaps', () => {
  const inside = ([x, y], p) => p.every(([ax, ay], k) => {
    const [bx, by] = p[(k + 1) % 5];
    return (bx - ax) * (y - ay) - (by - ay) * (x - ax) > 0;
  });
  for (const a of SAMPLE) {
    const all = [...tiles(8, 8, a)].map((t) => t.points);
    for (let n = 1; n <= 400; n++) {
      // Low-discrepancy points, off the grid lines and away from the border.
      const p = [2 + 4 * ((n * 0.754877666) % 1), 2 + 4 * ((n * 0.569840291) % 1)];
      assert.equal(all.filter((t) => inside(p, t)).length, 1, `a=${a} at ${p}`);
    }
  }
});

test('the equilateral form has five equal sides, and no other sampled form does', () => {
  const spread = (a) => Math.max(...sides(pentagon(0, 0, 0, a))) - Math.min(...sides(pentagon(0, 0, 0, a)));
  assert.ok(spread(FORMS.equilateral) < EPS);
  for (const a of SAMPLE.filter((v) => v !== FORMS.equilateral)) assert.ok(spread(a) > 1e-3);
});

test('the snub-square dual has angles 120, 120, 120, 90, 90', () => {
  const got = angles(pentagon(0, 0, 0, FORMS.snubDual)).sort((x, y) => x - y);
  [90, 90, 120, 120, 120].forEach((want, k) => near(got[k], want));
});

test('it also has the shortest perimeter in the family', () => {
  const perimeter = (a) => sides(pentagon(0, 0, 0, a)).reduce((s, v) => s + v, 0);
  const best = perimeter(FORMS.snubDual);
  for (let a = 0; a <= 0.5; a += 0.01) assert.ok(perimeter(a) >= best - EPS, `a=${a}`);
});

test('in the paving form an edge, extended, runs along edges again and again', () => {
  // From corner (0,0) towards the left end of cell (0,0): direction (1/6, 1/2), so (1, 3).
  const [end] = segment(0, 0, FORMS.paving);
  near(end[0] * 3, end[1]);
  for (let n = 1; n < 5; n++) {
    const [next] = segment(n, 3 * n, FORMS.paving); // the same corner, n steps along that line
    near(next[0] * 3, next[1]);
  }
});

test('corners stay right-angled crossings whatever a is', () => {
  for (const a of SAMPLE) {
    const [l] = segment(0, 0, a);
    const [, t] = segment(0, -1, a);
    near(l[0] * t[0] + l[1] * t[1], 0);
  }
});

test('a varying field still produces tiles that meet exactly', () => {
  const field = (x, y) => 0.25 + 0.2 * Math.sin(x * 1.3) * Math.cos(y * 0.7);
  const count = new Map();
  const key = ([x, y]) => `${x.toFixed(9)},${y.toFixed(9)}`;
  for (const { points } of tiles(6, 6, field)) {
    points.forEach((p, k) => {
      const e = [key(p), key(points[(k + 1) % 5])].sort().join('|');
      count.set(e, (count.get(e) ?? 0) + 1);
    });
  }
  // Every edge strictly inside the block is shared by exactly two tiles.
  for (let j = 1; j < 5; j++) for (let i = 1; i < 5; i++) {
    const [p, q] = segment(i, j, field(i + 0.5, j + 0.5));
    assert.equal(count.get([key(p), key(q)].sort().join('|')), 2);
  }
  assert.deepEqual(pentagonIn(2, 3, 1, () => 0.3), pentagon(2, 3, 1, 0.3));
});

test('the paving form is the published integer pentagon (±2, 0), (±3, 3), (0, 4)', () => {
  const p = pentagon(0, 0, 0, FORMS.paving); // apex below, flat side above
  const at = p.map(([x, y]) => [Math.round((x - 0.5) * 6), Math.round((0.5 - y) * 6)]);
  p.forEach(([x, y], k) => { near((x - 0.5) * 6, at[k][0]); near((0.5 - y) * 6, at[k][1]); });
  assert.deepEqual(at, [[-3, 3], [0, 4], [3, 3], [2, 0], [-2, 0]]);
});

test('at the limits the pentagons become squares, and 2:1 bricks', () => {
  // Drop the corner that no longer turns: a side of no length, or a straight angle.
  const square = sides(pentagon(0, 0, 0, FORMS.squares)).filter((v) => v > EPS);
  assert.equal(square.length, 4);
  square.forEach((v) => near(v, Math.SQRT1_2));
  const p = pentagon(0, 0, 0, FORMS.basketWeave);
  const [w, h] = [0, 1].map((k) => Math.max(...p.map((q) => q[k])) - Math.min(...p.map((q) => q[k])));
  near(w * h, area(p)); // it fills its bounding box, so it is a rectangle
  near(Math.max(w, h) / Math.min(w, h), 2);
});
