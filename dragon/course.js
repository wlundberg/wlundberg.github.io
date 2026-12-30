// Coordinates are measured in sprite pixels. Positive y points down.
// A fixed simulation step keeps a tap on a 60 Hz phone equivalent to a key
// press on a high refresh display. Scrolling and drawing never affect collisions.
export const STEP = 1 / 120;
const GRAVITY = 670;
const IMPULSE = 228;
const GRACE = 0.095;
const BUFFER = 0.1;
const speed = (distance) => 116 + 58 * (1 - Math.exp(-distance / 2600));

export class Course {
  constructor(random = Math.random) {
    this.random = random;
    this.x = this.y = this.vy = this.time = this.score = 0;
    this.jumps = this.buffer = this.grace = this.sinceLeap = 0;
    this.sinceLanding = 1;
    this.events = [];
    this.floor = { id: 0, left: -47, right: 24, y: 0 };
    this.platformID = 0;
    this.rocks = [this.floor];
    this.gems = [];
    this.extend();
  }

  // Each ordinary gap fits within one leap, even at the highest upward step.
  // Leave runway on both sides of crystals for takeoff and recovery.
  extend() {
    while (this.rocks.at(-1).right < this.x + 660) {
      const prev = this.rocks.at(-1);
      const id = prev.id + 1;
      const pace = speed(prev.right);
      const level = (pace - 116) / 58;
      const y =
        id < 4
          ? [0, -3, 5, 0][id]
          : Math.max(-12, Math.min(12, prev.y + Math.round((this.random() - 0.5) * 20)));
      const gap = id < 4 ? 33 : Math.round(pace * (0.265 + 0.13 * level + this.random() * 0.057));
      const left = prev.right + gap;
      const trap = id === 6 || (id > 8 && !prev.spikes && this.random() < 0.18 + 0.19 * level);
      const width = id < 4 ? 79 : Math.round(pace * (0.67 - 0.22 * level + this.random() * 0.13));
      const extra = trap ? Math.round(pace * 0.89) : 0;
      const rock = { id, left, right: left + width + extra, y };
      const flight = (IMPULSE + Math.sqrt(IMPULSE ** 2 + 2 * GRAVITY * (y - prev.y))) / GRAVITY;
      const launch = id === 1 ? 0 : prev.right - 13;
      // The leading edge of the dragon's face follows this arc.
      for (const fraction of [0.21, 0.5, 0.79]) {
        const t = flight * fraction;
        this.gems.push({ x: launch + 14 + pace * t, y: prev.y - 15 - IMPULSE * t + (GRAVITY * t * t) / 2 });
      }
      if (trap) {
        rock.spikes = left + Math.round(pace * 0.76);
        this.gems.push({ x: rock.spikes + 7, y: y - 51 });
      }
      this.rocks.push(rock);
    }
  }

  leap() {
    if (this.dead) return;
    if (this.jumps >= 2) {
      this.buffer = BUFFER;
      return;
    }
    this.jumps++;
    this.vy = this.jumps === 1 ? -IMPULSE : -IMPULSE * 0.9;
    this.floor = null;
    this.grace = this.sinceLeap = this.buffer = 0;
    this.events.push({ type: this.jumps === 1 ? 'jump' : 'flap', x: this.x, y: this.y });
  }

  step() {
    if (this.dead) return;
    const before = this.y;
    this.time += STEP;
    this.x += speed(this.x) * STEP;
    this.sinceLanding += STEP;
    this.sinceLeap += STEP;
    this.buffer = Math.max(0, this.buffer - STEP);
    if (this.floor && this.x > this.floor.right + 3) {
      this.floor = null;
      this.grace = GRACE;
      this.sinceLeap = IMPULSE / GRAVITY;
    }
    if (!this.floor) {
      if (this.grace > 0 && (this.grace -= STEP) <= 0) this.jumps = 1;
      this.y += this.vy * STEP + (GRAVITY * STEP * STEP) / 2;
      this.vy += GRAVITY * STEP;
      if (this.vy >= 0) {
        for (const rock of this.rocks) {
          if (before > rock.y || this.y < rock.y || this.x + 5 < rock.left || this.x - 3 > rock.right)
            continue;
          this.y = rock.y;
          this.floor = rock;
          this.platformID = rock.id;
          this.vy = this.jumps = this.grace = this.sinceLanding = 0;
          this.events.push({ type: 'land', x: this.x, y: this.y });
          if (this.buffer > 0) this.leap();
          break;
        }
      }
    }
    if (
      this.y > 44 ||
      this.rocks.some(
        (rock) =>
          rock.spikes !== undefined &&
          Math.abs(rock.spikes - this.x - 1) < 10 &&
          this.y > rock.y - 10 &&
          this.y < rock.y + 21,
      )
    ) {
      this.dead = true;
      this.events.push({ type: 'fall', x: this.x, y: this.y });
      return;
    }
    for (const gem of this.gems) {
      if (
        gem.taken ||
        gem.x < this.x - 9 ||
        gem.x > this.x + 19 ||
        gem.y < this.y - 30 ||
        gem.y > this.y + 1
      )
        continue;
      this.score++;
      gem.taken = true;
      this.events.push({ type: 'pebble', x: gem.x, y: gem.y });
    }
    while (this.rocks[0].right < this.x - 250) this.rocks.shift();
    while (this.gems[0]?.x < this.x - 250) this.gems.shift();
    this.extend();
  }
}
