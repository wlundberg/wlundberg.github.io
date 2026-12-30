import * as T from './three.module.min.js';

// Compact Blender mesh. Each 12-byte vertex carries its position, normal and paint.
async function carving(name) {
  const response = await fetch(new URL(name + '.bin', import.meta.url));
  if (!response.ok) throw new Error('Missing carving ' + name);
  const bytes = await response.arrayBuffer();
  const data = new DataView(bytes),
    n = data.getUint32(0, true);
  const position = [],
    color = [],
    normal = [],
    uv = [];
  for (let i = 0; i < n; i++) {
    let j = 4 + 12 * i;
    for (let k = 0; k < 3; k++) {
      position.push(data.getInt16(j + k * 2, true) / 5000);
      normal.push(data.getInt8(j + 6 + k) / 126);
      color.push((data.getUint8(j + 9 + k) / 255) ** 2.2);
    }
    const [x, y, z] = position.slice(-3);
    uv.push((x + z * 0.55) * 0.63, (y - z * 0.4) * 0.63);
  }
  const mesh = new T.BufferGeometry();
  for (const [key, a, size] of [
    ['position', position, 3],
    ['normal', normal, 3],
    ['color', color, 3],
    ['uv', uv, 2],
  ])
    mesh.setAttribute(key, new T.Float32BufferAttribute(a, size));
  mesh.setIndex(new T.BufferAttribute(new Uint16Array(bytes, 4 + n * 12), 1));
  return mesh;
}
const maps = new Map();
async function loadSurface(name) {
  const t = await new T.TextureLoader().loadAsync(new URL(name + '.webp', import.meta.url).href);
  if (!name.endsWith('_n')) t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 6;
  maps.set(name, t);
}
export function texture(name, normal = false) {
  return maps.get(name + (normal ? '_n' : ''));
}
// Keep the loading screen visible until all five texture pairs can be drawn.
const assets = ['guardian', 'sunring', 'eagle', 'plume', 'bronze'];
const surfaces = ['pavement', 'grass', 'wall', 'granite', 'slate'];
export const [guardian, sunring, eagle, plume, bronze] = await Promise.all([
  ...assets.map(carving),
  ...surfaces.flatMap((name) => [loadSurface(name), loadSurface(name + '_n')]),
]);
export const patina = new T.MeshStandardMaterial({
  vertexColors: true,
  normalMap: texture('granite', true),
  normalScale: new T.Vector2(0.4, 0.4),
  roughness: 0.72,
});
export const masonry = new T.MeshStandardMaterial({
  map: texture('wall'),
  normalMap: texture('wall', true),
  normalScale: new T.Vector2(0.69, 0.69),
  roughness: 0.82,
});
