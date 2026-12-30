import * as T from './three.module.min.js';

const { sin, cos, PI } = Math;
const TAU = 2 * PI;
const v = (x, y, z) => new T.Vector3(x, y, z);
const color = (hex, level = 1) => new T.Color(hex).multiplyScalar(level);
function random(seed) {
  let x = seed | 0;
  return () => ((x = (Math.imul(x, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
}

const stone = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
const lamp = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
const foliage = new Map();

// Tiny leaves and needles painted back to front into one shared cutout per species.
// The underside stays cool. Gold tips face the sky on the last passes.
function canopy(pine) {
  if (foliage.has(pine)) return foliage.get(pine);
  if (typeof document === 'undefined') return stone;
  const rand = random(pine ? 211 : 317);
  const surface = document.createElement('canvas');
  surface.width = 512;
  surface.height = 256;
  const c = surface.getContext('2d');
  const tones = pine
    ? ['#10373a', '#13433f', '#175348', '#1f604c', '#257455', '#448c58', '#70a65a', '#98bb5c']
    : ['#751632', '#a11e2a', '#bc2223', '#d72c19', '#f8491c', '#ff6522', '#ff8a2c', '#ffb538'];
  const leaf = new Path2D(
    pine
      ? 'M-14 3L-2 0L-18 -6L-1 -2L-15 -13L-2 -4L-6 -16L1 -3L8 -14L4 -2L18 -10L6 0L19 -2L4 4Z'
      : 'M0 5L-9 4L-5 1L-14 -5L-6 -4L-9 -12L-2 -6L1 -17L4 -6L10 -10L8 -2L15 -4L7 3L10 4Z',
  );
  function cluster(x, y, r, level) {
    c.fillStyle = tones[Math.min(7, level)];
    c.beginPath();
    c.ellipse(x, y, r, r * 0.49, 0, 0, TAU);
    c.fill();
    for (let i = 0; i < 24; i++) {
      const angle = TAU * rand(),
        spread = r * (0.58 + rand() * 0.65);
      const u = x + cos(angle) * spread,
        q = y + sin(angle) * spread * 0.49;
      c.save();
      c.translate(u, q);
      c.rotate((rand() - 0.5) * (pine ? 1.1 : TAU));
      const size = 0.28 + rand() * 0.63;
      c.scale(size, size);
      c.fillStyle =
        tones[Math.min(7, Math.max(0, level + (q < y && rand() > 0.44 ? 1 : 0) - (rand() < 0.13 ? 1 : 0)))];
      c.fill(leaf);
      c.restore();
    }
  }
  for (let layer = 0; layer < 7; layer++) {
    const offset = layer / 6;
    for (let j = 0; j < 72; j++) {
      const s = rand() * 2 - 1;
      const x = 256 + 269 * s;
      const y = 189 - 180 * offset + 24 * (rand() - 0.5) - 9 * cos(9 * s + offset * 2);
      cluster(x, y, 16 + rand() * (26 - 13 * offset), layer > 0.5 ? layer - (rand() < 0.34 ? 1 : 0) : 0);
    }
  }
  const map = new T.CanvasTexture(surface);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = T.RepeatWrapping;
  const m = new T.MeshLambertMaterial({
    map,
    vertexColors: true,
    side: T.DoubleSide,
    alphaTest: 0.47,
    emissive: pine ? 0x081b16 : 0x330900,
  });
  foliage.set(pine, m);
  return m;
}

// No mesh per twig. Each prop contributes one opaque draw and optionally one
// foliage or light draw. All coordinates are local, ready for instancing.
function batch() {
  const position = [],
    colorData = [],
    indices = [],
    uv = [];
  function vertex(point, tint, s = 0, t = 0) {
    position.push(point.x, point.y, point.z);
    colorData.push(tint.r, tint.g, tint.b);
    uv.push(s, t);
    return position.length / 3 - 1;
  }
  function bridge(a, b) {
    for (let j = 0; j < a.length; j++) {
      const k = (j + 1) % a.length;
      indices.push(a[j], b[j], b[k], a[j], b[k], a[k]);
    }
  }
  function tri(a, b, c) {
    indices.push(a, b, c);
  }
  function finish(root, material) {
    if (!position.length) return;
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(colorData, 3));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mesh = new T.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = material !== lamp;
    root.add(mesh);
  }
  return { vertex, bridge, tri, finish };
}

export function garden(kind, seed = 1) {
  const rand = random(149 * seed + 413),
    noise = () => rand() * 2 - 1;
  const trunk = batch(),
    extra = batch(),
    root = new T.Group();
  root.name = kind;
  const pine = kind === 'pine';
  const sides = (count, fn) => Array.from({ length: count }, (_, i) => fn((i * TAU) / count, i));
  const bark = ['#513832', '#5b3e31', '#382939', '#80513b', '#503637', '#643e30', '#342836', '#654438'];
  function branch(points, radii, n = 6) {
    let last, axis;
    const shift = Math.floor(rand() * bark.length);
    for (let j = 0; j < points.length; j++) {
      const p = points[j],
        r = radii[j];
      const tangent = points[Math.min(points.length - 1, j + 1)]
        .clone()
        .sub(points[Math.max(0, j - 1)])
        .normalize();
      if (!axis) axis = Math.abs(tangent.z) < 0.83 ? v(0, 0, 1) : v(1, 0, 0);
      const b = tangent.clone().cross(axis).normalize();
      axis = b.clone().cross(tangent).normalize();
      const ring = sides(n, (a, k) => {
        const q = p
          .clone()
          .addScaledVector(axis, r * cos(a))
          .addScaledVector(b, r * sin(a));
        const luminosity = j === 0 ? 0.73 : 0.97 + 0.12 * noise();
        return trunk.vertex(q, color(bark[(k + shift) % bark.length], luminosity));
      });
      if (last) trunk.bridge(last, ring);
      last = ring;
    }
  }
  function spray(center, rx, ry, rz, angle, level) {
    // Bent concentric shelves close to the branch tips. Texture repeats
    // along each irregular shell. A thin skirt lets light through at the edge.
    const tilt = noise() * 0.16;
    const shift = rand();
    const n = 8;
    const radial = sides(n, (a) => [
      cos(a + angle) * (0.94 + noise() * 0.17),
      sin(a + angle) * (0.96 + noise() * 0.15),
      noise() * 0.19,
    ]);
    let last;
    const low = extra.vertex(
      center.clone().add(v(0, -0.39 * ry, 0)),
      color(0xffffff, level * 0.48),
      shift + 1,
      0.32,
    );
    for (const [scale, y, uv, light] of [
      [0.8, -0.7, 0.015, 0.61],
      [1, -0.22, 0.31, 0.89],
      [0.78, 0.41, 0.69, 1],
      [0.36, 0.71, 0.83, 1.13],
    ]) {
      const row = Array.from({ length: n + 1 }, (_, i) => {
        const [x, z, r] = radial[i % n];
        return extra.vertex(
          center.clone().add(v(rx * x * scale, ry * (y + r) + x * tilt, rz * z * scale)),
          color(0xffffff, light * level),
          shift + (i * 2) / n,
          uv,
        );
      });
      if (last)
        for (let k = 0; k < n; k++) {
          extra.tri(last[k], row[k], row[k + 1]);
          extra.tri(last[k], row[k + 1], last[k + 1]);
        }
      else for (let k = 0; k < n; k++) extra.tri(row[k + 1], low, row[k]);
      last = row;
    }
    const peak = extra.vertex(
      center.clone().add(v(0, 0.84 * ry, 0)),
      color(0xffffff, level * 1.14),
      shift + 1,
      0.91,
    );
    for (let k = 0; k < n; k++) extra.tri(last[k], peak, last[k + 1]);
  }
  function tree() {
    const direction = rand() > 0.5 ? 1 : -1;
    const height = pine ? 6.6 + noise() * 0.3 : 5.72 + noise() * 0.35;
    const wind = pine ? 0.6 : 1.04;
    const shaft = [
      [0, 0],
      [0.045, 0.02],
      [0.13, 0.14],
      [0.24, 0.06],
      [0.32, -0.22],
      [0.42, -0.32],
      [0.5, -0.06],
      [0.59, 0.23],
      [0.69, 0.13],
      [0.78, 0.27],
      [0.85, 0.56],
      [0.94, 0.63],
      [1, 0.84],
    ];
    const spine = shaft.map(([q, x], i) =>
      v(
        direction * wind * (x + q * 0.17 * noise()),
        i === 0 ? -0.065 : q * height,
        q * (noise() * 0.26 + 0.16),
      ),
    );
    branch(
      spine,
      [0.42, 0.305, 0.237, 0.226, 0.206, 0.191, 0.167, 0.142, 0.124, 0.103, 0.071, 0.053, 0.019],
      8,
    );
    for (let j = 0; j < 6; j++) {
      const a = (TAU * j) / 6;
      branch(
        [
          spine[2].clone().multiplyScalar(0.62),
          v(0.34 * cos(a), 0.105, 0.34 * sin(a)),
          v(0.9 * cos(a), -0.065, 0.9 * sin(a)),
        ],
        [0.163, 0.126, 0.024],
        4,
      );
    }
    // Alternate shelves around the bent trunk. The outer twigs curl upward.
    const count = pine ? 11 : 13,
      rotate = noise() * 0.6;
    for (let i = 0; i < count; i++) {
      const u = i / count,
        a = i * 2.39996 + rotate;
      const origin = spine[(pine ? 4 : 5) + Math.floor(u * (pine ? 8 : 7))];
      const len = (pine ? 1.82 : 2.37) * (1 - 0.58 * u) * (0.88 + rand() * 0.36);
      const offset = v(cos(a) * len + direction * wind * 0.33, 0, sin(a) * len * 0.94);
      const up = (pine ? 0.35 : 0.89) * (1 - 0.49 * u) + 0.1 * noise();
      const elbow = origin
        .clone()
        .addScaledVector(offset, 0.42)
        .add(v(noise() * 0.17, up * 0.55, noise() * 0.13));
      const joint = origin
        .clone()
        .addScaledVector(offset, 0.75)
        .add(v(noise() * 0.105, up * 0.42, noise() * 0.15));
      const tip = origin.clone().add(offset);
      tip.y += up;
      const r = (pine ? 0.077 : 0.102) * (1 - 0.48 * u);
      branch([origin, elbow, joint, tip], [r, r * 0.75, r * 0.46, 0.018], 5);
      const side = v(-sin(a), 0, cos(a));
      const tint = 0.73 + 0.31 * u + 0.08 * noise();
      const extent = (pine ? 1.09 : 1.23) * (1 - u * 0.21);
      for (let k = -1; k <= 1; k++) {
        const head =
          k === 0
            ? tip
            : elbow
                .clone()
                .lerp(tip, k === 1 ? 0.36 : 0.74)
                .addScaledVector(side, k * extent * (0.61 + noise() * 0.2))
                .add(v(0, 0.27 + noise() * 0.26, 0));
        if (k !== 0) {
          const base = k === 1 ? elbow : joint;
          branch(
            [
              base,
              base
                .clone()
                .lerp(head, 0.7)
                .add(v(0, -0.16, 0)),
              head,
            ],
            [0.044, 0.034, 0.013],
            4,
          );
        }
        spray(
          head,
          extent * (0.94 + 0.14 * noise()),
          (pine ? 0.39 : 0.57) + noise() * 0.09,
          extent * 0.81,
          noise(),
          tint + noise() * 0.05,
        );
      }
    }
    spray(spine[12], 1.22, pine ? 0.55 : 0.7, 1.05, rotate, 1.1);
    spray(spine[11], 1.43, pine ? 0.5 : 0.84, 1.26, rotate + 0.42, 0.98);
  }

  function rock() {
    const ring = sides(8, (a) => a + noise() * 0.13);
    const xz = ring.map((a) => {
      const f = 0.84 + rand() * 0.21;
      return [0.58 * f * cos(a), 0.44 * f * sin(a)];
    });
    const h = 0.38 + 0.2 * rand();
    const levels = [
      [-0.16, 0.83, 0x645960],
      [0.28, 1, 0x8e7f72],
      [0.68, 0.88, 0xb5ab92],
      [0.79, 0.82, 0x607435],
      [0.94, 0.67, 0x80a542],
    ];
    const tilt = xz.map(([x, z]) => 0.14 * noise() + 0.18 * x - 0.12 * z);
    let prev;
    for (let i = 0; i < levels.length; i++) {
      const [y, scale, c] = levels[i];
      const ring = xz.map(([x, z], k) => {
        const f = scale + noise() * 0.052;
        return trunk.vertex(
          v(x * f - y * 0.085, (y + tilt[k] * (i ? 1 : 0.1)) * h, z * f),
          color(c, 1 + noise() * 0.21),
        );
      });
      if (prev) trunk.bridge(prev, ring);
      prev = ring;
    }
    const cap = trunk.vertex(v(-0.08, h * 0.99, 0.03), color(0xacbd56));
    prev.forEach((v, i) => trunk.tri(v, cap, prev[(i + 1) % prev.length]));
  }
  function grass() {
    const blooms = rand() < 0.48;
    for (let j = 0; j < 20; j++) {
      const a = rand() * TAU,
        r = rand() * 0.24;
      const foot = v(r * cos(a), -0.036, r * sin(a));
      const h = 0.23 + rand() * 0.26 - r * 0.33;
      const reach = v(0.082 + cos(a) * (0.075 + r * 0.64), 0, sin(a) * (0.071 + r * 0.59));
      const half = v(-0.02 * sin(a), 0, 0.022 * cos(a));
      const mid = foot.clone().addScaledVector(reach, 0.27);
      mid.y += h * 0.73;
      const tip = foot.clone().add(reach);
      tip.y += h;
      const a1 = trunk.vertex(foot.clone().sub(half), color(0x285737));
      const a2 = trunk.vertex(foot.clone().add(half), color(0x38582b));
      const b1 = trunk.vertex(mid.clone().addScaledVector(half, -0.8), color(0x7ba32f, 1 + noise() * 0.25));
      const b2 = trunk.vertex(mid.clone().addScaledVector(half, 0.62), color(0x81b33f, 1 + noise() * 0.27));
      const c1 = trunk.vertex(tip, color(rand() < 0.4 ? 0xffdc64 : 0xc2d759));
      trunk.tri(a1, b1, a2);
      trunk.tri(a2, b1, b2);
      trunk.tri(b1, c1, b2);
      if (blooms && (j === 2 || j === 6 || j === 12)) {
        const o = trunk.vertex(tip, color(0xff9f22));
        const petal = rand() < 0.5 ? 0xfff6d5 : 0xffb52c;
        for (let k = 0; k < 5; k++) {
          const a = (TAU * k) / 5;
          const fn = (angle) =>
            trunk.vertex(
              tip.clone().add(v(0.047 * cos(angle), 0.017 + 0.027 * sin(angle), 0.042 * sin(angle))),
              color(petal),
            );
          trunk.tri(o, fn(a), fn(a + 0.77));
        }
      }
    }
  }
  function lantern() {
    // Hexagonal pavilion with turned stone stem, split eaves and pierced paper light.
    const basalt = 0x465059,
      granite = 0x8c8a7e,
      smoke = 0x6a6b60,
      patina = 0x275557,
      brass = 0xe6a652;
    function lathe(profile, n = 6, surface = trunk, x = 0, z = 0) {
      let last;
      for (const [y, r, col, rise = 0] of profile) {
        const ring = sides(n, (a, j) => {
          const crest = rise && j % 2 === 0;
          const scale = crest ? r * 1.14 : r;
          return surface.vertex(
            v(x + scale * cos(a), y + (crest ? rise : 0), z + scale * sin(a)),
            color(col, j % 2 ? 0.92 : 1),
          );
        });
        if (last) surface.bridge(last, ring);
        last = ring;
      }
    }
    lathe([
      [-0.05, 0.43, smoke],
      [0.12, 0.43, granite],
      [0.15, 0.37, 0xb7af8d],
      [0.16, 0.305, smoke],
      [0.25, 0.25, granite],
      [0.33, 0.16, smoke],
      [0.37, 0.158, basalt],
      [0.415, 0.168, granite],
      [0.96, 0.14, granite],
      [0.99, 0.16, brass],
      [1.02, 0.16, basalt],
      [1.11, 0.25, granite],
      [1.22, 0.41, smoke],
      [1.27, 0.41, granite],
      [1.29, 0.34, 0xd1ae73],
      [1.294, 0.245, basalt],
    ]);
    lathe(
      [
        [1.29, 0.25, 0xff9d24],
        [1.48, 0.24, 0xffed94],
        [1.66, 0.25, 0xffad39],
      ],
      6,
      extra,
    );
    for (let j = 0; j < 6; j++) {
      const a = (TAU * j) / 6;
      lathe(
        [
          [1.28, 0.032, basalt],
          [1.34, 0.033, brass],
          [1.61, 0.028, patina],
          [1.67, 0.04, brass],
        ],
        4,
        trunk,
        0.26 * cos(a),
        0.26 * sin(a),
      );
    }
    lathe([
      [1.416, 0.255, patina],
      [1.43, 0.255, brass],
    ]);
    lathe(
      [
        [1.63, 0.304, brass],
        [1.66, 0.37, patina],
        [1.67, 0.474, basalt, 0.11],
        [1.708, 0.49, brass, 0.108],
        [1.745, 0.456, patina, 0.098],
        [1.827, 0.267, 0x4a7473, 0.03],
        [1.96, 0.125, patina],
        [2.012, 0.12, basalt],
        [2.05, 0.15, brass],
        [2.087, 0.1, patina],
        [2.116, 0.064, basalt],
        [2.19, 0.115, brass],
        [2.234, 0.091, 0xf6c776],
        [2.326, 0.039, 0xb9743f],
        [2.4, 0.001, brass],
      ],
      12,
    );
  }
  if (kind === 'maple' || pine) tree();
  else if (kind === 'lantern') lantern();
  else if (kind === 'grass') grass();
  else if (kind === 'rock') rock();
  else throw RangeError('Unknown prop ' + kind);
  trunk.finish(root, stone);
  if (kind === 'lantern') extra.finish(root, lamp);
  if (kind === 'maple' || pine) extra.finish(root, canopy(pine));
  return root;
}
