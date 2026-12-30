import * as T from './three.module.min.js';
import { axis, level, seed, width, deck, bridges, L, tau, clamp, smooth, height, hazardX } from './pass.js';
import { garden } from './garden.js';
import { blocks } from './stone.js';
const { sin, cos, abs, min, max } = Math;
const tex = document.createElement('canvas');
tex.width = tex.height = 96;
const pen = tex.getContext('2d'),
  g = pen.createRadialGradient(48, 48, 1, 48, 48, 47);
for (const [x, a] of [
  [0, 1],
  [0.25, 0.78],
  [0.55, 0.29],
  [1, 0],
])
  g.addColorStop(x, 'rgba(255,255,255,' + a + ')');
pen.fillStyle = g;
pen.fillRect(0, 0, 96, 96);
const halo = new T.CanvasTexture(tex),
  plane = new T.PlaneGeometry(1, 1);
export function shadow(w, h) {
  const m = new T.Mesh(
    plane,
    new T.MeshBasicMaterial({
      map: halo,
      color: '#1c0c25',
      depthWrite: false,
      transparent: true,
      opacity: 0.66,
    }),
  );
  m.rotation.x = -Math.PI * 0.5;
  m.scale.set(w, h, 1);
  return m;
}
function model(parent, shape, color, x, y, z, unlit = false) {
  const m = new T.Mesh(
    shape,
    unlit ? new T.MeshBasicMaterial({ color }) : new T.MeshStandardMaterial({ color, roughness: 0.72 }),
  );
  m.castShadow = !unlit;
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
function idol() {
  const loop = new T.Group();
  const a = model(loop, new T.TorusGeometry(0.322, 0.068, 7, 26), '#ffb81d', 0, 0, 0);
  a.material.emissive.set('#ae5010');
  model(loop, new T.TorusGeometry(0.273, 0.019, 6, 24), '#fffa8a', 0, 0, 0, true);
  const gem = model(loop, new T.OctahedronGeometry(0.198), '#fff7a1', 0, 0, 0, true);
  gem.scale.set(0.73, 1.34, 0.73);
  const light = new T.Sprite(
    new T.SpriteMaterial({
      map: halo,
      transparent: true,
      color: '#ff8e0b',
      opacity: 0.68,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  light.scale.setScalar(1.38);
  loop.add(light);
  return loop;
}
function log(span) {
  const root = new T.Group();
  const parts = [];
  const beam = model(root, new T.CylinderGeometry(0.37, 0.45, span * 2, 11), '#703522', 0, 0.49, 0);
  beam.rotation.z = Math.PI / 2;
  for (const d of [-1, 1]) {
    const x = d * (span - 0.28);
    parts.push([x, 0.56, 0, 0.24, 1.23, 0.25, '#4e231b'], [x, 1.17, 0, 0.29, 0.12, 0.32, '#d7a260']);
    for (let i = 0; i < 3; i++) {
      const band = model(
        root,
        new T.CylinderGeometry(0.469, 0.469, i === 1 ? 0.37 : 0.062, 11),
        i === 1 ? '#cc3316' : '#ffb138',
        x - d * (0.28 + i * 0.19),
        0.5,
        0,
      );
      band.rotation.z = Math.PI / 2;
    }
  }
  for (let x = 0; x < span - 0.76; x += 2.6) {
    const arrow = (u) => {
      for (const d of [-1, 1]) {
        const chevron = model(
          root,
          new T.BoxGeometry(0.49, 0.12, 0.12),
          '#ffe9a7',
          u + d * 0.17,
          0.53,
          0.416,
          true,
        );
        chevron.rotation.z = (-d * Math.PI) / 4;
      }
    };
    arrow(x);
    if (x > 0) arrow(-x);
  }
  blocks(parts, root);
  return root;
}
function bird() {
  const root = new T.Group(),
    wings = [];
  const egg = new T.SphereGeometry(1, 12, 8);
  model(root, egg, '#6a241f', 0, 0, 0).scale.set(0.31, 0.28, 0.66);
  model(root, egg, '#fff4cc', 0, 0.15, 0.4).scale.setScalar(0.255);
  model(root, new T.ConeGeometry(0.115, 0.36, 9), '#ff9b0a', 0, 0.11, 0.68).rotation.x = 1.96;
  for (const side of [-1, 1]) {
    model(root, egg, '#161126', side * 0.12, 0.21, 0.6).scale.setScalar(0.045);
    const pivot = new T.Group();
    wings.push(pivot);
    root.add(pivot);
    for (let i = 0; i < 6; i++) {
      const m = model(
        pivot,
        egg,
        i === 0 ? '#ce5726' : i < 4 ? '#76332b' : '#302334',
        side * (1 - i * 0.09),
        0.08,
        0.24 - i * 0.17,
      );
      m.scale.set(1.04 - i * 0.08, 0.079, 0.19);
      m.rotation.y = side * (0.35 + i * 0.048);
    }
  }
  return { root, wings };
}

export function objects(scene) {
  const pools = {},
    counts = {},
    stone = garden('rock', 5),
    coin = idol();
  function add(key, make) {
    const pool = (pools[key] ??= []);
    const n = (counts[key] = (counts[key] ?? 0) + 1);
    if (n > pool.length) {
      const sprite = make();
      pool.push(sprite);
      scene.add(sprite.root);
    }
    return pool[n - 1];
  }
  const rockmat = new T.MeshStandardMaterial({ color: '#695457', roughness: 1, flatShading: true });
  const rollGeo = new T.DodecahedronGeometry(1, 1);
  return (ride, t) => {
    for (const key in pools) counts[key] = 0;
    for (const a of ride.items) {
      const d = a.s - ride.s;
      if (d > 78) break;
      if (d < -5 || (a.used && a.kind === 'sun')) continue;
      const x = hazardX(a, d),
        y = level(a.s, x),
        type = a.kind;
      const element = add(type === 'trunk' ? type + a.r : type, () => {
        if (type === 'hawk') return bird();
        let root;
        if (type === 'sun') root = coin.clone();
        if (type === 'trunk') root = log(a.r);
        if (type === 'rock') root = stone.clone();
        if (type === 'roll') {
          root = new T.Mesh(rollGeo, rockmat);
          root.castShadow = true;
        }
        return { root };
      });
      const { root } = element;
      root.visible = true;
      root.position.set(axis(a.s) + x, y, -a.s);
      if (type === 'sun') {
        root.position.y += a.y + 0.093 * sin(t * 3 + a.s);
        root.rotation.y = 0.65 * sin(t * 2 + a.s * 0.3);
      } else if (type === 'hawk') {
        root.position.y += 1.38 + smooth((d - 2) / 23) * 5 + 0.2 * cos(t * 5);
        element.wings.forEach((g, i) => (g.rotation.z = (i * 2 - 1) * (0.18 + 0.51 * sin(t * 11))));
        root.rotation.y = -a.sign * smooth((d - 3) / 10) * 0.75;
      } else if (type === 'rock') root.scale.set(2 * a.r, 3.8 * a.r, 2.4 * a.r);
      else if (type === 'roll') {
        root.scale.setScalar(a.r);
        root.rotation.z = -x / a.r;
        root.position.y += a.r * 0.94;
      }
      if (type === 'rock' || type === 'roll')
        root.scale.multiplyScalar(0.001 + 0.999 * smooth((d + 3) / 2.6));
      if (type !== 'sun') {
        const sh = add('shade', () => ({ root: shadow(1, 1) })).root;
        sh.visible = true;
        sh.rotation.z = 0;
        sh.position.set(root.position.x, y + 0.055, -a.s);
        sh.scale.set(a.r * 2.7, type === 'trunk' ? 1.5 : a.r * 1.95, 1);
      }
    }
    for (const key in pools)
      for (let i = counts[key]; i < pools[key].length; i++) pools[key][i].root.visible = false;
  };
}
