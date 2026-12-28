// @ts-check
// Draw a band of the tiling in which the form drifts from squares, through the
// Cairo paving, to basket-weave.
//   node scripts/band.mjs light > band-light.svg
import { FORMS, tiles } from '../src/tiling.js';

const theme = process.argv[2] === 'dark' ? 'dark' : 'light';
const COLS = 26;
const ROWS = 6;
const CELL = 50;
const [W, H] = [(COLS - 2) * CELL, (ROWS - 2) * CELL];

const mix = (/** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {number} */ t) =>
  a.map((v, k) => Math.round(v + (b[k] - v) * t));
const hex = (/** @type {number[]} */ c) => `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
const hash = (/** @type {number} */ x, /** @type {number} */ y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// Flat at both ends, so the first and last cells show the limit forms cleanly.
const field = (/** @type {number} */ x) => {
  const t = Math.min(Math.max((x - 3) / (COLS - 6), 0), 1);
  return FORMS.basketWeave * t * t * (3 - 2 * t);
};

const deep = [9, 26, 84];
const bright = [38, 92, 214];
const GAP = theme === 'dark' ? 0.055 : 0.05;
const WAVES = 16;
/** @type {string[]} */
const base = [];
/** @type {string[][]} */
const light = Array.from({ length: WAVES }, () => []);

for (const { i, j, axis, points } of tiles(COLS, ROWS, field)) {
  const cx = points.reduce((s, p) => s + p[0], 0) / 5;
  const cy = points.reduce((s, p) => s + p[1], 0) / 5;
  // Inset every side by the same distance: move each line, then re-intersect.
  const n = points.length;
  const kept = points.filter((p, k) => Math.hypot(p[0] - points[(k + 1) % n][0], p[1] - points[(k + 1) % n][1]) > 1e-6);
  const lines = kept.map((p, k) => {
    const q = kept[(k + 1) % kept.length];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const [nx, ny] = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l];
    return [nx, ny, nx * p[0] + ny * p[1] + GAP / 2];
  });
  const inset = kept.map((p, k) => {
    const [a, b, c] = lines[(k + lines.length - 1) % lines.length];
    const [d, e, f] = lines[k];
    const det = a * e - b * d;
    return Math.abs(det) < 1e-6 ? [p[0] + d * GAP / 2, p[1] + e * GAP / 2] : [(c * e - b * f) / det, (a * f - c * d) / det];
  });
  const path = `M${inset.map(([x, y]) => `${+((x - 1) * CELL).toFixed(1)} ${+((y - 1) * CELL).toFixed(1)}`).join('L')}z`;
  const tone = 0.10 + 0.46 * axis + 0.26 * ((((i + j) % 2) + 2) % 2) + 0.22 * hash(i * 2 + axis, j * 3);
  base.push(`<path fill="${hex(mix(deep, bright, Math.min(tone, 1)))}" d="${path}"/>`);
  const phase = Math.floor((((cx * 0.62 + cy * 0.9) / 9 + hash(j, i + axis) * 0.10) % 1) * WAVES);
  light[phase].push(path);
}

process.stdout.write(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Blue pentagonal tiles that begin as squares on the left, become the Cairo paving in the middle, and end as basket-weave bricks on the right.">
<style>
.l{fill:#a9c4ff;opacity:0;animation:l 16s ease-in-out infinite}
@keyframes l{0%,34%,100%{opacity:0}14%{opacity:.34}}
@media (prefers-reduced-motion:reduce){.l{animation:none}}
</style>
<clipPath id="c"><rect width="${W}" height="${H}" rx="6"/></clipPath>
<g clip-path="url(#c)"><rect width="${W}" height="${H}" fill="${theme === 'dark' ? '#050a1c' : '#dfe6f7'}"/>
${base.join('\n')}
${light.map((d, k) => `<path class="l" style="animation-delay:${k - WAVES}s" d="${d.join('')}"/>`).join('\n')}
</g></svg>
`);
