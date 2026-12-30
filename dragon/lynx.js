import * as T from './three.module.min.js';

const { sin, cos, PI, max, min, sqrt } = Math;
const V = T.Vector3;
const ivory = '#fff6df',
  white = '#fffcf0',
  slate = '#49506b',
  spot = '#333248',
  pepper = '#747589',
  black = '#19152a',
  hair = '#241c37',
  shine = '#453150',
  skin = '#c8794c',
  skinLight = '#f0a267',
  rosy = '#bc4d39',
  gold = '#ffad28',
  lemon = '#ffe589',
  teal = '#087883',
  aqua = '#1ebab6',
  sea = '#133955',
  ink = '#192037',
  leather = '#61332b',
  brown = '#392639',
  amber = '#dd6625',
  red = '#f63418',
  wine = '#96182b';
const mix = (a, b, t) => a + (b - a) * t;
const colorCache = new Map();
function rgb(shade) {
  if (!colorCache.has(shade)) colorCache.set(shade, new T.Color(shade));
  return colorCache.get(shade);
}

/** A sweeping cross-section follows a path through pairs of sculpted control rings.
 * Retain topology when animating a soft part. Matched normals close the seam. */
function sweep(rows, n = 12, transport = false) {
  const geo = new T.BufferGeometry();
  const pts = new Float32Array(rows.length * n * 3),
    colors = new Float32Array(pts.length),
    index = [];
  const up = new V(),
    a = new V(),
    b = new V(),
    right = new V(1, 0, 0);
  for (let i = 0; i < rows.length; i++) {
    const color = rgb(rows[i][5] || white);
    for (let j = 0; j < n; j++) {
      const k = i * n + j,
        l = i * n + ((j + 1) % n);
      if (i) index.push(k - n, l - n, k, k, l - n, l);
      colors.set([color.r, color.g, color.b], k * 3);
    }
  }
  const attr = new T.BufferAttribute(pts, 3);
  geo.setAttribute('position', attr);
  geo.setAttribute('color', new T.BufferAttribute(colors, 3));
  geo.setIndex(index);
  function pose(rings) {
    for (let i = 0; i < rings.length; i++) {
      const p = rings[max(i - 1, 0)],
        q = rings[min(i + 1, rings.length - 1)];
      const [x, y, z, rx, ry] = rings[i];
      up.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize();
      if (transport && i > 0) right.copy(a);
      else if (Math.abs(up.x) > 0.998) right.set(0, 0, 1);
      else right.set(1, 0, 0);
      b.crossVectors(up, right).normalize();
      a.crossVectors(b, up).normalize();
      for (let j = 0; j < n; j++) {
        const u = cos((j * 2 * PI) / n) * rx,
          v = sin((j * 2 * PI) / n) * ry;
        attr.setXYZ(i * n + j, x + a.x * u + b.x * v, y + a.y * u + b.y * v, z + a.z * u + b.z * v);
      }
    }
    attr.needsUpdate = true;
    geo.computeVertexNormals();
  }
  pose(rows);
  geo.userData.pose = pose;
  return geo;
}

// Paint a repeatable felt undercoat with broken rosettes. Distortion is advected
// along the grain so the silhouette of a spot stays soft even on the close camera.
function makeHide() {
  const canvas = document.createElement('canvas'),
    n = 512;
  canvas.width = canvas.height = n;
  const ctx = canvas.getContext('2d', { alpha: false });
  let seed = 38143;
  const step = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, n, n);
  const sites = [];
  for (let i = 0; i < 650; i++) {
    const x = step() * n,
      y = step() * n,
      r = 9 + step() * 28;
    if (
      sites.some(
        ([a, b, s]) =>
          Math.hypot(min(Math.abs(x - a), n - Math.abs(x - a)), min(Math.abs(y - b), n - Math.abs(y - b))) <
          (s + r) * 1.12,
      )
    )
      continue;
    sites.push([x, y, r]);
  }
  for (const [x, y, r] of sites) {
    const count = 3 + Math.floor(4 * step()),
      angle = step() * PI * 2,
      rx = 0.75 + step() * 0.46;
    for (let m = -1; m <= 1; m++)
      for (let k = -1; k <= 1; k++) {
        const X = x + m * n,
          Y = y + k * n;
        if (X < -60 || Y < -60 || X > n + 60 || Y > n + 60) continue;
        ctx.save();
        ctx.translate(X, Y);
        ctx.rotate(angle);
        ctx.scale(r * rx, r);
        ctx.beginPath();
        ctx.ellipse(0, 0, 0.92, 0.75, 0, 0, 2 * PI);
        ctx.fillStyle = r < 17 ? '#161616' : '#aeaeae';
        ctx.fill();
        for (let j = 0; j < count; j++) {
          const a = (2 * PI * j) / count + 0.23 * sin(j * 9 + angle),
            d = 0.8 + 0.1 * cos(j * 3.1 + x);
          ctx.beginPath();
          ctx.ellipse(
            sin(a) * d,
            cos(a) * d * 0.84,
            0.43 + 0.17 * cos(j * 8 + x),
            0.25 + 0.11 * sin(a * 7 + y),
            -a,
            0,
            2 * PI,
          );
          ctx.fillStyle = j % 3 === 0 ? '#2b2b2b' : '#191919';
          ctx.fill();
        }
        ctx.restore();
      }
  }
  const image = ctx.getImageData(0, 0, n, n),
    data = image.data,
    ink = data.slice();
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = 4 * (y * n + x),
        u =
          (x + Math.round(1.7 * sin(y * 0.27 + x * 0.36) + 1.4 * cos(x * 0.1 - y * 0.42) + step() * 3)) &
          (n - 1),
        v = (y + Math.floor((step() - 0.5) * 8 + 2 * sin(x * 0.11 + y * 0.2))) & (n - 1);
      data[i] = ink[(v * n + u) * 4];
      data[i + 1] = step() * 255;
      data[i + 2] = 128 + 64 * sin(0.21 * x + 0.07 * y + 4 * sin(0.04 * y)) + 50 * cos(0.17 * x - 0.06 * y);
    }
  ctx.putImageData(image, 0, 0);
  const tex = new T.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  return tex;
}

function clothMaterial() {
  const mat = new T.MeshPhongMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    shininess: 26,
    specular: 0x252835,
  });
  if (typeof document === 'undefined') return mat;
  const swatch = makeHide();
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.swatch = { value: swatch };
    shader.vertexShader =
      'attribute vec4 weft; attribute vec3 rest; varying vec3 vBind; varying vec4 vWeft;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vWeft = weft; vBind = rest;',
      );
    shader.fragmentShader =
      'uniform sampler2D swatch; varying vec3 vBind; varying vec4 vWeft;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
    #include <color_fragment>
    vec3 w = normalize(abs(cross(dFdx(vBind),dFdy(vBind))) + .000000001);
    w *= w;
    w *= w;
    w /= (w.x+w.y+w.z);
    vec3 dye = texture2D(swatch,vBind.xy).rgb * w.z
      + texture2D(swatch,vBind.zy).rgb * w.x
      + texture2D(swatch,vBind.xz).rgb * w.y;
    float fibres = texture2D(swatch, vWeft.xy * vec2(1.7,0.43)).g;
    float coat = clamp(vWeft.z,0.,1.);
    float glint = max(-vWeft.z,0.);
    float mark = smoothstep(0.10,0.96,dye.r);
    vec3 pigment = mix(vec3(0.027,0.024,0.044),vec3(.69,.66,.68),pow(mark,1.9));
    pigment *= vec3(.815,.932,1.076)*(.89 + .21*dye.b + .35*(fibres-.5));
    diffuseColor.rgb *= mix(vec3(1.),pigment,coat);
    diffuseColor.rgb *= vWeft.a * (.91+.18*fibres);
    // Satin highlights, woven silk, and tiny variations in gilded trim.
    vec2 loom=vBind.xy*vec2(125.,90.) + vBind.z*vec2(59.,72.);
    vec2 da=abs(fwidth(loom));
    float thread=(sin(loom.x)*sin(loom.y))*clamp(1.0-max(da.x,da.y)*.27,0.0,1.0);
    diffuseColor.rgb *= 1.+(.085*thread+.09*(dye.b-.44))*(1.-coat);
    diffuseColor.rgb += glint*vec3(.11,.038,.007)*(.6+dye.b);

   `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
    float ndv=clamp(dot(normal,normalize(vViewPosition)),0.0,1.0);
    float silk=pow(1.-ndv,2.4);
    vec3 bevel=vec3(1.,.86,.68)*silk;
    outgoingLight+=bevel*(.073+.102*coat+.079*glint)*(.78+.46*fibres);
    outgoingLight+=diffuseColor.rgb*(.056+.05*coat+.066*glint);
    outgoingLight+=glint*vec3(.57,.34,.155)*pow(max(0.,dot(normal,normalize(vec3(.3,.63,1.)))),15.0);
    #include <opaque_fragment>
   `,
        );
  };
  mat.customProgramCacheKey = () => 'courier-pelt-3';
  return mat;
}

