// The courier and her snow cat, drawn from the saddle camera.
// Cache only the inked shapes. Cloth, joints and tail move independently.
const ink = '#1c2442',
  dark = '#323957',
  fur = '#fff6df',
  shade = '#c4ccdc',
  blue = '#7987a8';
const gold = '#ffba44',
  light = '#fff097',
  sea = '#11979b',
  aqua = '#56e2d1',
  deep = '#114963';
const paths = new Map();
const { sin, cos, PI } = Math;
function shape(c, d, paint, edge = null, w = 2) {
  let p = paths.get(d);
  if (!p) paths.set(d, (p = new Path2D(d)));
  if (paint) {
    c.fillStyle = paint;
    c.fill(p);
  }
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = w;
    c.stroke(p);
  }
}
function dot(c, x, y, rx, ry, paint, angle = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, angle, 0, 2 * PI);
  c.fillStyle = paint;
  c.fill();
}
function pair(c, paint) {
  c.save();
  paint(1);
  c.scale(-1, 1);
  paint(-1);
  c.restore();
}
function leg(c, cycle, move, lift, jump, front) {
  // Fold the paw under the haunch on the return stroke.
  const forward = sin(cycle),
    reach = cos(cycle);
  const fold = move * (1 - reach) * 0.5;
  const x = (front ? 29 : 25) + move * forward * 7 + jump * 5;
  const base = (front ? 37 : 55) - jump * 17 - 27 * fold + (1 - fold) * lift;
  c.save();
  c.translate(x, base);
  c.rotate(move * 0.31 * forward + jump * 0.26);
  c.scale(front ? 0.85 : 1, 1 - 0.18 * fold);
  shape(
    c,
    'M-13 -50 Q-20 -34 -8 -15 Q-8 -7 -12 -3 Q-7 2 6 0 Q16 0 15 -10 L11 -26 Q19 -42 10 -54 Z',
    front ? blue : shade,
    ink,
    2.7,
  );
  shape(c, 'M-13 -49 Q-9 -23 -2 -19 Q-4 -9 -10 -4 L-6 -3 Q-3 -9 8 -11 L11 -26 L3 -44 Z', blue);
  shape(c, 'M-6 -14 Q11 -8 16 -14 L13 -25 Q13 -18 -6 -20 Z', dark);
  if (!front) {
    shape(c, 'M10 -29 Q8 -12 12 -9 L8 -7 Q3 -12 -2 -9 Q13 -7 11 -3 L14 -9 Z', fur);
    // The paw pads come into view as the hind foot kicks up.
    if (move > 0.1) {
      c.save();
      c.globalAlpha *= Math.min(1, move * (1 + sin(cycle + 0.65)) * 1.6);
      dot(c, 1, -7, 11, 7, ink);
      dot(c, 1, -9, 5, 3, '#bc7782');
      for (let i = -1; i <= 1; i++) dot(c, 2 + i * 6, -4, 2.3, 1.8, '#e39790');
      c.restore();
    }
  }
  c.restore();
}
function head(c, turn, twitch) {
  c.save();
  c.translate(turn * 7, 0);
  c.rotate(turn * 0.075);
  pair(c, (s) => {
    c.save();
    c.translate(37, -79);
    c.rotate(s * twitch);
    shape(c, 'M-20 -3 Q-13 -21 19 -38 L28 -53 L25 -40 L31 -45 L23 -30 Q31 -8 11 8 Z', dark, ink, 2.8);
    shape(c, 'M-14 -7 Q-11 -20 20 -36 Q3 -22 5 -19 L13 -21 L-4 -6 Z', fur);
    shape(c, 'M18 -31 Q28 -19 11 0 Q13 -12 6 -14 Z', ink);
    shape(c, 'M8 -21 Q16 -29 18 -25 Q21 -13 12 -9 Z', shade);
    shape(c, 'M14 -27 L19 -30 L18 -22 L12 -18 Z', fur);
    c.restore();
  });
  shape(c, 'M-46 -51 Q-64 -95 -18 -99 Q0 -106 28 -98 Q61 -93 48 -54 Z', fur, ink, 2.7);
  pair(c, () => {
    shape(
      c,
      'M38 -91 Q52 -93 52 -74 L61 -76 L56 -69 L67 -65 L56 -62 L62 -54 L48 -53 L51 -45 L30 -38 L25 -79 Z',
      shade,
      ink,
      2.6,
    );
    shape(c, 'M26 -93 Q42 -98 50 -86 L44 -88 L54 -71 L60 -69 L44 -70 L51 -62 Q38 -64 29 -76 Z', fur);
    shape(c, 'M50 -80 L42 -82 L51 -74 M51 -66 L45 -67 L52 -62', dark);
    shape(c, 'M38 -65 L56 -56 L42 -59 L47 -52 L34 -54 Z', blue);
    shape(c, 'M26 -78 Q37 -70 54 -63 Q46 -60 41 -56 L31 -59 Z', deep, ink, 1.8);
    shape(c, 'M30 -74 L52 -63 L40 -64 Z', aqua);
    dot(c, 48, -62, 3.8, 4, ink);
    dot(c, 48, -63, 2.9, 3, gold);
  });
  c.restore();
}
function haunches(c, twist) {
  shape(
    c,
    'M-42 -68 Q-38 -78 0 -81 Q38 -78 42 -68 Q53 -42 43 -16 Q34 17 0 22 Q-34 17 -43 -16 Q-53 -42 -42 -68 Z',
    blue,
    ink,
    3,
  );
  shape(c, 'M-29 -32 L28 -32 L20 3 Q7 9 2 19 L-2 14 L-7 18 Q-16 7 -25 6 Z', shade);
  pair(c, (s) => {
    c.save();
    c.translate(0, s * twist);
    shape(
      c,
      'M0 -46 Q34 -52 41 -28 Q51 -9 41 13 L45 19 L39 17 Q36 26 19 30 L13 27 Q7 23 9 8 L1 -4 Z',
      shade,
      ink,
      2.4,
    );
    shape(c, 'M-3 -43 Q24 -54 38 -34 Q52 -14 37 10 L32 9 Q30 17 25 18 Q17 17 19 -1 L8 0 L-2 -10 Z', fur);
    shape(c, 'M9 10 L14 13 Q13 22 21 24 Q34 25 38 14 Q32 27 19 28 Q8 25 9 10', blue);
    shape(
      c,
      'M39 -17 Q47 -16 42 -6 L38 -9 L36 -4 Q35 -13 30 -14 Z M31 -8 Q35 -4 32 2 Q24 3 26 -6 Z M39 4 Q40 10 34 8 L34 4 Z',
      dark,
    );
    shape(
      c,
      'M12 -19 Q24 -23 22 -13 L19 -16 L14 -15 L13 -11 Q9 -13 12 -19 Z M26 -25 Q32 -29 34 -20 L30 -18 Z',
      dark,
    );
    dot(c, 22, 10, 2.2, 3, dark, -0.5);
    dot(c, 28, 8, 2, 2, dark);
    c.restore();
  });
  shape(c, 'M-11 -16 Q-3 -20 15 -13 L10 -2 L-10 -3 Z', fur);
  shape(c, 'M-9 -13 L0 -10 L9 -13 L1 -6 Z', dark);
}
function tail(c, t, phase, lean, jump) {
  const swing = sin(t) * 10 - lean * 10,
    tip = cos(t * 0.5) * 12 + sin(phase) * 5 - jump * 23;
  // Trace the stripes around the bend instead of sliding a fixed texture.
  const a = 26 + sin(phase) * 5,
    b = 50 + tip * 0.3,
    x = 96 + swing,
    y = 75 + swing,
    h = -11 + tip;
  function line(color, width, off) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(0, off);
    c.bezierCurveTo(45, a + off, x, b + off, y, h + off);
    c.stroke();
  }
  c.save();
  line(ink, 23, 0);
  line(dark, 18.5, 0);
  // Cubic value and derivative at u, giving an exact subcurve [u,v].
  function axis(u, A, B, C) {
    const v = 1 - u;
    return [
      3 * v * v * u * A + 3 * v * u * u * B + u * u * u * C,
      v * v * A + 2 * v * u * (B - A) + u * u * (C - B),
    ];
  }
  c.lineCap = 'butt';
  for (let i = 0; i < 5; i++) {
    const u = 0.04 + 0.19 * i,
      d = 0.115;
    const [X, U] = axis(u, 45, x, y),
      [Y, V] = axis(u, a, b, h);
    const [R, P] = axis(u + d, 45, x, y),
      [S, Q] = axis(u + d, a, b, h);
    c.beginPath();
    c.moveTo(X, Y);
    c.bezierCurveTo(X + U * d, Y + V * d, R - P * d, S - Q * d, R, S);
    c.lineWidth = 18.9;
    c.strokeStyle = shade;
    c.stroke();
    c.save();
    c.translate(-1, -2.5);
    c.beginPath();
    c.moveTo(X, Y);
    c.bezierCurveTo(X + U * d, Y + V * d, R - P * d, S - Q * d, R, S);
    c.lineWidth = 12;
    c.strokeStyle = fur;
    c.stroke();
    c.restore();
  }
  c.restore();
}
function tack(c) {
  shape(
    c,
    'M-43 -59 Q-32 -68 0 -68 Q32 -68 43 -59 L40 -35 Q30 -24 0 -14 Q-30 -24 -40 -35 Z',
    deep,
    ink,
    2.8,
  );
  shape(c, 'M-41 -52 L-38 -36 L0 -18 L38 -36 L41 -52 Z', gold);
  shape(c, 'M-41 -58 L-38 -39 L0 -23 L38 -39 L41 -58 Z', sea);
  shape(c, 'M-37 -45 L0 -28 L37 -45 L30 -40 L0 -26 L-30 -40 Z', aqua);
  shape(c, 'M-32 -60 Q0 -52 32 -60 L29 -46 Q0 -33 -29 -46 Z', '#9c4841', ink, 2);
  shape(c, 'M-8 -41 L0 -33 L8 -41 L0 -22 Z', gold, ink, 1.5);
  pair(c, () => {
    // Riding boot, cuff and stirrup.
    shape(
      c,
      'M15 -63 Q37 -74 40 -56 L43 -46 L53 -41 Q59 -30 42 -29 L33 -32 L30 -45 L13 -48 Z',
      dark,
      ink,
      3,
    );
    shape(c, 'M29 -60 L40 -58 L45 -44 L33 -42 Z', '#834238', ink);
    shape(c, 'M34 -55 L39 -56 L40 -49 L35 -48 Z', '#e48e51');
    shape(c, 'M32 -46 L43 -50 L45 -45 L34 -42 Z', gold);
    shape(c, 'M37 -42 L37 -34 Q42 -25 53 -31 L54 -37', null, gold, 2.2);
  });
}
function jacket(c, lean) {
  shape(c, 'M-27 -90 Q0 -107 27 -90 L20 -57 L26 -51 Q0 -39 -26 -51 L-20 -57 Z', deep, ink, 3);
  shape(c, 'M-19 -66 L0 -53 L19 -66 L22 -53 Q0 -44 -22 -53 Z', sea);
  shape(c, 'M-21 -60 Q0 -52 21 -60 L22 -54 Q0 -45 -22 -54 Z', '#9c4841', ink);
  pair(c, (s) => {
    c.save();
    c.translate(0, -lean * s * 3);
    shape(
      c,
      'M17 -92 L26 -94 Q31 -92 39 -79 L43 -70 Q42 -60 34 -61 Q28 -64 24 -71 L17 -73 Z',
      sea,
      ink,
      2.4,
    );
    shape(c, 'M20 -91 Q31 -96 35 -83 Q26 -85 27 -76 L20 -78 Z', aqua);
    shape(c, 'M20 -84 L28 -72 Q32 -66 41 -68 L36 -61 L26 -68 Z', deep);
    shape(c, 'M25 -76 L35 -84 L37 -81 L27 -73 Z', gold);
    shape(c, 'M32 -65 Q30 -73 39 -78 L44 -73 Q44 -66 38 -63 Z', '#ac5141', ink);
    shape(c, 'M38 -75 L42 -71 L42 -68 L35 -73 Z', gold);
    c.restore();
  });
  // Leather instrument case with a brass sun bearing.
  dot(c, 0, -74, 22, 22, ink);
  dot(c, 0, -75, 20, 19, '#9b4741');
  dot(c, 0, -77, 18, 17, '#eb8650');
  dot(c, 0, -76, 15, 15, ink);
  dot(c, 0, -76, 13, 13, gold);
  dot(c, 0, -76, 11, 11, deep);
  shape(c, 'M0 -87 L3 -79 L9 -76 L3 -73 L0 -65 L-3 -73 L-9 -76 L-3 -79 Z', light);
  shape(c, 'M0 -76 L3 -79 L9 -76 L3 -73 L0 -65 Z', gold);
  dot(c, 0, -76, 2, 2, sea);
  for (const s of [-1, 1]) dot(c, s * 17, -75, 1.4, 1.4, light);
}
function faceAway(c, lean) {
  c.save();
  c.translate(lean * 5, 0);
  shape(c, 'M-11 -120 L10 -120 L11 -96 L-11 -96 Z', '#b75838', ink, 2);
  pair(c, () => {
    dot(c, 21, -118, 6, 8, ink);
    dot(c, 21, -118, 4.6, 6, '#eb8b52');
    dot(c, 22, -110, 3.8, 4, ink);
    dot(c, 22, -110, 2.2, 2.6, light);
  });
  shape(
    c,
    'M-17 -102 Q-17 -108 -23 -111 L-21 -115 L-25 -119 Q-32 -142 -15 -150 Q3 -162 18 -149 Q30 -141 26 -125 L28 -122 L21 -117 L24 -114 L15 -106 L17 -102 L7 -105 L3 -101 L-8 -106 Z',
    '#221c39',
    ink,
    2.2,
  );
  shape(
    c,
    'M-22 -118 Q-32 -142 -11 -150 Q4 -158 18 -146 Q8 -147 4 -144 L16 -144 Q0 -135 -17 -133 L-9 -129 L-20 -128 L-14 -113 Z',
    '#493454',
  );
  shape(c, 'M-24 -133 Q-21 -151 2 -151 L-11 -146 L-6 -145 L-18 -139 L-14 -139 Z', '#976051');
  shape(c, 'M-25 -130 Q-23 -144 -13 -148 L-19 -142 L-15 -144 Z', '#ffbe65');
  shape(
    c,
    'M-25 -121 Q-8 -127 1 -136 Q-4 -126 -23 -118 Z M-21 -112 Q-14 -111 -3 -124 Q-7 -111 -18 -109 Z M9 -113 Q22 -115 24 -133 Q24 -117 9 -113 Z',
    '#543750',
  );
  c.restore();
}
function pony(c, t, lean, flight) {
  c.save();
  c.translate(5 + lean * 5, -144);
  c.rotate(-0.34 - 0.16 * sin(t) - lean * 0.28 - flight * 0.27);
  shape(
    c,
    'M0 5 Q-11 -13 7 -18 Q27 -22 38 11 Q49 34 65 15 Q62 30 49 32 L55 34 Q45 40 33 32 Q25 27 19 16 Q14 6 0 5 Z',
    '#251b39',
    ink,
    2.6,
  );
  shape(c, 'M-3 -4 Q2 -25 24 -11 Q30 -8 34 10 L28 4 L30 13 Q13 -3 2 -1 Z', '#583a5a');
  shape(c, 'M3 -12 Q16 -22 28 -3 L14 -9 L15 -6 Z', '#a96148');
  shape(c, 'M19 11 L30 21 Q44 34 59 24 Q50 34 38 29 L43 33 Q30 30 19 11 Z', '#543555');
  shape(c, 'M0 9 Q5 5 15 3 L12 -6 L-2 -2 Z', gold, ink, 2);
  shape(c, 'M-2 0 L11 -4 L11 -2 L-2 3 Z', light);
  c.restore();
}
function scarf(c, t, lean, flight) {
  c.save();
  c.translate(-15, -95);
  c.rotate(-0.1 - lean * 0.16 + flight * 0.24);
  // A second, narrower free end trails the main silk.
  c.save();
  c.rotate(sin(t + 2) * 0.13);
  shape(c, 'M1 3 C-26 30 -39 7 -67 34 L-65 25 L-78 24 Q-68 9 -40 10 Q-22 11 -6 -7 Z', '#c32736', ink, 2.3);
  shape(c, 'M-37 14 L-58 20 L-62 16 Z', '#ff7244');
  c.restore();
  const wave = sin(t) * 6,
    tip = wave * 0.7 + cos(t) * 7;
  c.beginPath();
  c.moveTo(6, 0);
  c.bezierCurveTo(-26, -13, -33, 20 + wave, -65, 8 + wave);
  c.quadraticCurveTo(-81, -1 + tip, -88, 11 + tip);
  c.lineTo(-75, 13 + tip);
  c.lineTo(-76, 25 + tip);
  c.bezierCurveTo(-62, 15 + tip, -47, 39 + wave, -18, 20);
  c.quadraticCurveTo(-6, 11, 5, 14);
  c.closePath();
  c.fillStyle = '#ff4026';
  c.fill();
  c.strokeStyle = '#7d1b32';
  c.lineWidth = 2.5;
  c.stroke();
  c.beginPath();
  c.moveTo(-2, 3);
  c.bezierCurveTo(-19, -8, -32, 23 + wave, -63, 10 + wave);
  c.quadraticCurveTo(-54, 19 + wave, -41, 18 + wave);
  c.bezierCurveTo(-21, 14 + wave, -19, 3, -2, 3);
  c.fillStyle = '#ffac43';
  c.fill();
  c.beginPath();
  c.moveTo(-14, 12);
  c.bezierCurveTo(-42, 37 + wave, -46, 15 + wave, -66, 18 + wave);
  c.bezierCurveTo(-46, 13 + wave, -38, 24 + wave, -14, 12);
  c.fillStyle = '#b31c35';
  c.fill();
  c.restore();
  shape(c, 'M-21 -109 Q-3 -102 18 -109 L23 -98 L17 -93 L-2 -89 L-26 -97 Z', '#c82534', ink, 2.6);
  shape(c, 'M-21 -108 L4 -103 L18 -108 L20 -101 Q7 -91 -23 -100 Z', '#ff4629');
  shape(c, 'M-20 -108 Q-11 -104 5 -103 L-10 -102 L-21 -104 Z', '#ffad4b');
}
export function drawRider(c, { phase = 0, time = 0, lean = 0, jump = 0, idle = false, hit = 0 } = {}) {
  const move = idle ? 0 : 1 - jump;
  const stride = idle ? 0 : phase;
  const breath = idle ? sin(time * 2.7) : 0;
  const lift = move * (4 - 5 * cos(stride - 0.18));
  const sway = move * 1.6 * sin(stride);
  c.save();
  c.lineCap = c.lineJoin = 'round';
  c.translate(0, -55 - lift + hit * sin(time * 51) * 3);
  c.rotate(lean * 0.045);
  pair(c, (s) => leg(c, stride + PI + s * 0.61, move, lift, jump, true));
  c.save();
  c.translate(sway, breath * 1.4 + 3 * move * sin(stride + 1.4));
  head(c, lean, 0.07 * sin(time * 3) + sin(time * 4) ** 12 * 0.13);
  c.restore();
  pair(c, (s) => leg(c, stride + s * 0.5, move, lift, jump, false));
  haunches(c, 2.9 * move * sin(stride));
  c.save();
  c.translate(sway, breath * 0.5 + move * 2 * sin(stride + 0.9));
  tack(c);
  c.translate(0, -52);
  c.rotate(0.172 * lean);
  c.translate(0, 52);
  c.translate(0, breath + 2.2 * move * cos(stride - 0.5) + jump * 4);
  jacket(c, lean);
  c.translate(0, 0.6 * breath + 1.6 * move * sin(stride - 0.65));
  faceAway(c, lean);
  pony(c, time * (idle ? 2 : 5) + 0.4 * move * sin(stride), lean, jump);
  scarf(c, time * (idle ? 3 : 7) + 0.23 * move * sin(stride), lean, jump);
  c.restore();
  tail(c, time * (idle ? 2 : 4), stride, lean, jump);
  c.restore();
}
