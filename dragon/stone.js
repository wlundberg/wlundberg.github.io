import { texture, masonry } from './art.js';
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
const trackMat = (name, relief, roughness) =>
  new T.MeshStandardMaterial({
    map: texture(name),
    normalMap: texture(name, true),
    normalScale: new T.Vector2(relief, relief),
    vertexColors: true,
    roughness,
  });
const dirt = trackMat('pavement', 0.94, 0.92),
  stone = trackMat('slate', 0.82, 0.67);
const growth = texture('grass'),
  growthNormal = texture('grass', true);
dirt.onBeforeCompile = (shader) => {
  shader.uniforms.growth = { value: growth };
  shader.uniforms.growthNormal = { value: growthNormal };
  shader.vertexShader =
    'attribute float fringe;varying float vBank;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBank=fringe;');
  shader.fragmentShader =
    'varying float vBank;uniform sampler2D growth,growthNormal;\n' +
    shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
   vec4 pavingTex=texture2D(map,vMapUv);
   vec4 grassTex=texture2D(growth,vMapUv*1.72);
   float trailEdge=smoothstep(.04,.97,vBank+.75*(grassTex.r-pavingTex.r));
   diffuseColor*=mix(pavingTex*vec4(1.05,1.22,1.38,1.),grassTex*vec4(1.3,1.69,1.38,1.),trailEdge);
 `,
      )
      .replace(
        '#include <normal_fragment_maps>',
        T.ShaderChunk.normal_fragment_maps.replace(
          'texture2D( normalMap, vNormalMapUv )',
          'mix(texture2D(normalMap,vNormalMapUv),texture2D(growthNormal,vNormalMapUv*1.72),trailEdge)',
        ),
      );
};
const block = new T.BoxGeometry(1, 1, 1);
export function blocks(list, parent, material = new T.MeshStandardMaterial({ roughness: 0.9 })) {
  if (!list.length) return;
  const m = new T.InstancedMesh(block, material, list.length),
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
      banks = [],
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
        banks.push(blend);
        const color = new T.Color('#ffffff');
        color.multiplyScalar(bridge ? 2.7 : 1.32);
        if (!bridge) {
          const grow = new T.Color('#b6ea56').lerp(new T.Color('#71c05e'), clamp(0.27 * bump + 0.5, 0, 1));
          if (edge) grow.lerp(new T.Color('#64695e'), smooth((abs(x) - limit - 2) / 4));
          color.lerp(grow.multiplyScalar(1.26), blend);
          color.multiplyScalar((0.89 + 0.1 * r() + 0.045 * bump) * (1 - edge * 0.21));
        } else color.multiply(new T.Color(0.82, 0.98, 1.33)).multiplyScalar(0.94 + 0.05 * sin(s + x));
        rgb.push(color.r, color.g, color.b);
        uv.push(x / (bridge ? 4 : 8), s / (bridge ? 4 : 8));
        if (j && last !== -1 && prev)
          idx.push(last + j - 1, last + j, start + j - 1, start + j - 1, last + j, start + j);
      }
      last = start;
    }
    if (idx.length) {
      const strip = mesh(pos, idx, rgb, uv, bridge ? stone : dirt);
      if (!bridge) strip.geometry.setAttribute('fringe', new T.BufferAttribute(new Float32Array(banks), 1));
      group.add(strip);
    }
  }
  const parts = [],
    walls = [];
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
    walls.push([x, y - 1.88, -m, 11.44, 3.15, 1.32, '#bdc9e8', 0, Math.atan(b)]);
    for (const d of [-1, 1]) {
      const k = x + d * 5.47;
      walls.push([k, y + 0.34, -m, 0.48, 0.72, len, '#fffae8', ang, phi]);
      parts.push([k, y + 0.7, -m, 0.56, 0.11, len, '#acaa99', ang, phi]);
      if (s % 3 === 0) {
        walls.push([k, y + 0.995, -m, 0.49, 0.5, len + 0.23, '#fffada', ang, phi]);
        parts.push([k, y + 1.245, -m, 0.58, 0.09, len + 0.28, '#ccc9bb', ang, phi]);
      }
      if (s % 8 === 0) parts.push([k - d * 0.7, y - 10, -m, 1.5, 19, 1.65, '#665957', ang]);
    }
  }
  blocks(parts, group);
  blocks(walls, group, masonry);
}
