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
import { mesh, terrain } from './stone.js';
import { architecture } from './architecture.js';
import { garden } from './garden.js';
const { sin, cos, abs, min, max } = Math;
const platform = new T.CylinderGeometry(8, 12, 24, 10);
export function createWorld(scene) {
  const models = { guardian: new T.Mesh(guardian, patina) };
  for (const kind of ['pine', 'maple', 'rock', 'lantern', 'grass']) models[kind] = garden(kind, 45);
  for (const kind of ['pagoda', 'gate']) models[kind] = architecture(kind);
  const sections = [];
  const hallGround = masonry;
  const wallUV = platform.getAttribute('uv');
  for (let i = 0; i < wallUV.count; i++) wallUV.setXY(i, wallUV.getX(i) * 8, wallUV.getY(i) * 5);
  for (let from = 0; from < L; from += 60) {
    const root = new T.Group();
    scene.add(root);
    sections.push({ from, root });
    terrain(root, from, from + 60);
    const items = {},
      rng = seed(253 + from);
    const put = (kind, s, x, size = 1, angle = 0, y = level(s, x)) => {
      const matrix = new T.Matrix4().makeRotationY(angle);
      matrix.scale(new T.Vector3(size, size, size));
      matrix.setPosition(axis(s) + x, y, -s);
      (items[kind] ??= []).push(matrix);
    };
    for (const s of gates) if (s >= from && s < from + 60) put('gate', s, 0, 1, 0, height(s) - 0.12);
    for (const door of gates) {
      const s = door - 3.85;
      if (s >= from && s < from + 60)
        for (const d of [-1, 1]) put('guardian', s, d * 6.86, 1.31, -0.42 * d, height(s) - 0.12);
    }
    for (let n = 0; n < 60; n++) {
      const s = from + n;
      if (deck(s)) continue;
      for (const side of [-1, 1]) {
        const limit = width(s);
        if (!gates.some((v) => abs(v - s + 1.5) < 4.9)) {
          if (rng() < 0.16)
            put(
              rng() < 0.53 ? 'pine' : 'maple',
              s,
              side * (limit + 1 + rng() * 0.86),
              0.77 + rng() * 0.57,
              tau * rng(),
            );
          else if (rng() < 0.19) put('rock', s, side * (limit + 1.15), 1.2 + rng() * 2, rng() * tau);
          if ((s + 4) % 18 === 0 && !gates.some((v) => abs(v - s - 4) < 3.5))
            put('lantern', s, (limit + 0.56) * side, 1, 0.2);
        }
        for (let i = 0; i < 4; i++) {
          let x = side * (4.25 + rng() * (limit - 2.9)),
            q = s + rng();
          if (!deck(q)) put('grass', q, x, 0.46 + rng() * 0.79, rng() * tau, level(q, x) - 0.038);
        }
        if (rng() < 0.29) put('rock', s, (4.4 + rng() * 3) * side, 0.11 + rng() * 0.37, rng() * tau);
      }
    }
    for (const [s, side, off, y] of [
      [37, -1, 25, -1],
      [94, 1, 28, 2],
      [182, -1, 32, -1],
      [247, -1, 26, 4],
      [349, 1, 32, -1],
      [415, 1, 24, 1],
      [496, -1, 22, 0],
      [570, 1, 20, -2],
    ]) {
      if (s < from || s >= from + 60) continue;
      put('pagoda', s, side * off, 0.86 + rng() * 0.36, rng(), y);
      const p = new T.Mesh(platform, hallGround);
      p.position.set(axis(s) + side * off, y - 12, -s);
      root.add(p);
    }
    // Instance the garden in short sections so distant foliage costs no draw calls.
    for (const [key, list] of Object.entries(items)) {
      models[key].traverse((part) => {
        if (!part.isMesh) return;
        const batch = new T.InstancedMesh(part.geometry, part.material, list.length);
        list.forEach((m, i) => batch.setMatrixAt(i, m));
        batch.castShadow = !['grass', 'pagoda'].includes(key);
        batch.receiveShadow = true;
        root.add(batch);
      });
    }
  }
  return (s) => {
    for (const { root, from } of sections) {
      const shift = L * Math.round((s - from - 30) / L),
        d = from + shift - s;
      root.visible = d < 112 && d > -84;
      root.position.z = -shift;
    }
  };
}
