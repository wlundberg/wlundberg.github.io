import * as T from './three.module.min.js';
import { axis, level, seed, width, deck, bridges, L, tau, clamp, smooth, height } from './pass.js';
const { sin, cos, abs, min, max } = Math;
const V = T.Vector3;
export function mesh(vertices, indices, colors, uv, material) {
  const g = new T.BufferGeometry();
  for (const [name, arr, size] of [
    ['position', vertices, 3],
    ['color', colors, 3],
    ['uv', uv, 2],
  ])
    if (arr) g.setAttribute(name, new T.Float32BufferAttribute(arr, size));
  g.setIndex(indices);
  g.computeVertexNormals();
  const m = new T.Mesh(g, material);
  m.receiveShadow = true;
  return m;
}
function paving(rock) {
  const canvas = document.createElement('canvas'),
    r = seed(5896),
    size = 768;
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d');
  c.fillStyle = rock ? '#887c72' : '#e2c99e';
  c.fillRect(0, 0, size, size);
  function scuff(n, len) {
    for (let i = 0; i < n; i++) {
      const x = r() * size,
        y = r() * size;
      c.fillStyle = r() < 0.5 ? '#46241816' : '#ffffde32';
      c.beginPath();
      c.ellipse(x, y, len * r() + 0.6, len * r() * 0.5 + 0.7, r() * 2, 0, tau);
      c.fill();
    }
  }
  if (rock) {
    for (let j = 0; j < 9; j++)
      for (let i = -1; i < 7; i++) {
        let x = Math.floor(((i + (j % 2) * 0.5) * size) / 6),
          y = (j * size) / 9;
        let w = size / 6,
          h = size / 9,
          d = r() * 6 + 2;
        c.fillStyle = ['#dccab2', '#e1d3bb', '#d8c8b3', '#e6d6ba', '#cfc4b4'][Math.floor(r() * 5)];
        c.beginPath();
        c.moveTo(x + d, y);
        c.lineTo(x + w - d, y);
        c.lineTo(x + w - 1, y + d);
        c.lineTo(x + w - 1, y + h - 4);
        c.lineTo(x + w - d, y + h - 2);
        c.lineTo(x + 2, y + h - 2);
        c.lineTo(x + 1, y + d);
        c.closePath();
        c.fill();
        c.strokeStyle = '#fff3ce9e';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(x + 2, y + h - 7);
        c.lineTo(x + 2, y + d);
        c.lineTo(x + d, y + 1);
        c.lineTo(x + w - 6, y + 1);
        c.stroke();
      }
  } else {
    for (let j = 0; j < 280; j++) {
      let x = r() * size,
        y = r() * size;
      c.fillStyle = r() < 0.5 ? '#bd81430f' : '#ffeba01c';
      c.beginPath();
      c.ellipse(x, y, 28 + r() * 43, 45 + r() * 62, r() * 2, 0, tau);
      c.fill();
    }
    scuff(420, 7);
  }
  scuff(8200, 1.9);
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
const dirt = new T.MeshStandardMaterial({ map: paving(false), vertexColors: true, roughness: 1 });
const stone = new T.MeshStandardMaterial({ map: paving(true), vertexColors: true, roughness: 0.89 });
const block = new T.BoxGeometry(1, 1, 1);
export function blocks(list, parent) {
  if (!list.length) return;
  const m = new T.InstancedMesh(block, new T.MeshStandardMaterial({ roughness: 0.9 }), list.length),
    obj = new T.Object3D();
  list.forEach(([x, y, z, w, h, d, color, angle = 0, pitch = 0], i) => {
    obj.position.set(x, y, z);
    obj.rotation.set(pitch, angle, 0, 'YXZ');
    obj.scale.set(w, h, d);
    obj.updateMatrix();
    m.setMatrixAt(i, obj.matrix);
    m.setColorAt(i, new T.Color(color));
  });
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
}
export function terrain(group, from, to) {
  const r = seed(from + 509);
  for (const bridge of [false, true]) {
    const pos = [],
      rgb = [],
      uv = [],
      idx = [];
    let last = -1;
    for (let z = from; z <= to; z += 0.5) {
      const s = min(to, z);
      const here = deck(s + 0.01) === bridge,
        prev = deck(s - 0.5) === bridge;
      if (!here && !prev) {
        last = -1;
        continue;
      }
      const start = pos.length / 3,
        center = axis(s),
        limit = width(s);
      const spread = 4.05 + 0.55 * sin(0.23 * s) + 0.17 * sin(0.51 * s);
      const steps = bridge ? 24 : 60;
      for (let j = 0; j <= steps; j++) {
        const u = (j / steps) * 2 - 1;
        const x = bridge
          ? u * 5.7
          : u * 12.3 + (abs(u) > 0.77 ? Math.sign(u) * ((abs(u) - 0.77) * 16) ** 2 : 0);
        const edge = smooth((abs(x) - limit) / 4),
          bump = sin(s * 0.27 + x * 0.5) + 0.6 * cos(x * 2.7 + 0.3 * s);
        const dist = x + 0.32 * sin(0.27 * s),
          blend = smooth((abs(dist) - spread + r() * 0.54 + 0.85) / 1.44);
        const y = bridge
          ? height(s)
          : level(s, x) +
            min(1, edge * 2) * (0.65 * bump + 0.75) -
            smooth((abs(x) - limit - 1) / 7) * (6 + 6 * cos(s * 0.048 + x * 0.034)) +
            sin(s * 0.095) * edge;
        pos.push(center + x, y, -s);
        const color = new T.Color('#fff8e4');
        if (!bridge) {
          const grow = new T.Color('#90ce56').lerp(new T.Color('#4fba5b'), clamp(0.27 * bump + 0.5, 0, 1));
          if (edge) grow.lerp(new T.Color('#64695e'), smooth((abs(x) - limit - 2) / 4));
          color.lerp(grow, blend);
          color.multiplyScalar((0.89 + 0.1 * r() + 0.045 * bump) * (1 - edge * 0.21));
        } else color.multiplyScalar(0.94 + 0.05 * sin(s + x));
        rgb.push(color.r, color.g, color.b);
        uv.push(x / 8, s / 8);
        if (j && last !== -1 && prev)
          idx.push(last + j - 1, last + j, start + j - 1, start + j - 1, last + j, start + j);
      }
      last = start;
    }
    if (idx.length) group.add(mesh(pos, idx, rgb, uv, bridge ? stone : dirt));
  }
  const parts = [];
  for (let s = from; s < to; s += 1) {
    const m = s + 0.5,
      x = axis(m),
      y = height(m),
      a = axis(s + 1) - axis(s),
      b = height(s + 1) - height(s);
    const ang = -Math.atan(a),
      phi = Math.atan(b / Math.hypot(a, 1)),
      len = Math.hypot(a, b, 1) + 0.09;
    if (!deck(m)) continue;
    parts.push([x, y - 0.295, -m, 11.44, 0.55, 1.13, '#595765', 0, Math.atan(b)]);
    for (const d of [-1, 1]) {
      const k = x + d * 5.47;
      parts.push(
        [k, y + 0.22, -m, 0.38, 0.48, len, '#9b7262', ang, phi],
        [k, y + 0.47, -m, 0.55, 0.13, len, '#e3cfaa', ang, phi],
      );
      if (s % 4 === 0)
        parts.push(
          [k, y + 0.39, -m, 0.66, 0.97, 0.65, '#995143', ang],
          [k, y + 0.87, -m, 0.76, 0.14, 0.74, '#e8c89f', ang],
          [k, y + 0.99, -m, 0.48, 0.13, 0.46, '#754232', ang],
        );
      if (s % 8 === 0) parts.push([k - d * 0.7, y - 10, -m, 1.5, 19, 1.65, '#665957', ang]);
    }
  }
  blocks(parts, group);
}
