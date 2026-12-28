// @ts-check
// Write one small still drawing per named form, for the README.
//   node scripts/forms.mjs docs
import { mkdirSync, writeFileSync } from 'node:fs';
import { FORMS, tiles } from '../src/tiling.js';

const out = process.argv[2] ?? 'docs';
const FILLS = ['#12309a', '#2459d0', '#0c1f66', '#3f78ec'];
const N = 3; // cells shown
const S = 60; // px per cell

mkdirSync(out, { recursive: true });
for (const [name, a] of Object.entries(FORMS)) {
  const shapes = [...tiles(N + 2, N + 2, a)].map(({ i, j, axis, points }) => {
    const d = points.map(([x, y]) => `${+((x - 1) * S).toFixed(2)} ${+((N + 1 - y) * S).toFixed(2)}`).join('L');
    return `<path fill="${FILLS[axis * 2 + ((i + j) % 2)]}" d="M${d}z"/>`;
  });
  writeFileSync(`${out}/${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${N * S} ${N * S}">
<clipPath id="c"><rect width="${N * S}" height="${N * S}" rx="5"/></clipPath>
<g clip-path="url(#c)" stroke="#dfe6f7" stroke-width="2.5" stroke-linejoin="round">
${shapes.join('\n')}
</g></svg>
`);
}
