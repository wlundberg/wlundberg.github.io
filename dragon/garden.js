import * as T from './three.module.min.js';

const { sin, cos, PI } = Math;
const TAU = 2 * PI;
const v = (x, y, z) => new T.Vector3(x, y, z);
const color = (hex, level = 1) => new T.Color(hex).multiplyScalar(level);
function random(seed) {
  let x = seed | 0;
  return () => ((x = (Math.imul(x, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
}

import { texture } from './art.js';
const stone = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
const granite = new T.MeshStandardMaterial({
  vertexColors: true,
  side: T.DoubleSide,
  map: texture('granite'),
  normalMap: texture('granite', true),
  roughness: 0.89,
  normalScale: new T.Vector2(0.56, 0.56),
});
granite.color.setRGB(3.2, 3.65, 4.27);
const lamp = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
// A tile contains a real branching pattern. Holes between leaf clusters
// survive mipmapping, so the sky and sunlight can pass through every crown.
const shared = new Map();
const mapleBlade =
  'M0 2 -5 5 -4 3 -12 4 -8 0 -11 0 -6 -3 -12 -6 -8 -6 -17 -14 -7 -12 -8 -15 -3 -9 -5 -20 -3 -18 0 -29 3 -18 5 -21 3 -9 9 -15 7 -12 17 -14 9 -7 12 -7 6 -3 12 -1 9 0 13 3 5 3 6 6Z';
function twigTexture(ctx, pine, tile, rng) {
  const varied = (range) => range * (rng() * 2 - 1);
  const blade = new Path2D(mapleBlade);
  const colors = pine
    ? ['#102e2a', '#153f36', '#165140', '#216246', '#397349', '#588648', '#799c54', '#96af62', '#cbd780']
    : [
        ['#650f1b', '#8b101b', '#b61516', '#d72b14', '#ed3715', '#ff4e19', '#ff7a21', '#ff983c', '#ffc75e'],
        ['#812019', '#a52612', '#bf3912', '#d5430c', '#eb5f10', '#fe8114', '#ff9e1b', '#ffb937', '#ffdf7b'],
        ['#660d26', '#881426', '#a80f23', '#c41d1e', '#ec2d18', '#fb4921', '#ff612b', '#ff8a45', '#ffb355'],
        ['#8c1818', '#a41516', '#c62511', '#ed3a09', '#fa520f', '#fd6717', '#ff8420', '#ffae45', '#ffdb62'],
      ][tile];
  const tone = (x) => colors[Math.max(0, Math.min(8, Math.floor(x)))];
  function line(a, b, width, col) {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = col;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function leaf(p, a, size, level) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(a);
    if (pine) {
      // A tuft of needles around each bud. Dark bases and backlit tips.
      for (let j = 0; j < 2; j++) {
        ctx.fillStyle = tone(level + j * 1.35);
        ctx.beginPath();
        for (let i = 0; i < 11; i++) {
          const d = varied(1.34),
            r = (22 + varied(13)) * size,
            x = sin(d) * r,
            y = -cos(d) * r;
          ctx.moveTo(-2, 1);
          ctx.lineTo(x * 0.48 - 1, y * 0.58);
          ctx.lineTo(x, y);
          ctx.lineTo(x * 0.5 + 2, y * 0.45);
          ctx.lineTo(1, 1);
        }
        ctx.fill();
      }
    } else {
      ctx.scale(size * (0.74 + varied(0.27)), size);
      ctx.fillStyle = tone(level);
      ctx.fill(blade);
      ctx.fillStyle = tone(level + 1.24);
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.lineTo(0, -29);
      ctx.lineTo(3, -18);
      ctx.lineTo(5, -21);
      ctx.lineTo(3, -9);
      ctx.lineTo(9, -15);
      ctx.lineTo(4, -3);
      ctx.lineTo(10, 0);
      ctx.fill();
    }
    ctx.restore();
  }
  function advance(p, theta, r) {
    return { x: p.x + sin(theta) * r, y: p.y - cos(theta) * r };
  }
  const tips = [];
  function cluster(root, a, len, depth, lum) {
    const kink = varied(0.3),
      joint = advance(root, a, len * 0.48),
      head = advance(joint, a + kink, len * 0.52);
    const w = depth === 2 ? 5 : depth === 1 ? 2.75 : 1.55;
    line(root, joint, w, '#4e2a23');
    line(joint, head, w * 0.66, '#78442d');
    if (depth) {
      const offset = depth === 2 ? 0.76 : 0.85;
      for (const side of [-1, 1]) {
        cluster(
          joint,
          a + side * offset + varied(0.17),
          len * (0.58 + varied(0.1)),
          depth - 1,
          lum + varied(0.7),
        );
      }
      cluster(head, a + kink + varied(0.15), len * 0.51, depth - 1, lum + 0.62);
    } else {
      tips.push({ joint, head, a: a + kink, lum });
    }
  }
  const base = { x: 256, y: 496 };
  const elbow = { x: 256 + varied(30), y: 393 };
  line(base, elbow, 7, '#4a2922');
  for (const s of [-1, 1]) {
    cluster(advance(base, 0, 58), s * (1.14 + varied(0.09)), 105 + varied(9), 2, 0.7 + varied(1));
    cluster(elbow, s * (0.75 + varied(0.07)), 137 + varied(12), 2, 1.3 + varied(0.76));
  }
  cluster(elbow, varied(0.11), 165 + varied(12), 2, 2.1);
  tips.sort((a, b) => a.lum - b.lum);
  for (const { joint, head, a, lum } of tips) {
    const level = lum + 1.1 * (1 - head.y / 512);
    for (let i = 0; i < 9; i++) {
      const direction = a + varied(pine ? 1.13 : 2.9);
      const pivot = i < 3 ? joint : head;
      const p = advance(pivot, direction, 3 + rng() * 20);
      line(pivot, p, 1, pine ? '#453326' : '#8c3717');
      leaf(p, direction, (pine ? 1.23 : 1.14) + varied(0.39), level + varied(1.2) + i * 0.28);
    }
  }
}
function meadowTexture(c, tile, rng) {
  const wind = 75 + rng() * 130;
  for (let i = 0; i < 110; i++) {
    const k = i / 110;
    const a = 256 + (rng() - 0.5) * 313;
    const y = 520;
    const bend = (a - 256) * 0.74 + (rng() - 0.5) * 98 + wind * 0.26;
    const len = 132 + (1 - k * 0.35) * rng() * 328;
    const tip = a + bend;
    const w = 3 + rng() * 5;
    const light = rng();
    const grad = c.createLinearGradient(0, y, 0, y - len);
    grad.addColorStop(0, '#485927');
    grad.addColorStop(0.47, light < 0.46 ? '#4e822b' : '#799930');
    grad.addColorStop(0.87, light < 0.46 ? '#9ca940' : '#c3c749');
    grad.addColorStop(1, light < 0.46 ? '#c3c54d' : '#f1cb56');
    c.fillStyle = grad;
    c.beginPath();
    c.moveTo(a - w, y);
    c.quadraticCurveTo(a + bend * 0.16 - w, y - len * 0.79, tip, y - len);
    c.quadraticCurveTo(a + bend * 0.21 + w, y - len * 0.75, a + w, y);
    c.fill();
  }
  if (tile === 0) return;
  for (let j = 0; j < 5; j++) {
    const x = 150 + j * 48 + (rng() - 0.5) * 31,
      y = 75 + rng() * 159;
    c.strokeStyle = '#718131';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x - 72, 511);
    c.quadraticCurveTo(x - 38, y + 34, x, y);
    c.stroke();
    if (tile === 1 || tile === 2) {
      c.save();
      c.translate(x, y);
      c.rotate(0.74 + rng() * 0.52);
      for (let i = 0; i < 30; i++) {
        c.fillStyle = i % 3 ? '#edc861' : '#fff0c8';
        const w = (i % 2 ? 1 : -1) * 8;
        c.beginPath();
        c.ellipse(w, -i * 2.7, 3, 13, w * 0.056, 0, TAU);
        c.fill();
      }
      c.restore();
    } else {
      c.save();
      c.translate(x, y);
      c.scale(1, 0.52 + rng() * 0.36);
      c.rotate(rng() * PI);
      c.fillStyle = j % 3 ? '#fff5cd' : '#ffc429';
      for (let i = 0; i < 7; i++) {
        c.rotate(TAU / 7);
        c.beginPath();
        c.ellipse(0, -13, 6, 13, 0, 0, TAU);
        c.fill();
      }
      c.fillStyle = '#ff9019';
      c.beginPath();
      c.arc(0, 0, 7, 0, TAU);
      c.fill();
      c.restore();
    }
  }
}
function canopy(kind) {
  if (shared.has(kind)) return shared.get(kind);
  if (typeof document === 'undefined') return stone;
  const pine = kind === 'pine',
    grass = kind === 'grass';
  const rng = random(pine ? 218 : 317);
  const surface = document.createElement('canvas');
  surface.width = surface.height = 1024;
  const c = surface.getContext('2d');
  for (let i = 0; i < 4; i++) {
    c.save();
    c.translate((i % 2) * 512, (i >> 1) * 512);
    c.translate(256, 256);
    c.scale(0.98, 0.98);
    c.translate(-256, -256);
    c.beginPath();
    c.rect(4, 4, 504, 504);
    c.clip();
    if (grass) meadowTexture(c, i, rng);
    else twigTexture(c, pine, i, rng);
    c.restore();
  }
  const map = new T.CanvasTexture(surface);
  map.anisotropy = 4;
  map.colorSpace = T.SRGBColorSpace;
  const mat = new T.MeshLambertMaterial({
    map,
    vertexColors: true,
    side: T.DoubleSide,
    alphaTest: grass ? 0.36 : 0.39,
    emissiveMap: map,
    emissive: pine ? 0x516353 : grass ? 0x574e44 : 0x813721,
  });
  // Different groves ripen at different times. Key the pigment off the
  // instance origin so it stays stable as the camera moves and loops.
  mat.defines = { [kind.toUpperCase() + '_CROWN']: 1 };
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <color_vertex>',
      `
     #include <color_vertex>
     #ifdef USE_INSTANCING
       float age=fract(dot(instanceMatrix[3].xz, vec2(.799493, .467087)));
       #ifdef MAPLE_CROWN
         vColor.g*=mix(.53,2.77,age*age);
       #elif defined(PINE_CROWN)
         vColor.rgb*=mix(vec3(.44,.67,.91),vec3(1.05,1.05,.95),age);
       #else
         vColor.rgb*=mix(vec3(.62,.85,.86),vec3(1.10,1.05,.95),age);
       #endif
     #endif
   `,
    );
    // At grazing angles a whole spray can collapse into a pixel-wide needle.
    // Thin the coverage smoothly using the true face normal, independent of
    // our interpolated lighting normals and object/instance scale.
    if (!grass)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <alphatest_fragment>',
        `
     vec3 faceN=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
     float incidence=abs(dot(faceN,normalize(vViewPosition)));
     diffuseColor.a*=smoothstep(.078,.39,incidence);
     #include <alphatest_fragment>
   `,
      );
  };
  shared.set(kind, mat);
  return mat;
}
// Fine vertical fissures, peeling patches and pale streaks follow the branches.
function barkMaterial() {
  if (shared.has('bark')) return shared.get('bark');
  if (typeof document === 'undefined') return stone;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const c = canvas.getContext('2d'),
    rng = random(73289);
  c.fillStyle = '#ada29a';
  c.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 2250; i++) {
    const x = rng() * 256,
      y = rng() * 512,
      length = (i < 410 ? 105 : 45) * rng() + 6,
      w = rng() * (i < 410 ? 6.6 : 1.9);
    const bend = (rng() - 0.5) * 8;
    c.fillStyle = ['#251a20aa', '#968574aa', '#d9c8abab', '#f5e8bc83', '#271b1aaa', '#ffffff55'][
      Math.floor(rng() * 6)
    ];
    for (const off of [0, y + length > 512 ? -512 : 0]) {
      c.beginPath();
      c.moveTo(x, y + off);
      c.lineTo(x + w + bend, y + length * 0.33 + off);
      c.lineTo(x + 0.5 * w - bend, y + length * 0.72 + off);
      c.lineTo(x + 0.6 * w, y + length + off);
      c.lineTo(x - w - bend, y + length * 0.58 + off);
      c.closePath();
      c.fill();
      if (y + length < 512) break;
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, map });
  shared.set('bark', m);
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
  function branch(points, radii, n = 6) {
    let axis,
      last,
      dist = 0;
    if (points.length >= 3) {
      // Two cut points per turn round off the knots while preserving the joints.
      const curved = [points[0]],
        widths = [radii[0]];
      for (let j = 1; j < points.length - 1; j++) {
        for (const k of [j - 1, j + 1]) {
          curved.push(points[j].clone().lerp(points[k], 0.17));
          widths.push(radii[j] * 0.83 + radii[k] * 0.17);
        }
      }
      points = curved.concat(points[points.length - 1]);
      radii = widths.concat(radii[radii.length - 1]);
    }
    const pattern = Array.from({ length: n }, () => [0.87 + rand() * 0.24, 0.73 + rand() * 0.43]);
    for (let j = 0; j < points.length; j++) {
      const p = points[j],
        r = radii[j];
      const tangent = points[Math.min(points.length - 1, j + 1)]
        .clone()
        .sub(points[Math.max(0, j - 1)])
        .normalize();
      if (!axis) axis = Math.abs(tangent.z) < 0.83 ? v(0, 0, 1) : v(1, 0, 0);
      if (j) dist += points[j - 1].distanceTo(p);
      const b = tangent.clone().cross(axis).normalize();
      axis = b.clone().cross(tangent).normalize();
      const ring = Array.from({ length: n + 1 }, (_, k) => {
        const angle = (TAU * k) / n;
        const [swelling, luminosity] = pattern[k % n];
        const position = p
          .clone()
          .addScaledVector(axis, r * swelling * cos(angle))
          .addScaledVector(b, r * swelling * sin(angle));
        const tint = p.y < 0.14 ? 0x514f32 : p.y < 0.95 ? 0x816956 : pine ? 0x80675a : 0x80635c;
        return trunk.vertex(position, color(tint, luminosity * (0.9 + noise() * 0.1)), k / n, dist * 0.63);
      });
      if (last)
        for (let k = 0; k < n; k++) {
          trunk.tri(last[k], ring[k + 1], ring[k]);
          trunk.tri(last[k], last[k + 1], ring[k + 1]);
        }
      last = ring;
    }
  }
  // Twigs radiate out of the parent wood. A bent surface gives each spray
  // a lit rim, a shaded centre and different silhouettes from either side.
  function card(base, axis, side, bend, tile, tint, topTint, mirror, herb = false) {
    if (!herb) {
      const vert = (s, t) => {
        const root = base
          .clone()
          .addScaledVector(axis, t)
          .addScaledVector(bend, 4 * t * (1 - t));
        const b = tint.clone().lerp(topTint, t);
        const uvX = ((tile % 2) + (s * mirror * 0.49 + 0.5)) / 2;
        const uvY = (1 - (tile >> 1) + t * 0.98 + 0.01) / 2;
        return extra.vertex(root.addScaledVector(side, s), b, uvX, uvY);
      };
      const a = vert(-1, 0),
        b = vert(1, 0),
        c = vert(1, 1),
        d = vert(-1, 1),
        e = vert(0, 0.5);
      extra.tri(a, b, e);
      extra.tri(b, c, e);
      extra.tri(c, d, e);
      extra.tri(d, a, e);
      return;
    }
    let last;
    for (const t of [0, 0.5, 1]) {
      const root = base
        .clone()
        .addScaledVector(axis, t)
        .addScaledVector(bend, 4 * t * (1 - t));
      const b = tint.clone().lerp(topTint, t);
      const points = [-1, 1].map((s) => {
        const uvX = ((tile % 2) + (s * mirror * 0.49 + 0.5)) / 2;
        const uvY = (1 - (tile >> 1) + t * 0.98 + 0.01) / 2;
        return extra.vertex(root.clone().addScaledVector(side, s * (0.81 + t * 0.19)), b, uvX, uvY);
      });
      if (last) {
        extra.tri(last[0], last[1], points[0]);
        extra.tri(last[1], points[1], points[0]);
      }
      last = points;
    }
  }
  function spray(center, rx, ry, rz, a, level) {
    const count = pine ? 9 : 10;
    const base = rand() * TAU + a;
    const palette = rand() < 0.51 ? (rand() < 0.58 ? 1 : 2) : rand() < 0.5 ? 3 : 0;
    for (let i = 0; i < count; i++) {
      const d = base + i * 2.39996 + noise() * 0.135;
      const slope = (i + rand() * 0.65) / count;
      const extent = 0.76 + 0.32 * rand();
      const f = extent * (1 - 0.44 * slope);
      const axis = v(rx * f * cos(d), ry * (slope * 2.35 - 0.8 + noise() * 0.17), rz * f * sin(d));
      const bend = v(0.02 * noise(), ry * (0.31 + noise() * 0.19), 0.02 * noise());
      const side = v(-sin(d), noise() * (pine ? 0.73 : 0.97), cos(d))
        .normalize()
        .multiplyScalar(0.63 * rx * extent);
      const mult = level * (0.72 + slope * 0.65 + noise() * 0.16);
      const topTint = color(pine ? 0xf9ffdc : 0xfff9dd, mult * 1.46);
      const tint = color(pine ? 0x9ca7a7 : 0xcc9796, mult * 0.59);
      card(
        center,
        axis,
        side,
        bend,
        rand() < 0.74 ? palette : Math.floor(rand() * 4),
        tint,
        topTint,
        rand() < 0.5 ? -1 : 1,
      );
    }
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
          x * 0.7 + z * 0.44 + 0.48,
          y * 0.7 + z * 0.44 + 0.16,
        );
      });
      if (prev) trunk.bridge(prev, ring);
      prev = ring;
    }
    const cap = trunk.vertex(v(-0.08, h * 0.99, 0.03), color(0xacbd56), 0.48, 0.89);
    prev.forEach((v, i) => trunk.tri(v, cap, prev[(i + 1) % prev.length]));
  }
  function grass() {
    // One clump combines long bent stalks with a scattering of daisy heads.
    for (let i = 0; i < 4; i++) {
      const a = i * 2.4 + noise() * 0.14,
        r = 0.126;
      const root = v(r * cos(a), -0.16, r * sin(a));
      const axis = v(0.087 + 0.11 * cos(a), 0.59 + 0.116 * noise(), 0.086 * sin(a));
      const edge = v(-sin(a), 0.04 * noise(), cos(a)).multiplyScalar(0.54 + noise() * 0.06);
      card(
        root,
        axis,
        edge,
        v(-0.04, 0.02 * rand(), 0.015 * noise()),
        i === 2 ? 3 : i === 0 ? 1 : 0,
        color(0xbecc9d, 1.18),
        color(0xfffddd, 1.52),
        i % 2 ? 1 : -1,
        true,
      );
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
  trunk.finish(root, kind === 'maple' || pine ? barkMaterial() : kind === 'rock' ? granite : stone);
  if (kind === 'lantern') extra.finish(root, lamp);
  if (kind === 'maple' || pine || kind === 'grass') extra.finish(root, canopy(kind));
  return root;
}
