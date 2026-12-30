export const STEP = 1 / 120;
export const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
export const FLIGHT = 0.84;
export const CHARGE = 12;
const arc = (t) => 4 * t * (1 - t);
export class Run {
  constructor(seed = 0x5f3c7) {
    this.time =
      this.distance =
      this.phase =
      this.lane =
      this.x =
      this.lean =
      this.jump =
      this.air =
      this.queue =
        0;
    this.hearts = 3;
    this.coins = this.charge = this.cool = this.hit = this.land = 0;
    this.shield = false;
    this.speed = 10;
    this.events = [];
    this.items = [];
    this.next = 35;
    this.row = 0;
    this.route = 0;
    this.seed = seed;
    for (let i = 0; i < 5; i++) this.items.push({ type: 'coin', z: 6 + i * 3, lane: 0, y: 0.85 });
    this.fill();
  }
  get score() {
    return Math.floor(this.distance) + this.coins * 5;
  }
  random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }
  emit(name, obj = {}) {
    this.events.push({ name, ...obj });
  }
  // A clear path through every row. Sun coins trace the route before the obstacle.
  fill() {
    while (this.next < this.distance + 105) {
      const z = this.next,
        r = this.row++;
      const kind =
        ['bar', 'gate', 'bird', 'turn', 'bar', 'twin', 'bird', 'gate'][r] ??
        ['bar', 'turn', 'twin', 'gate', 'bird', 'bar', 'bird', 'twin'][Math.floor(this.random() * 8)];
      const from = this.route;
      if (kind === 'bar') {
        this.items.push({ z, type: 'bar', lane: 0 });
      } else {
        this.route = r === 1 ? -1 : from === 0 ? (this.random() < 0.5 ? -1 : 1) : 0;
        this.items.push({ z, type: kind === 'bird' ? 'bird' : 'gate', lane: from });
        if (kind === 'twin' || kind === 'turn')
          this.items.push({ z, type: 'gate', lane: -(from + this.route) });
      }
      for (let i = -2; i <= 1; i++) {
        const d = i * 2.35;
        this.items.push({
          z: z + d,
          lane: this.route,
          type: 'coin',
          y: kind === 'bar' ? 0.85 + 1.62 * Math.max(0, 1 - (d / 5) ** 2) : 0.85,
        });
      }
      this.next += r < 4 ? 23 : Math.max(17, 23 - r * 0.24) + this.random() * 3;
    }
    this.items = this.items.filter((o) => o.z > this.distance - 6);
  }
  steer(dir) {
    if (!this.hearts) return;
    const lane = clamp(this.lane + dir, -1, 1);
    if (this.lane !== lane) {
      this.lane = lane;
      this.emit('steer');
    }
  }
  leap() {
    if (!this.hearts) return;
    if (this.air > 0) {
      if (this.air < 0.14) this.queue = 0.16;
      return;
    }
    this.air = FLIGHT;
    this.emit('jump');
  }
  collect(o) {
    o.done = true;
    this.coins++;
    this.emit('coin', { lane: o.lane, y: o.y });
    if (!this.shield && ++this.charge === CHARGE) {
      this.shield = true;
      this.charge = 0;
      this.emit('shield');
    }
  }
  strike(o) {
    if (this.cool > 0) return;
    this.hit = 0.42;
    this.cool = 1.48;
    if (this.shield) {
      this.shield = false;
      this.emit('save');
    } else {
      this.hearts--;
      this.charge = 0;
      this.emit('hurt');
    }
  }
  step(dt) {
    if (!this.hearts) return;
    this.time += dt;
    for (const key of ['cool', 'hit', 'land', 'queue']) this[key] = Math.max(0, this[key] - dt);
    this.speed = (10 + 6 * (1 - Math.exp(-this.distance / 520))) * (1 - (0.32 * this.hit) / 0.42);
    this.distance += this.speed * dt;
    const dx = clamp((this.lane - this.x) * 16, -6.8, 6.8);
    this.x += dx * dt;
    this.lean += (dx / 6.8 - this.lean) * (1 - Math.exp(-dt * 12));
    this.phase += dt * (this.air ? 4.8 : 12 + this.speed * 0.39);
    if (this.air) {
      this.air = Math.max(0, this.air - dt);
      this.jump = arc(this.air / FLIGHT);
      if (!this.air) {
        this.land = 0.13;
        this.emit('land');
        if (this.queue) this.leap();
      }
    } else if (this.phase % (2 * Math.PI) < dt * (12 + this.speed * 0.39)) this.emit('stride');
    for (const o of this.items) {
      if (o.done) continue;
      const d = o.z - this.distance,
        gap = Math.abs(o.lane - this.x);
      if (o.type === 'coin') {
        if (Math.abs(d) < 0.91 && gap < 0.54 && Math.abs(o.y - (0.85 + 1.62 * this.jump)) < 1.17)
          this.collect(o);
        continue;
      }
      // Never warn about a new row until the previous one is behind the rider.
      if (!o.warn && d < Math.min(14, this.speed * (o.type === 'bar' ? 0.69 : 1.52))) {
        o.warn = true;
        this.emit('warning', { type: o.type, lane: o.lane });
      }
      if (d < 0.38) {
        o.done = true;
        if (o.type === 'bar' ? this.jump < 0.39 : gap < 0.54) this.strike(o);
        else if (o.type === 'bar') this.emit('clear');
      }
    }
    this.fill();
  }
}
