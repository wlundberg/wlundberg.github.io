import * as T from './three.module.min.js';
import { texture } from './art.js';
const worn = texture('granite', true);

// One indexed, vertex-painted mesh per architectural landmark.
// The eaves, hip ridges and fascia all follow the same curved roof profile.
export function architecture(kind) {
  const pos = [],
    colors = [],
    indices = [];
  const palette = new Map();
  const { PI, sin, cos, abs } = Math;
  const gold = 0xffc257,
    straw = 0xffdd85,
    bronze = 0xb76123;
  const cinnabar = 0xe34322,
    red = 0xc32a1a,
    wood = 0x7d231c,
    ox = 0x451c29;
  const pine = 0x0d3343,
    jade = 0x166668,
    trim = 0x228f86,
    tile = 0x135264;
  const stone = 0x8f8a82,
    ash = 0x565466,
    sand = 0xc7b598;
  const both = [-1, 1];
  function face(color, a, b, d, e) {
    if (!palette.has(color)) palette.set(color, new T.Color(color));
    const lit = color === 0xff5420 || color === 0xff8a30 || color === 0xffad37 || color === 0xff9a32;
    const { r, g, b: blue } = palette.get(color);
    const i = pos.length / 3;
    pos.push(...a, ...b, ...d);
    const light = lit ? 1.72 : 1;
    colors.push(
      r * light,
      g * light,
      blue * light,
      r * light,
      g * light,
      blue * light,
      r * light,
      g * light,
      blue * light,
    );
    indices.push(i, i + 1, i + 2);
    if (e) {
      pos.push(...e);
      colors.push(r * light, g * light, blue * light);
      indices.push(i, i + 2, i + 3);
    }
  }
  function block(x, y, z, w, h, d, color, angle = 0) {
    const s = sin(angle),
      c = cos(angle);
    const pts = Array.from({ length: 8 }, (_, i) => {
      const px = i & 1 ? w / 2 : -w / 2,
        py = i & 2 ? h / 2 : -h / 2;
      return [x + c * px - s * py, y + c * py + s * px, z + (i & 4 ? d : -d) / 2];
    });
    for (const [a, b, d, e] of [
      [4, 5, 7, 6],
      [1, 0, 2, 3],
      [5, 1, 3, 7],
      [0, 4, 6, 2],
      [6, 7, 3, 2],
      [0, 1, 5, 4],
    ]) {
      face(color, pts[a], pts[b], pts[d], pts[e]);
    }
  }
  function ring(x, y, z, h, base, top, color, N = 8) {
    const p = (u, v, r) => [x + r * sin((2 * PI * u) / N), y + v, z + r * cos((2 * PI * u) / N)];
    for (let i = 0; i < N; i++) {
      const a = p(i, 0, base),
        b = p(i + 1, 0, base),
        c = p(i + 1, h, top),
        d = p(i, h, top);
      if (top) face(color, a, b, c, d);
      else face(color, a, b, c);
      if (i > 0 && i < N - 1) {
        face(color, p(0, 0, base), b, a);
        if (top) face(color, p(0, h, top), d, c);
      }
    }
  }
  function beacon(x, y, z, size) {
    const bands = [
      [-0.63, 0.18, gold],
      [-0.54, 0.22, ox],
      [-0.45, 0.34, 0xf05423],
      [-0.28, 0.435, 0xff8a30],
      [-0.15, 0.456, 0xffad37],
      [-0.12, 0.455, 0xff5420],
      [0.12, 0.455, 0xff9a32],
      [0.16, 0.453, 0xff5017],
      [0.32, 0.419, 0xf03217],
      [0.48, 0.315, 0xaf2319],
      [0.54, 0.21, ox],
      [0.62, 0.21, bronze],
    ];
    for (let i = 1; i < bands.length; i++) {
      const [a, r] = bands[i - 1],
        [b, s, color] = bands[i];
      ring(x, y + a * size, z, (b - a) * size, r * size, s * size, color, 10);
    }
    ring(x, y - 0.72 * size, z, 0.1 * size, 0.075 * size, 0.11 * size, straw);
    ring(x, y - 1.11 * size, z, 0.4 * size, 0.12 * size, 0.047 * size, cinnabar);
    ring(x, y - 0.81 * size, z, 0.05 * size, 0.09 * size, 0.08 * size, gold);
  }
  function roof(y, w, depth, h, ridge, flare, detailed) {
    // At t=0 we trace the eave, at t=1 the ridge. Narrow roof ends collapse into hips.
    for (let side = 0; side < 4; side++) {
      const end = side % 2,
        k = side < 2 ? 1 : -1;
      function at(u, t, dy = 0, outset = 0) {
        const x = u * (w * (1 - t) + t * ridge);
        const z = depth * (1 - t);
        const corner = flare * abs(u) ** 3.6 * (1 - t) ** 2;
        const arc = h * (0.24 * t + 0.76 * t * t) + corner + (end ? 1 : abs(u) ** 3) * t * 0.16;
        return end
          ? [k * (w * (1 - t) + ridge * t + outset), y + arc + dy, -k * z * u]
          : [k * x, y + arc + dy, k * (z + outset)];
      }
      const cols = detailed ? (end ? 12 : 40) : 14;
      const rows = detailed ? 5 : 3;
      for (let j = 0; j < cols; j++) {
        const a = (j * 2) / cols - 1,
          b = ((j + 1) * 2) / cols - 1;
        const shade = [tile, 0x19596a, 0x135361, 0x18546c][j % 4];
        for (let i = 0; i < rows; i++) {
          const p = i / rows,
            q = (i + 1) / rows;
          if (i === rows - 1 && (end || !ridge)) face(shade, at(a, p), at(b, p), at(a, q));
          else face(shade, at(a, p), at(b, p), at(b, q), at(a, q));
          if (detailed && !end) {
            face(
              j % 2 ? 0x24717b : 0x287a7d,
              at(a, p),
              at(a + 0.009, p, 0.036),
              at(a + 0.009, q, 0.036),
              at(a, q),
            );
            face(
              pine,
              at(a + 0.009, p, 0.036),
              at(a + 0.018, p),
              at(a + 0.018, q),
              at(a + 0.009, q, 0.036),
            );
          }
        }
        // Underside and striped fascia.
        const U = at(a, 0, -0.31),
          V = at(b, 0, -0.31);
        face(wood, U, at(a, 0.58, -0.38), at(b, 0.58, -0.38), V);
        face(pine, U, V, at(b, 0), at(a, 0));
        face(
          gold,
          at(a, 0, -0.2, 0.008),
          at(b, 0, -0.2, 0.008),
          at(b, 0, -0.135, 0.008),
          at(a, 0, -0.135, 0.008),
        );
        face(trim, at(a, 0, 0.005), at(b, 0, 0.005), at(b, 0.12, 0.005), at(a, 0.12, 0.005));
        for (let i = 0; i < rows && j === 0; i++) {
          const p = i / rows,
            q = (i + 1) / rows;
          const m = at(-1, p, 0.13),
            n = at(-1, q, 0.12);
          const A = [m[0] - k * 0.12, m[1] - 0.12, m[2] + k * (end ? -0.12 : 0.12)];
          const B = [n[0] - k * 0.12, n[1] - 0.12, n[2] + k * (end ? -0.12 : 0.12)];
          face(bronze, A, B, n, m);
          face(gold, m, n, at(-1, q), at(-1, p));
        }
      }
      const [x, tip, z] = at(-1, 0);
      ring(x, tip - 0.22, z, 0.4, 0.11, 0.14, bronze, 6);
      ring(x, tip + 0.18, z, 0.35, 0.13, 0, gold, 6);
    }
    if (ridge) {
      block(0, y + h + 0.08, 0, ridge * 2 + 0.32, 0.37, 0.45, pine);
      block(0, y + h + 0.265, 0, ridge * 2 + 0.48, 0.1, 0.41, trim);
      for (const s of both) {
        block(s * ridge, y + h + 0.31, 0, 0.78, 0.26, 0.45, jade, 0.53 * s);
        block(s * (ridge + 0.17), y + h + 0.49, 0, 0.69, 0.1, 0.47, gold, 0.65 * s);
        ring(s * (ridge + 0.39), y + h + 0.58, 0, 0.47, 0.12, 0, gold);
      }
    }
  }

  if (kind === 'gate') {
    for (const s of both) {
      const x = 6.4 * s;
      block(x, 0.18, 0, 1.2, 0.36, 1.38, ash);
      block(x, 0.4, 0, 1.18, 0.13, 1.33, sand);
      block(x, 0.69, 0, 1, 0.48, 1.13, stone);
      block(x, 0.94, 0, 1.15, 0.13, 1.29, sand);
      ring(x, 1, 0, 0.33, 0.53, 0.45, ox, 12);
      ring(x, 1.25, 0, 5.48, 0.438, 0.413, cinnabar, 16);
      for (const h of [1.32, 4.76, 5.56, 6.42]) {
        ring(x, h, 0, 0.22, 0.46, 0.46, ox, 12);
        ring(x, h + 0.18, 0, 0.055, 0.47, 0.47, gold, 12);
        ring(x, h - 0.026, 0, 0.052, 0.47, 0.47, bronze, 12);
      }
      for (const dir of both) {
        block(x, 0.692, 0.573 * dir, 0.26, 0.26, 0.035, ash, PI / 4);
        block(x, 0.692, 0.602 * dir, 0.145, 0.145, 0.034, sand, PI / 4);
        block(x, 5.36, 0.465 * dir, 0.75, 0.49, 0.09, wood);
        block(x, 5.36, 0.523 * dir, 0.31, 0.31, 0.055, gold, PI / 4);
        block(x, 5.36, 0.558 * dir, 0.19, 0.19, 0.04, ox, PI / 4);
      }
      block(x, 6.73, 0, 1.48, 0.36, 1.49, ox);
      block(x, 6.94, 0, 1.82, 0.14, 1.68, gold);
      block(x, 7.15, 0, 2.4, 0.31, 1.78, red);
      for (const dir of both) {
        block(x + dir * 0.6, 5.98, 0, 1.39, 0.19, 0.39, wood, dir * 0.87);
        block(x + dir * 0.67, 5.94, 0, 1.32, 0.081, 0.41, bronze, dir * 0.87);
        block(x + dir * 0.95, 7.44, 0, 0.56, 0.52, 1.92, jade);
        block(x + dir * 0.95, 7.47, 0, 0.57, 0.093, 1.96, gold);
        block(x + dir * 1.41, 7.68, 0, 0.54, 0.32, 2.52, cinnabar);
      }
      block(x, 7.72, 0, 0.59, 0.4, 3.98, wood);
      for (const dir of both) {
        block(x, 7.72, dir * 2.02, 0.37, 0.31, 0.1, gold);
        block(x, 7.41, dir * 1.26, 0.46, 0.38, 0.48, red);
        block(x, 7.19, dir * 0.95, 0.35, 0.2, 0.62, pine);
        const lx = 4.93 * s,
          lz = 1.41 * dir;
        block(lx, 7.62, dir * 0.87, 0.16, 0.22, 1.48, wood);
        block(lx, 7.24, lz, 0.059, 0.88, 0.059, bronze);
        beacon(lx, 6.265, lz, 0.965);
      }
    }
    block(0, 5.38, 0, 15.18, 0.42, 0.49, red);
    block(0, 5.59, 0, 15.37, 0.114, 0.59, wood);
    block(0, 5.19, 0, 15.17, 0.063, 0.525, bronze);
    block(0, 6.51, 0, 16.08, 0.46, 0.65, red);
    block(0, 6.34, 0, 16.15, 0.068, 0.69, gold);
    block(0, 6.86, 0, 15.95, 0.29, 0.72, wood);
    block(0, 7.14, 0, 15.17, 0.24, 1.26, pine);
    block(0, 7.39, 0, 15, 0.31, 1.31, wood);
    block(0, 7.67, 0, 14.4, 0.32, 2.11, red);
    block(0, 7.81, 0, 14.84, 0.11, 2.13, bronze);
    for (const s of both) {
      for (const h of [5.36, 6.53]) {
        block(s * (h < 6 ? 7.53 : 7.94), h, 0, 0.24, 0.46, 0.722, ox);
        block(s * (h < 6 ? 7.44 : 7.86), h, 0, 0.062, 0.47, 0.741, gold);
      }
      for (let j = 1; j <= 6; j++) {
        const x = s * (0.76 + j * 0.735);
        block(x, 7.12, 0, 0.34, 0.3, 1.71, jade);
        block(x, 7.41, 0, 0.25, 0.36, 2.53, cinnabar);
        block(x, 7.57, 0, 0.34, 0.11, 2.55, gold);
        block(x, 7.69, 0, 0.32, 0.17, 3.29, wood);
        block(x, 6.83, 0, 0.19, 0.21, 0.765, gold, PI / 4);
      }
    }
    block(0, 6.41, 0, 0.61, 1.96, 2.1, wood);
    block(0, 6.65, 0, 1.55, 0.29, 2.1, ox);
    // A compass and four leaves repeat the courier's emblem on both approaches.
    for (const s of both) {
      const z = 1.12 * s;
      block(0, 6.5, z, 1.82, 1.82, 0.29, ox, PI / 4);
      block(0, 6.5, z + s * 0.16, 1.68, 1.68, 0.083, gold, PI / 4);
      block(0, 6.5, z + s * 0.21, 1.51, 1.51, 0.075, pine, PI / 4);
      for (let i = 0; i < 4; i++) {
        const a = (i * PI) / 2;
        block(0.43 * sin(a), 6.5 + 0.43 * cos(a), z + s * 0.27, 0.42, 0.42, 0.052, straw, PI / 4);
        block(0.44 * sin(a), 6.5 + 0.44 * cos(a), z + s * 0.309, 0.21, 0.21, 0.051, jade, PI / 4);
      }
      block(0, 6.5, z + s * 0.33, 0.365, 0.365, 0.083, gold, PI / 4);
      block(0, 6.5, z + s * 0.38, 0.221, 0.221, 0.066, cinnabar, PI / 4);
    }
    roof(7.87, 9.95, 2.5, 1.71, 7.14, 1.24, true);
  } else if (kind === 'pagoda') {
    block(0, 0.27, 0, 9.84, 0.56, 9.84, ash);
    block(0, 0.8, 0, 9.3, 0.57, 9.3, stone);
    block(0, 1.21, 0, 8.91, 0.26, 8.91, sand);
    for (let i = 0; i < 5; i++) {
      const y = 1.35 + i * 4.235,
        r = 3.63 - 0.43 * i;
      block(0, y + 1.47, 0, 2 * r, 3.51, 2 * r, wood);
      block(0, y + 0.61, 0, 2 * r + 0.06, 0.84, 2 * r + 0.06, red);
      block(0, y + 1.62, 0, 2 * r + 0.07, 1.28, 2 * r + 0.07, i % 2 ? 0xffb34a : 0xffd686);
      block(0, y + 2.25, 0, 2 * r + 0.12, 0.23, 2 * r + 0.12, ox);
      block(0, y + 2.59, 0, 2 * r + 0.83, 0.44, 2 * r + 0.83, red);
      block(0, y + 2.86, 0, 2 * r + 1, 0.14, 2 * r + 1, bronze);
      block(0, y + 0.09, 0, 2 * r + 1.04, 0.34, 2 * r + 1.04, ox);
      for (const s of both) {
        for (let j = -4; j <= 4; j++) {
          const x = (j * r) / 4,
            bar = j % 2 === 0 ? 0.194 : 0.073;
          block(x, y + 1.42, s * r, bar, 2.26, bar * 1.45, ox);
          block(s * r, y + 1.42, x, bar * 1.45, 2.26, bar, ox);
          if (!(j % 2)) {
            block(x, y + 0.52, s * (r + 0.42), 0.095, 0.69, 0.095, cinnabar);
            block(s * (r + 0.42), y + 0.52, x, 0.095, 0.69, 0.095, cinnabar);
          }
        }
        for (const v of [0.43, 0.86]) {
          block(0, y + v, s * (r + 0.42), 2 * r + 0.91, 0.095, 0.127, cinnabar);
          block(s * (r + 0.42), y + v, 0, 0.127, 0.095, 2 * r + 0.91, cinnabar);
        }
        for (const t of both) {
          block(s * r, y + 1.46, t * r, 0.33, 2.45, 0.33, cinnabar);
          block(s * r, y + 2.53, t * r, 0.71, 0.43, 0.71, jade);
          block(s * r, y + 2.59, t * r, 0.74, 0.12, 0.74, gold);
        }
      }
      roof(y + 3.03, r + 1.81, r + 1.81, i === 4 ? 2.36 : 1.86, 0, 0.98 - i * 0.055, false);
    }
    ring(0, 23.6, 0, 3.75, 0.28, 0.044, bronze, 8);
    for (let i = 0; i < 6; i++)
      ring(0, 23.88 + i * 0.426, 0, 0.2, 0.59 - i * 0.069, 0.48 - i * 0.069, gold, 8);
    ring(0, 26.61, 0, 0.36, 0.069, 0.29, bronze);
    ring(0, 26.97, 0, 0.74, 0.29, 0, straw);
  } else throw new Error('Unknown landmark ' + kind);

  const geom = new T.BufferGeometry();
  geom.setIndex(indices);
  geom.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geom.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geom.computeVertexNormals();
  const uv = [];
  for (let i = 0; i < pos.length; i += 3)
    uv.push(pos[i] * 0.32 + pos[i + 2] * 0.27, pos[i + 1] * 0.27 - pos[i + 2] * 0.33);
  geom.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  const mesh = new T.Mesh(
    geom,
    new T.MeshStandardMaterial({
      normalMap: worn,
      normalScale: new T.Vector2(0.24, 0.24),
      roughness: 0.72,
      vertexColors: true,
      side: T.DoubleSide,
    }),
  );
  mesh.name = kind;
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
