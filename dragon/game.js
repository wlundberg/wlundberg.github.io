import { Course, STEP } from './course.js';
import { makeSprites } from './sprites.js';
import { makeSky } from './sky.js';
import { logo } from './lettering.js';

const byId = (id) => document.getElementById(id);
const stage = byId('stage');
const canvas = byId('world');
const ctx = canvas.getContext('2d', { alpha: false });
const art = makeSprites(ctx);
const night = matchMedia('(prefers-color-scheme: dark)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const stars = [];
let width, height, paintSky, scale, hero, floor, tall;
let game = new Course();
let mode = 'ready',
  lastTime = 0,
  tick = 0,
  elapsed = 0;
let retryTime = 0,
  bestBefore = 0,
  learned = false;

function read(key) {
  try {
    return localStorage.getItem('pebble-dash.' + key);
  } catch {
    return null;
  }
}
function save(key, value) {
  try {
    localStorage.setItem('pebble-dash.' + key, String(value));
  } catch {
    /* Private browsing. */
  }
}
let best = Math.max(0, parseInt(read('best'), 10) || 0);
let sound = read('sound') === 'true';
let audio;
const speaker = byId('sound');
speaker.setAttribute('aria-pressed', String(sound));
function unlockSound() {
  if (!sound) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  } catch {
    sound = false;
    speaker.setAttribute('aria-pressed', 'false');
  }
}
function fx(action) {
  if (!sound || !audio) return;
  const [start, end, length] = {
    jump: [280, 490, 0.105],
    flap: [420, 780, 0.115],
    pebble: [900, 1310, 0.075],
    fall: [265, 72, 0.28],
  }[action];
  const osc = audio.createOscillator(),
    gain = audio.createGain(),
    now = audio.currentTime;
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(start, now);
  osc.frequency.exponentialRampToValueAtTime(end, now + length);
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.085, now + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
  osc.connect(gain).connect(audio.destination);
  osc.start(now);
  osc.stop(now + length);
}
function scores() {
  byId('score').textContent = String(game.score).padStart(3, '0');
  byId('best').textContent = String(best).padStart(3, '0');
}
function title() {
  const box = byId('title');
  box.replaceChildren();
  if (mode === 'running') return;
  const text = mode === 'paused' ? 'PAUSED' : mode === 'over' ? 'GAME OVER' : 'PEBBLE DASH';
  const lines = (tall ? text.split(' ') : [text]).map(logo);
  const target = Math.min(
    stage.clientWidth * (tall ? 0.795 : 0.57),
    stage.clientHeight * (tall ? 0.65 : 1.04),
  );
  const size = Math.min(
    target / Math.max(...lines.map((sprite) => sprite.width)),
    (stage.clientHeight * (tall ? 0.236 : 0.126)) / (32 * lines.length),
  );
  for (const sprite of lines) {
    sprite.style.width = Math.round(sprite.width * size) + 'px';
    box.append(sprite);
  }
}
function resize() {
  const w = stage.clientWidth,
    h = stage.clientHeight;
  const ratio = Math.min(devicePixelRatio || 1, 2688 / Math.max(w, h), 3);
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  tall = w <= h;
  scale = Math.min(
    Math.max(canvas.width / 355, canvas.height / 291),
    canvas.width / 202,
    canvas.height / 202,
  );
  width = canvas.width / scale;
  height = canvas.height / scale;
  floor = height * (tall ? 0.707 : 0.738);
  hero = Math.min(96, Math.max(55, width * 0.225));
  art.setup(scale, night.matches);
  paintSky = makeSky(ctx, art, width, height, night.matches);
  title();
  draw();
}
function state(next) {
  mode = next;
  stage.dataset.state = next;
  byId('pause').hidden = next !== 'running';
  byId('overlay').hidden = next === 'running';
  byId('record').hidden = next !== 'over' || game.score <= bestBefore;
  byId('prompt').textContent =
    next === 'paused'
      ? 'Tap or press Space to resume'
      : next === 'over'
        ? 'Tap or press Space to retry'
        : 'Tap or press Space to start';
  byId('status').textContent =
    next === 'over'
      ? 'Game over. ' + game.score + ' pebbles. Best score ' + best + '.'
      : next === 'paused'
        ? 'Game paused'
        : next === 'running'
          ? 'Playing'
          : '';
  byId('hint').hidden = true;
  tick = 0;
  lastTime = performance.now();
  title();
  draw();
}
function play() {
  if (mode === 'over' && performance.now() < retryTime) return;
  unlockSound();
  if (mode === 'paused') {
    state('running');
    return;
  }
  if (mode === 'ready' || mode === 'over') {
    if (mode === 'over') game = new Course();
    stars.length = 0;
    bestBefore = best;
    scores();
    state('running');
  }
  game.leap();
  if (game.jumps === 2) learned = true;
}
function pause() {
  if (mode === 'running') state('paused');
}
function drain() {
  for (const event of game.events) {
    const { type } = event;
    if (type === 'pebble') {
      if (game.score > best) {
        best = game.score;
        save('best', best);
      }
      scores();
    }
    if (type === 'fall') {
      retryTime = performance.now() + 300;
      state('over');
    }
    if (type !== 'land') fx(type);
    if (type === 'pebble' || type === 'land' || type === 'flap') stars.push({ ...event, born: game.time });
  }
  game.events.length = 0;
}
function draw() {
  paintSky(elapsed, game.x);
  const base = hero - game.x;
  for (const r of game.rocks) {
    if (r.right + base < -8 || r.left + base > width + 5) continue;
    art.rock(r, base + r.left, floor + r.y, elapsed);
  }
  for (const g of game.gems) {
    if (g.taken || g.x + base < -8 || g.x + base > width + 6) continue;
    art.pebble(
      g.x + base,
      floor + g.y + 0.78 * Math.sin(elapsed * 3 + g.x * 0.09),
      elapsed * 1.12 + g.x * 0.012,
    );
  }
  for (const s of stars) {
    const t = (game.time - s.born) / 0.3;
    const x = base + s.x,
      y = floor + s.y;
    if (s.type === 'pebble') art.pop(x, y, t, Math.round(s.x));
    else {
      for (let j = 0; j < 7; j++) {
        const dx = (j % 2 ? -1 : 1) * (6 + j) * t;
        const dy = -(2 + (j % 3)) * Math.sin(t * Math.PI);
        if (t < 0.68 + 0.05 * j) art.ink(j % 2 ? 'w' : 'E', x + dx, y + dy, 1 + (j % 2), 1);
      }
    }
  }
  // On a miss, keep falling into the clouds during the short retry delay.
  const fell = game.dead && game.y > 44;
  const drop = fell
    ? reduced.matches
      ? 1
      : Math.max(0, Math.min(1, 1 - (retryTime - performance.now()) / 300))
    : 0;
  if (drop < 1) {
    ctx.globalAlpha = 1 - drop * drop;
    art.dragon(hero, floor + game.y + drop * (88 + 36 * drop), elapsed, game, mode === 'ready');
    ctx.globalAlpha = 1;
  }
}
function loop(now) {
  const previous = lastTime;
  const delta = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  if (mode === 'running') {
    elapsed += delta;
    tick += delta;
    while (tick >= STEP && mode === 'running') {
      tick -= STEP;
      game.step();
      drain();
    }
    while (stars.length && game.time - stars[0].born >= 0.3) stars.shift();
    const hint = !learned && game.time > 0.9 && game.time < 4.4 && mode === 'running';
    if (byId('hint').hidden === hint) byId('hint').hidden = !hint;
    draw();
  } else if (mode === 'over' && game.y > 44 && !reduced.matches && previous <= retryTime) {
    draw();
  } else if (mode === 'ready' && !reduced.matches) {
    elapsed += delta;
    draw();
  }
  requestAnimationFrame(loop);
}

// One activation per tap. Browser-generated clicks on the canvas do nothing.
stage.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || !e.isPrimary || e.target.closest('button,a')) return;
  e.preventDefault();
  document.activeElement?.blur();
  play();
});
byId('action').addEventListener('click', play);
byId('pause').addEventListener('click', pause);
speaker.addEventListener('click', () => {
  sound = !sound;
  unlockSound();
  save('sound', sound);
  speaker.setAttribute('aria-pressed', String(sound));
  fx('pebble');
  speaker.blur();
});
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.code === 'Escape' || e.code === 'KeyP') {
    e.preventDefault();
    if (!e.repeat) mode === 'paused' ? play() : pause();
    return;
  }
  if (e.code !== 'Space' && e.code !== 'ArrowUp') return;
  if (e.code === 'Space' && e.target.closest('button,a') && e.target !== byId('action')) return;
  e.preventDefault();
  if (!e.repeat) play();
});
window.addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
window.addEventListener('resize', resize);
night.addEventListener('change', resize);
scores();
resize();
requestAnimationFrame(loop);
