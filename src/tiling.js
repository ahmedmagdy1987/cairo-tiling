// @ts-check
/**
 * Geometry of the Cairo pentagonal tiling, as a one-parameter family.
 *
 * Take the unit square grid. Inside every cell draw a short centred segment,
 * horizontal in even cells and vertical in odd ones, and join each end of it to
 * the two nearest corners. The lines that remain (the grid itself is discarded)
 * are a Cairo tiling. `a` is half the length of that segment, from 0 to 1/2.
 *
 * Each pentagon straddles exactly one edge of the grid, so "which tile is this?"
 * reduces to "which grid edge is this?". The fragment shader relies on that.
 *
 * @typedef {[number, number]} Point
 */

export const FORMS = Object.freeze({
  /** The segment vanishes: squares, turned 45 degrees. */
  squares: 0,
  /** Dual of the snub square tiling: 120, 120, 90, 120, 90 degrees. */
  snubDual: 0.5 - Math.sqrt(3) / 6,
  /** All five sides equal. Positive root of 3a^2 + a - 1/2 = 0. */
  equilateral: (Math.sqrt(7) - 1) / 6,
  /** Two flattened regular hexagon grids, overlaid. The paving in Cairo. */
  paving: 1 / 3,
  /** The segment spans its cell: a basket-weave of 2:1 bricks. */
  basketWeave: 0.5,
});

/** @param {number} i @param {number} j */
export const isHorizontal = (i, j) => (((i + j) % 2) + 2) % 2 === 0;

/**
 * The two ends of the segment inside cell (i, j): [left, right] or [bottom, top].
 * @param {number} i @param {number} j @param {number} a @returns {[Point, Point]}
 */
export function segment(i, j, a) {
  const x = i + 0.5;
  const y = j + 0.5;
  return isHorizontal(i, j)
    ? [[x - a, y], [x + a, y]]
    : [[x, y - a], [x, y + a]];
}

/**
 * The pentagon straddling a grid edge, counter-clockwise.
 * `axis` 0 is the edge (i, j)-(i+1, j); `axis` 1 is the edge (i, j)-(i, j+1).
 * @param {number} i @param {number} j @param {0 | 1} axis @param {number} a
 * @returns {Point[]}
 */
export function pentagon(i, j, axis, a) {
  if (axis === 0) {
    const above = segment(i, j, a);
    const below = segment(i, j - 1, a);
    /** @type {Point} */ const l = [i, j];
    /** @type {Point} */ const r = [i + 1, j];
    return isHorizontal(i, j)
      ? [l, below[1], r, above[1], above[0]]
      : [l, below[0], below[1], r, above[0]];
  }
  const right = segment(i, j, a);
  const left = segment(i - 1, j, a);
  /** @type {Point} */ const b = [i, j];
  /** @type {Point} */ const t = [i, j + 1];
  return isHorizontal(i, j)
    ? [b, right[0], t, left[1], left[0]]
    : [b, right[0], right[1], t, left[1]];
}

/**
 * Every pentagon whose grid edge starts inside a cols x rows block.
 * @param {number} cols @param {number} rows
 * @param {number | ((x: number, y: number) => number)} a constant, or a field sampled per cell
 */
export function* tiles(cols, rows, a) {
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      for (const axis of /** @type {const} */ ([0, 1])) {
        yield { i, j, axis, points: typeof a === 'number' ? pentagon(i, j, axis, a) : pentagonIn(i, j, axis, a) };
      }
    }
  }
}

/**
 * Same as `pentagon`, but each cell reads its own `a`. Neighbours sample the
 * same cell centres, so tiles still meet exactly while the form drifts.
 * @param {number} i @param {number} j @param {0 | 1} axis
 * @param {(x: number, y: number) => number} field @returns {Point[]}
 */
export function pentagonIn(i, j, axis, field) {
  const at = (/** @type {number} */ ci, /** @type {number} */ cj) => field(ci + 0.5, cj + 0.5);
  const here = pentagon(i, j, axis, at(i, j));
  const there = pentagon(i, j, axis, axis === 0 ? at(i, j - 1) : at(i - 1, j));
  const beyond = axis === 0
    ? (/** @type {Point} */ p) => p[1] < j
    : (/** @type {Point} */ p) => p[0] < i;
  return here.map((p, k) => (beyond(p) ? there[k] : p));
}
