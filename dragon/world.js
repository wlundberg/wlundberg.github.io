import { guardian, patina, masonry } from './art.js';
import * as T from './three.module.min.js';
import {
  axis,
  level,
  seed,
  width,
  deck,
  bridges,
  L,
  tau,
  clamp,
  smooth,
  height,
  gates,
  heading,
  mod,
} from './pass.js';
import { temples, terrain } from './models.js';
import { texture } from './art.js';

// A repeating, chipped stone tile. Keep the big planes readable at console resolution.
function flagstones(bridge) {
  const rand = seed(bridge ? 801 : 3701),
    sheet = document.createElement('canvas');
  sheet.width = sheet.height = 192;
  const c = sheet.getContext('2d');
  c.fillStyle = bridge ? '#30445a' : '#435b76';
  c.fillRect(0, 0, 192, 192);
  function polygon(ink, points) {
    c.fillStyle = ink;
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    c.closePath();
    c.fill();
  }
  for (let row = 0; row < 8; row++) {
    let left = 0;
    for (let col = 0; col < 6; col++) {
      const w = (col === 5 ? 192 : Math.round((col + 1) * 32 + rand() * 12 - 6)) - left;
      const shade = rand() * 11,
        light = bridge ? 45 : 59;
      const color = (b) => 'hsl(' + (bridge ? 201 : 198) + ' 29% ' + (light + shade + b) + '%)';
      for (const tile of [-192, 0]) {
        c.save();
        c.translate(left + tile + (row % 2) * 15, row * 24);
        polygon(color(-14), [
          [0, 4],
          [4, 0],
          [w - 4, 0],
          [w - 1, 2],
          [w - 1, 20],
          [w - 4, 23],
          [3, 23],
          [0, 20],
        ]);
        polygon(color(14), [
          [0, 4],
          [4, 0],
          [w - 4, 0],
          [w - 1, 2],
          [4, 17],
          [0, 19],
        ]);
        polygon(color(0), [
          [2, 4],
          [5, 2],
          [w - 5, 1],
          [w - 2, 4],
          [w - 3, 18],
          [w - 5, 21],
          [4, 21],
          [1, 18],
        ]);
        c.restore();
      }
      for (let j = 0; j < 68; j++) {
        c.fillStyle = color(rand() * 14 - 8);
        c.fillRect(
          (left + (row % 2) * 15 + Math.floor(3 + rand() * (w - 7))) % 192,
          row * 24 + 3 + Math.floor(rand() * 16),
          1 + rand() * 3,
          1,
        );
      }
      left += w;
    }
  }
  const map = new T.CanvasTexture(sheet);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  map.magFilter = T.NearestFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  return map;
}
function buildPass() {
  const stones = { pavement: flagstones(false), slate: flagstones(true) };
  const road = [];
  terrain.traverse((m) => {
    if (!m.isMesh || !m.name.startsWith('R')) return;
    const from = Number(m.name.slice(1, 4)),
      key = m.name.slice(4).toLowerCase();
    const layer = m.clone();
    const relief =
      key === 'paint'
        ? {}
        : stones[key]
          ? { map: stones[key] }
          : { map: texture(key), normalMap: texture(key, true), normalScale: new T.Vector2(0.7, 0.7) };
    layer.material = new T.MeshStandardMaterial({
      ...relief,
      roughness: 0.88,
      side: T.DoubleSide,
      vertexColors: true,
    });
    layer.material.color.setScalar(
      { pavement: 1.04, slate: 1.22, grass: 2.14, granite: 2.13, wall: 1.55 }[key] || 1,
    );
    if (key === 'grass') layer.material.color.multiply(new T.Color(0.53, 1.58, 0.95));
    if (key === 'granite') layer.material.color.multiply(new T.Color(0.64, 1.15, 1.65));
    layer.receiveShadow = true;
    layer.castShadow = ['paint', 'wall'].includes(key);
    (road[from] ??= []).push(layer);
  });
  return road;
}
import { garden } from './garden.js';
const { sin, cos, abs, min, max } = Math;
const platform = new T.CylinderGeometry(8, 12, 24, 10);
export function createWorld(scene) {
  const models = { guardian: new T.Mesh(guardian, patina) };
  for (const kind of ['pine', 'maple', 'rock', 'lantern', 'grass']) models[kind] = garden(kind, 45);
  const road = buildPass();
  for (const name of ['Gate', 'Tower', 'Monastery'])
    models[name.toLowerCase()] = temples.getObjectByName(name);
  const sections = [];
  const hallGround = masonry;
  const wallUV = platform.getAttribute('uv');
  for (let i = 0; i < wallUV.count; i++) wallUV.setXY(i, wallUV.getX(i) * 8, wallUV.getY(i) * 5);
  for (let from = 0; from < L; from += 60) {
    const root = new T.Group();
    scene.add(root);
    sections.push({ from, root });
    root.add(...road[from]);
    const items = {},
      rng = seed(253 + from);
    const put = (kind, s, x, size = 1, angle = 0, y = level(s, x)) => {
      const matrix = new T.Matrix4().makeRotationY(angle);
      matrix.scale(new T.Vector3(size, size, size));
      matrix.setPosition(axis(s) + x, y, -s);
      (items[kind] ??= []).push(matrix);
    };
    for (const s of gates) if (s >= from && s < from + 60) put('gate', s, 0, 1.29, 0, height(s) - 0.12);
    for (const door of gates) {
      const s = door - 3.85;
      if (s >= from && s < from + 60)
        for (const d of [-1, 1]) put('guardian', s, d * 5.84, 1.16, -0.42 * d, height(s) - 0.12);
    }
    for (let n = 0; n < 60; n++) {
      const s = from + n;
      if (deck(s)) {
        if (s % 16 === 0 && !gates.some((v) => abs(v - s) < 6))
          for (const side of [-1, 1])
            put('lantern', s, (width(s) + 0.74) * side, 0.98, 0, level(s, side * width(s)) + 0.51);
        continue;
      }
      for (const side of [-1, 1]) {
        const limit = width(s);
        if (!gates.some((v) => abs(v - s + 1.5) < 4.9)) {
          if (rng() < 0.16)
            put(
              rng() < (s < 119 ? 0.23 : s < 252 ? 0.7 : s < 419 ? 0.91 : 0.4) ? 'pine' : 'maple',
              s,
              side * (limit + 1 + rng() * 0.86),
              0.77 + rng() * 0.57,
              tau * rng(),
            );
          else if (rng() < 0.19) put('rock', s, side * (limit + 1.15), 1.13 + rng() * 1.1, rng() * tau);
          if ((s + 4) % 18 === 0 && !gates.some((v) => abs(v - s - 4) < 3.5))
            put('lantern', s, (limit + 0.56) * side, 1, 0.2);
        }
        for (let i = 0; i < 4; i++) {
          let x = side * (limit + 0.36 + rng() * 1.97),
            q = s + rng();
          if (!deck(q)) put('grass', q, x, 0.46 + rng() * 0.79, rng() * tau, level(q, x) - 0.088);
        }
        if (rng() < 0.29)
          put('rock', s, (limit + 0.44 + rng() * 1.6) * side, 0.11 + rng() * 0.37, rng() * tau);
      }
    }
    for (const [s, side, off, y, kind, size] of [
      [27, -1, 18, 0, 'tower', 1.22],
      [53, 1, 25, 0, 'monastery', 1],
      [85, -1, 19, -1, 'tower', 1.2],
      [136, 1, 18, 1, 'tower', 1],
      [181, -1, 26, -2, 'monastery', 1.04],
      [215, 1, 25, -1, 'monastery', 1.21],
      [240, -1, 16, 2, 'tower', 0.87],
      [285, 1, 18, 1, 'tower', 1.41],
      [344, -1, 25, 1, 'monastery', 1.2],
      [370, 1, 20, 2, 'tower', 1.35],
      [443, 1, 21, 0, 'tower', 1.24],
      [480, -1, 27, -2, 'monastery', 1.34],
      [520, 1, 16, -2, 'tower', 1.23],
      [572, -1, 22, -1, 'monastery', 1.45],
    ]) {
      if (s < from || s >= from + 60) continue;
      let base = height(s) + y;
      put(kind, s, side * off, size, -side * 0.52, base);
      const p = new T.Mesh(platform, hallGround);
      p.scale.setScalar(size * (kind === 'tower' ? 0.63 : 1.44));
      p.position.set(axis(s) + side * off, base - 12 * p.scale.y - 1, -s);
      root.add(p);
    }
    // Instance the garden in short sections so distant foliage costs no draw calls.
    for (const [key, list] of Object.entries(items)) {
      if (key === 'gate') {
        for (const matrix of list) {
          const m = models.gate.clone();
          matrix.decompose(m.position, m.quaternion, m.scale);
          m.castShadow = true;
          m.receiveShadow = true;
          root.add(m);
          (root.userData.gates ??= []).push(m);
        }
        continue;
      }
      models[key].traverse((part) => {
        if (!part.isMesh) return;
        const batch = new T.InstancedMesh(part.geometry, part.material, list.length);
        list.forEach((m, i) => batch.setMatrixAt(i, m));
        batch.castShadow = !['grass', 'monastery', 'tower'].includes(key);
        batch.receiveShadow = true;
        root.add(batch);
      });
    }
  }
  return (s) => {
    for (const { root, from } of sections) {
      const shift = L * Math.round((s - from - 30) / L),
        d = from + shift - s;
      root.visible = d < 127 && d > -84;
      root.position.z = -shift;
      for (const g of root.userData.gates || []) g.visible = -g.position.z + shift - s > -3.7;
    }
  };
}
