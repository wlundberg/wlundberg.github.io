// Hand cut faces of eight blocks, set on an arc.
const blocks = [
  [
    -306,
    41,
    -14,
    1.08,
    1.16,
    [
      6, -6, 42, -11, 48, 18, 8, 15, 4, 25, 33, 36, 45, 48, 47, 82, 30, 99, -5, 109, -41, 101, -47, 71, -9,
      80, 10, 75, 10, 64, -26, 54, -43, 37, -42, 11, -23, -1,
    ],
  ],
  [
    -212,
    31,
    -5,
    0.93,
    0.92,
    [-43, 3, -11, -5, -9, 68, 5, 71, 12, 65, 13, 0, 45, 5, 40, 82, 17, 101, -19, 101, -37, 83],
  ],
  [
    -125,
    12,
    4,
    0.93,
    1.02,
    [-45, 1, -11, 2, 14, 46, 8, -4, 40, -9, 46, 96, 12, 103, -13, 58, -10, 102, -43, 99],
  ],
  [-28, 0, -4, 1.03, 1.23, [-53, -1, 50, -6, 47, 25, 15, 25, 18, 95, -18, 102, -15, 28, -47, 32]],
  [
    63,
    16,
    6,
    0.96,
    1.01,
    [-44, -3, 19, -7, 42, 6, 45, 36, 24, 55, 50, 91, 16, 105, -9, 64, -8, 100, -42, 100],
    [-11, 18, -10, 41, 9, 36, 11, 22],
  ],
  [
    155,
    25,
    -4,
    0.99,
    0.97,
    [-52, 98, -18, -2, 20, -7, 48, 101, 12, 96, 8, 81, -14, 82, -17, 103],
    [-12, 60, 6, 59, 0, 26],
  ],
  [226, 33, 9, 0.84, 0.99, [-24, -2, 22, -6, 17, 21, 17, 96, -22, 103, -18, 40]],
  [292, 39, 14, 1.05, 1.13, [-31, -7, 4, -3, -1, 66, 46, 58, 43, 98, -36, 103]],
];
function points([x, y, a, w, h, ...paths]) {
  const u = (a * Math.PI) / 180;
  return paths.map((p) => {
    const q = [];
    for (let i = 0; i < p.length; i += 2)
      q.push([
        390 + x + w * p[i] * Math.cos(u) - h * p[i + 1] * Math.sin(u),
        18 + y + h * p[i + 1] * Math.cos(u) + w * p[i] * Math.sin(u),
      ]);
    return q;
  });
}
const paint = (c, shape, fill, outline, width = 1) => {
  c.beginPath();
  for (const path of shape) {
    c.moveTo(...path[0]);
    for (const [x, y] of path) c.lineTo(x, y);
    c.closePath();
  }
  if (outline) {
    c.strokeStyle = outline;
    c.lineWidth = width;
    c.stroke();
  }
  if (fill) {
    c.fillStyle = fill;
    c.fill('evenodd');
  }
};
export function marque(canvas) {
  const c = canvas.getContext('2d');
  c.lineJoin = 'round';
  const ink = '#170d29';
  const letters = blocks.map(points);
  function recess([x, y], z) {
    return [x + (390 - x) * 0.065 * z, y + 19 * z + (100 - y) * 0.04 * z];
  }
  for (let step = 10; step >= 0; step--)
    for (const face of letters)
      paint(
        c,
        face.map((p) => p.map((v) => recess(v, step / 10))),
        ink,
        ink,
        10,
      );
  const eachEdge = (paths, f) => paths.forEach((p) => p.forEach((v, i) => f(v, p[(i + 1) % p.length])));
  for (const face of letters) {
    eachEdge(face, (a, b) => {
      const x = b[0] - a[0],
        y = b[1] - a[1];
      const tone = x < 0 ? (y < 0 ? '#ab2631' : '#791549') : y < 0 ? '#ed5023' : '#451343';
      paint(c, [[a, b, recess(b, 1), recess(a, 1)]], tone, tone, 1);
    });
  }
  for (const face of letters) {
    let g = c.createLinearGradient(0, face[0][0][1], 0, Math.max(...face[0].map((v) => v[1])));
    g.addColorStop(0, '#fffa8a');
    g.addColorStop(0.24, '#ffdd20');
    g.addColorStop(0.65, '#ffab03');
    g.addColorStop(1, '#ff620e');
    paint(c, face, g, ink, 5);
    c.save();
    c.clip('evenodd');
    eachEdge(face, (a, b) => {
      const x = b[0] - a[0],
        y = b[1] - a[1],
        s = Math.hypot(x, y),
        u = (-y * 6) / s,
        v = (x * 6) / s;
      const edge = x - y * 0.65;
      const light =
        edge > s * 0.5 ? '#fffbd9' : edge > 0 ? '#ffe869' : edge < -0.59 * s ? '#da3724' : '#f77c08';
      paint(
        c,
        [[a, b, [b[0] + u - x * 0.13, b[1] + v - y * 0.13], [a[0] + u + x * 0.08, a[1] + v + y * 0.08]]],
        light,
      );
    });
    c.restore();
  }
}
// 5 by 7 cutouts for the pause menu and results.
const shapes = {
  A: '0e11111f111111',
  B: '1e11111e11111e',
  C: '0f10101010100f',
  D: '1e11111111111e',
  E: '1f10101e10101f',
  F: '1f10101e101010',
  G: '0f10101311110f',
  H: '1111111f111111',
  I: '0e04040404040e',
  J: '0702020212120c',
  K: '11121418141211',
  L: '1010101010101f',
  M: '111b1515111111',
  N: '11191513111111',
  O: '0e11111111110e',
  P: '1e11111e101010',
  Q: '0e11111115120d',
  R: '1e11111e141211',
  S: '0f10100e01011e',
  T: '1f040404040404',
  U: '1111111111110e',
  V: '11111111110a04',
  W: '1111111515150a',
  X: '11110a040a1111',
  Y: '11110a04040404',
  Z: '1f01020408101f',
};
export function menuLabel(host, label) {
  const text = label.toUpperCase();
  host.setAttribute('aria-label', label);
  const canvas = document.createElement('canvas');
  canvas.height = 9;
  canvas.width = text.length * 6 - 1;
  const c = canvas.getContext('2d');
  for (const [i, l] of [...text].entries()) {
    if (!shapes[l]) continue;
    for (let y = 0; y < 7; y++)
      for (let x = 0; x < 5; x++) {
        if (parseInt(shapes[l].slice(y * 2, y * 2 + 2), 16) & (16 >> x)) {
          c.fillStyle = '#451534';
          c.fillRect(i * 6 + x, y + 1, 1, 1);
          c.fillStyle = y < 4 ? '#fffbd4' : '#ffb82e';
          c.fillRect(i * 6 + x, y, 1, 1);
        }
      }
  }
  canvas.setAttribute('aria-hidden', 'true');
  host.replaceChildren(canvas);
}
