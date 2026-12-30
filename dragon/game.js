import { Run, STEP, CHARGE } from './course.js?sun1';
import { Scene } from './scene.js';
import { Sound } from './sound.js';
const $ = (id) => document.getElementById(id);
const stage = $('stage'),
  guide = $('guide'),
  world = $('world'),
  speaker = $('sound'),
  action = $('action');
const reduced = matchMedia('(prefers-reduced-motion: reduce)'),
  night = matchMedia('(prefers-color-scheme: dark)');
function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function save(key, value) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    /* Optional on private browsers. */
  }
}
const scene = new Scene(world),
  sound = new Sound((read('suntrail.sound') ?? read('pebble-dash.sound')) !== 'false');
let dark = night.matches,
  mode = 'ready',
  run = new Run(),
  best = Math.max(0, parseInt(read('suntrail.best'), 10) || 0),
  prior = best;
let last = performance.now(),
  tick = 0,
  t = 0,
  retryAt = 0,
  frame = 0,
  hintEnd = 0;
function text(el, s) {
  if (el.textContent !== String(s)) el.textContent = s;
}
function muted() {
  speaker.setAttribute('aria-pressed', String(sound.enabled));
  speaker.title = sound.enabled ? 'Mute (M)' : 'Enable sound (M)';
}
function mute() {
  sound.setEnabled(!sound.enabled);
  muted();
  save('suntrail.sound', sound.enabled);
  sound.play('click');
  speaker.blur();
}
function draw() {
  scene.draw(run, t, dark, mode, reduced.matches);
}
function resize() {
  scene.size(stage.clientWidth, stage.clientHeight, devicePixelRatio);
  draw();
}
function light(value) {
  stage.dataset.dark = String((dark = value));
  $('theme').title = dark ? 'Play by day' : 'Play at night';
  draw();
}
const life = document.querySelectorAll('.life svg'),
  charge = document.querySelector('.charge'),
  fill = $('bar').firstElementChild;
