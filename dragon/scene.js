import { drawHorizon } from './horizon.js';
import { camera, paintRoad } from './road.js';
import { tools, paintObject } from './sprites.js?sun1';
import { drawRider } from './rider.js';
import { clamp } from './course.js?sun1';
const { min, max, sin, cos, abs, PI } = Math;
const TAU = 2 * PI;
export class Scene {
  constructor(canvas) {
    this.canvas = canvas;
    this.c = canvas.getContext('2d', { alpha: false });
    this.effects = [];
  }
  size(w, h, dpr) {
    this.w = w;
    this.h = h;
    const scale = min(dpr, 2.5, Math.sqrt(3500000 / (w * h)));
    this.canvas.width = Math.round(w * scale);
    this.canvas.height = Math.round(h * scale);
    this.c.setTransform(this.canvas.width / w, 0, 0, this.canvas.height / h, 0, 0);
  }
  burst(run, event) {
    const { name } = event;
    if (!['coin', 'shield', 'save', 'hurt', 'land', 'jump', 'clear'].includes(name)) return;
    this.effects.push({ ...event, x: run.x, start: run.time });
  }
  draw(run, time, dark, mode, reduced = false) {
    const { c, w, h } = this,
      teaser = mode === 'teaser',
      ready = mode === 'ready';
    const cam = camera(w, h, run, teaser);
    const { ellipse, glow, star, rect, poly } = tools(c);
    const stack = [],
      add = (d, paint) => stack.push({ d, paint });
    const shake = run.hit * (reduced ? 0 : 1);
    c.save();
    drawHorizon(c, w, h, cam.pan, time, dark);
    c.translate(shake * 10 * cos(62 * time), shake * 7 * sin(80 * time));
    paintRoad(c, w, h, run, cam, dark, teaser, add);
    const tick = teaser ? (time * TAU) / 6 : time;
    const player = cam.at(0, run.x * 2.84);
    const base = min(h * (teaser ? 0.35 : ready ? 0.31 : 0.265), w * 0.455);
    const fly = run.jump * min(h * 0.226, w * 0.39);
    const px = player.x,
      py = player.y - fly;
    for (const item of run.items) {
      const { type, lane, z } = item,
        d = z - run.distance;
      const coin = type === 'coin',
        bar = type === 'bar',
        bird = type === 'bird';
      if ((coin && item.done) || d < -4 || d > 52) continue;
      const p = cam.at(d, lane * 2.84);
      add(d, () => {
        c.save();
        c.globalAlpha = clamp((52 - d) / 22, 0, 1) * clamp((d + 4) * 0.43, 0, 1);
        // Anything which the camera has overtaken must never obscure the player.
        if (!coin && item.done && run.hit > 0) c.globalAlpha *= 0.28;
        if (bar && d < 0) c.globalAlpha *= clamp((d + 2) * 0.5, 0, 1);
        const s = p.s;
        if (coin) {
          ellipse('#341c472e', p.x, p.y, s * 0.27, s * 0.07);
          c.translate(p.x, p.y - p.v * (item.y + 0.073 * sin(tick * 4 + (z * TAU) / 10)));
        } else if (bird) {
          const dive = clamp((d - 4) / 13, 0, 1);
          if (d < run.speed * 1.72 && d > 0) {
            ellipse('#ee383142', p.x, p.y, s * 1.32, s * 0.38);
            c.strokeStyle = '#ff4026';
            c.lineWidth = max(s * 0.04, 1.5);
            c.beginPath();
            c.ellipse(p.x, p.y, s * (1 + 0.2 * cos(tick * 16)), s * 0.34, 0, 0, TAU);
            c.stroke();
          }
          ellipse('#30234a66', p.x, p.y, s * 0.72, s * 0.17);
          c.translate(
            p.x + (lane < 0 ? -1 : 1) * s * 6 * dive,
            p.y - s * (1.34 + 0.16 * sin(tick * 10) + 3.6 * dive),
          );
          c.rotate(0.38 * dive * (lane < 0 ? -1 : 1));
        } else {
          ellipse('#41184355', p.x, p.y, s * (bar ? 4.5 : 1.24), s * 0.25);
          c.translate(p.x, p.y);
        }
        const scale = (s * (coin ? 1.13 : 1)) / 100;
        c.scale(scale, scale);
        paintObject(c, type, tick + (z * TAU) / 10, dark);
        c.restore();
      });
    }
    add(0, () => {
      ellipse('#2418364a', px, player.y, base * 0.397, base * 0.083);
      ellipse('#21112e45', px, player.y, base * 0.299, base * 0.06);
      if (!ready && !run.jump) {
        for (let i = 0; i < 10; i++) {
          let f = (time * 2 + i / 10) % 1;
          const x = px + base * (0.1 + f * 0.23) * (i % 2 ? 1 : -1);
          c.save();
          c.globalAlpha = 0.48 * (1 - f);
          ellipse(
            dark ? '#b5cbff' : '#fff9cc',
            x,
            py + base * (0.14 * f - 0.075 * sin(f * PI)),
            base * (0.056 - 0.035 * f),
          );
          c.restore();
        }
      }
      const radius = base * 0.61;
      if (run.shield) {
        glow(px, py - base * 0.48, radius * 1.12, '#49fff1');
        ellipse('#6bfcff3d', px, py - base * 0.48, radius);
        c.strokeStyle = '#acffff';
        c.lineWidth = 2;
        c.stroke();
      }
      c.save();
      c.translate(px, py);
      if (run.cool > 0.02 && run.hit <= 0 && !reduced) c.globalAlpha = 0.82 + 0.17 * cos(24 * time);
      c.scale(base / 220, (base / 220) * (1 - 0.056 * sin((PI * run.land) / 0.13)));
      drawRider(c, {
        time: tick,
        phase: run.phase,
        lean: run.lean,
        jump: run.jump,
        idle: ready,
        hit: run.hit * 2,
      });
      c.restore();
      if (run.shield)
        for (let i = 0; i < 6; i++)
          star(
            px + radius * cos((i * TAU) / 6 + time * 2),
            py - base * 0.48 + radius * sin((i * TAU) / 6 + time * 2),
            base * 0.06,
            '#efffff',
          );
    });
    stack.sort((a, b) => b.d - a.d);
    for (const entry of stack) entry.paint();
    if (!reduced) {
      this.effects = this.effects.filter((f) => run.time - f.start < 0.43);
      for (const event of this.effects) {
        const t = (run.time - event.start) / 0.43;
        const floor = event.name === 'land' || event.name === 'jump';
        const color =
          event.name === 'hurt'
            ? '#ff583f'
            : event.name === 'coin' || event.name === 'clear'
              ? '#ffe75e'
              : floor
                ? '#fff5cf'
                : '#70fffc';
        c.save();
        c.globalAlpha = 1 - t;
        const source = cam.at(0, (event.lane ?? event.x) * 2.84);
        for (let i = 0; i < 10; i++) {
          const a = (TAU * i) / 10 + t,
            r = base * (0.26 + t * 0.58) * (0.87 + 0.22 * sin(i * 13));
          const x = source.x + cos(a) * r,
            y =
              (floor ? source.y : py - base * 0.53) + r * sin(a) * (floor ? 0.13 : 0.79) - t * base * 0.18;
          if (floor) ellipse(color, x, y, base * 0.043 * (1 - t));
          else star(x, y, base * (i % 2 ? 0.061 : 0.034) * (1 - t), i % 3 ? color : '#fff');
        }
        c.restore();
      }
    }
    c.restore();
    if (run.hit && !reduced) {
      const grad = c.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, max(w, h) * 0.6);
      grad.addColorStop(0, '#ff432000');
      grad.addColorStop(1, '#ff4e31');
      c.save();
      c.globalAlpha = run.hit;
      rect(grad, 0, 0, w, h);
      c.restore();
    }
  }
}
