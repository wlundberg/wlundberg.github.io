// Painted in elevation coordinates with the vanishing line at y = 365.
// Repaint the coastline only when the viewport, pixel density or lighting changes.
const TAU = Math.PI * 2;
let coast;
function paint(w, h, ratio, dark) {
  const scale = h / 1000,
    W = w / scale,
    edge = W * 0.66;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(1.32 * w * ratio);
  canvas.height = Math.ceil(h * ratio);
  const c = canvas.getContext('2d', { alpha: false });
  c.setTransform(canvas.width / (2 * edge), 0, 0, canvas.height / 1000, canvas.width / 2, 0);
  let seed = 7839;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const pick = (day, night) => (dark ? night : day);
  const rect = (color, ...args) => {
    c.fillStyle = color;
    c.fillRect(...args);
  };
  const oval = (color, x, y, a, b) => {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, a, b, 0, 0, TAU);
    c.fill();
  };
  const poly = (color, ...pts) => {
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.fill();
  };
  const path = (color, d) => {
    c.fillStyle = color;
    c.fill(new Path2D(d));
  };
  const gradient = (top, bottom, ...stops) => {
    const g = c.createLinearGradient(0, top, 0, bottom);
    for (const [index, color] of stops.entries()) g.addColorStop(index / (stops.length - 1), color);
    return g;
  };
  const glow = (x, y, r, ...stops) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    for (const [index, color] of stops.entries()) g.addColorStop(index / (stops.length - 1), color);
    rect(g, x - r, y - r, 2 * r, 2 * r);
  };
  const sun = Math.min(W * 0.185, 280),
    sy = 205;
  rect(
    dark
      ? gradient(0, 365, '#101946', '#303579', '#5a5aab', '#c77ba8', '#ffb18e')
      : gradient(0, 365, '#1481ca', '#3cb4e6', '#7fdaee', '#ffe4ae', '#ffc590'),
    -edge,
    0,
    2 * edge,
    1000,
  );
  if (dark) {
    for (let i = 0; i < W * 0.16; i++) {
      const x = (random() - 0.5) * edge * 2,
        y = random() ** 1.5 * 270,
        r = random() ** 2 * 1.35 + 0.32;
      oval('#d7f0ffb3', x, y, r, r);
      if (r > 1.57) {
        glow(x, y, 15, '#afdfff88', '#b1e6ff11', '#cbefff00');
        poly(
          '#f7fcff',
          x,
          y - 6,
          x + 1,
          y - 1,
          x + 4,
          y,
          x + 1,
          y + 1,
          x,
          y + 6,
          x - 1,
          y + 1,
          x - 4,
          y,
          x - 1,
          y - 1,
        );
      }
    }
  } else {
    for (let i = 0; i < 15; i++) {
      const dx = i * 127 - 1220;
      poly('#fffbd31c', sun, sy, dx, -5, dx + 18 + random() * 110, -5);
    }
  }
  glow(
    sun,
    sy,
    dark ? 265 : Math.min(465, 190 + W * 0.19),
    ...(dark ? ['#acf9ffab', '#9aafff4d', '#a5d6ff00'] : ['#fffbd7', '#fff6a9ab', '#ffce9300']),
  );
  glow(
    sun,
    sy,
    124,
    ...(dark ? ['#fffaffb0', '#d3e8ff40', '#c3dbff00'] : ['#fffce7', '#fffed3ab', '#fff5ac00']),
  );
  const radius = Math.min(48, W * 0.077);
  oval(pick('#ffffef', '#fff7db'), sun, sy, radius, radius);
  if (dark) {
    for (const [x, y, r] of [
      [-0.58, 0.12, 0.17],
      [0.15, -0.54, 0.21],
      [0.42, 0.65, 0.095],
      [0.5, -0.33, 0.096],
      [-0.36, 0.4, 0.07],
    ])
      oval('#eadacc66', sun + x * radius, sy + y * radius, r * radius, r * radius);
  }
  function clouds(x, y, s) {
    c.save();
    c.translate(x, y);
    c.scale(s, Math.abs(s));
    path(
      pick('#fff7df', '#aba3d5'),
      'M-289 0Q-259 -8 -186 -9Q-160 -37 -112 -29Q-100 -64 -62 -59C-26 -158 87 -127 95 -66Q137 -77 150 -40Q172 -41 179 -27Q231 -45 256 -13L311 -11L287 -7L378 -3Q82 3 -90 2Z',
    );
    path(
      pick('#ffdaba', '#786eb4'),
      'M-168 -12Q-141 -31 -101 -24Q-79 -68 -53 -43Q-37 -86 9 -67Q35 -92 67 -76Q82 -65 86 -50Q120 -67 140 -32Q167 -35 172 -21Q225 -43 244 -12L275 -9L120 2L-218 -6Z',
    );
    path(
      pick('#ffefce', '#9184c3'),
      'M-140 -12Q-108 -31 -65 -12Q-14 -53 16 -18Q33 -23 57 -13L155 -6L-123 -3Z',
    );
    path(
      pick('#fff8e4', '#f7a4b8'),
      'M-135 -3L313 -9L235 -4L407 -2L250 2L-238 2Z M11 9L153 5L203 9L147 11Z M-229 6L-90 6L-176 10Z',
    );
    c.restore();
  }
  const span = Math.min(1, W / 1070);
  clouds(-0.386 * W, 191, span * 0.98);
  clouds(0.455 * W, 157, -span * 0.81);
  clouds(-0.157 * W, 263, span * 0.48);
  clouds(0.445 * W, 263, -span * 0.58);
  for (let i = 0; i < 29; i++) {
    const x = (random() - 0.5) * edge * 2,
      y = random() * 200 + 108,
      l = (30 + random() * 210) * span;
    poly(
      pick('#fff7dd80', '#ffd6f339'),
      x,
      y,
      x + l * 0.38,
      y - 1 - random() ** 3 * 5,
      x + l,
      y - 2,
      x + l * 0.69,
      y + 1,
    );
  }
  // Three chains of weathered peaks, each broken into lit and shaded ridges.
  for (let j = 0; j < 3; j++) {
    const fog = dark ? ['#ab739f', '#765e9d', '#454988'] : ['#c4c6cf', '#8eb7ce', '#5198bf'];
    const light = dark ? ['#ed949e', '#c4799a', '#a46c99'] : ['#ffe1b9', '#d3dee0', '#98cbd4'];
    for (let x = -edge - 220; x < edge + 180; ) {
      const size = Math.max(0.56, span),
        r = (0.36 + random() ** 1.7 * 1.15) * size;
      const a = j === 0 ? 92 : j === 1 ? 73 : 55;
      const y = 366 - a * r * (0.45 + Math.min(1, (Math.abs(x) / W) * 2));
      const b = 175 * r;
      c.save();
      c.translate(x, y);
      c.scale(x > sun ? -1 : 1, 1);
      poly(
        fog[j],
        -b * 1.18,
        367 - y,
        -b * 0.63,
        (365 - y) * 0.57,
        -b * 0.5,
        (365 - y) * 0.45,
        -b * 0.38,
        (365 - y) * 0.47,
        -b * 0.24,
        (365 - y) * 0.2,
        0,
        0,
        b * 0.17,
        (365 - y) * 0.03,
        b * 0.59,
        (365 - y) * 0.67,
        b,
        367 - y,
      );
      poly(
        light[j],
        0,
        0,
        b * 0.17,
        (365 - y) * 0.03,
        b * 0.59,
        (365 - y) * 0.67,
        b,
        367 - y,
        b * 0.35,
        (365 - y) * 0.64,
        b * 0.25,
        (365 - y) * 0.42,
        b * 0.27,
        (365 - y) * 0.59,
      );
      c.restore();
      x += b * 0.92;
    }
  }
  rect(
    dark
      ? gradient(365, 900, '#fc968d', '#4c5399', '#16578b', '#103864', '#0a234c')
      : gradient(365, 955, '#fff5b7', '#36bccb', '#0796bc', '#057eae', '#155e9d'),
    -edge,
    365,
    2 * edge,
    635,
  );
  rect(
    dark
      ? gradient(365, 398, '#f8b3b0', '#9593c8', '#674d9900')
      : gradient(365, 415, '#fff5cb', '#8bdded', '#3ee0df00'),
    -edge,
    365,
    2 * edge,
    55,
  );
  const shine = pick('#fffbdc', '#ffe1b7');
  for (let i = 0; i < 1500; i++) {
    const d = random() ** 1.82,
      y = 366 + d * 639,
      x = (random() - 0.5) * 2 * edge,
      l = (0.3 + d * 3) * (5 + 40 * random());
    poly(
      i % 2 ? pick('#f1fff42e', '#a6f2ff26') : pick('#02639b1f', '#14235328'),
      x - l,
      y,
      x + l * 0.28,
      y - 1 - d * 4,
      x + l,
      y,
      x - l * 0.28,
      y + d * 5,
    );
  }
  for (let i = 0; i < 255; i++) {
    const a = random() ** 1.8,
      b = (random() - random()) * (120 + a * 210);
    c.globalAlpha = (1 - a * 0.97) * random();
    oval(shine, sun + b, 365 + a * 525, (3 + random() * 27) * (a + 0.44), 0.6 + a * 2.7);
  }
  c.globalAlpha = 1;
  // Clifftop port towns. Their warm inward-facing walls catch the last sun.
  function port(x, y, s) {
    c.save();
    c.translate(x, y);
    c.scale(s, Math.abs(s));
    const stone = pick('#657ca3', '#343567'),
      warm = pick('#f1ae7c', '#885586');
    const shade = pick('#a9c2d5', '#575789'),
      wall = pick('#fff0cb', '#b190b2');
    const blue = pick('#1678a1', '#36376e'),
      leaf = pick('#338581', '#2a396d');
    oval(pick('#cdfff0', '#d3c7ef'), -164, 1, 226, 10);
    oval(pick('#0a81a6a8', '#2825588a'), -165, 8, 189, 12);
    poly(
      stone,
      -595,
      -97,
      -315,
      -140,
      -198,
      -104,
      -68,
      -69,
      0,
      -49,
      5,
      -25,
      48,
      -2,
      -18,
      4,
      -217,
      0,
      -400,
      8,
      -610,
      0,
    );
    for (let i = 0; i < 28; i++) {
      const dx = -465 + i * 17,
        dy = Math.max(-120, dx * 0.32 - 41) + random() * 20,
        bottom = -random() * 10;
      poly(
        i % 2 ? stone : pick('#728ead', '#494071'),
        dx,
        dy,
        dx + 18,
        dy + 3,
        dx + 12,
        -19,
        dx + 34,
        bottom,
        dx - 13,
        bottom - 1,
        dx - 6,
        -23,
      );
      poly(
        i % 3 ? warm : pick('#ceb0a4', '#684776'),
        dx + 9,
        dy,
        dx + 25,
        dy + 1,
        dx + 15,
        -25,
        dx + 26,
        -6,
        dx + 4,
        -28,
      );
    }
    function tree(dx, dy, height) {
      path(leaf, 'M' + dx + ' ' + dy + 'q-14 -7 0 -' + height + 'q14 ' + height + ' 0 ' + height);
      oval(pick('#91ac67', '#4e5980'), dx + 2, dy - height * 0.43, 1.5, height * 0.22);
    }
    function house(dx, dy, b, h, dome = false) {
      c.save();
      c.translate(dx, dy - h);
      rect(shade, -b * 0.59, 0, b * 0.66, h);
      rect(wall, 0, 0, b * 0.4, h);
      rect(pick('#504f842e', '#2f295454'), -b * 0.59, 0, b * 0.99, 4);
      rect(wall, -b * 0.64, -3, b * 1.1, 3);
      rect(shade, -b * 0.63, -3, b * 0.63, 3);
      if (dome) {
        c.beginPath();
        c.arc(-b * 0.09, -3, b * 0.486, Math.PI, TAU);
        c.fillStyle = blue;
        c.fill();
        c.beginPath();
        c.arc(-b * 0.09, -3, b * 0.486, 1.5 * Math.PI, TAU);
        c.fillStyle = pick('#49b8cc', '#746abe');
        c.fill();
        rect(warm, -b * 0.09 - 1, -b * 0.62 - 5, 2, b * 0.15 + 1);
        oval(pick('#fff194', '#ffc472'), -b * 0.09, -b * 0.62 - 4, 2, 2);
      } else if (random() > 0.42) {
        poly(pick('#d36855', '#7d4771'), -b * 0.63, -3, 0, -9, b * 0.46, -3);
      }
      for (let f = 0; f < h - 11; f += 11) {
        for (let l = -1; l <= 1; l++) {
          const wx = l * b * 0.32 - b * 0.11,
            wy = f + 8;
          const clr = dark && random() > 0.25 ? '#ffd588' : pick('#42729c', '#302e5d');
          rect(clr, wx - 1.6, wy, 3.2, 5);
          oval(clr, wx, wy, 1.6, 1.6);
          if (clr === '#ffd588' && random() > 0.55) glow(wx, wy + 2, 9, '#ffb24686', '#ffb04b00');
        }
      }
      c.restore();
    }
    function garden(dx, dy, width) {
      rect(leaf, dx, dy, width, 11);
      for (let i = 0; i < width; i += 4 + random() * 9) {
        const r = 4 + random() * 5 + Math.sin(i / 12) ** 2 * 7;
        oval(leaf, dx + i, dy + 2, r, r);
        const coral = Math.cos(i / 35) > 0.72;
        if (random() > 0.25)
          oval(
            coral ? pick('#ef7973', '#965789') : pick('#77ab69', '#505784'),
            dx + i + 2,
            dy + 1 - r * 0.37,
            r * 0.75,
            r * 0.58,
          );
        if (coral) oval(pick('#ffd6aa', '#d999a1'), dx + i + 1, dy - r * 0.77, 1.6, 1.6);
      }
    }
    for (let row = 0; row < 3; row++) {
      const y1 = -130 + row * 36,
        x1 = -160 + row * 65;
      for (let z = -435; z < x1; z += 26) {
        if (random() > 0.7) tree(z, y1, 65 + random() * 54);
        house(z, y1, 21 + random() * 15, 20 + random() * 32);
      }
      if (row === 0) {
        house(-218, y1, 61, 72, true);
        house(-171, y1, 26, 94, true);
        tree(-260, y1, 99);
        tree(-278, y1, 71);
      } else if (row === 1) {
        house(-102, y1, 42, 45, true);
        tree(-136, y1, 66);
      }
      const dx = x1 + 4;
      garden(-408, y1 - 6, 410 + dx);
      rect(shade, -460, y1 + 4, 472 + dx, 21);
      rect(wall, -459, y1 + 4, 474 + dx, 3.2);
      for (let z = -425; z < dx - 3; z += 15) {
        oval(stone, z, y1 + 16, 4.7, 7);
        rect(stone, z - 4.7, y1 + 16, 9.4, 8);
      }
    }
    house(-17, -34, 19, 32, true);
    garden(-124, -32, 121);
    for (let i = 0; i < 9; i++) {
      const a = i * -37 + random() * 13,
        b = random() * 6;
      rect(pick('#dbfbef', '#ffdbbc'), a - 4, b + 4, 12 + random() * 56, 1.6);
    }
    c.restore();
  }
  const size = Math.max(0.56, Math.min(1.33, W / 1160));
  port(0.27 * W, 398, -size * 0.7);
  port(-0.27 * W, 437, size * 0.9);
  if (W > 1370) port(0.55 * W, 477, -size * 1.1);
  // Lateen sails and their reflected colors.
  function boat(x, y, s) {
    c.save();
    c.translate(x, y);
    c.scale(s, Math.abs(s));
    oval(pick('#9ce9df', '#949ddd'), -2, 2, 39, 2.4);
    poly(pick('#2a5271', '#26275a'), -25, -6, 22, -7, 14, 0, -18, 0);
    rect(pick('#425178', '#55436a'), -2, -61, 1.9, 54);
    path(pick('#fff7d9', '#d0bada'), 'M2 -55Q14 -37 20 -13L2 -10Z');
    path(pick('#f27355', '#da6582'), 'M-5 -54Q-20 -34 -27 -14L-5 -10Z');
    poly('#ffeeab', -2, -60, -20, -56, -2, -54);
    rect('#ffe5bd77', -9, 6, 25, 2);
    rect('#ecafab77', -19, 11, 30, 1);
    c.restore();
  }
  boat(0.246 * W, 480, size);
  boat(-0.193 * W, 405, -size * 0.49);
  boat(-0.447 * W, 563, -size * 1.29);
  boat(0.487 * W, 640, size * 1.41);
  const gleams = Array.from({ length: Math.ceil(0.044 * W) }, () => {
    const d = random() ** 1.7;
    return {
      x: (random() - 0.5) * edge * 2,
      y: 370 + d * 513,
      size: (0.5 + random()) * (1 + d * 4),
      t: random() * TAU,
    };
  });
  return { canvas, w, h, ratio, dark, gleams };
}
export function drawHorizon(ctx, w, h, pan, time, dark) {
  const scale = h / 1000,
    W = w / scale;
  const ratio = Math.min(2.5, ctx.canvas.width / w, Math.sqrt(3600000 / (w * h * 1.32)));
  if (!coast || coast.w !== w || coast.h !== h || coast.dark !== dark || coast.ratio !== ratio) {
    coast = paint(w, h, ratio, dark);
  }
  const offset = Math.max(-w * 0.15, Math.min(w * 0.15, pan));
  ctx.drawImage(coast.canvas, offset - 0.16 * w, 0, w * 1.32, h);
  ctx.save();
  ctx.translate(w * 0.5 + offset, 0);
  ctx.scale(scale, scale);
  const clock = ((time % 6) * TAU) / 6;
  ctx.fillStyle = dark ? '#ffe0bd' : '#f1ffff';
  ctx.beginPath();
  for (const g of coast.gleams) {
    const size = g.size * Math.max(0, Math.sin(clock * 3 + g.t)) ** 4;
    if (size < 0.3) continue;
    const x = g.x + Math.sin(g.t + clock) * 5,
      y = g.y;
    ctx.moveTo(x - size * 2.7, y);
    ctx.lineTo(x - size * 0.32, y - size * 0.19);
    ctx.lineTo(x, y - size * 1.46);
    ctx.lineTo(x + size * 0.24, y - size * 0.19);
    ctx.lineTo(x + size * 2.4, y);
    ctx.lineTo(x + size * 0.26, y + size * 0.18);
    ctx.lineTo(x, y + size * 1.46);
    ctx.lineTo(x - size * 0.27, y + size * 0.18);
    ctx.closePath();
  }
  ctx.fill();
  ctx.strokeStyle = dark ? '#ebd3fb' : '#326183';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  const unit = Math.min(1, W / 720);
  for (const [dx, y, s] of [
    [-0.16, 160, 1],
    [-0.215, 193, 0.63],
    [-0.105, 176, 0.69],
    [0.277, 266, 0.66],
    [0.256, 251, 0.44],
  ]) {
    const x = dx * W + Math.sin(clock + y * 0.007) * 22 * unit;
    const b = y + Math.cos(clock * 2 + y * 0.11) * 4;
    const wing = (5 + Math.cos(clock * 8 + y) * 5) * s * unit;
    const r = 11 * s * unit;
    ctx.beginPath();
    ctx.moveTo(x - r, b - wing);
    ctx.quadraticCurveTo(x - r * 0.5, b - 6 * s, x, b);
    ctx.quadraticCurveTo(x + r * 0.44, b - 7 * s, x + r, b - wing);
    ctx.stroke();
  }
  ctx.restore();
}
