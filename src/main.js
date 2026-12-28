// @ts-check
import { FORMS } from './tiling.js';
import { FRAGMENT, VERTEX } from './shader.js';

const $ = (/** @type {string} */ id) => /** @type {HTMLElement} */ (document.getElementById(id));
const canvas = /** @type {HTMLCanvasElement} */ ($('view'));
const slider = /** @type {HTMLInputElement} */ ($('form'));
const caption = $('caption');
const names = /** @type {HTMLButtonElement[]} */ ([...document.querySelectorAll('[data-form]')]);

const CAPTIONS = {
  squares: 'The segment in each cell shrinks to nothing. The pentagons collapse into squares.',
  snubDual: 'Angles of 90 and 120 degrees only, and the shortest outline of any tile in this family.',
  equilateral: 'Five equal sides. Still not a regular pentagon: that one cannot tile the plane.',
  paving: 'The form laid in Cairo. Follow any edge and it lines up with another, and another.',
  basketWeave: 'The segment reaches the walls of its cell. The pentagons flatten into bricks.',
};

const still = matchMedia('(prefers-reduced-motion: reduce)');
const DROPS = 6;
const drops = new Float32Array(DROPS * 4);
const pointer = { x: 0, y: 0, on: 0, want: 0 };
let nextDrop = 0;
let paused = false;
let form = FORMS.paving;
let target = form;
let clock = 0;
let last = 0;
let frame = 0;

const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
/** @type {null | { program: WebGLProgram, at: Record<string, WebGLUniformLocation | null> }} */
let scene = null;

function build() {
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of /** @type {const} */ ([[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]])) {
    const shader = /** @type {WebGLShader} */ (gl.createShader(type));
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const logs = (gl.getAttachedShaders(program) ?? []).map((s) => gl.getShaderInfoLog(s)).join('\n');
    throw new Error(`Shader failed to build.\n${gl.getProgramInfoLog(program)}\n${logs}`);
  }
  gl.useProgram(program);
  gl.bindVertexArray(gl.createVertexArray());
  const at = Object.fromEntries(['uSize', 'uCell', 'uForm', 'uTime', 'uPointer', 'uDrops']
    .map((name) => [name, gl.getUniformLocation(program, name)]));
  return { program, at };
}

const ratio = () => Math.min(devicePixelRatio || 1, 2);
const cell = () => Math.max(64, Math.min(120, Math.sqrt(innerWidth * innerHeight) / 11));

/** Client pixels to grid cells, matching the shader: origin centred, y up. */
const toCells = (/** @type {number} */ x, /** @type {number} */ y) => {
  const box = canvas.getBoundingClientRect();
  return [(x - box.left - box.width / 2) / cell(), -(y - box.top - box.height / 2) / cell()];
};

function draw() {
  if (!gl || !scene) return;
  const w = Math.round(canvas.clientWidth * ratio());
  const h = Math.round(canvas.clientHeight * ratio());
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  gl.viewport(0, 0, w, h);
  gl.uniform2f(scene.at.uSize, w, h);
  gl.uniform1f(scene.at.uCell, cell() * ratio());
  gl.uniform1f(scene.at.uForm, form);
  gl.uniform1f(scene.at.uTime, clock);
  gl.uniform4f(scene.at.uPointer, pointer.x, pointer.y, pointer.on, 0);
  gl.uniform4fv(scene.at.uDrops, drops);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

function tick(/** @type {number} */ now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  const idle = still.matches || paused;
  const settling = Math.abs(target - form) > 1e-4;
  form = settling ? form + (target - form) * (1 - Math.exp(-dt * 7)) : target;
  if (!idle) {
    clock += dt;
    pointer.on += (pointer.want - pointer.on) * (1 - Math.exp(-dt * 6));
    for (let i = 0; i < DROPS; i++) {
      drops[i * 4 + 2] += dt;
      if (drops[i * 4 + 2] > 6) drops[i * 4 + 3] = 0;
    }
  }
  draw();
  frame = !idle || settling ? requestAnimationFrame(tick) : 0;
}

/** Start the loop if it is idle. Paused, or with reduced motion, it draws only on change. */
function wake() {
  if (frame || document.hidden || !scene) return;
  last = performance.now();
  frame = requestAnimationFrame(tick);
}
function sleep() { cancelAnimationFrame(frame); frame = 0; }

function setForm(/** @type {number} */ a) {
  target = a;
  if (still.matches) form = a;
  slider.value = String(a);
  const name = /** @type {keyof typeof CAPTIONS | undefined} */ (
    Object.keys(FORMS).find((k) => Math.abs(FORMS[/** @type {keyof typeof FORMS} */ (k)] - a) < 0.004));
  names.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.form === name)));
  const text = name ? CAPTIONS[name] : 'Somewhere in between. Every step still tiles the plane without a gap.';
  if (caption.textContent !== text) caption.textContent = text; // it is announced, so only on change
  slider.setAttribute('aria-valuetext', `${a.toFixed(3)}${name ? `, ${names.find((b) => b.dataset.form === name)?.textContent}` : ''}`);
  wake();
}

slider.addEventListener('input', () => setForm(Number(slider.value)));
names.forEach((b) => b.addEventListener('click', () =>
  setForm(FORMS[/** @type {keyof typeof FORMS} */ (b.dataset.form)])));

canvas.addEventListener('pointermove', (e) => {
  [pointer.x, pointer.y] = toCells(e.clientX, e.clientY);
  pointer.want = 1;
});
canvas.addEventListener('pointerleave', () => { pointer.want = 0; });
canvas.addEventListener('pointerdown', (e) => {
  if (still.matches || paused) return;
  drops.set([...toCells(e.clientX, e.clientY), 0, 0.8], nextDrop * 4);
  nextDrop = (nextDrop + 1) % DROPS;
});
$('pause').addEventListener('click', (e) => {
  paused = !paused;
  /** @type {HTMLElement} */ (e.currentTarget).textContent = paused ? 'Play' : 'Pause';
  wake();
});
document.addEventListener('visibilitychange', () => (document.hidden ? sleep() : wake()));
still.addEventListener('change', wake);
new ResizeObserver(wake).observe(canvas);

canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); sleep(); scene = null; });
canvas.addEventListener('webglcontextrestored', () => { scene = build(); wake(); });

try {
  scene = build();
} catch (error) {
  console.error(error); // the page falls back to words
}
document.documentElement.classList.toggle('no-webgl', !scene);
setForm(FORMS.paving);
