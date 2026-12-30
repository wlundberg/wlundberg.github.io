import { terrain } from './models.js';
import { texture, eagle, plume, bronze } from './art.js';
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
  const gold = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.36,
    metalness: 0.16,
    emissive: '#dd7309',
    emissiveIntensity: 0.49,
  });
  for (const name of ['Crane', 'Wing', 'Wing']) {
    const part = terrain.getObjectByName(name).clone();
    part.material = gold;
    if (loop.children.length === 2) part.scale.x = -1;
    loop.add(part);
  }
  const light = new T.Sprite(
    new T.SpriteMaterial({
      map: halo,
      color: '#ffbf52',
      opacity: 0.39,
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
    }),
  );
  light.scale.setScalar(1.34);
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
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const cord = model(
        root,
        new T.TorusGeometry(0.416 + sign * 0.026, 0.035, 5, 14),
        i === 1 ? '#64211a' : '#d1974b',
        sign * (span - 0.79 - 0.08 * i),
        0.49,
        0,
      );
      cord.rotation.y = Math.PI / 2;
    }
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
  const splinters = new T.InstancedMesh(
    new T.BoxGeometry(0.115, 0.69, 0.095),
    new T.MeshStandardMaterial({ color: '#e38a4a' }),
    32,
  );
  splinters.frustumCulled = false;
  scene.add(splinters);
  const piece = new T.Object3D();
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
    splinters.count = 0;
    for (const a of ride.items) {
      const d = a.s - ride.s;
      if (d > 78) break;
      if (d < -7 || (a.used && ['seal', 'sun'].includes(a.kind))) continue;
      if (a.kind === 'screen' && a.used) {
        const u = ride.elapsed - a.broken;
        if (u >= 0 && u < 0.57)
          for (let k = 0; k < 32; k++) {
            const sign = k % 2 ? -1 : 1;
            piece.position.set(
              axis(a.s) + a.x + sign * (0.09 * (k % 16) + u * (2.5 + 2 * cos(k))),
              level(a.s, a.x) + 1 + sin(k * 1.35) + u * (4 + 1.6 * cos(k)) - 8 * u * u,
              -a.s - u * (7 + 3 * cos(k * 0.78)),
            );
            piece.rotation.set(k + u * 5, -u * 8, k * u);
            piece.scale.setScalar(1 - u / 0.57);
            piece.updateMatrix();
            splinters.setMatrixAt(k, piece.matrix);
            splinters.count = k + 1;
          }
        splinters.instanceMatrix.needsUpdate = true;
        continue;
      }
      const x = hazardX(a, d),
        y = level(a.s, x),
        type = a.kind;
      const element = add(type === 'trunk' ? type + a.r : type, () => {
        if (type === 'hawk') return bird();
        let root;
        if (type === 'sun') {
          root = coin.clone();
          root.scale.setScalar(0.76);
        }
        if (type === 'screen' || type === 'seal') {
          root = terrain.getObjectByName(type === 'screen' ? 'Screen' : 'Seal').clone();
          root.material = new T.MeshStandardMaterial({
            vertexColors: true,
            side: T.DoubleSide,
            roughness: 0.5,
            emissive: type === 'seal' ? '#187674' : '#090401',
          });
          root.castShadow = true;
          if (type === 'seal') {
            const spark = new T.Sprite(
              new T.SpriteMaterial({
                map: halo,
                color: '#4afddb',
                depthWrite: false,
                transparent: true,
                opacity: 0.5,
                blending: T.AdditiveBlending,
              }),
            );
            spark.scale.setScalar(2.4);
            root.add(spark);
          }
        }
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
      if (type === 'screen') root.scale.setScalar(1);
      if (type === 'seal') {
        root.position.y += a.y + 0.11 * sin(t * 4);
        root.rotation.y = 0.56 * sin(t * 2);
        root.scale.setScalar(1.34);
      } else if (type === 'sun') {
        root.position.y += a.y + 0.093 * sin(t * 3 + a.s);
        root.rotation.y = 0.34 * sin(t * 2 + a.s * 0.3);
        const angle = 0.13 + 0.63 * sin(t * 7 + a.s);
        root.children[1].rotation.z = angle;
        root.children[2].rotation.z = -angle;
      } else if (type === 'hawk') {
        root.position.y += 1.12 + smooth((d - 2) / 15) * 3.87 + 0.2 * cos(t * 5);
        element.wings.forEach((g, i) => (g.rotation.z = (i * 2 - 1) * (0.18 + 0.51 * sin(t * 11))));
        root.rotation.y = -a.sign * smooth((d - 3) / 10) * 0.75;
      } else if (type === 'rock') root.scale.set(2 * a.r, 3.8 * a.r, 2.4 * a.r);
      else if (type === 'roll') {
        root.scale.setScalar(a.r);
        root.rotation.z = -x / a.r;
        root.position.y += a.r * 0.94;
      }
      if (type === 'rock' || type === 'roll' || type === 'screen')
        root.scale.multiplyScalar(0.001 + 0.999 * smooth((d + 3) / 2.6));
      if (type !== 'sun' && type !== 'seal') {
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
