import { sunring, texture, eagle, plume, bronze } from './art.js';
import * as T from './three.module.min.js';
import { axis, level, seed, width, deck, bridges, L, tau, clamp, smooth, height, hazardX } from './pass.js';
import { garden } from './garden.js';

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
  const seal = new T.Mesh(
    sunring,
    new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.18,
      roughness: 0.25,
      emissive: '#ff8b12',
      emissiveIntensity: 0.47,
    }),
  );
  loop.add(seal);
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
const bark = texture('granite');
function log(span) {
  const root = new T.Group();
  const beam = model(root, new T.CylinderGeometry(0.37, 0.45, span * 2, 22), '#703522', 0, 0.49, 0);
  beam.material.map = bark;
  beam.material.color.set('#ee8d45');
  beam.rotation.z = Math.PI / 2;
  for (const d of [-1, 1]) {
    const x = d * (span - 0.28);
    const brass = new T.Mesh(bronze, metal);
    brass.position.set(x, 0.49, 0);
    brass.castShadow = true;
    root.add(brass);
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

  return root;
}
const metal = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.22, roughness: 0.27 });
const plumage = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
function bird() {
  const root = new T.Mesh(eagle, plumage),
    wings = [];
  root.castShadow = true;
  for (const d of [-1, 1]) {
    const wing = new T.Mesh(plume, plumage);
    wing.scale.x = d;
    wing.castShadow = true;
    root.add(wing);
    wings.push(wing);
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
  const rollGeo = new T.DodecahedronGeometry(1, 2);
  rockmat.color.set('#d6d6ef');
  rockmat.map = texture('granite');
  rockmat.normalMap = texture('granite', true);
  rockmat.flatShading = false;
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
