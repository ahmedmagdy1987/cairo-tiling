# Cairo tiling

The pentagonal paving named after Cairo's pavements, as a family of floors with a single number to turn.

**[Open the live piece](https://ahmedmagdy1987.github.io/cairo-tiling/)**. Drag the slider to change the shape, move over the tiles to tip them, press one to start a ripple.

[![A floor of glazed blue pentagons, some tipped towards the light](preview.png)](https://ahmedmagdy1987.github.io/cairo-tiling/)

## One number

Start with a square grid. In every cell draw a short segment through the centre, horizontal and vertical in alternation, and join each end to its two nearest corners. Rub out the grid. What is left is a Cairo tiling.

Let `a` be half the length of that segment, in cells. As `a` goes from 0 to 1/2 the same drawing passes through five floors worth naming:

| Squares | Snub-square dual | Equilateral | Cairo paving | Basket-weave |
| :-: | :-: | :-: | :-: | :-: |
| <img src="docs/squares.svg" width="120" alt="Squares standing on their corners"> | <img src="docs/snubDual.svg" width="120" alt="Pentagons with one short side"> | <img src="docs/equilateral.svg" width="120" alt="Pentagons with five equal sides"> | <img src="docs/paving.svg" width="120" alt="The Cairo paving pentagons"> | <img src="docs/basketWeave.svg" width="120" alt="Pairs of bricks, alternately upright and flat"> |
| 0 | 1/2 − √3/6 | (√7 − 1)/6 | 1/3 | 1/2 |
| the segment vanishes | angles of 90° and 120°, shortest outline | five equal sides | every edge lines up with others | bricks, two to a cell |

The [Wikipedia article](https://en.wikipedia.org/wiki/Cairo_pentagonal_tiling) covers the three in the middle and where the paving has been seen. It gives the paving tile as (±2, 0), (±3, 3), (0, 4); `a` = 1/3 scaled by six is that same pentagon, and a test holds it there.

## How it is drawn

There is no mesh. One triangle covers the screen and the fragment shader works out the floor for each pixel.

- **Lines.** Every cell's five lines are symmetric about its centre, so folding the cell into one quadrant leaves two segments to measure. A pixel near a cell wall can be closest to a line across it, so the four neighbours are measured too.
- **Which tile?** Each pentagon straddles exactly one edge of the original grid. The midpoint of that edge is the tile's name, and the shader gets it from one comparison.
- **Rigid tiles.** Height and tilt are sampled at the tile's name, never at the pixel. That is why a ripple tips whole tiles, as a floor would, rather than bending them.
- **Glaze.** The gradient of the distance field rounds off each tile's rim, and the reflection depends on the tilt, so neighbours catch different parts of the same light.

It can be paused, idles when the tab is hidden, stays still under `prefers-reduced-motion`, and rebuilds itself if the browser takes the GPU context away.

## Code

| File | What it holds |
| --- | --- |
| [`src/tiling.js`](src/tiling.js) | the geometry, with no drawing in it |
| [`src/shader.js`](src/shader.js) | the floor |
| [`src/main.js`](src/main.js) | input, timing, controls |
| [`test/tiling.test.js`](test/tiling.test.js) | equal areas, no gaps or overlaps, and the defining property of each named form |
| [`scripts/band.mjs`](scripts/band.mjs) | the drifting band on [my profile](https://github.com/ahmedmagdy1987) |

No runtime dependencies and no build step: `npx serve` and open it. `npm test` needs Node 22 or later.

MIT © Ahmed Magdy. I built this with Claude Code, and the commits are marked as co-authored.
