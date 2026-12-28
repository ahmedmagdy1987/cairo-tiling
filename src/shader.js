// @ts-check

export const VERTEX = /* glsl */ `#version 300 es
void main() {
  // One triangle that covers the viewport. No buffers.
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

/**
 * The tiling is evaluated per pixel; there is no mesh. Each grid cell needs its
 * own five lines plus the lines of its four neighbours, because a pixel near a
 * grid edge can be closest to a line that belongs to the cell across it.
 */
export const FRAGMENT = /* glsl */ `#version 300 es
precision highp float;

uniform vec2  uSize;     // drawing buffer, px
uniform float uCell;     // one grid cell, px
uniform float uForm;     // a, 0..1/2
uniform float uTime;     // s
uniform vec4  uPointer;  // xy in cells, z = presence 0..1
uniform vec4  uDrops[6]; // xy in cells, z = age in s, w = strength
out vec4 outColor;

float parity(vec2 c) { return mod(c.x + c.y, 2.0); }

// Whole numbers in, 0..1 out. Integer mixing, so it is the same on every GPU.
float hash(vec2 p) {
  uvec2 q = uvec2(ivec2(p));
  uint h = (q.x * 0x9E3779B1u) ^ (q.y * 0x85EBCA77u);
  h = (h ^ (h >> 15)) * 0x2C1B3C6Du;
  h ^= h >> 13;
  return float(h >> 8) / 16777216.0;
}

float line(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float t = dot(pa, ba) / max(dot(ba, ba), 1e-6);
  return length(pa - ba * clamp(t, 0.0, 1.0));
}

// Distance from p to the lines of cell c. Vertical cells are the same drawing
// with x and y exchanged.
float cellLines(vec2 p, vec2 c, float a) {
  vec2 q = p - c;
  if (parity(c) > 0.5) q = q.yx;
  // Both ends and all four corners are symmetric about the centre: fold.
  q = abs(q - 0.5);
  return min(line(q, vec2(0.0), vec2(a, 0.0)), line(q, vec2(a, 0.0), vec2(0.5)));
}

// The grid edge a pixel's pentagon straddles, named by that edge's midpoint.
vec2 tileOf(vec2 p, float a) {
  vec2 c = floor(p), q = p - c - 0.5;
  bool v = parity(c) > 0.5;
  if (v) q = q.yx;
  vec2 f = abs(q);
  // Left and right of the segment lie the triangular ends of two pentagons;
  // above and below it, the broad halves of two others.
  bool side = (f.x - a) * 0.5 > f.y * (0.5 - a);
  vec2 m = side ? vec2(sign(q.x) * 0.5, 0.0) : vec2(0.0, sign(q.y) * 0.5);
  return c + 0.5 + (v ? m.yx : m);
}

float height(vec2 at) {
  float h = 0.16 * sin(at.x * 0.55 + uTime * 0.35) * cos(at.y * 0.47 - uTime * 0.27);
  float d = distance(at, uPointer.xy);
  h -= uPointer.z * 0.85 * exp(-d * d / 5.0);
  for (int i = 0; i < 6; i++) {
    float r = distance(at, uDrops[i].xy), t = uDrops[i].z;
    float front = r - t * 5.0;
    h += uDrops[i].w * sin(front * 1.7) * exp(-front * front * 0.22) * exp(-t * 0.9);
  }
  return h;
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uSize) / uCell;
  float px = 1.0 / uCell;
  vec2 c = floor(p);

  float d = cellLines(p, c, uForm);
  d = min(d, cellLines(p, c + vec2(1, 0), uForm));
  d = min(d, cellLines(p, c - vec2(1, 0), uForm));
  d = min(d, cellLines(p, c + vec2(0, 1), uForm));
  d = min(d, cellLines(p, c - vec2(0, 1), uForm));

  vec2 tile = tileOf(p, uForm);

  // Tiles are rigid: height is sampled at the tile, never at the pixel, and
  // the slope between neighbouring tiles is what tips each one.
  float h = height(tile);
  vec2 slope = vec2(height(tile + vec2(0.5, 0)) - height(tile - vec2(0.5, 0)),
                    height(tile + vec2(0, 0.5)) - height(tile - vec2(0, 0.5)));
  vec3 n = normalize(vec3(-slope * 1.5 + (vec2(hash(tile * 2.0), hash(tile * 2.0 + 3.0)) - 0.5) * 0.16, 1.0));

  float grout = 0.026;
  float body = smoothstep(grout - px, grout + px, d);

  // Glaze pools: flat in the middle, rolling off at the rim. The rim's normal
  // points down the gradient of the distance field.
  float rim = 1.0 - smoothstep(grout, grout + 0.075, d);
  vec2 inward = vec2(dFdx(d), dFdy(d)) / px;
  n = normalize(n - vec3(inward * rim * rim * 0.9, 0.0));

  vec2 uv = (gl_FragCoord.xy - 0.5 * uSize) / min(uSize.x, uSize.y);
  vec3 view = normalize(vec3(-uv * 0.55, 1.0));
  vec3 light = normalize(vec3(-0.50, 0.70, 0.62));
  float diffuse = max(dot(n, light), 0.0);
  vec3 r = reflect(-view, n);
  // A soft window, up and to the left. Each tile tips, so each finds a
  // different part of it.
  float window = smoothstep(0.10, 0.62, dot(r.xy, normalize(vec2(-0.5, 0.7))));
  float spark = pow(max(dot(r, light), 0.0), 60.0);

  // Four orientations, four depths of one glaze: Egyptian blue.
  float axis = step(0.25, fract(tile.y));
  float flip = parity(floor(tile));
  float tone = 0.08 + 0.46 * axis + 0.26 * flip + 0.22 * (hash(tile * 2.0 + 7.0) - 0.5);
  vec3 glaze = mix(vec3(0.0016, 0.0085, 0.070), vec3(0.012, 0.085, 0.520), clamp(tone, 0.0, 1.0));

  vec3 col = glaze * (0.22 + 1.15 * diffuse);
  col += vec3(0.20, 0.36, 0.80) * window * 0.30;
  col += vec3(0.80, 0.90, 1.00) * spark * 0.55;
  col *= 1.0 + 0.60 * clamp(h, -0.9, 0.9);
  col = mix(vec3(0.0012, 0.0022, 0.0080), col, body);
  col *= 1.0 - 0.30 * dot(uv, uv);

  col = pow(max(col, 0.0), vec3(1.0 / 2.2));
  col += (hash(gl_FragCoord.xy) - 0.5) / 255.0; // dither: dark blue bands easily
  outColor = vec4(col, 1.0);
}`;