function stats() {
  text($('best'), best);
  text($('coins'), run.coins);
  text($('metres'), Math.floor(run.distance) + ' m');
  text($('score'), run.score);
  life.forEach((heart, i) => heart.classList.toggle('empty', i >= run.hearts));
  charge.classList.toggle('charged', run.shield);
  fill.style.width = (run.shield ? 100 : (run.charge * 100) / CHARGE) + '%';
  if (hintEnd <= run.time) $('hint').hidden = true;
}
function hint(msg, duration) {
  text($('hint'), msg);
  $('hint').hidden = false;
  hintEnd = run.time + duration;
}
function state(next) {
  mode = next;
  stage.dataset.state = mode;
  const playing = mode === 'running',
    ready = mode === 'ready',
    paused = mode === 'paused';
  $('title').hidden = !ready;
  $('summary').hidden = ready || playing;
  $('menu').hidden = playing;
  $('record').hidden = playing;
  $('stats').hidden = $('distance').hidden = $('pause').hidden = $('controls').hidden = !playing;
  $('home').hidden = ready || playing;
  $('help').hidden = playing;
  if (!playing) {
    touch = null;
    $('hint').hidden = true;
  }
  text(action.lastElementChild, ready ? 'Play' : paused ? 'Resume' : 'Play again');
  text($('heading'), paused ? 'Paused' : run.score > prior ? 'New best!' : 'Ride over');
  text($('points'), run.score);
  text($('details'), Math.floor(run.distance) + ' m  ·  ' + run.coins + ' coins');
  if (run.score > best) save('suntrail.best', (best = run.score));
  stats();
  last = performance.now();
  tick = 0;
  draw();
}
function home() {
  if (mode === 'running') return;
  run = new Run();
  t = 0;
  scene.effects = [];
  sound.play('click');
  state('ready');
}
function start() {
  if (mode === 'running' || guide.open || performance.now() < retryAt) return;
  sound.unlock();
  muted();
  action.blur();
  if (mode === 'paused') sound.play('resume');
  else {
    run = new Run((Math.random() * 4294967296) >>> 0);
    scene.effects = [];
    prior = best;
    t = 0;
    hintEnd = 0;
    sound.play('start');
  }
  state('running');
}
function pause() {
  if (mode === 'running') {
    sound.play('pause');
    state('paused');
    $('pause').blur();
  }
}
function command(key) {
  if (guide.open) return;
  if (mode !== 'running') {
    start();
    return;
  }
  if (key === 'jump') run.leap();
  else run.steer(key === 'left' ? -1 : 1);
}
function help() {
  if (mode === 'running') pause();
  sound.unlock();
  sound.play('click');
  guide.showModal();
}
$('theme').onclick = () => {
  light(!dark);
  $('theme').blur();
};
$('home').onclick = home;
action.onclick = start;
$('pause').onclick = pause;
speaker.onclick = mute;
$('help').onclick = help;
$('close').onclick = $('ok').onclick = () => guide.close();
guide.onclose = () => {
  $('help').blur();
};
guide.addEventListener('click', (e) => {
  if (e.target !== guide) return;
  const b = guide.getBoundingClientRect();
  if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) guide.close();
});
const keys = {
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  ArrowUp: 'jump',
  KeyW: 'jump',
  Space: 'jump',
};
window.addEventListener('keydown', (e) => {
  if (guide.open || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.code === 'KeyM') {
    if (!e.repeat) mute();
    return;
  }
  if (e.key === '?') {
    if (!e.repeat) help();
    return;
  }
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (!e.repeat) {
      if (mode === 'running') pause();
      else if (mode === 'paused') start();
    }
    return;
  }
  if (['Space', 'Enter'].includes(e.code) && e.target.closest?.('button')) return;
  if (e.code === 'Enter' && mode !== 'running') {
    if (!e.repeat) start();
    return;
  }
  const key = keys[e.code];
  if (key) {
    e.preventDefault();
    if (!e.repeat) command(key);
  }
});
for (const button of $('controls').children) {
  button.addEventListener('pointerdown', (e) => {
    if (e.button === 0) {
      e.preventDefault();
      command(button.dataset.key);
    }
  });
  button.addEventListener('click', (e) => {
    if (e.detail === 0) command(button.dataset.key);
    button.blur();
  });
}
let touch;
world.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || !e.isPrimary || mode !== 'running') return;
  touch = { id: e.pointerId, x: e.clientX, y: e.clientY, handled: false };
  world.setPointerCapture(e.pointerId);
});
function gesture(e) {
  if (!touch || e.pointerId !== touch.id || touch.handled || mode !== 'running') return;
  const dx = e.clientX - touch.x,
    dy = e.clientY - touch.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
  touch.handled = true;
  if (Math.abs(dx) > Math.abs(dy)) command(dx < 0 ? 'left' : 'right');
  else if (dy < 0) command('jump');
}
world.addEventListener('pointermove', gesture);
world.addEventListener('pointerup', (e) => {
  if (!touch || touch.id !== e.pointerId) return;
  gesture(e);
  if (!touch.handled && mode === 'running') command('jump');
  touch = null;
});
world.addEventListener('lostpointercapture', () => (touch = null));
world.oncontextmenu = (e) => e.preventDefault();
function events() {
  for (const e of run.events) {
    scene.burst(run, e);
    switch (e.name) {
      case 'coin':
        sound.play('pebble', (run.coins - 1) % 3);
        break;
      case 'shield':
        sound.play('shield');
        hint('Shield ready', 1.14);
        break;
      case 'save':
        sound.play('save');
        hint('Shield saved you', 0.91);
        break;
      case 'warning':
        if (e.type === 'bird') sound.play('hawk');
        if (run.distance < 90) {
          if (e.type === 'bar') hint('↑   Jump!', 0.64);
          else if (e.type === 'bird') hint('Dodge the hawk', 1.16);
          else hint('←   Dodge left', 1.14);
        } else if (e.type === 'bird' && Math.abs(e.lane - run.lane) < 0.5) hint('Dodge!', 0.86);
        break;
      case 'hurt':
        sound.play('hurt');
        $('hint').hidden = true;
        break;
      case 'clear':
        sound.play('chain');
        break;
      default:
        sound.play(e.name);
    }
  }
  run.events.length = 0;
}
function loop(now) {
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
  last = now;
  if (!document.hidden && !guide.open) {
    if (mode === 'running') {
      tick += dt;
      while (tick >= STEP && run.hearts) {
        run.step(STEP);
        events();
        tick -= STEP;
      }
      t = run.time;
      if (!run.hearts) {
        sound.play(run.score > prior ? 'record' : 'fall');
        retryAt = now + 350;
        run.hit = 0;
        state('over');
      } else {
        stats();
        draw();
      }
    } else if (mode === 'ready' && !reduced.matches && now - frame > 32) {
      t += Math.min(0.08, (now - frame) / 1000);
      frame = now;
      draw();
    }
  }
  requestAnimationFrame(loop);
}
window.addEventListener('blur', pause);
window.addEventListener('pagehide', pause);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
window.addEventListener('resize', resize);
night.addEventListener('change', () => light(night.matches));
resize();
light(dark);
muted();
state('ready');
requestAnimationFrame(loop);