export function makeRider() {
  const mat = clothMaterial();
  const root = new T.Group();
  const groups = [];
  function joint(parent, x = 0, y = 0, z = 0) {
    const g = new T.Group();
    parent.add(g);
    g.position.set(x, y, z);
    groups.push({ g, parts: [] });
    return g;
  }
  // Coordinates are anchored in bind space. Each moving part keeps its
  // markings as its vertices are resculpted during the stride.
  function weave(geo, kind = '', intensity = 0) {
    const p = geo.attributes.position,
      arr = new Float32Array(p.count * 4),
      rest = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        ax = Math.abs(x);
      let u = (x - 0.64 * z) * 1.6,
        v = (y + 0.27 * z) * 1.3,
        ink = intensity,
        ao = 1;
      if (kind === 'coat') {
        u = Math.atan2(ax, y) * 0.295;
        v = z * 0.87;
        ao = 0.7 + 0.3 * T.MathUtils.smoothstep(y, -0.3, 0.078);
        ink = 0.985 - 0.73 * T.MathUtils.smoothstep(-y, 0.005, 0.35);
      } else if (kind === 'crown') {
        const face = T.MathUtils.smoothstep(-z, 0.1, 0.39);
        u = ax * 1.65 + 0.55 * z;
        v = y * 1.53 - 0.64 * z;
        ao = 0.78 + 0.22 * T.MathUtils.smoothstep(y, -0.28, 0.19);
        ink = 0.83 * (1 - 0.79 * face) * (1 - T.MathUtils.smoothstep(-y, 0.02, 0.17));
      } else if (kind === 'side') {
        u = 1.09 * (z - 0.65 * x + 0.19 * y);
        v = 1.08 * (y + 0.43 * x);
        ao = 0.83 + 0.17 * T.MathUtils.smoothstep(y, -0.26, -0.04);
        ink = 0.94;
      } else if (kind === 'leg') {
        u = z * 1.8 - x * 0.98;
        v = y * 1.03;
        ink = 0.86 * T.MathUtils.smoothstep(y, 0.21, 0.65);
        ao = 0.72 + 0.28 * T.MathUtils.smoothstep(y, 0, 0.24);
      } else if (kind === 'tail') {
        u = x * 1.2 + 1.3 * y;
        v = z * 1.4;
        ink = 0.23;
      } else if (kind === 'skin') {
        ao = 0.83 + 0.17 * T.MathUtils.smoothstep(y, -0.18, 0.027);
      }
      const mag = kind === 'crown' ? 1.65 : kind === 'side' ? 1.08 : kind === 'leg' ? 1.32 : 1;
      rest[3 * i] = mag * x;
      rest[3 * i + 1] = mag * y;
      rest[3 * i + 2] = mag * z;
      arr[4 * i] = u;
      arr[4 * i + 1] = v;
      arr[4 * i + 2] = ink;
      arr[4 * i + 3] = ao;
    }
    geo.setAttribute('weft', new T.BufferAttribute(arr, 4));
    geo.setAttribute('rest', new T.BufferAttribute(rest, 3));
  }
  function bind(g, geometry) {
    if (!geometry.attributes.weft) weave(geometry);
    const m = new T.Mesh(geometry, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
    g.add(m);
    return m;
  }
  function add(g, geo, shade, pos, rot) {
    const group = groups.find((e) => e.g === g);
    if (rot) geo.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)));
    if (pos) geo.translate(...pos);
    weave(
      geo,
      shade === ivory
        ? g === body
          ? 'coat'
          : g === head
            ? 'crown'
            : 'side'
        : shade === skinLight
          ? 'skin'
          : '',
      shade === gold || shade === lemon ? -0.85 : 0,
    );
    group.parts.push([geo, shade]);
  }
  // Batch the decorations of each rigid part into a single draw.
  function finish() {
    for (const { g, parts } of groups) {
      if (!parts.length) continue;
      const pos = [],
        norm = [],
        col = [],
        idx = [],
        fabric = [],
        rest = [];
      for (const [geo, shade] of parts) {
        const attrs = geo.attributes,
          count = attrs.position.count,
          offset = pos.length / 3;
        rest.push(...attrs.rest.array);
        fabric.push(...attrs.weft.array);
        pos.push(...attrs.position.array);
        norm.push(...attrs.normal.array);
        if (shade) {
          const c = rgb(shade);
          for (let i = 0; i < count; i++) col.push(c.r, c.g, c.b);
        } else col.push(...attrs.color.array);
        if (geo.index) for (const j of geo.index.array) idx.push(offset + j);
        else for (let j = 0; j < count; j++) idx.push(offset + j);
        geo.dispose();
      }
      const geo = new T.BufferGeometry();
      for (const [name, data] of [
        ['position', pos],
        ['normal', norm],
        ['color', col],
      ])
        geo.setAttribute(name, new T.Float32BufferAttribute(data, 3));
      geo.setAttribute('weft', new T.Float32BufferAttribute(fabric, 4));
      geo.setAttribute('rest', new T.Float32BufferAttribute(rest, 3));
      geo.setIndex(idx);
      bind(g, geo);
    }
    groups.length = 0;
  }
  function oval(g, color, x, y, z, w, h, d, az = 0, ax = 0, ay = 0, n = 12) {
    // Reserve the densest surfaces for the silhouette and faces.
    if (n <= 14) n = Math.min(n, Math.max(w, h, d) < 0.052 ? 7 : Math.max(w, h, d) < 0.16 ? 10 : 12);
    const geo = new T.SphereGeometry(1, n, Math.max(5, Math.round(n * 0.62)));
    geo.scale(w, h, d);
    add(g, geo, color, [x, y, z], [ax, ay, az]);
  }
  function sculpt(g, color, rows, n = 12) {
    add(g, sweep(rows, n), color);
  }
  function cord(g, color, points, r, n = 6) {
    const path = new T.CatmullRomCurve3(points.map((p) => new V(...p)));
    add(g, new T.TubeGeometry(path, points.length * 2, r, n), color);
  }
  function loop(g, color, x, y, z, r, w, rx = 0, ry = 0) {
    add(g, new T.TorusGeometry(r, w, 5, 18), color, [x, y, z], [rx, ry, 0]);
  }
  function moving(g, points, n, kind = '') {
    const geo = sweep(points, n, kind === 'tail');
    weave(geo, kind);
    bind(g, geo);
    return geo.userData.pose;
  }
  const body = joint(root, 0, 0.92, 0);
  const spine = [
    [0, 0.015, -0.968, 0.02, 0.02],
    [0, 0.05, -0.9, 0.19, 0.225],
    [0, 0.004, -0.77, 0.3, 0.336],
    [0, -0.013, -0.595, 0.375, 0.385],
    [0, -0.03, -0.39, 0.355, 0.37],
    [0, -0.005, -0.19, 0.324, 0.331],
    [0, 0.02, 0.105, 0.313, 0.29],
    [0, 0.046, 0.33, 0.346, 0.3],
    [0, 0.056, 0.55, 0.384, 0.32],
    [0, 0.038, 0.69, 0.36, 0.33],
    [0, 0.015, 0.805, 0.275, 0.26],
    [0, 0, 0.87, 0.105, 0.12],
    [0, 0, 0.885, 0.005, 0.005],
  ];
  sculpt(body, ivory, spine, 22);
  const head = joint(body, 0, 0.305, -0.91);
  const felineEyes = [],
    ears = [];
  sculpt(
    body,
    ivory,
    [
      [0, -0.08, -0.59, 0.12, 0.17],
      [0, 0.09, -0.7, 0.365, 0.36],
      [0, 0.26, -0.86, 0.34, 0.3],
      [0, 0.36, -0.94, 0.2, 0.25],
    ],
    16,
  );
  // An unbroken profile from the flat brow through the bridge of the nose.
  sculpt(
    head,
    ivory,
    [
      [0, -0.29, -0.06, 0.08, 0.113],
      [0, -0.23, -0.098, 0.257, 0.206],
      [0, -0.109, -0.072, 0.369, 0.3],
      [0, -0.039, -0.049, 0.397, 0.328],
      [0, 0.064, -0.048, 0.385, 0.319],
      [0, 0.156, -0.023, 0.35, 0.304],
      [0, 0.235, 0.001, 0.278, 0.259],
      [0, 0.302, 0.008, 0.18, 0.16],
      [0, 0.328, 0.016, 0.024, 0.021],
    ],
    28,
  );
  oval(head, white, 0, -0.212, -0.267, 0.236, 0.111, 0.18, 0, 0, 0, 17);
  oval(head, '#e2c7a6', 0, -0.059, -0.352, 0.111, 0.159, 0.103, 0, 0.39, 0, 16);
  oval(head, white, 0, -0.192, -0.416, 0.15, 0.062, 0.047, 0, 0, 0, 16);
  for (const s of [-1, 1]) {
    const ear = joint(head, s * 0.219, 0.159, 0.046);
    ears.push([ear, s]);
    sculpt(
      ear,
      null,
      [
        [0, 0, 0, 0.152, 0.12, pepper],
        [s * 0.036, 0.079, 0.023, 0.163, 0.097, slate],
        [s * 0.079, 0.179, 0.04, 0.131, 0.079, spot],
        [s * 0.117, 0.268, 0.04, 0.087, 0.063, black],
        [s * 0.13, 0.305, 0.04, 0.058, 0.041, black],
        [s * 0.125, 0.318, 0.044, 0.009, 0.006, black],
      ],
      16,
    );
    sculpt(
      ear,
      null,
      [
        [s * 0.013, 0.005, -0.05, 0.1, 0.043, white],
        [s * 0.027, 0.06, -0.063, 0.122, 0.043, '#e6bca9'],
        [s * 0.096, 0.162, -0.039, 0.089, 0.027, '#c58178'],
        [s * 0.136, 0.27, -0.015, 0.028, 0.009, '#653f51'],
      ],
      12,
    );
    for (let i = 0; i < 5; i++) {
      const k = (i - 2) * 0.037;
      sculpt(
        ear,
        i % 2 ? white : '#dad3c8',
        [
          [s * (0.035 + k), -0.018, -0.064, 0.047, 0.03],
          [s * (0.048 + k), 0.053, -0.094, 0.032, 0.018],
          [s * (0.091 + k), 0.112 + 0.04 * cos(i * 4), -0.105, 0.001, 0.001],
        ],
        7,
      );
    }
    oval(ear, white, s * 0.079, 0.164, 0.113, 0.067, 0.057, 0.017, -s * 0.23);
    sculpt(
      ear,
      black,
      [
        [s * 0.116, 0.244, 0.04, 0.045, 0.02],
        [s * 0.162, 0.306, 0.054, 0.021, 0.015],
        [s * 0.212, 0.356, 0.118, 0.001, 0.001],
      ],
      6,
    );
    // Three overlapping locks with hand-shaped hollows under the cheekbones.
    for (let j = 0; j < 4; j++) {
      const y = 0.031 - j * 0.056,
        l = 0.445 - j * 0.022 + 0.024 * cos(5 * j);
      const tips = [0.116, 0.079, 0.12, 0.064];
      sculpt(
        head,
        null,
        [
          [s * 0.184, y, -0.189, 0.137, 0.103, '#bdb4ae'],
          [s * (0.306 - j * 0.004), y + 0.008, -0.139, 0.091, 0.083, j ? '#f8eee2' : '#dad4cc'],
          [s * (l - 0.071), y - 0.041, -0.044, 0.088, 0.072, j === 1 ? '#ebe6df' : '#f5f2e8'],
          [s * (l - 0.023), y - 0.084, 0.056, 0.046, 0.047, j === 0 ? '#cbc6c2' : white],
          [s * l, y - 0.109 - j * 0.007, 0.124 + tips[j], 0.001, 0.001, '#eae0d4'],
        ],
        12,
      );
    }
    for (let i = 0; i < 14; i++) {
      const k = i * 0.0132,
        h = 0.055 - k,
        fur = i % 3 ? '#e0dbd3' : '#f4eedf';
      const p = 0.378 - 0.016 * sin(i * 7) - k * 0.29;
      sculpt(
        head,
        fur,
        [
          [s * (p - 0.062), h, -0.139, 0.047, 0.021],
          [s * p, h - 0.046, -0.074, 0.042, 0.016],
          [s * (p + 0.061 + 0.015 * sin(i * 3)), h - 0.068, 0.047, 0.008, 0.009],
          [s * (p + 0.077), h - 0.075 - 0.029 * cos(i * 4), 0.088 + 0.041 * sin(i * 6), 0.001, 0.001],
        ],
        5,
      );
    }
    for (let i = 0; i < 3; i++) {
      const y = 0.077 - i * 0.059;
      for (let j = 0; j < 3; j++)
        oval(
          head,
          i === 1 ? spot : pepper,
          s * (0.274 + 0.039 * j),
          y - 0.07 + 0.008 * j,
          -0.262 + 0.041 * j,
          0.021,
          0.013,
          0.024,
          -s * 0.16,
          0.07,
          -s * 0.92,
          8,
        );
    }
    oval(head, white, s * 0.151, 0.095, -0.315, 0.102, 0.035, 0.046, s * 0.18, -0.21, -s * 0.431, 16);
    oval(head, spot, s * 0.173, 0.146, -0.292, 0.088, 0.013, 0.037, s * 0.146, -0.25, -s * 0.415, 14);
    const eye = joint(head, s * 0.158, 0.018, -0.324);
    eye.rotation.y = -s * 0.392;
    eye.rotation.z = s * 0.163;
    felineEyes.push(eye);
    oval(eye, black, 0, 0.008, -0.001, 0.103, 0.08, 0.048, 0, 0, 0, 20);
    oval(eye, '#ffffe4', 0, -0.003, -0.012, 0.084, 0.063, 0.041, 0, 0, 0, 18);
    oval(eye, '#0f544e', -s * 0.004, 0, -0.03, 0.068, 0.066, 0.037, 0, 0, 0, 20);
    oval(eye, '#47bdb1', -s * 0.005, -0.01, -0.036, 0.063, 0.055, 0.036, 0, 0, 0, 18);
    oval(eye, '#b4e89a', -s * 0.005, -0.021, -0.039, 0.053, 0.041, 0.034, 0, 0, 0, 18);
    oval(eye, '#051128', -s * 0.005, 0.008, -0.048, 0.041, 0.059, 0.031, 0, 0, 0, 17);
    oval(eye, white, -0.016, 0.031, -0.076, 0.017, 0.017, 0.008);
    oval(eye, white, 0.027, -0.018, -0.074, 0.007, 0.007, 0.004);
    cord(
      eye,
      black,
      [
        [-s * 0.075, 0.018, -0.014],
        [0, 0.068, -0.024],
        [s * 0.064, 0.049, -0.025],
        [s * 0.131, 0.037, 0.021],
      ],
      0.009,
    );
    sculpt(
      head,
      spot,
      [
        [s * 0.084, 0.05, -0.363, 0.017, 0.008],
        [s * 0.086, -0.041, -0.38, 0.026, 0.008],
        [s * 0.14, -0.098, -0.383, 0.018, 0.012],
        [s * 0.254, -0.126, -0.325, 0.002, 0.001],
      ],
      7,
    );
    oval(head, white, s * 0.103, -0.144, -0.387, 0.144, 0.099, 0.101, 0, 0, 0, 18);
    for (let j = 0; j < 7; j++) {
      const xx = 0.106 + 0.027 * (j % 3),
        yy = -0.114 - 0.023 * Math.floor(j / 3),
        r = 0.007 + 0.004 * sin(j * 8);
      oval(head, pepper, s * xx, yy, -0.485 + 0.008 * (j % 3), r, r, 0.006, 0, 0, 0, 7);
    }
    cord(
      head,
      spot,
      [
        [0, -0.17, -0.483],
        [s * 0.061, -0.225, -0.461],
        [s * 0.153, -0.211, -0.437],
      ],
      0.007,
    );
    for (let j = 0; j < 4; j++)
      cord(
        head,
        white,
        [
          [s * 0.166, -0.163 + j * 0.019, -0.438],
          [s * 0.33, -0.148 + j * 0.035, -0.446],
          [s * (0.49 + 0.081 * sin(j * 5)), -0.188 + j * 0.061, -0.377],
        ],
        0.0033,
        4,
      );
    for (let j = 0; j < 3; j++) {
      const x = 0.067 + j * 0.063;
      const z = -0.314 + j * 0.018;
      oval(
        head,
        slate,
        s * x,
        0.182 - j * 0.011,
        z + 0.002,
        0.016,
        0.03,
        0.021,
        -s * 0.37,
        -0.76,
        -s * 0.21,
        9,
      );
    }
  }
  sculpt(
    head,
    black,
    [
      [0, -0.157, -0.486, 0.01, 0.004],
      [0, -0.118, -0.482, 0.059, 0.036],
      [0, -0.088, -0.468, 0.082, 0.041],
      [0, -0.072, -0.459, 0.062, 0.023],
    ],
    14,
  );
  oval(head, '#b16260', 0, -0.092, -0.493, 0.061, 0.024, 0.022, 0, 0, 0, 14);
  for (const s of [-1, 1]) oval(head, black, s * 0.043, -0.102, -0.508, 0.016, 0.009, 0.012, -s * 0.25);
  // A padded saddle and woven bands run around the flanks.
  for (const [z, r, h, color] of [
    [-0.315, 0.366, 0.383, brown],
    [0.272, 0.36, 0.341, brown],
    [0.26, 0.369, 0.35, gold],
  ]) {
    oval(body, color, 0, 0.016, z, r, h, color === gold ? 0.016 : 0.06);
  }
  oval(body, teal, 0, 0.17, -0.02, 0.446, 0.223, 0.48);
  oval(body, sea, 0, 0.247, -0.033, 0.427, 0.183, 0.437);
  oval(body, leather, 0, 0.328, -0.019, 0.37, 0.11, 0.375);
  for (const s of [-1, 1]) {
    oval(body, teal, s * 0.334, 0.149, 0.018, 0.1, 0.24, 0.374);
    cord(
      body,
      gold,
      [
        [s * 0.364, 0.245, 0.35],
        [s * 0.401, 0.075, 0.28],
        [s * 0.409, -0.035, 0.13],
        [s * 0.416, -0.062, -0.06],
        [s * 0.403, 0.057, -0.26],
      ],
      0.017,
    );
    oval(body, leather, s * 0.31, 0.205, 0.317, 0.093, 0.132, 0.093, 0.12, 0, 0, 10);
    oval(body, gold, s * 0.31, 0.208, 0.397, 0.036, 0.034, 0.025);
    oval(body, teal, s * 0.31, 0.208, 0.418, 0.018, 0.018, 0.015);
    // Embroidered triangular panels and braided piping on the saddle.
    const thread = [];
    for (let i = 0; i < 11; i++) {
      const k = i * 0.216 + 0.24;
      const y = 0.161 - 0.184 * sin(k),
        z = 0.015 + 0.293 * cos(k);
      const p = s * (0.414 + (i % 2 ? 0.007 : 0));
      thread.push([p, y, z]);
      if (i % 2 !== 0) {
        const v = y + 0.073;
        oval(body, lemon, p, v, z, 0.009, 0.031, 0.017, 0.19, 0, 0, 7);
        oval(body, sea, p, v + 0.002, z, 0.017, 0.014, 0.014, 0, 0, 0, 7);
      }
    }
    cord(body, aqua, thread, 0.008, 5);
    for (let k = 0; k < 4; k++) {
      const u = 0.022 + k * 0.109;
      oval(body, amber, s * (0.407 - 0.026 * k), 0.075 + 0.054 * k, u, 0.015, 0.023, 0.013, 0.21, 0, 0, 8);
    }
    cord(
      body,
      brown,
      [
        [s * 0.34, 0.269, 0.273],
        [s * 0.377, 0.217, 0.34],
        [s * 0.382, 0.132, 0.344],
        [s * 0.362, 0.086, 0.286],
      ],
      0.018,
    );
    cord(
      body,
      gold,
      [
        [s * 0.349, 0.273, 0.302],
        [s * 0.391, 0.22, 0.35],
        [s * 0.392, 0.141, 0.35],
      ],
      0.006,
    );
    for (let i = 0; i < 3; i++) {
      const x = 0.358 + i * 0.025;
      sculpt(
        body,
        i === 1 ? red : amber,
        [
          [s * x, 0.131, 0.349, 0.013, 0.012],
          [s * x, 0.099, 0.352, 0.018, 0.016],
          [s * (x + 0.004), 0.027 + 0.018 * (i % 2), 0.39, 0.006, 0.003],
        ],
        7,
      );
    }
    oval(body, gold, s * 0.38, 0.143, 0.356, 0.031, 0.028, 0.027);
  }
  // Seashell pendant and alternating weave on the chest harness.
  for (const s of [-1, 1]) {
    cord(
      body,
      sea,
      [
        [s * 0.34, 0.19, -0.526],
        [s * 0.361, 0.06, -0.72],
        [s * 0.31, -0.031, -0.801],
        [s * 0.197, -0.107, -0.901],
        [0, -0.153, -0.946],
      ],
      0.046,
      8,
    );
    cord(
      body,
      gold,
      [
        [s * 0.375, 0.19, -0.522],
        [s * 0.399, 0.055, -0.73],
        [s * 0.335, -0.04, -0.83],
        [s * 0.217, -0.113, -0.931],
        [0, -0.161, -0.985],
      ],
      0.011,
      6,
    );
  }
  // Long winter guard hairs fan beneath the collar.
  for (let i = 0; i < 15; i++) {
    const x = (i - 7) * 0.038,
      q = Math.abs(x);
    sculpt(
      body,
      null,
      [
        [x, -0.062 + q * 0.5, -0.87 + q * 0.24, 0.084, 0.085, '#cbc3bc'],
        [x, -0.148 + q * 0.45, -0.892 + q * 0.32, 0.067, 0.053, '#e6d9cd'],
        [x * 1.1, -0.221 + q * 0.42, -0.879 + q * 0.28, 0.062, 0.047, '#efe8e0'],
        [x * 1.15, -0.365 + q * 0.59 + 0.035 * cos(i * 5), -0.825 + 0.28 * q, 0.001, 0.001, '#e3dbcf'],
      ],
      8,
    );
  }
  oval(body, gold, 0, -0.146, -0.978, 0.085, 0.108, 0.042);
  oval(body, teal, 0, -0.146, -0.998, 0.064, 0.083, 0.045);
  oval(body, lemon, 0, -0.146, -1.031, 0.033, 0.052, 0.026);
  // The rider's weight follows the cantle.
  const pilot = joint(body, 0, 0.38, 0.01);
  // Russet riding boots and the embroidered flying coat.
  for (const s of [-1, 1]) {
    sculpt(pilot, ink, [
      [s * 0.063, 0.044, 0.058, 0.11, 0.14],
      [s * 0.213, 0.044, 0.013, 0.126, 0.131],
      [s * 0.306, -0.042, -0.142, 0.114, 0.118],
      [s * 0.41, -0.172, -0.24, 0.088, 0.093],
      [s * 0.43, -0.221, -0.252, 0.082, 0.075],
    ]);
    sculpt(pilot, null, [
      [s * 0.426, -0.195, -0.255, 0.087, 0.089, brown],
      [s * 0.434, -0.233, -0.251, 0.103, 0.101, gold],
      [s * 0.45, -0.267, -0.221, 0.088, 0.09, leather],
      [s * 0.45, -0.38, -0.16, 0.071, 0.074, brown],
      [s * 0.444, -0.48, -0.132, 0.068, 0.07, brown],
    ]);
    oval(pilot, leather, s * 0.444, -0.482, -0.19, 0.079, 0.075, 0.142);
    oval(pilot, brown, s * 0.444, -0.537, -0.19, 0.079, 0.025, 0.146);
    cord(
      pilot,
      gold,
      [
        [s * 0.508, -0.38, -0.178],
        [s * 0.496, -0.35, -0.113],
        [s * 0.445, -0.334, -0.112],
        [s * 0.397, -0.373, -0.131],
      ],
      0.008,
      5,
    );
    for (let i = 0; i < 3; i++) {
      const z = -0.137 - 0.035 * i;
      cord(
        pilot,
        i === 1 ? amber : brown,
        [
          [s * 0.378, -0.482, z],
          [s * 0.444, -0.408, z],
          [s * 0.505, -0.464, z],
        ],
        0.01,
        5,
      );
    }
    loop(pilot, gold, s * 0.441, -0.46, -0.195, 0.092, 0.012);
    cord(
      pilot,
      leather,
      [
        [s * 0.36, -0.02, -0.115],
        [s * 0.484, -0.28, -0.117],
        [s * 0.521, -0.496, -0.188],
      ],
      0.018,
    );
  }
  sculpt(
    pilot,
    null,
    [
      [0, -0.045, 0.074, 0.252, 0.189, sea],
      [0, -0.019, 0.069, 0.257, 0.197, gold],
      [0, 0.01, 0.067, 0.25, 0.191, teal],
      [0, 0.16, 0.018, 0.158, 0.121, teal],
      [0, 0.227, 0.006, 0.15, 0.124, aqua],
      [0, 0.396, -0.028, 0.187, 0.134, teal],
      [0, 0.47, -0.035, 0.199, 0.119, teal],
      [0, 0.508, -0.043, 0.125, 0.095, sea],
      [0, 0.525, -0.05, 0.076, 0.065, skin],
    ],
    18,
  );
  oval(pilot, brown, 0, 0.155, 0.018, 0.181, 0.074, 0.145);
  oval(pilot, gold, 0, 0.183, 0.017, 0.177, 0.024, 0.141);
  oval(pilot, amber, 0, 0.13, 0.017, 0.188, 0.021, 0.148);
  for (const s of [-1, 1]) {
    cord(
      pilot,
      gold,
      [
        [s * 0.14, 0.16, 0.1],
        [s * 0.15, 0.1, 0.156],
        [s * 0.152, 0.02, 0.216],
        [s * 0.084, -0.014, 0.249],
      ],
      0.011,
    );
    sculpt(
      pilot,
      null,
      [
        [s * 0.145, 0.44, -0.021, 0.053, 0.092, amber],
        [s * 0.222, 0.418, -0.024, 0.095, 0.105, amber],
        [s * 0.249, 0.378, -0.051, 0.095, 0.098, gold],
        [s * 0.278, 0.296, -0.106, 0.084, 0.085, gold],
        [s * 0.301, 0.275, -0.136, 0.081, 0.083, amber],
        [s * 0.306, 0.244, -0.18, 0.079, 0.077, amber],
        [s * 0.301, 0.211, -0.214, 0.065, 0.069, sea],
        [s * 0.292, 0.19, -0.252, 0.067, 0.068, gold],
        [s * 0.285, 0.161, -0.301, 0.071, 0.065, brown],
        [s * 0.261, 0.121, -0.382, 0.052, 0.059, leather],
        [s * 0.252, 0.116, -0.4, 0.052, 0.061, gold],
        [s * 0.249, 0.108, -0.417, 0.049, 0.043, brown],
      ],
      10,
    );
    oval(pilot, brown, s * 0.241, 0.103, -0.454, 0.066, 0.06, 0.073);
    const x = s * 0.252;
    cord(
      pilot,
      amber,
      [
        [s * 0.163, 0.414, 0.047],
        [s * 0.222, 0.41, 0.068],
        [s * 0.284, 0.392, 0.052],
        [s * 0.323, 0.37, 0.018],
        [s * 0.346, 0.357, -0.037],
      ],
      0.018,
    );
    cord(
      pilot,
      gold,
      [
        [s * 0.169, 0.408, 0.052],
        [s * 0.222, 0.405, 0.071],
        [s * 0.284, 0.387, 0.058],
        [s * 0.331, 0.361, 0.031],
        [s * 0.35, 0.349, -0.031],
      ],
      0.007,
    );
    cord(
      pilot,
      sea,
      [
        [s * 0.18, 0.332, 0.018],
        [x, 0.339, 0.042],
        [s * 0.314, 0.312, 0.013],
        [s * 0.361, 0.284, -0.055],
        [s * 0.332, 0.344, -0.145],
      ],
      0.014,
    );
    for (let i = 0; i < 4; i++) {
      const a = 0.06 + i * 0.43;
      oval(
        pilot,
        lemon,
        s * (0.252 + 0.089 * sin(a)),
        0.374 - 0.051 * sin(a),
        -0.039 + 0.092 * cos(a),
        0.011,
        0.019,
        0.013,
        0.09,
        0,
        0,
        7,
      );
    }
    oval(pilot, teal, s * 0.35, 0.343, -0.052, 0.013, 0.033, 0.031, -s * 0.186);
    oval(pilot, lemon, s * 0.363, 0.345, -0.048, 0.008, 0.017, 0.015, -s * 0.184);
    cord(
      pilot,
      gold,
      [
        [s * 0.226, 0.154, -0.343],
        [s * 0.287, 0.189, -0.35],
        [s * 0.327, 0.141, -0.328],
        [s * 0.293, 0.09, -0.317],
      ],
      0.008,
      5,
    );
    for (let i = 0; i < 3; i++) {
      const k = i * 0.03;
      cord(
        pilot,
        i === 1 ? gold : aqua,
        [
          [s * 0.103, 0.087 - k, 0.195 + 0.019 * i],
          [s * 0.041, 0.053 - k, 0.218 + 0.014 * i],
          [0, 0.068 - k, 0.218 + 0.014 * i],
        ],
        0.006,
        5,
      );
    }
    oval(pilot, skinLight, s * 0.196, 0.117, -0.479, 0.025, 0.033, 0.043);
    cord(
      pilot,
      leather,
      [
        [s * 0.24, 0.099, -0.437],
        [s * 0.32, 0.043, -0.602],
        [s * 0.358, -0.003, -0.815],
        [s * 0.332, -0.038, -0.955],
      ],
      0.014,
    );
    cord(
      pilot,
      leather,
      [
        [s * 0.144, 0.415, -0.101],
        [s * 0.165, 0.483, -0.02],
        [s * 0.125, 0.421, 0.08],
        [s * 0.078, 0.226, 0.139],
      ],
      0.023,
    );
  }
  // The little compass pack on her back.
  oval(pilot, leather, 0, 0.323, 0.125, 0.169, 0.17, 0.078);
  oval(pilot, gold, 0, 0.322, 0.181, 0.146, 0.146, 0.036);
  oval(pilot, sea, 0, 0.322, 0.197, 0.133, 0.132, 0.029);
  loop(pilot, lemon, 0, 0.322, 0.215, 0.106, 0.005);
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4;
    const r = i % 2 ? 0.067 : 0.093;
    oval(
      pilot,
      i % 2 ? amber : gold,
      r * 0.65 * sin(a),
      0.322 + r * 0.65 * cos(a),
      0.226,
      0.017,
      r * 0.639,
      0.007,
      -a,
      0,
      0,
      7,
    );
  }
  oval(pilot, lemon, 0, 0.322, 0.236, 0.028, 0.029, 0.012);
  oval(pilot, teal, 0, 0.322, 0.245, 0.017, 0.018, 0.012);
  oval(pilot, aqua, 0.005, 0.327, 0.256, 0.008, 0.01, 0.004);
  for (let i = 0; i < 16; i++) {
    const a = (i * PI) / 8;
    oval(
      pilot,
      i % 2 === 0 ? lemon : gold,
      0.119 * sin(a),
      0.322 + 0.119 * cos(a),
      0.211,
      0.004,
      0.014,
      0.007,
      -a,
      0,
      0,
      6,
    );
  }
  for (let i = 0; i < 6; i++) {
    const y = 0.239 + i * 0.035;
    oval(pilot, gold, 0, y, -0.126 - 0.004 * i, 0.017, 0.008, 0.021, 0, 0, 0, 7);
  }
  oval(pilot, skin, 0, 0.532, -0.046, 0.075, 0.092, 0.057);
  const face = joint(pilot, 0, 0.686, -0.065);
  const gaze = [];
  // Brow, eye socket and cheeks have separate cross sections in the face.
  sculpt(
    face,
    null,
    [
      [0, -0.157, -0.059, 0.024, 0.044, skin],
      [0, -0.145, -0.057, 0.06, 0.073, skinLight],
      [0, -0.106, -0.037, 0.107, 0.099, skinLight],
      [0, -0.072, -0.021, 0.138, 0.119, skinLight],
      [0, -0.038, -0.012, 0.151, 0.135, '#f9ac76'],
      [0, -0.002, -0.006, 0.151, 0.137, skinLight],
      [0, 0.045, -0.002, 0.156, 0.151, '#ffc386'],
      [0, 0.097, 0, 0.149, 0.143, skinLight],
      [0, 0.151, 0, 0.121, 0.121, skinLight],
      [0, 0.17, 0.002, 0.003, 0.003, skin],
    ],
    22,
  );
  sculpt(
    face,
    null,
    [
      [0, -0.067, -0.136, 0.01, 0.011, skin],
      [0, -0.058, -0.15, 0.021, 0.017, skinLight],
      [0, -0.047, -0.154, 0.017, 0.021, '#ffb177'],
      [0, -0.022, -0.135, 0.015, 0.013, skinLight],
      [0, 0.023, -0.134, 0.025, 0.013, skinLight],
    ],
    13,
  );
  cord(
    face,
    '#7f3832',
    [
      [-0.038, -0.082, -0.136],
      [-0.015, -0.088, -0.142],
      [0.013, -0.089, -0.142],
      [0.036, -0.084, -0.139],
    ],
    0.0048,
  );
  oval(face, '#e56e56', 0, -0.093, -0.141, 0.023, 0.005, 0.006);
  oval(face, hair, 0, 0.039, 0.058, 0.18, 0.181, 0.169, 0, 0, 0, 23);
  oval(face, hair, 0, 0.14, 0.014, 0.166, 0.099, 0.156, 0, 0, 0, 18);
  for (const s of [-1, 1]) {
    oval(face, skin, s * 0.15, -0.028, -0.022, 0.03, 0.044, 0.023);
    oval(face, lemon, s * 0.165, -0.062, -0.026, 0.018, 0.018, 0.018);
    oval(face, gold, s * 0.165, -0.092, -0.026, 0.009, 0.031, 0.009);
    oval(face, teal, s * 0.165, -0.118, -0.026, 0.015, 0.022, 0.015);
    const pupil = joint(face, s * 0.066, -0.012, -0.129);
    pupil.rotation.y = -s * 0.39;
    pupil.rotation.z = s * 0.126;
    gaze.push(pupil);
    oval(pupil, '#6a342e', 0, 0.001, 0, 0.042, 0.032, 0.016, 0, 0, 0, 15);
    oval(pupil, white, 0, -0.003, -0.003, 0.039, 0.029, 0.015, 0, 0, 0, 15);
    oval(pupil, '#4e2321', -s * 0.003, 0.001, -0.009, 0.026, 0.031, 0.013, 0, 0, 0, 16);
    oval(pupil, '#a74e1f', -s * 0.003, -0.006, -0.013, 0.023, 0.023, 0.011, 0, 0, 0, 14);
    oval(pupil, black, -s * 0.003, 0.003, -0.017, 0.017, 0.022, 0.01, 0, 0, 0, 16);
    oval(pupil, white, -0.007, 0.012, -0.026, 0.006, 0.007, 0.004);
    oval(pupil, white, 0.009, -0.008, -0.026, 0.003, 0.003, 0.003);
    cord(
      pupil,
      black,
      [
        [-s * 0.036, 0.008, -0.013],
        [0, 0.03, -0.014],
        [s * 0.036, 0.017, -0.011],
        [s * 0.053, 0.021, -0.004],
      ],
      0.005,
      6,
    );
    oval(face, hair, s * 0.068, 0.048, -0.142, 0.042, 0.009, 0.009, -s * 0.055, 0, -s * 0.42, 14);
    oval(face, '#ec835d', s * 0.095, -0.048, -0.118, 0.026, 0.013, 0.008, 0, 0, -s * 0.58, 14);
    for (let i = 0; i < 4; i++) {
      const k = i * 0.013;
      oval(
        face,
        '#a35638',
        s * (0.047 + k),
        -0.048 + 0.006 * cos(i * 4),
        -0.14 + 0.39 * k,
        0.0027,
        0.0027,
        0.003,
        0,
        0,
        0,
        6,
      );
    }
    sculpt(
      face,
      hair,
      [
        [s * 0.009, 0.197, 0.006, 0.068, 0.084],
        [s * 0.091, 0.156, -0.077, 0.084, 0.054],
        [s * 0.141, 0.082, -0.102, 0.045, 0.045],
        [s * 0.148, -0.032, -0.084, 0.022, 0.021],
        [s * 0.114, -0.115, -0.065, 0.002, 0.001],
      ],
      15,
    );
    sculpt(
      face,
      black,
      [
        [s * 0.147, 0.134, 0.02, 0.045, 0.045],
        [s * 0.179, 0.027, 0.003, 0.035, 0.038],
        [s * 0.168, -0.068, 0.011, 0.021, 0.028],
        [s * 0.199, -0.141, 0.053, 0.001, 0.001],
      ],
      11,
    );
    for (let i = 0; i < 6; i++) {
      const k = i * 0.022;
      const lane = 0.124 - k;
      const ring = 0.18 * sqrt(1 - ((lane - 0.039) / 0.181) ** 2);
      const op = [0.08, 0.46, 0.88, 1.22, 1.55, 1.91].map((a) => [
        s * ring * sin(a),
        lane + 0.027 * cos(a),
        0.058 + ring * 0.94 * cos(a),
      ]);
      cord(face, i % 2 ? shine : '#382141', op, 0.0048, 5);
    }
    cord(
      face,
      gold,
      [
        [s * 0.163, 0.117, -0.026],
        [s * 0.148, 0.152, 0.073],
        [s * 0.072, 0.165, 0.161],
        [s * 0.031, 0.186, 0.181],
      ],
      0.009,
      6,
    );
    for (let j = 0; j < 3; j++) {
      const a = j * 0.69;
      oval(
        face,
        j === 1 ? lemon : gold,
        s * (0.168 + 0.026 * cos(a)),
        0.105 + 0.052 * sin(a),
        -0.04 + j * 0.028,
        0.012,
        0.034,
        0.011,
        -s * cos(a),
        0.5,
        0,
        8,
      );
    }
    oval(face, aqua, s * 0.178, 0.092, -0.04, 0.015, 0.019, 0.016);
  }
  // Swept forelock, headband and filigree hairpin.
  sculpt(
    face,
    hair,
    [
      [0.124, 0.173, -0.094, 0.047, 0.03],
      [0.058, 0.151, -0.132, 0.056, 0.046],
      [-0.027, 0.127, -0.154, 0.054, 0.024],
      [-0.104, 0.075, -0.127, 0.026, 0.018],
      [-0.145, 0.021, -0.12, 0.001, 0.001],
    ],
    12,
  );
  cord(
    face,
    shine,
    [
      [0.088, 0.149, -0.169],
      [0.021, 0.134, -0.177],
      [-0.052, 0.114, -0.174],
      [-0.116, 0.065, -0.145],
    ],
    0.005,
  );
  cord(
    face,
    amber,
    [
      [-0.15, 0.11, -0.085],
      [-0.086, 0.16, -0.154],
      [0.021, 0.182, -0.159],
      [0.119, 0.142, -0.132],
      [0.16, 0.088, -0.078],
    ],
    0.018,
  );
  cord(
    face,
    lemon,
    [
      [-0.151, 0.12, -0.097],
      [-0.086, 0.17, -0.165],
      [0.021, 0.192, -0.168],
      [0.119, 0.152, -0.139],
      [0.16, 0.098, -0.088],
    ],
    0.006,
  );
  oval(face, gold, 0, 0.172, -0.165, 0.033, 0.03, 0.013);
  oval(face, aqua, 0, 0.172, -0.178, 0.018, 0.017, 0.007);
  oval(face, hair, 0.025, 0.206, 0.139, 0.088, 0.084, 0.094);
  oval(face, gold, 0.045, 0.204, 0.188, 0.087, 0.072, 0.062, 0.1, 0.35);
  oval(face, red, 0.06, 0.217, 0.207, 0.071, 0.063, 0.053);
  for (const s of [-1, 1]) {
    oval(face, gold, s * 0.092, 0.183, 0.168, 0.041, 0.018, 0.013, 0.6 * s);
    oval(face, lemon, s * 0.126, 0.207, 0.164, 0.015, 0.014, 0.015);
  }
  const locks = [];
  for (let i = 0; i < 6; i++) {
    const rings = Array.from({ length: 13 }, (_, j) => [
      0,
      0.21,
      0.19 + j * 0.03,
      0.04,
      0.04,
      [black, hair, shine, black, hair, shine][i],
    ]);
    locks.push(moving(face, rings, 10));
  }
  oval(pilot, wine, 0, 0.491, -0.049, 0.175, 0.064, 0.148, 0, -0.11);
  oval(pilot, red, 0, 0.509, -0.048, 0.18, 0.065, 0.146, 0, 0.17);
  oval(pilot, '#ff6632', 0, 0.54, -0.055, 0.165, 0.028, 0.143, 0, 0.04);
  oval(pilot, red, -0.115, 0.524, 0.071, 0.064, 0.052, 0.059);
  const ribbons = [];
  // A double silk banner with a narrow gold thread and contrasting underside.
  for (let i = 0; i < 3; i++) {
    const rings = Array.from({ length: 18 }, (_, j) => [
      -0.08,
      0.51,
      0.08 + j * 0.04,
      0.046,
      0.02,
      i === 2 ? gold : i === 1 ? wine : red,
    ]);
    ribbons.push(moving(pilot, rings, 8));
  }
  // Four independent leg chains. A stance interval anchors the foot, followed
  // by a faster forward swing with the ankle tucked beneath the knee.
  const legs = [];
  for (const side of [-1, 1])
    for (const hind of [false, true]) {
      const thigh = joint(root);
      oval(thigh, ivory, 0, -0.116, 0, 0.172, 0.309, 0.221, 0, 0, 0, 14);
      const paw = joint(root);
      oval(paw, white, 0, 0.089, -0.018, 0.124, 0.091, 0.149);
      for (let i = -1; i <= 1; i++)
        oval(paw, white, i * 0.069, 0.079, -0.112 + 0.018 * Math.abs(i), 0.059, 0.063, 0.071, 0, 0, 0, 8);
      oval(paw, brown, 0, 0.018, -0.042, 0.076, 0.017, 0.101, 0, 0, 0, 9);
      const shin = moving(
        root,
        Array.from({ length: 10 }, (_, i) => [0, 0.82 - i * 0.08, 0, 0.14, 0.13, i > 6 ? white : ivory]),
        12,
        'leg',
      );
      legs.push({ side, hind, thigh, paw, shin });
    }
  const tail = moving(
    body,
    Array.from({ length: 34 }, (_, i) => [
      0,
      0,
      0.68 + i * 0.04,
      0.071,
      0.071,
      i > 28 || i % 7 < 3 ? spot : ivory,
    ]),
    12,
    'tail',
  );
  finish();
  function update({ phase = 0, time = 0, lean = 0, jump = 0, idle = false } = {}) {
    const t = time,
      p = idle ? 0 : phase,
      m = idle ? 0 : 1 - jump,
      b = idle ? 0.014 * sin(t * 2) : 0;
    const swingPhase = p - 0.74,
      rhythm = cos(2 * swingPhase),
      spring = sin(2 * swingPhase);
    // Weight transfers hind to fore. Each shoulder drops during impact.
    body.position.y =
      0.935 + b + m * (-0.056 * rhythm - 0.019 * spring + 0.012 * cos(swingPhase)) + 0.034 * jump;
    body.rotation.x = m * 0.118 * cos(swingPhase - 0.18) - jump * 0.033;
    body.rotation.z = -lean * 0.172 + m * 0.032 * sin(p * 2 - 0.38) + b * 0.46;
    body.rotation.y = -lean * 0.122 + m * 0.036 * sin(swingPhase - 0.05);
    body.position.x = 0.022 * m * sin(swingPhase + 0.12) + 0.03 * lean;
    body.scale.z = 1 - 0.041 * m * sin(swingPhase - 0.24) + 0.045 * jump;
    body.scale.y = 1 + 0.027 * m * sin(swingPhase - 0.24) + b * 0.63;
    head.rotation.x = -body.rotation.x * 0.82 + 0.028 * sin(t * 3) + 0.07 * jump + 0.025 * spring * m;
    head.rotation.y = idle ? 0.073 + 0.085 * sin(t * 2) : -0.15 * lean + m * 0.038 * cos(swingPhase);
    head.rotation.z = -body.rotation.z * 0.43 - 0.02 * jump;
    head.position.y = 0.302 + m * (0.033 * rhythm + 0.012 * spring) + 0.12 * (idle ? 1 : 0);
    head.position.z = -0.91 - 0.035 * m * sin(swingPhase - 0.24) + 0.013 * jump;
    // Rider follows a fraction behind the cat, easing out of the saddle.
    pilot.position.y = 0.395 + b * 0.27 + m * (0.024 * rhythm - 0.015 * spring) + 0.025 * jump;
    pilot.position.z = 0.01 + 0.018 * m * cos(swingPhase + 0.56) + 0.035 * jump;
    pilot.rotation.x =
      (idle ? -0.065 : -0.223) + 0.043 * m * cos(p * 2 - 0.41) - body.rotation.x * 0.38 - jump * 0.129;
    pilot.rotation.z = -lean * 0.195 + 0.037 * m * sin(p - 0.36) + 0.012 * sin(t * 3);
    pilot.rotation.y = 0.028 * m * sin(p - 0.74) - lean * 0.083;
    face.rotation.x = -(pilot.rotation.x + body.rotation.x) * 0.69 + 0.023 * sin(t * 2);
    face.rotation.y = idle ? 0.21 + 0.142 * sin(t * 2) : -0.19 * lean;
    face.rotation.z = idle ? 0.04 * sin(t * 2) : 0.083 * lean - body.rotation.z * 0.15;

    const pulse = (k, s) => Math.pow(max(0, cos(k * t + s)), 188);
    for (const eye of felineEyes) eye.scale.y = 1 - 0.93 * pulse(2, -2.14);
    for (const eye of gaze) eye.scale.y = 1 - 0.9 * pulse(1, -2.1) - 0.91 * pulse(1, 1.5);
    for (const [ear, s] of ears) {
      ear.rotation.z = s * (0.045 * sin(t * 4 + s) + 0.21 * pulse(2, s * 1.1));
      ear.rotation.x = (idle ? 0 : 0.3) + 0.046 * sin(p * 2 + s);
    }
    for (const { side: s, hind, thigh, paw, shin } of legs) {
      const period = ((p + (hind ? 0 : PI) + s * (hind ? 0.323 : 0.41)) / (2 * PI) + 8) % 1;
      const stance = 0.247;
      const u = period <= stance ? 0 : (period - stance) / (1 - stance);
      const swing = sin(PI * u);
      // Contact is linear in world space. A Hermite return matches both the
      // release and landing velocities, with a different recovery for each leg.
      const span = hind ? 1.06 : 1.04;
      const drive =
        period < stance
          ? (period / stance - 0.5) * span
          : span * (0.5 - u * u * (3 - 2 * u) + ((1 - stance) / stance) * u * (1 - u) * (1 - 2 * u));
      const x = s * (hind ? 0.233 : 0.224),
        z = hind ? 0.577 : -0.598;
      const hipY = body.position.y - z * body.rotation.x + x * body.rotation.z - 0.019;
      const hipZ = z * body.scale.z - body.rotation.y * x + m * drive * 0.081;
      const high = swing * swing;
      const kick = jump * (hind ? 0.306 + 0.14 * s : -0.348 - 0.073 * s);
      const footZ = z + (hind ? 0.084 : -0.052) + 0.026 * s + m * drive + kick;
      const tilt =
        m * (0.32 * swing - 0.415 * sin(PI * 2 * u) + 0.13 * sin(PI * 3 * u)) - (hind ? 0.65 : 0.36) * jump;
      const footY =
        m * (hind ? 0.382 : 0.406) * high * (1 + 0.19 * sin(PI * 2 * u)) +
        jump * (hind ? 0.436 : 0.448) +
        max(0, -tilt * 0.169, tilt * 0.091);
      const shank = hind ? -0.216 : 0.167;
      const kneeY = mix(hipY, footY, 0.415) - m * high * (hind ? 0.039 : 0.009);
      const kneeZ = mix(hipZ, footZ, 0.389) + shank * (1 + footY) + 0.039 * m * sin(swingPhase);
      const hockY = mix(hipY, footY, 0.679);
      const hockZ = mix(kneeZ, footZ, 0.53) + (hind ? 0.187 : 0.046) + 0.14 * footY;
      const gather = T.MathUtils.smoothstep(drive * (hind ? -1 : 1), -0.12, 0.41);
      // The hind paws pass outside the forelegs as the spine gathers.
      const footX = x + s * (0.025 + m * (0.021 * swing + (hind ? 0.099 : -0.119) * gather)) + lean * 0.069;
      const hipX = x + s * 0.018 + body.position.x + z * body.rotation.y;
      thigh.position.set(hipX, hipY - 0.033, hipZ);
      thigh.rotation.x = -Math.atan2(kneeZ - hipZ, hipY - kneeY);
      thigh.rotation.z = Math.atan2(footX - hipX, hipY - footY) * 0.38;
      paw.position.set(footX, footY, footZ);
      paw.rotation.x = tilt;
      paw.rotation.y = 0.07 * s + 0.09 * lean;
      shin([
        [hipX, hipY - 0.085, hipZ, 0.102, 0.127],
        [hipX, mix(hipY, kneeY, 0.44), mix(hipZ, kneeZ, 0.44), 0.152, 0.174],
        [hipX, kneeY + 0.033, kneeZ, 0.143, 0.143],
        [hipX, kneeY - 0.054, kneeZ, 0.125, 0.11],
        [footX, mix(kneeY, hockY, 0.74), mix(kneeZ, hockZ, 0.74), 0.09, 0.096],
        [footX, hockY, hockZ, 0.091, 0.1],
        [footX, mix(hockY, footY + 0.101, 0.34), mix(hockZ, footZ, 0.34), 0.078, 0.087],
        [footX, mix(hockY, footY + 0.101, 0.58), mix(hockZ, footZ, 0.58), 0.077, 0.078],
        [footX, footY + 0.112, footZ, 0.085, 0.081],
        [footX, footY + 0.089, footZ, 0.066, 0.059],
      ]);
    }
    const tailRings = [];
    for (let i = 0; i < 34; i++) {
      const u = i / 33;
      const r = (0.113 + 0.01 * cos(7 * u)) * (i === 33 ? 0.001 : i === 32 ? 0.66 : i === 31 ? 0.89 : 1);
      const bend = 0.44 + 0.285 * sin(3 * t - 1.6 * u) + 0.19 * m * sin(p - 2.8 * u) - 0.48 * lean;
      tailRings.push([
        bend * u * u + 0.135 * u * sin(u * 4 - t * 3),
        0.075 -
          0.397 * sin(u * PI * 0.938) +
          0.192 * u * sin(4 * t - u * 3) +
          0.194 * jump * u +
          0.152 * m * u * cos(swingPhase - 3 * u),
        0.716 + (0.832 + 0.15 * m + 0.122 * jump) * sin(1.93 * u) - 0.09 * bend * u,
        r,
        r,
      ]);
    }
    tail(tailRings);
    locks.forEach((pose, i) => {
      const rings = [];
      for (let j = 0; j <= 12; j++) {
        const u = j / 12;
        const lag = sin(u * 6 - i * 0.74 + t * 4);
        const r =
          (0.056 + 0.044 * sin(u * PI * 1.3)) * (1 - u * u * 0.987) * [1, 0.74, 0.19, 0.41, 0.53, 0.098][i];
        rings.push([
          0.064 +
            (0.204 + 0.064 * sin(t * 4 - u * 6)) * u +
            0.086 * sin(PI * u) -
            lean * 0.175 * u +
            [0, 0.033, 0.056, -0.056, 0.012, -0.037][i] +
            0.048 * u * lag,
          0.221 +
            0.097 * sin(u * PI * 1.34 + 0.09) -
            u * (idle ? 0.277 : 0.069) +
            u * 0.073 * sin(t * 6 - u * 3) +
            [0, 0.023, 0.059, 0.009, -0.047, 0.062][i] +
            u * (0.038 * lag + 0.061 * m * sin(p * 2 - u * 3)),
          0.177 + u * ((idle ? 0.209 : 0.397) + [0, 0.028, 0.05, -0.042, -0.067, 0.014][i]),
          r,
          r * 1.12,
        ]);
      }
      pose(rings);
    });
    ribbons.forEach((pose, i) => {
      const silk = [];
      for (let j = 0; j < 18; j++) {
        const u = (j / 17) * (i === 1 ? 0.772 : i === 2 ? 0.949 : 1),
          flutter = sin(t * 7 - u * 9 + 0.58);
        const width =
          i === 2
            ? 0.007
            : (i === 0 ? 0.093 : 0.06) * (0.56 + 0.57 * sin(PI * u) + 0.18 * u) * (j === 17 ? 0.24 : 1);
        silk.push([
          -0.126 -
            u * ((idle ? 0.47 : 0.57) + 0.135 * sin(t * 3 - 3 * u) + lean * 0.29) +
            0.067 * sin(u * 6) * u -
            (i === 2 ? 0.035 : 0),
          0.522 +
            0.122 * u * flutter +
            0.036 * sin(p) * m -
            0.169 * u -
            (idle ? 0.38 * u : 0) -
            (i === 1 ? 0.127 * u : 0) +
            (i === 2 ? 0.023 : 0) +
            0.034 * m * u * sin(p * 2 - u * 4),
          0.076 + ((idle ? 0.565 : 0.847) + 0.105 * jump) * u + 0.041 * u * sin(7 * u + 2 * t),
          width,
          i === 2 ? 0.01 : 0.013 + width * 0.15,
        ]);
      }
      pose(silk);
    });
  }
  update({ idle: true });
  return { root, update };
}
