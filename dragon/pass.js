export const L = 600,
  tau = Math.PI * 2;
export const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
export const mod = (n) => ((n % L) + L) % L;
export const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const { abs, sin, cos, min, max } = Math;
export function seed(v) {
  return () => (v = (Math.imul(v, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function axis(s) {
  const t = (s * tau) / L;
  return 11 * sin(4 * t + 0.13) + 3.6 * sin(8 * t - 0.2) + 6 * sin(2 * t + 1.4);
}
export function height(s) {
  const t = (s * tau) / L;
  return 5 * sin(3 * t - 0.42) + 1.55 * sin(7 * t + 2.1) + 0.46 * cos(14 * t + 1.6) + 2.5;
}
export function heading(s) {
  return Math.atan2(axis(s + 0.5) - axis(s - 0.5), 1);
}
export const bridges = [
  [62, 112],
  [226, 268],
  [385, 433],
  [515, 544],
];
export const gates = [19, 116, 222, 273, 379, 438, 552];
export function deck(s) {
  const z = mod(s);
  return bridges.some(([a, b]) => z >= a && z <= b);
}
export function width(s) {
  const z = mod(s);
  let q = 0;
  for (const [a, b] of bridges) q = max(q, smooth((z - a + 18) / 18) * smooth((b + 18 - z) / 18));
  for (const k of gates) q = max(q, smooth(1 - abs(z - k) / 14));
  return 4.93 + (1 - q) * (4.15 + 1.25 * sin((z * tau) / 60) + 1.18 * cos((z * tau) / 100));
}
export function level(s, x) {
  const u = abs(x),
    edge = smooth((u - 3.8) / 6.7);
  return (
    height(s) + edge * (0.57 + 0.54 * cos((s * tau) / 50 + x * 0.56) + 0.4 * sin((s * tau) / 75 + x * 0.94))
  );
}
// All distances use the same curving coordinate frame as the world mesh.
// Coin strings trace arcs. They never constrain player movement.
export function course(lap = 0) {
  const rng = seed(9746 + lap * 37),
    items = [];
  const place = (kind, s, x, r, y = 0) => items.push({ kind, s, x, r, y, used: false });
  const mirror = lap % 2 ? -1 : 1;
  const obstacles = [
    ['trunk', 35, -1.7, 3.8],
    ['rock', 51, 3.2, 1.43],
    ['trunk', 82, 0, 5.5],
    ['hawk', 106, -2, 1.7],
    ['rock', 136, -1.8, 2],
    ['rock', 141, 4.7, 1.5],
    ['roll', 165, 0, 1.18],
    ['trunk', 189, 3.3, 4.8],
    ['hawk', 214, -3, 1.4],
    ['rock', 241, 1.1, 1.69],
    ['trunk', 259, -0.8, 3.6],
    ['rock', 292, 0, 3.1],
    ['roll', 315, 0, 1.4],
    ['trunk', 339, 0, 3.5],
    ['hawk', 359, 1, 1.36],
    ['trunk', 392, -2, 2.7],
    ['trunk', 408, 2, 2.7],
    ['trunk', 425, 0, 5.4],
    ['rock', 456, -3.9, 2.2],
    ['rock', 461, 2, 1.4],
    ['hawk', 481, -2, 1.51],
    ['roll', 504, 0, 1.4],
    ['rock', 530, -2, 2],
    ['trunk', 565, 2.4, 4.3],
    ['roll', 585, 0, 1.2],
  ];
  for (const [kind, s, x, r] of obstacles) {
    place(kind, s, x * mirror, r);
    const a = items.at(-1);
    a.sign = rng() > 0.5 ? 1 : -1;
    a.pos = a.x;
  }
  for (let i = 0; i < 30; i++) {
    const start = 6 + i * 20,
      dir = rng() > 0.5 ? 1 : -1;
    let mid = i === 0 ? -1.5 : i === 1 ? 2.45 : (rng() - 0.5) * 8;
    const near = items.find((a) => a.kind === 'rock' && abs(a.s - start - 6) < 10);
    if (near) mid = -Math.sign(near.x || 1) * min(near.r + 1.75, width(near.s) - 1);
    for (let j = 0; j < 5; j++) {
      const s = start + j * 2.7,
        limit = width(s) - 0.5;
      let x = clamp(mid + sin(j * 0.61 + i * 2) * dir * 1.52, -limit, limit);
      if (i === 0) x = -j * 0.39;
      if (items.some((a) => a.kind === 'rock' && abs(a.s - s) < a.r + 1.9 && abs(x - a.x) < a.r + 1.1))
        continue;
      let y = 0.84;
      const log = items.find((a) => a.kind === 'trunk' && abs(a.s - s) < 5 && abs(a.x - x) < a.r + 0.55);
      if (log) y += 1.75 * (1 - ((log.s - s) / 5) ** 2);
      place('sun', s, x, 0.96, y);
    }
  }
  return items.sort((a, b) => a.s - b.s);
}
// Moving obstacles are synchronized by distance so their approach is readable at any pace.
export function hazardX(a, d) {
  if (a.kind === 'roll') return a.sign * clamp((d - 1) * 0.52, -10, 10);
  if (a.kind === 'hawk') return a.x + a.sign * 9 * smooth((d - 2) / 18);
  return a.x;
}
export class Ride {
  constructor() {
    this.x = 0;
    this.s = 0;
    this.distance = 0;
    this.elapsed = 0;
    this.speed = 10;
    this.vx = 0;
    this.phase = 0;
    this.vy =
      this.y =
      this.lean =
      this.flash =
      this.safe =
      this.coins =
      this.shield =
      this.meter =
      this.buffer =
      this.squash =
        0;
    this.hp = 3;
    this.lap = 0;
    this.items = course();
    this.events = [];
  }
  jump() {
    if (!this.hp) return;
    if (this.y > 0 || this.vy > 0) {
      if (this.vy < 0 && this.y < 0.8) this.buffer = 0.15;
      return;
    }
    this.vy = 9.9;
    this.events.push('jump');
  }
  step(dt, control) {
    if (!this.hp) return;
    this.elapsed += dt;
    for (const key of ['flash', 'safe', 'squash', 'buffer']) this[key] = max(this[key] - dt, 0);
    const base = 11.2 + min(4, this.distance / 320);
    const speed = control.brake ? 5 : base + (control.boost ? 4.6 : 0);
    this.speed += (speed - this.speed) * (1 - Math.exp(-dt * 3.6));
    const move = this.speed * (1 - this.flash) * dt;
    this.distance += move;
    this.s += move;
    if (this.s >= L) {
      this.s -= L;
      this.lap++;
      this.items = course(this.lap);
      this.events.push('lap');
    }
    const dir = clamp(control.axis, -1, 1);
    this.vx += (dir * 10.4 - this.vx) * (1 - Math.exp(-dt * (dir ? 12 : 19)));
    this.x += this.vx * dt;
    const limit = width(this.s);
    if (abs(this.x) > limit) {
      this.x = clamp(this.x, -limit, limit);
      this.vx = 0;
    }
    this.lean += (this.vx / 10.4 - this.lean) * (1 - Math.exp(-dt * 9));
    if (this.vy || this.y) {
      this.y += this.vy * dt - 11.6 * dt * dt;
      this.vy -= 23.2 * dt;
      if (this.y <= 0) {
        this.squash = 0.13;
        this.y = this.vy = 0;
        this.events.push('land');
        if (this.buffer) this.jump();
      }
    }
    const stride = dt * (this.y > 0 ? 4 : 6 + this.speed * 0.78);
    this.phase += stride;
    if (!this.y && this.phase % tau < stride) this.events.push('stride');
    for (const a of this.items) {
      const d = a.s - this.s;
      if (d > 22) break;
      if (a.used || d < -3) continue;
      const dx = abs(this.x - hazardX(a, d));
      if (a.kind === 'sun') {
        if (abs(d) < 1 && dx < a.r && abs(this.y + 0.9 - a.y) < 1.17) {
          a.used = true;
          this.coins++;
          this.events.push('coin');
          if (!this.shield && ++this.meter === 10) {
            this.shield = 1;
            this.meter = 0;
            this.events.push('shield');
          }
        }
        continue;
      }
      if (a.kind === 'hawk' && d < 19 && !a.awake) {
        a.awake = true;
        this.events.push('hawk');
      }
      const log = a.kind === 'trunk',
        bird = a.kind === 'hawk',
        roll = a.kind === 'roll';
      const across = log ? dx < a.r + 0.23 : dx * dx + d * d < (a.r + 0.23) ** 2;
      if (!across || abs(d) > (log ? 0.58 : bird ? 0.82 : a.r + 0.25)) continue;
      if (log ? this.y > 0.79 : roll ? this.y > 1.8 : bird ? this.y > 1.46 : this.y > a.r * 1.95) continue;
      a.used = true;
      if (this.safe) continue;
      this.flash = 0.46;
      this.safe = 1.35;
      if (this.shield) {
        this.shield = 0;
        this.events.push('save');
      } else {
        this.hp--;
        this.meter = 0;
        this.events.push('hurt');
      }
    }
  }
}
