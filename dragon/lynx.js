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
function sweep(rows, n = 12) {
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
      if (Math.abs(up.x) > 0.998) right.set(0, 0, 1);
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

export function makeRider() {
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  const root = new T.Group();
  const groups = [];
  function joint(parent, x = 0, y = 0, z = 0) {
    const g = new T.Group();
    parent.add(g);
    g.position.set(x, y, z);
    groups.push({ g, parts: [] });
    return g;
  }
  function bind(g, geometry) {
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
    group.parts.push([geo, shade]);
  }
  // Batch the decorations of each rigid part into a single draw.
  function finish() {
    for (const { g, parts } of groups) {
      if (!parts.length) continue;
      const pos = [],
        norm = [],
        col = [],
        idx = [];
      for (const [geo, shade] of parts) {
        const attrs = geo.attributes,
          count = attrs.position.count,
          offset = pos.length / 3;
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
  function moving(g, points, n) {
    const geo = sweep(points, n);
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
  // Inlaid, irregular rosettes hug the curve of the haunches.
  function onPelage(t, z, h) {
    const i = spine.findIndex((row) => row[2] >= z);
    const a = spine[i - 1],
      b = spine[i],
      k = (z - a[2]) / (b[2] - a[2]);
    return [sin(t) * (mix(a[3], b[3], k) + h), mix(a[1], b[1], k) + cos(t) * (mix(a[4], b[4], k) + h), z];
  }
  function rosette(angle, z, r, salt) {
    const points = [],
      indices = [];
    const sides = 11;
    for (let i = 0; i < sides; i++) {
      const a = (2 * PI * i) / sides;
      const size = r * (1 + 0.14 * sin(3 * a + salt) + 0.1 * cos(4 * a - salt));
      for (const f of [0.52, 1]) {
        points.push(...onPelage(angle + 2.9 * cos(a) * size * f, z + sin(a) * size * f * 0.77, 0.004));
      }
      const k = i * 2,
        j = (k + 2) % (2 * sides);
      indices.push(k, j, k + 1, k + 1, j, j + 1);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    add(body, geo, spot);
  }
  let stamp = 0;
  for (const side of [-1, 1]) {
    for (const [a, z, r] of [
      [0.25, 0.592, 0.059],
      [0.67, 0.556, 0.045],
      [0.55, 0.68, 0.054],
      [1.02, 0.652, 0.039],
      [1.31, 0.605, 0.057],
      [0.79, 0.766, 0.046],
      [1.24, 0.748, 0.064],
      [1.58, 0.785, 0.04],
    ])
      rosette(side * a, z, r, stamp++);
  }
  rosette(0, 0.71, 0.043, 8);
  const head = joint(body, 0, 0.31, -0.91);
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
  oval(head, ivory, 0, 0.015, -0.045, 0.4, 0.345, 0.344, 0, 0, 0, 22);
  oval(head, white, 0, -0.167, -0.15, 0.315, 0.184, 0.269, 0, 0, 0, 18);
  for (const s of [-1, 1]) {
    // Cheek ruffs and ears, tipped in indigo.
    for (let j = 0; j < 3; j++) {
      const y = 0.04 - j * 0.072;
      sculpt(
        head,
        j ? white : ivory,
        [
          [s * 0.26, y, -0.066, 0.14, 0.12],
          [s * 0.359, y - 0.03, -0.045, 0.1, 0.079],
          [s * (0.475 - j * 0.017), y - 0.09, 0.02, 0.002, 0.003],
        ],
        9,
      );
    }
    sculpt(
      head,
      null,
      [
        [s * 0.22, 0.15, 0.022, 0.16, 0.108, slate],
        [s * 0.25, 0.26, 0.055, 0.147, 0.106, spot],
        [s * 0.32, 0.435, 0.087, 0.09, 0.062, spot],
        [s * 0.36, 0.502, 0.087, 0.059, 0.047, black],
        [s * 0.405, 0.566, 0.08, 0.008, 0.008, black],
      ],
      14,
    );
    sculpt(
      head,
      '#e79576',
      [
        [s * 0.23, 0.252, -0.015, 0.091, 0.042],
        [s * 0.306, 0.365, 0.015, 0.075, 0.026],
        [s * 0.377, 0.507, 0.035, 0.005, 0.004],
      ],
      10,
    );
    oval(head, ivory, s * 0.29, 0.35, 0.146, 0.066, 0.059, 0.018, -s * 0.16);
    sculpt(
      head,
      spot,
      [
        [s * 0.34, 0.448, 0.081, 0.052, 0.025],
        [s * 0.385, 0.554, 0.078, 0.024, 0.021],
        [s * 0.44, 0.65, 0.15, 0.002, 0.002],
      ],
      6,
    );
    oval(head, spot, s * 0.179, 0.018, -0.333, 0.102, 0.083, 0.045, s * 0.2, 0, -s * 0.38);
    oval(head, '#63c8b7', s * 0.175, 0.014, -0.344, 0.076, 0.064, 0.043, s * 0.2, 0, -s * 0.38);
    oval(head, black, s * 0.168, 0.022, -0.36, 0.046, 0.058, 0.043, s * 0.2, 0, -s * 0.38);
    oval(head, white, s * 0.159, 0.046, -0.402, 0.017, 0.017, 0.012);
    oval(head, white, s * 0.103, -0.147, -0.37, 0.144, 0.097, 0.097, 0, 0, 0, 16);
    oval(head, slate, s * 0.153, 0.136, -0.334, 0.096, 0.026, 0.022, s * 0.33, 0, -s * 0.42);
    for (let j = 0; j < 3; j++) {
      oval(
        head,
        slate,
        s * (0.291 + 0.018 * j),
        -0.014 + 0.06 * j,
        -0.268 + 0.04 * j,
        0.023,
        0.023,
        0.046,
        0.3,
        0,
        -s * 0.61,
        8,
      );
      oval(
        head,
        pepper,
        s * (0.114 + 0.04 * (j % 2)),
        -0.142 - 0.032 * Math.floor(j / 2),
        -0.466 + 0.011 * (j % 2),
        0.011,
        0.011,
        0.009,
        0,
        0,
        0,
        6,
      );
    }
    cord(
      head,
      spot,
      [
        [0, -0.19, -0.454],
        [s * 0.06, -0.224, -0.432],
        [s * 0.157, -0.213, -0.408],
      ],
      0.009,
    );
    for (let j = 0; j < 2; j++)
      cord(
        head,
        white,
        [
          [s * 0.166, -0.163 + j * 0.032, -0.41],
          [s * 0.33, -0.148 + j * 0.047, -0.438],
          [s * 0.502, -0.17 + j * 0.07, -0.392],
        ],
        0.005,
        4,
      );
  }
  oval(head, black, 0, -0.092, -0.467, 0.075, 0.047, 0.039, 0, 0, 0, 10);
  oval(head, rosy, 0, -0.075, -0.478, 0.052, 0.021, 0.031);
  for (let j = -1; j < 2; j++)
    oval(head, spot, 0.087 * j, 0.22, -0.283, 0.028, 0.055, 0.021, 0, -0.52, 0, 8);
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
  oval(pilot, skin, 0, 0.532, -0.046, 0.075, 0.092, 0.057);
  const face = joint(pilot, 0, 0.678, -0.087);
  sculpt(
    face,
    skinLight,
    [
      [0, -0.15, -0.078, 0.04, 0.05],
      [0, -0.121, -0.05, 0.096, 0.092],
      [0, -0.057, -0.027, 0.149, 0.124],
      [0, 0.015, -0.008, 0.158, 0.156],
      [0, 0.074, -0.002, 0.156, 0.155],
      [0, 0.14, 0.006, 0.125, 0.11],
      [0, 0.167, 0.006, 0.012, 0.02],
    ],
    22,
  );
  oval(face, skinLight, 0, -0.049, -0.155, 0.017, 0.019, 0.016);
  cord(
    face,
    rosy,
    [
      [-0.032, -0.082, -0.144],
      [0, -0.091, -0.147],
      [0.032, -0.082, -0.144],
    ],
    0.005,
    6,
  );
  oval(face, hair, 0, 0.04, 0.047, 0.186, 0.19, 0.175, 0, 0, 0, 22);
  oval(face, hair, 0, 0.14, 0.014, 0.166, 0.099, 0.156, 0, 0, 0, 18);
  for (const s of [-1, 1]) {
    oval(face, skin, s * 0.15, -0.028, -0.022, 0.03, 0.044, 0.023);
    oval(face, lemon, s * 0.165, -0.062, -0.026, 0.018, 0.018, 0.018);
    oval(face, gold, s * 0.165, -0.092, -0.026, 0.009, 0.031, 0.009);
    oval(face, teal, s * 0.165, -0.118, -0.026, 0.015, 0.022, 0.015);
    oval(face, black, s * 0.067, -0.007, -0.15, 0.036, 0.044, 0.016, 0, 0, -s * 0.424);
    oval(face, '#68332d', s * 0.067, -0.022, -0.154, 0.025, 0.025, 0.014, 0, 0, -s * 0.424);
    oval(face, white, s * 0.063 - 0.006, 0.008, -0.161, 0.01, 0.01, 0.009);
    cord(
      face,
      black,
      [
        [s * 0.029, 0.017, -0.161],
        [s * 0.069, 0.029, -0.155],
        [s * 0.106, 0.021, -0.131],
        [s * 0.123, 0.034, -0.122],
      ],
      0.006,
      5,
    );
    cord(
      face,
      hair,
      [
        [s * 0.028, 0.054, -0.153],
        [s * 0.071, 0.068, -0.142],
        [s * 0.106, 0.054, -0.118],
      ],
      0.008,
      5,
    );
    oval(face, '#e67c54', s * 0.092, -0.053, -0.122, 0.027, 0.014, 0.009, 0, 0, -s * 0.51, 8);
    sculpt(
      face,
      hair,
      [
        [s * 0.009, 0.197, 0.006, 0.068, 0.084],
        [s * 0.091, 0.156, -0.077, 0.084, 0.054],
        [s * 0.14, 0.082, -0.102, 0.048, 0.045],
        [s * 0.148, -0.032, -0.084, 0.022, 0.021],
        [s * 0.108, -0.116, -0.065, 0.002, 0.001],
      ],
      11,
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
      10,
    );
    for (let i = 0; i < 3; i++) {
      const k = i * 0.018;
      cord(
        face,
        i === 1 ? '#6c4456' : shine,
        [
          [s * 0.159, 0.118 - k, 0.103],
          [s * 0.102, 0.113 - k, 0.179],
          [s * 0.044, 0.132 - k, 0.203],
        ],
        0.006,
        5,
      );
    }
    cord(
      face,
      gold,
      [
        [s * 0.157, 0.117, -0.026],
        [s * 0.137, 0.152, 0.073],
        [s * 0.072, 0.165, 0.161],
        [s * 0.031, 0.186, 0.181],
      ],
      0.009,
      6,
    );
  }
  // Swept forelock, headband and filigree hairpin.
  oval(face, hair, -0.056, 0.129, -0.14, 0.112, 0.053, 0.044, -0.35);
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
  for (let i = 0; i < 3; i++) {
    const rings = Array.from({ length: 13 }, (_, j) => [
      0,
      0.21,
      0.19 + j * 0.03,
      0.04,
      0.04,
      i === 0 ? black : i === 1 ? hair : shine,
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
      for (const [x, y, z, r] of [
        [0.155, -0.076, 0.046, 0.039],
        [0.145, -0.212, 0.067, 0.051],
        [0.115, -0.098, 0.15, 0.044],
        [0.062, -0.188, 0.192, 0.037],
        [0, -0.077, 0.206, 0.041],
        [0.12, 0.025, 0.089, 0.03],
        [-0.062, -0.166, 0.193, 0.026],
        [0.036, -0.289, 0.165, 0.029],
      ]) {
        const angle = Math.atan2(side * x, z);
        oval(thigh, spot, side * x, y, z, r, r * 0.81, 0.017, 0, 0.08, angle, 9);
        if (r > 0.038)
          oval(thigh, pepper, side * x * 1.04, y, z * 1.04, r * 0.55, r * 0.44, 0.014, 0, 0.08, angle, 8);
      }
      const paw = joint(root);
      oval(paw, white, 0, 0.089, -0.018, 0.124, 0.091, 0.149);
      for (let i = -1; i <= 1; i++)
        oval(paw, white, i * 0.069, 0.079, -0.112 + 0.018 * Math.abs(i), 0.059, 0.063, 0.071, 0, 0, 0, 8);
      oval(paw, brown, 0, 0.018, -0.042, 0.076, 0.017, 0.101, 0, 0, 0, 9);
      const shin = moving(
        root,
        Array.from({ length: 10 }, (_, i) => [
          0,
          0.82 - i * 0.08,
          0,
          0.14,
          0.13,
          i === 5 ? slate : i > 6 ? white : ivory,
        ]),
        12,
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
  );
  finish();
  function update({ phase = 0, time = 0, lean = 0, jump = 0, idle = false } = {}) {
    const t = time,
      p = idle ? 0 : phase,
      m = idle ? 0 : 1 - jump,
      b = idle ? 0.014 * sin(t * 2.7) : 0;
    body.position.y = 0.924 + b + 0.074 * m * sin(p * 2 - 0.5) + 0.028 * jump;
    body.rotation.x = m * 0.112 * cos(p - 0.26) - jump * 0.076;
    body.rotation.z = -lean * 0.163;
    body.rotation.y = -lean * 0.12;
    head.rotation.x = -body.rotation.x * 0.73 + 0.047 * sin(t * 3) + 0.04 * jump;
    head.rotation.y = idle ? 0.115 * sin(t * 1.8) : -0.15 * lean;
    head.position.y = 0.302 + m * 0.041 * cos(p * 2 + 0.6) + 0.12 * (idle ? 1 : 0);
    pilot.position.y = 0.379 + b * 0.27 - m * 0.027 * sin(p * 2 - 0.91);
    pilot.rotation.x = (idle ? -0.065 : -0.233) + 0.05 * m * cos(p * 2 - 0.4) - jump * 0.09;
    pilot.rotation.z = -lean * 0.195 + 0.018 * sin(p);
    face.rotation.x = -pilot.rotation.x * 0.56 + 0.031 * sin(t * 2);
    face.rotation.y = idle ? 0.21 * sin(t * 1.8) : -0.15 * lean;

    for (const { side: s, hind, thigh, paw, shin } of legs) {
      const period = ((p + (hind ? 0 : PI) + s * 0.49) / (2 * PI) + 8) % 1;
      const stance = 0.295;
      const u = period <= stance ? 0 : (period - stance) / (1 - stance);
      const swing = sin(PI * u);
      const drive =
        period < stance ? (period / stance - 0.5) * 1.16 : 0.58 * cos(u * PI) + 0.085 * sin(u * PI * 2);
      const x = s * (hind ? 0.233 : 0.224),
        z = hind ? 0.577 : -0.598;
      const hipY = body.position.y - z * body.rotation.x + x * body.rotation.z;
      const hipZ = z + body.rotation.y * x;
      const footZ = z + (hind ? 0.09 : -0.048) + m * drive + jump * (hind ? 0.22 : 0.192);
      const footY = m * (hind ? 0.426 : 0.389) * swing * swing + jump * (hind ? 0.413 : 0.387);
      const shank = hind ? -0.21 : 0.167;
      const kneeY = mix(hipY, footY, 0.415);
      const kneeZ = mix(hipZ, footZ, 0.389) + shank * (1 + footY);
      const hockY = mix(hipY, footY, 0.679);
      const hockZ = mix(kneeZ, footZ, 0.53) + (hind ? 0.187 : 0.046) + 0.14 * footY;
      const footX = x + s * (0.029 + m * 0.049 * swing);
      const hipX = x + s * 0.018;
      thigh.position.set(hipX, hipY - 0.033, hipZ);
      thigh.rotation.x = -Math.atan2(kneeZ - hipZ, hipY - kneeY);
      paw.position.set(footX, footY, footZ);
      paw.rotation.x = -(0.41 * swing * m + jump * 0.4);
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
      const bend = 0.578 + 0.338 * sin(3 * t - 0.6 * u) + 0.083 * m * sin(p) + 0.28 * lean;
      tailRings.push([
        bend * u * u + 0.135 * u * sin(u * 4 - t * 3),
        0.075 - 0.418 * sin(u * PI * 0.938) + 0.245 * u * sin(4 * t - u * 3) + 0.13 * jump * u,
        0.729 + 0.865 * sin(1.98 * u) - 0.09 * bend * u,
        r,
        r,
      ]);
    }
    tail(tailRings);
    locks.forEach((pose, i) => {
      const rings = [];
      for (let j = 0; j <= 12; j++) {
        const u = j / 12;
        const r =
          (0.055 + 0.045 * sin(u * PI * 1.3)) * (1 - u * u * 0.965) * (i === 0 ? 1 : i === 1 ? 0.79 : 0.22);
        rings.push([
          0.064 +
            (0.204 + 0.064 * sin(t * 4 - u * 6)) * u +
            0.086 * sin(PI * u) -
            lean * 0.175 * u +
            0.025 * i,
          0.221 +
            0.097 * sin(u * PI * 1.34 + 0.09) -
            u * (idle ? 0.277 : 0.069) +
            u * 0.073 * sin(t * 6 - u * 3) +
            i * 0.02,
          0.177 + u * (idle ? 0.209 : 0.397) - i * 0.014,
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
            : (i === 0 ? 0.084 : 0.052) * (0.66 + 0.34 * sin(PI * u)) * (j === 17 ? 0.093 : 1);
        silk.push([
          -0.126 -
            u * (0.57 + 0.135 * sin(t * 3 - 3 * u) + lean * 0.26) +
            0.067 * sin(u * 6) * u -
            (i === 2 ? 0.035 : 0),
          0.522 +
            0.122 * u * flutter +
            0.036 * sin(p) * m -
            0.176 * u -
            (idle ? 0.325 * u : 0) -
            (i === 1 ? 0.127 * u : 0) +
            (i === 2 ? 0.021 : 0),
          0.076 + (0.847 + 0.105 * jump) * u + 0.041 * u * sin(7 * u + 2 * t),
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
