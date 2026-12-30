import { tools } from './sprites.js?sun1';
import { drawProp } from './grove.js';
import { clamp } from './course.js?sun1';

const { sin, cos, PI, floor, min, max } = Math;
const period = PI / 30;
const mod = (n, x) => ((n % x) + x) % x;

function viaduct(c, dark) {
  const { poly, rect, star, ellipse } = tools(c);
  const shadow = dark ? '#1f2148' : '#865956',
    body = dark ? '#4b507d' : '#e5ad76',
    trim = dark ? '#8584b4' : '#ffe6ad',
    gold = '#ffc060';
  function arc(r, inner, col) {
    c.beginPath();
    c.arc(0, -270, r, PI, 2 * PI);
    c.arc(0, -270, inner, 0, PI, true);
    c.fillStyle = col;
    c.fill();
  }
  arc(520, 428, shadow);
  arc(506, 449, body);
  arc(493, 480, trim);
  arc(448, 438, gold);
  for (let i = 1; i < 20; i++) {
    c.save();
    c.translate(0, -270);
    c.rotate((i * PI) / 20);
    rect(shadow, -506, -2, 58, 4);
    c.restore();
  }
  for (let side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    rect(shadow, 426, -314, 111, 316);
    rect(body, 442, -320, 92, 320);
    rect(trim, 448, -320, 9, 320);
    rect(shadow, 478, -274, 22, 209);
    rect(gold, 485, -270, 5, 199);
    for (const z of [-310, -42]) {
      rect(shadow, 410, z, 136, 41);
      rect(body, 408, z, 140, 26);
      rect(trim, 407, z, 142, 8);
    }
    poly('#aa3137', 362, -442, 411, -490, 411, -285, 388, -307, 362, -277);
    poly('#e94d36', 362, -442, 398, -471, 398, -298, 388, -307, 362, -277);
    star(383, -370, 27, gold);
    c.restore();
  }
  ellipse(shadow, 0, -740, 66);
  ellipse(gold, 0, -740, 62);
  ellipse('#1d4e66', 0, -740, 53);
  star(0, -740, 51, trim);
  star(0, -740, 35, gold);
}
const cache = new Map();
function stamp(c, kind, x, y, h, s, dark, alpha) {
  const key = kind + dark;
  const arch = kind === 'arch',
    w = arch ? 1120 : kind === 'tree' ? 420 : 188,
    H = arch ? 830 : 312;
  if (!cache.has(key)) {
    const img = document.createElement('canvas'),
      k = arch ? 1 : 2;
    img.width = w * k;
    img.height = H * k;
    const g = img.getContext('2d');
    g.scale(k, k);
    g.translate(w / 2, H - 4);
    if (arch) viaduct(g, dark);
    else drawProp(g, kind, dark, 0);
    cache.set(key, img);
  }
  const scale = h / (arch ? 800 : 300);
  c.save();
  c.globalAlpha = alpha;
  c.translate(x, y);
  c.scale(scale * s, scale);
  c.drawImage(cache.get(key), -w / 2, -H + 4, w, H);
  c.restore();
}

// Perspective projection into the moving tangent frame of a winding causeway.
// The teaser has a periodic road, including its joints and the scenery.
export function camera(w, h, run, teaser) {
  const z = run.distance,
    narrow = clamp((1.1 - w / h) / 0.7, 0, 1);
  const near = 9 + 2 * narrow,
    foot = h * (0.805 - 0.028 * narrow),
    sx = min(h * 0.126, w * 0.197),
    sy = min(h * 0.126, w * 0.248);
  const offset = run.x * 2.84 * (0.37 + 0.35 * narrow);
  const rate = teaser ? period : period * 0.6,
    phase = rate * z - 0.42;
  const amp = teaser ? 2.45 : 5.7;
  const A = amp * (1 - 0.38 * narrow),
    B = teaser ? 0 : 2 * (1 - 0.38 * narrow);
  const a0 = sin(phase),
    a1 = cos(phase),
    b0 = sin(phase * 1.72),
    b1 = cos(phase * 1.72);
  const pan = -w * 0.084 * (a1 + (teaser ? 0 : 0.27 * b1));
  function at(d, x = 0) {
    const k = near / (near + d),
      p = rate * d;
    const bend =
      A * (sin(phase + p) - a0 - p * a1) + B * (sin(phase * 1.72 + 1.72 * p) - b0 - 1.72 * p * b1);
    const rise = 0.95 * (sin(phase + p) - a0) - 0.66 * sin(p * 0.73) * cos(phase);
    return {
      x: w * 0.5 + (x - offset + bend) * k * sx,
      y: h * 0.365 + (foot - h * 0.365 - rise * sy) * k,
      s: sx * k,
      v: sy * k,
    };
  }
  return { at, pan, foot, narrow };
}

