// The same survey drives Blender's road meshes, in-game collision and camera.
export const L = 600,
  finish = 552,
  tau = 2 * Math.PI;
export const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
export const mod = (n) => ((n % L) + L) % L;
export const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const { abs, sin, cos, min, max, exp, sign } = Math;
export function seed(v) {
  return () => (v = (Math.imul(v, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function axis(s) {
  const t = (tau * s) / L;
  return 13 * sin(t * 3 - 1.6) + 6.3 * sin(t * 6 + 1) + 2.53 * cos(10 * t + 0.48) + 2 * sin(t * 4);
}
export function height(s) {
  const t = (tau * s) / L;
  return (
    6 + 5.25 * sin(3 * t - 0.7) + 2.5 * sin(6 * t + 1) + 1.08 * cos(11 * t + 1.86) + 0.44 * sin(16 * t)
  );
}
export function heading(s) {
  return Math.atan(axis(s + 0.5) - axis(s - 0.5));
}
export const bridges = [
  [46, 109],
  [151, 241],
  [312, 398],
  [431, 532],
];
export const gates = [14, 119, 252, 304, 419, finish];
export const stations = [0, 119, 252, 419];
export const sections = ['The orchard', 'Cloud steps', 'Bell tower', 'The last ascent'];
export const gaps = [
  [80, 82.5],
  [193, 196],
  [360, 363],
  [470, 473],
  [508, 511],
];
export const highRoads = [
  [148, 1],
  [322, -1],
  [436, 1],
];
export function deck(s) {
  const z = mod(s);
  return bridges.some(([a, b]) => z >= a && z < b);
}
export function voidAt(s) {
  return gaps.some(([a, b]) => s > a && s < b);
}
export function width(s) {
  const z = mod(s);
  return (
    4.13 +
    1.18 *
      max(
        0,
        ...[
          [13, 38],
          [117, 141],
          [267, 294],
          [402, 419],
          [537, 564],
        ].map(([a, b]) => smooth((z - a) / 7) * smooth((b - z) / 7)),
      )
  );
}
export function ridge(s, x) {
  let y = 0;
  for (const [a, side] of highRoads) {
    const z = s - a;
    if (z < 0 || z > 32) continue;
    y = 2.65 * smooth(z / 9) * smooth((32 - z) / 9) * smooth((x * side + 0.64) / 2.75);
  }
  return y;
}
export function level(s, x) {
  return height(s) + ridge(s, x);
}
export function course() {
  const items = [];
  const put = (kind, s, x = 0, r = 0.85, y = 0, sign = 1) =>
    items.push({ kind, s, x, r, y, sign, used: false });
  const trail = (s, x, end, z, n = 5) => {
    for (let i = 0; i < n; i++) {
      let f = i / (n - 1);
      put('sun', s + (end - s) * f, x + (z - x) * smooth(f), 0.82, 0.79);
    }
  };
  const leap = (s, x, seal = false) => {
    for (const t of [-1, -0.5, 0, 0.5, 1])
      put(seal && t === 0 ? 'seal' : 'sun', s + t * 3.4, x, 0.9, 0.8 + 1.55 * (1 - t * t));
  };
  const gate = (s, x, r) => put('trunk', s, x, r);
  const bird = (s, x, d) => put('hawk', s, x, 1.35, 0, d);
  const stone = (s, x, r) => put('rock', s, x, r);
  const wheel = (s, d) => put('roll', s, 0, 1.03, 0, d);
  const screen = (s, x) => put('screen', s, x, 1.48);
  // Teach one action at a time, then combine them. Each line is a decision.
  trail(5, 0, 17, -1, 6);
  gate(24, 0, 4.55);
  leap(24, -1);
  stone(38, -2.35, 1.78);
  trail(30, -0.92, 42, 2.1, 6);
  screen(50, 2.1);
  trail(47, 2.1, 56, 1.9, 4);
  bird(65, 1.72, -1);
  trail(59, 1.6, 72, -2.2, 6);
  leap(81.25, -2.2);
  gate(95, -2.1, 2.6);
  trail(87, -2, 99, 2.36, 6);
  wheel(107, -1);
  trail(111, 1.94, 123, 0);
  stone(134, 1.1, 2.1);
  trail(125, -0.4, 139, -2.45, 6);
  trail(141, -2.2, 155, 2.71, 7);
  gate(164, 2.68, 1.62);
  leap(164, 2.7, true);
  screen(166, -2.06);
  trail(171, 2.7, 184, -0.56);
  leap(194.5, -0.6);
  bird(207, -1, 1);
  stone(212, -2.2, 1.57);
  trail(199, -0.54, 215, 2.35, 7);
  wheel(225, 1);
  gate(239, 0, 4.7);
  leap(239, 1.8);
  trail(245, 1.8, 258, 0);
  screen(268, -0.75);
  trail(261, 0, 273, -0.9);
  stone(282, -2.15, 1.89);
  bird(292, 2.8, -1);
  trail(276, 0.4, 288, 1.67);
  gate(305, 1.75, 2.3);
  trail(296, 1, 310, -2.49, 6);
  wheel(318, 1);
  trail(322, -1, 331, -2.7, 4);
  leap(338, -2.7, true);
  gate(338, -2.7, 1.62);
  stone(341, 2.65, 1.25);
  trail(344, -2.71, 354, 1.36);
  leap(361.5, 1.4);
  gate(374, -1.3, 3.04);
  gate(384, 1.86, 2.75);
  trail(367, 1.55, 375, 2.68, 4);
  trail(377, 2.47, 387, -2.44);
  bird(398, -2, 1);
  screen(408, 0.78);
  trail(393, -1.6, 410, 0.8, 7);
  trail(414, 1.12, 425, 0);
  wheel(430, -1);
  trail(435, 0.31, 444, 2.66);
  leap(452, 2.7, true);
  gate(452, 2.7, 1.62);
  screen(451, -1.8);
  trail(458, 2.63, 464, 0.28, 4);
  leap(471.5, 0.1);
  bird(484, 0.3, -1);
  stone(488, -2.32, 1.79);
  trail(477, 0.6, 489, 2.41, 5);
  wheel(498, 1);
  leap(509.5, 1.94);
  trail(516, 1.7, 526, -1.7);
  gate(530, 0, 4.6);
  leap(530, -1.7);
  screen(542, 0);
  trail(536, -1, 550, 0, 6);
  return items.sort((a, b) => a.s - b.s);
}
export function hazardX(a, d) {
  if (a.kind === 'roll') return a.sign * clamp((d - 0.4) * 0.69, -11, 11);
  if (a.kind === 'hawk') return a.x + a.sign * clamp(d * 0.52, -7, 11);
  return a.x;
}
export class Ride {
  constructor() {
    Object.assign(this, {
      x: 0,
      s: 0,
      distance: 0,
      elapsed: 0,
      speed: 7.6,
      phase: 0,
      lean: 0,
      vx: 0,
      vy: 0,
      y: 0,
      hp: 3,
      respawn: 0,
      flash: 0,
      safe: 0,
      meter: 0,
      shield: 0,
      coins: 0,
      seals: 0,
      chain: 0,
      section: 0,
      buffer: 0,
      squash: 0,
      dash: 0,
      reload: 0,
      flight: 0,
      airtime: 0,
      finished: false,
      penalty: 0,
      falls: 0,
      gap: 0,
      events: [],
      items: course(),
    });
    this.checkpoint();
  }
  checkpoint() {
    this.save = {
      s: this.s,
      coins: this.coins,
      seals: this.seals,
      shield: this.shield,
      meter: this.meter,
      hp: this.hp,
      used: this.items.map((a) => a.used),
    };
  }
  retry() {
    const { s, coins, seals, shield, meter, used } = this.save;
    Object.assign(this, {
      s,
      distance: s,
      x: 0,
      speed: 7.2,
      coins,
      seals,
      shield,
      meter,
      vx: 0,
      y: 0,
      vy: 0,
      squash: 0,
      flight: 0,
      lean: 0,
      safe: 1,
      buffer: 0,
      flash: 0,
      dash: 0,
      reload: 0,
      respawn: 0,
      gap: 0,
      chain: 0,
      airtime: 0,
    });
    if (!this.hp) this.hp = 3;
    this.items.forEach((a, i) => {
      a.used = used[i];
    });
    this.events.push('retry');
  }
  burst() {
    if (!this.reload && !this.respawn && this.hp && !this.finished) {
      this.dash = 0.94;
      this.reload = 1.94;
      this.events.push('burst');
    }
  }
  jump() {
    if (this.respawn || !this.hp || this.finished) return;
    if (this.y > 0 || this.vy > 0) {
      if (this.vy < 0 && this.y < 1.1) this.buffer = 0.155;
      return;
    }
    this.vy = this.dash ? 12.75 : 10.45;
    this.airtime = 0;
    this.flight = 0;
    this.squash = 0;
    this.buffer = 0;
    this.gap = 0;
    this.events.push('jump');
  }
  hurt(pit = false) {
    if (this.safe && !pit) return;
    this.chain = 0;
    if (this.shield && !pit) {
      this.shield = 0;
      this.safe = 1.2;
      this.events.push('save');
      return;
    }
    this.hp--;
    this.meter = 0;
    this.safe = 1.3;
    this.flash = 0.45;
    this.dash = 0;
    this.events.push(pit ? 'fall' : 'hurt');
    if (pit || this.hp === 0) {
      this.respawn = 0.76;
      this.falls++;
      this.penalty += 1.5;
      this.pit = pit;
    }
  }
  step(dt, c) {
    if (this.finished) return;
    this.elapsed += dt;
    if (this.respawn > 0) {
      this.respawn = max(0, this.respawn - dt);
      if (this.pit) this.y -= dt * (0.76 - this.respawn) * 26;
      if (!this.respawn && this.hp) this.retry();
      return;
    }
    if (!this.hp) return;
    for (const k of ['flash', 'safe', 'buffer', 'squash', 'dash', 'reload']) this[k] = max(0, this[k] - dt);
    // Holding the screen at a point means hold the line. Keys control velocity.
    const pace = 9.15 + this.section * 0.35;
    const speed = c.brake ? 6.6 : this.dash ? 15.6 : pace;
    this.speed += (speed - this.speed) * (1 - exp(-dt * (this.dash ? 14 : 7)));
    const ds = dt * this.speed * (1 - this.flash * 1.41),
      before = this.s;
    this.s = this.distance = min(finish, this.s + ds);
    const direct = Number.isFinite(c.target);
    const desired = direct
      ? clamp((c.target - this.x) * 17, -10.65, 10.65)
      : clamp(c.axis || 0, -1, 1) * 9.25;
    this.vx += (desired - this.vx) * (1 - exp(-dt * (direct ? 33 : desired ? 18 : 25)));
    this.x += this.vx * dt;
    if (abs(this.x) > width(this.s)) {
      this.x = clamp(this.x, -width(this.s), width(this.s));
      this.vx = 0;
    }
    this.lean += (this.vx / 10.65 - this.lean) * (1 - exp(-dt * 12));
    if (this.vy || this.y) {
      const g = c.hold === false && this.vy < 6 ? 38 : 29.8;
      this.airtime += dt;
      this.y += this.vy * dt - 0.5 * g * dt * dt;
      this.vy -= g * dt;
      this.flight = clamp(0.5 - (0.5 * this.vy) / (this.dash ? 12.75 : 10.45), 0, 1);
      if (this.y <= 0) {
        this.y = this.vy = this.flight = 0;
        this.squash = 0.16;
        this.events.push('land');
        if (this.buffer) this.jump();
      }
    }
    if (!this.y && voidAt(this.s)) {
      this.gap += dt;
      const far = gaps.find(([a, b]) => this.s > a && this.s < b)[1];
      if (this.gap > 0.075 && far - this.s > 0.31) {
        this.hurt(true);
        return;
      }
    } else this.gap = 0;
    const old = this.phase;
    this.phase += ((tau * ds) / 4.8) * (this.y > 0 ? 0.46 : 1);
    if (!this.y && Math.floor(this.phase / tau) !== Math.floor(old / tau)) this.events.push('stride');
    if (this.s >= stations[this.section + 1]) {
      this.section++;
      this.hp = min(3, this.hp + 1);
      this.checkpoint();
      this.events.push('gate');
    }
    if (this.s >= finish) {
      this.finished = true;
      this.events.push('finish');
      return;
    }
    for (const a of this.items) {
      const d = a.s - this.s;
      if (d > 13) break;
      if (a.used || d < -3) continue;
      const dx = abs(this.x - hazardX(a, d));
      if (a.kind === 'sun' || a.kind === 'seal') {
        if (abs(d) < 0.91 && dx < (a.kind === 'seal' ? 1.04 : 0.88) && abs(this.y + 0.84 - a.y) < 1.17) {
          a.used = true;
          if (a.kind === 'seal') {
            this.seals++;
            this.events.push('seal');
            continue;
          }
          this.coins++;
          this.chain++;
          this.events.push('coin');
          if (++this.meter >= 12) {
            this.meter = 0;
            if (!this.shield) {
              this.shield = 1;
              this.events.push('shield');
            }
          }
        }
        continue;
      }
      if (a.kind === 'hawk' && a.s - before > 12 && d <= 12) this.events.push('hawk');
      const half = { rock: 1.04, trunk: 0.44, roll: 0.77, hawk: 0.57, screen: 0.42 }[a.kind];
      if (abs(d) > half || dx > a.r + 0.22) continue;
      if (a.kind === 'screen' && this.dash) {
        a.used = true;
        a.broken = this.elapsed;
        this.events.push('smash');
        this.reload = min(0.8, this.reload);
        continue;
      }
      if (this.y > { trunk: 0.83, roll: 1.3, hawk: 1.31, rock: 2.85, screen: 2.88 }[a.kind]) continue;
      a.used = true;
      this.hurt();
    }
  }
}
