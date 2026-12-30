// The cloud banks are seamless strips. Build them only when the viewport
// or palette changes. The large color steps at their edges are intentional.
const { abs, sin, cos, PI, round, max, min, sqrt } = Math;
const wrap = (x, length) => ((x % length) + length) % length;
function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function layer(width, height) {
  const image = document.createElement('canvas');
  image.width = width;
  image.height = height;
  return image.getContext('2d');
}

function clouds(width, height, index, palette) {
  const ctx = layer(width, height);
  const rand = seeded(index * 657 + 450);
  const unit = min(width / 300, height / 196);
  const base = height * [0.88, 0.94, 1.02, 1.11][index];
  const puffs = [];
  for (let x = 0; x < width; ) {
    const radius = (8 + 22 * rand()) * unit;
    const edge = (cos((2 * PI * x) / width + 0.16 * index) + 1) / 2;
    const y = base - height * edge * (0.065 + 0.07 * rand()) + 6 * rand() * unit;
    puffs.push([x, y, radius, 0.65 + rand() * 0.28]);
    for (let j = 0; j < 5; j++) {
      const a = PI * rand();
      puffs.push([x + radius * cos(a), y - radius * 0.7 * sin(a), radius * (0.15 + rand() * 0.3), 0.73]);
    }
    x += radius * (0.86 + rand() * 0.57);
  }
  function line(color, offset, cut) {
    ctx.fillStyle = color;
    for (let x = 0; x < width; x++) {
      let top = height;
      for (const [cx, cy, r, ratio] of puffs) {
        const dx = wrap(x - cx + width / 2 - offset * 0.9, width) - width / 2;
        if (abs(dx) >= r) continue;
        top = min(top, cy + offset - sqrt(r * r - dx * dx) * ratio + cut * (cy % 8));
      }
      ctx.fillRect(x, round(top), 1, height);
    }
  }
  line(palette[0], 0, 0);
  line(palette[1], max(1, round(2 * unit)), 0.14);
  line(palette[2], max(3, round(6 * unit)), 0.48);
  for (const [x, y, r] of puffs) {
    if (r < 10 || rand() < 0.4) continue;
    ctx.fillStyle = palette[1];
    ctx.fillRect(round(x - 0.46 * r), round(y - 0.26 * r), round(r * 0.36), 1);
    ctx.fillRect(round(x - 0.18 * r), round(y - 0.26 * r) - 1, round(r * 0.58), 1);
  }
  return ctx.canvas;
}

const nightClouds = [
  ['#ffd4ad', '#f69498', '#cb7095'],
  ['#ffaca1', '#b666a2', '#8757a0'],
  ['#ac6eb3', '#684d9b', '#453b83'],
  ['#594997', '#323473', '#202654'],
];
const dayClouds = [
  ['#fffdf0', '#fff2c6', '#ffdbb0'],
  ['#fffae5', '#ffdcbf', '#f4acac'],
  ['#fff6da', '#fec5b6', '#dc96ab'],
  ['#ffdfce', '#dc9fb2', '#a586bb'],
];

export function makeSky(ctx, art, width, height, dark) {
  const w = Math.ceil(width),
    h = Math.ceil(height);
  const rand = seeded(457);
  const sky = layer(w, h);
  const grad = sky.createLinearGradient(0, 0, 0, h);
  const colors = dark
    ? ['#070f29', '#15224c', '#363274', '#79519b', '#d57997', '#ffba92']
    : ['#4384cf', '#62ade5', '#8ed8f7', '#c5ecf2', '#ffe8cb', '#ffcf98'];
  [0, 0.24, 0.49, 0.665, 0.773, 0.883].forEach((stop, i) => grad.addColorStop(stop, colors[i]));
  sky.fillStyle = grad;
  sky.fillRect(0, 0, w, h);

  // Thin, broken wisps leading into the sunset.
  for (let j = 0; j < w * 0.26; j++) {
    const x = round(rand() * w),
      y = round(h * (0.535 + 0.32 * rand()));
    const len = round(w * (0.025 + 0.21 * rand()));
    sky.fillStyle = dark ? '#ffb1b8' : '#fff8d8';
    sky.globalAlpha = 0.038 + rand() * 0.095;
    sky.fillRect(x, y, len, 1);
    sky.fillRect(x + 6, y - 1, round(len * 0.52), 1);
    if (j % 2) sky.fillRect(x - 4, y + 2, round(len * 0.26), 1);
  }
  const banks = (dark ? nightClouds : dayClouds).map((colors, i) => clouds(w, h, i, colors));
  const stars = Array.from({ length: round((w * h) / 362) }, (_, i) => ({
    x: rand() * w,
    y: rand() * h * 0.76,
    phase: rand() * 6.28,
    plane: i % 3,
  }));
  const portrait = h > w;
  const planetX = w * (portrait ? 0.83 : 0.89),
    planetY = h * (portrait ? 0.514 : 0.26);
  const q = min(w / (portrait ? 222 : 245), h / 126);
  const spark = layer(50, 50);
  const halo = spark.createRadialGradient(25, 25, 2, 25, 25, 25);
  halo.addColorStop(0, dark ? '#98cfff42' : '#ffffff65');
  halo.addColorStop(1, dark ? '#98cfff00' : '#ffffff00');
  spark.fillStyle = halo;
  spark.fillRect(0, 0, 50, 50);
  return function paint(time, distance) {
    const W = ctx.canvas.width,
      H = ctx.canvas.height;
    ctx.drawImage(sky.canvas, 0, 0, W, H);
    for (const { x, y, phase, plane } of stars) {
      const xx = wrap(x - (distance * 0.017 + time * 0.37) * (1 + plane), w);
      const pulse = 0.5 + 0.5 * sin(phase + time * (1 + plane * 0.35));
      ctx.globalAlpha = (dark ? 0.37 : 0.25) + 0.52 * pulse;
      if (phase < 0.53 && plane !== 0) art.glint(xx, y, phase > 0.24 ? 1 : 2, plane === 2 ? 'w' : 'F');
      else art.ink(plane === 0 ? 'E' : 'w', xx, y, 0.54 + 0.2 * plane, 0.54 + 0.2 * plane);
    }
    const a = wrap(time + 1.05, 9);
    if (a < 1.6) {
      const x = w * (0.29 - a * 0.15),
        y = h * (0.12 + a * 0.14);
      for (let i = 0; i < 20; i++) {
        ctx.globalAlpha = sin((a * PI) / 1.6) * (1 - i / 20);
        art.ink('F', x + i, y - round(i * 0.58), 1, 1);
      }
      art.glint(x, y, 1, 'w');
    }
    ctx.globalAlpha = 1;
    const py = planetY + 1.45 * sin(time * 0.45);
    ctx.drawImage(
      spark.canvas,
      ((planetX - 25 * q) * W) / w,
      ((py - 25 * q) * H) / h,
      (50 * q * W) / w,
      (50 * q * H) / h,
    );
    art.planet(planetX, py, q, time);
    banks.forEach((bank, i) => {
      const offset = round(
        (wrap(distance * [0.016, 0.031, 0.06, 0.12][i] + time * (i + 1) * 0.52, w) * W) / w,
      );
      ctx.drawImage(bank, -offset, 0, W, H);
      if (offset) ctx.drawImage(bank, W - offset, 0, W, H);
    });
  };
}