export function paintRoad(c, w, h, run, cam, dark, teaser, add) {
  const { poly, ellipse } = tools(c),
    z = run.distance;
  const base = dark ? '#485076' : '#b77f63',
    blocks = dark
      ? ['#676f93', '#687196', '#646e97', '#606a92', '#72799b']
      : ['#edbd8a', '#efc693', '#efc294', '#eab887', '#f4c996'];
  const edge = dark ? '#39365a' : '#90574c',
    cream = dark ? '#aaa4bd' : '#ffe1a3',
    white = dark ? '#9290b3' : '#ffeba7';
  const wall = dark ? '#555370' : '#c88762';
  const first = floor(z / 2);
  // Draw from the far horizon back to the camera. Bevels are real projected faces.
  for (let i = first + 57; i >= first - 3; i--) {
    const n = mod(i, 30),
      d = i * 2 - z;
    const a = cam.at(d),
      b = cam.at(d + 2);
    if (a.y < h * 0.22 || b.y > h * 1.32) continue;
    const tiled = d < 32;
    function strip(l, r, color, lo = 0, hi = lo) {
      const u = a.y - a.v * lo,
        v = b.y - b.v * hi;
      poly(
        color,
        a.x + a.s * l,
        u + 0.7,
        a.x + a.s * r,
        u + 0.7,
        b.x + b.s * r,
        v - 0.8,
        b.x + b.s * l,
        v - 0.8,
      );
    }
    strip(-4.8, 4.8, d < 34 ? base : blocks[n % 3]);
    if (tiled) {
      const inset = 0.014;
      const shift = (i & 1) * 0.7;
      for (let j = 0; j < 7; j++) {
        const l = max(-4.2, -4.2 - shift + j * 1.4) + inset,
          r = min(4.2, -4.2 - shift + (j + 1) * 1.4) - inset;
        if (r <= l) continue;
        const color = blocks[(n * 9 + j * 7 + floor((n * j) / 3)) % 5];
        const y = a.y - (a.y - b.y) * 0.025;
        poly(color, a.x + a.s * l, y, a.x + a.s * r, y, b.x + b.s * r, b.y, b.x + b.s * l, b.y);
        if (d < 14) {
          const x = a.x + a.s * l;
          poly(
            dark ? '#9597b4' : '#ffdaa3',
            x,
            y,
            x + 0.72 * a.s,
            y,
            x + 0.035 * a.s,
            y - (a.y - b.y) * 0.025,
          );
        }
      }
      if (n % 3 === 0)
        for (let s of [-1, 1]) {
          const bx = 1.42 * s;
          const m = cam.at(d + 1, bx);
          poly(
            cream,
            m.x,
            m.y - m.s * 0.09,
            m.x + m.s * 0.15,
            m.y,
            m.x,
            m.y + m.s * 0.09,
            m.x - m.s * 0.15,
            m.y,
          );
        }
    }
    for (const s of [-1, 1]) {
      strip(s * 3.82, s * 4.32, edge);
      strip(s * 3.88, s * 4.16, cream);
      strip(s * 3.96, s * 4.08, wall);
      strip(s * 4.3, s * 4.85, wall);
      const xl = a.x + s * 4.31 * a.s,
        xr = b.x + s * 4.31 * b.s;
      poly(n % 2 ? edge : wall, xl, a.y, xl, a.y - 0.32 * a.v, xr, b.y - 0.32 * b.v, xr, b.y);
      strip(s * 4.28, s * 4.86, n % 2 ? cream : white, 0.32);
      if (d < 24)
        poly(
          wall,
          xl,
          a.y - a.v * 0.32,
          xl + s * a.s * 0.54,
          a.y - a.v * 0.32,
          xl + s * a.s * 0.54,
          a.y - a.v * 0.343,
          xl,
          a.y - a.v * 0.343,
        );
    }
    if (d > 22)
      strip(-4.92, 4.92, (dark ? 'rgba(75,78,137,' : 'rgba(255,230,182,') + min(0.9, (d - 22) / 82) + ')');
    if (d < -5 || d > 84) continue;
    const alpha = clamp((84 - d) / 58, 0.01, 1);
    if (n === 14) {
      add(d, () => {
        ellipse('#25144339', a.x, a.y, a.s * 4.9, a.v * 0.29);
        stamp(c, 'arch', a.x, a.y, 8 * a.s, 1, dark, alpha);
      });
      continue;
    }
    if (d < -4) continue;
    for (const s of [-1, 1]) {
      const kind =
        n % 10 === 3
          ? 'banner'
          : (n + (s === 1 ? 4 : 0)) % 15 === 7
            ? 'tree'
            : (n + (s === 1 ? 3 : 0)) % 5 === 0
              ? 'pine'
              : null;
      if (!kind) continue;
      const x = a.x + s * 4.63 * a.s;
      if ((s === 1 && x > w + a.s * 2.6) || (s === -1 && x < -a.s * 2.6)) continue;
      const height = kind === 'banner' ? 4.4 : kind === 'tree' ? 6.6 : 3.85;
      add(d, () => {
        if (kind === 'tree')
          ellipse(dark ? '#141c452a' : '#59274325', x - s * a.s * 0.95, a.y, a.s * 1.55, a.v * 0.31);
        stamp(c, kind, x, a.y - 0.29 * a.v, a.s * height, -s, dark, alpha * clamp((d + 4) * 0.5, 0, 1));
      });
    }
  }
}
