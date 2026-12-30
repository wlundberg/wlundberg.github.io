import { Ride, clamp } from './pass.js';
import { Sound } from './sound.js';
import { View } from './view.js';
const $ = (id) => document.getElementById(id);
const stage = $('stage'),
  canvas = $('world'),
  speaker = $('sound'),
  menu = $('menu'),
  action = $('action'),
  guide = $('guide'),
  stick = $('stick'),
  leap = $('leap');
const motion = matchMedia('(prefers-reduced-motion: reduce)'),
  night = matchMedia('(prefers-color-scheme: dark)');
function get(k) {
  try {
    return localStorage.getItem('suntrail.' + k);
  } catch {
    return null;
  }
}
function save(k, v) {
  try {
    localStorage.setItem('suntrail.' + k, v);
  } catch {
    /* Optional on private browsers. */
  }
}
const audio = new Sound(get('sound') !== 'false');
let dark = night.matches,
  mode = 'load',
  ride = new Ride(),
  best = Number(get('distance')) || 0;
let last = 0,
  frame = 0,
  clock = 0,
  acc = 0,
  until = 0,
  pointer = null,
  turn = 0,
  throttle = 0,
  wait = 0;
const held = new Set();
let view;
function draw() {
  view?.paint(ride, clock, mode, dark, motion.matches);
}
function resize() {
  if (!view) return;
  view.resize(stage.clientWidth, stage.clientHeight, devicePixelRatio);
  draw();
}
function label(el, str) {
  if (el.textContent !== String(str)) el.textContent = str;
}
function soundState() {
  speaker.setAttribute('aria-pressed', String(audio.enabled));
  speaker.title = audio.enabled ? 'Mute (M)' : 'Enable sound (M)';
}
function mute() {
  audio.setEnabled(!audio.enabled);
  soundState();
  save('sound', audio.enabled);
  audio.play('click');
  speaker.blur();
}
function lighting(value) {
  stage.dataset.dark = String((dark = value));
  $('light').blur();
  draw();
}
function release() {
  if (pointer && canvas.hasPointerCapture(pointer.id)) canvas.releasePointerCapture(pointer.id);
  stick.hidden = true;
  pointer = null;
  turn = throttle = 0;
}
function notice(msg, delay) {
  $('notice').hidden = false;
  label($('notice'), msg);
  until = ride.elapsed + delay;
}
const health = [...$('health').children];
function update() {
  label($('metres'), Math.floor(ride.distance));
  label($('coins'), ride.coins);
  health.forEach((v, i) => v.classList.toggle('lost', i >= ride.hp));
  $('charged').hidden = !ride.shield;
  if (ride.elapsed > until) $('notice').hidden = true;
  $('hit').style.opacity = motion.matches ? '0' : String(ride.flash * 2);
}
function state(next) {
  release();
  held.clear();
  mode = next;
  stage.dataset.mode = next;
  const playing = mode === 'play',
    title = mode === 'title',
    paused = mode === 'pause';
  $('loading').hidden = true;
  document.querySelector('nav').hidden = false;
  menu.hidden = playing;
  document.querySelector('footer').hidden = playing;
  $('stats').hidden = $('pad').hidden = $('pause').hidden = !playing;
  $('return').hidden = $('result').hidden = title;
  $('notice').hidden = true;
  if (ride.distance > best) {
    best = Math.floor(ride.distance);
    save('distance', best);
  }
  label($('title'), title ? 'Suntrail' : paused ? 'Paused' : 'Ride over');
  label(
    $('result'),
    Math.floor(ride.distance) + ' m   ·   ' + ride.coins + ' sun ring' + (ride.coins === 1 ? '' : 's'),
  );
  label(action.firstElementChild, title ? 'Start ride' : paused ? 'Resume' : 'Ride again');
  label($('best'), best + ' m');
  $('personal').style.visibility = best ? 'visible' : 'hidden';
  label(
    $('tips'),
    matchMedia('(any-pointer:coarse)').matches
      ? 'Drag to steer   ·   Tap to jump'
      : '←  →   Steer     /     Space   Jump',
  );
  last = performance.now();
  acc = 0;
  update();
  draw();
}
function start() {
  if (mode === 'load' || guide.open || mode === 'play' || performance.now() < wait) return;
  action.blur();
  audio.unlock();
  soundState();
  if (mode === 'pause') audio.play('resume');
  else {
    ride = new Ride();
    until = 0;
    clock = 0;
    audio.play('start');
  }
  state('play');
}
function pause() {
  if (mode !== 'play') return;
  audio.play('pause');
  $('pause').blur();
  state('pause');
}
action.onclick = start;
$('pause').onclick = pause;
speaker.onclick = mute;
$('light').onclick = () => lighting(!dark);
$('return').onclick = () => {
  ride = new Ride();
  clock = 0;
  state('title');
};
$('guideBtn').onclick = () => {
  audio.unlock();
  audio.play('click');
  guide.showModal();
};
$('close').onclick = $('ok').onclick = () => guide.close();
guide.onclose = () => $('guideBtn').blur();
guide.onclick = (e) => {
  if (e.target !== guide) return;
  const b = guide.getBoundingClientRect();
  if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) guide.close();
};
const keys = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'go',
  KeyW: 'go',
  ArrowDown: 'slow',
  KeyS: 'slow',
  Space: 'jump',
};
window.addEventListener('keydown', (e) => {
  if (guide.open || e.altKey || e.ctrlKey || e.metaKey || !view) return;
  const key = e.code;
  if (key === 'KeyM') {
    if (!e.repeat) mute();
    return;
  }
  if (key === 'Escape' || key === 'KeyP') {
    if (!e.repeat) {
      if (mode === 'play') pause();
      else if (mode === 'pause') start();
    }
    return;
  }
  if ((key === 'Space' || key === 'Enter') && e.target.closest?.('button')) return;
  if (key === 'Enter' && mode !== 'play') {
    if (!e.repeat) start();
    return;
  }
  if (!keys[key]) return;
  e.preventDefault();
  if (e.repeat) return;
  if (mode !== 'play') {
    if (key === 'Space') start();
    return;
  }
  held.add(key);
  if (key === 'Space') ride.jump();
});
window.addEventListener('keyup', (e) => held.delete(e.code));
canvas.onpointerdown = (e) => {
  if (mode !== 'play' || e.button !== 0) return;
  if (pointer) {
    ride.jump();
    return;
  }
  pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), drag: false };
  canvas.setPointerCapture(e.pointerId);
};
function drag(e) {
  if (!pointer || e.pointerId !== pointer.id || mode !== 'play') return;
  const dx = e.clientX - pointer.x,
    dy = pointer.y - e.clientY;
  if (Math.hypot(dx, dy) > 8) pointer.drag = true;
  if (!pointer.drag) return;
  const scale = Math.max(42, Math.min(innerWidth * 0.12, 72));
  turn = clamp(dx / scale, -1, 1);
  throttle = clamp(dy / scale, -1, 1);
  stick.hidden = false;
  stick.style.left = pointer.x + 'px';
  stick.style.top = pointer.y + 'px';
  stick.firstElementChild.style.transform = 'translate(' + turn * 31 + 'px,' + -throttle * 31 + 'px)';
}
canvas.onpointermove = drag;
canvas.onpointerup = (e) => {
  if (!pointer || e.pointerId !== pointer.id) return;
  drag(e);
  if (!pointer.drag && performance.now() - pointer.t < 380) ride.jump();
  release();
};
canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
  if (pointer?.id === e.pointerId) release();
};
canvas.oncontextmenu = (e) => e.preventDefault();
leap.onpointerdown = (e) => {
  if (mode === 'play') {
    e.preventDefault();
    ride.jump();
  }
};
leap.onclick = (e) => {
  if (!e.detail && mode === 'play') ride.jump();
  leap.blur();
};
function input() {
  const a = held.has('KeyA') || held.has('ArrowLeft'),
    d = held.has('KeyD') || held.has('ArrowRight');
  return {
    axis: clamp(Number(d) - Number(a) + turn, -1, 1),
    boost: held.has('KeyW') || held.has('ArrowUp') || throttle > 0.56,
    brake: held.has('KeyS') || held.has('ArrowDown') || throttle < -0.56,
  };
}
function sounds() {
  for (const e of ride.events) {
    if (e === 'coin') audio.play('pebble', ride.coins % 3);
    else if (e === 'lap') {
      notice('Pass ' + (ride.lap + 1), 1.6);
      audio.play('record');
    } else {
      if (e === 'shield') notice('Shield earned', 1.1);
      if (e === 'save') notice('Shield broken', 0.85);
      audio.play(e);
    }
  }
  ride.events.length = 0;
}
function animate(now) {
  const dt = clamp((now - last) / 1000, 0, 0.112);
  last = now;
  if (!document.hidden && !guide.open) {
    if (mode === 'play') {
      acc += dt;
      const ctrl = input();
      while (acc >= 1 / 120 && ride.hp) {
        ride.step(1 / 120, ctrl);
        acc -= 1 / 120;
      }
      clock = ride.elapsed;
      sounds();
      if (ride.hp <= 0) {
        wait = now + 350;
        audio.play(ride.distance > best ? 'record' : 'fall');
        ride.flash = 0;
        state('end');
      } else {
        update();
        draw();
      }
    } else if (mode === 'title' && !motion.matches && now - frame > 33) {
      clock += Math.min(0.1, (now - frame) / 1000);
      frame = now;
      draw();
    }
  }
  requestAnimationFrame(animate);
}
window.addEventListener('blur', pause);
window.addEventListener('pagehide', pause);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
window.addEventListener('resize', resize);
night.addEventListener('change', () => lighting(night.matches));
canvas.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  pause();
});
canvas.addEventListener('webglcontextrestored', () => resize());
try {
  view = new View(canvas);
  view.resize(stage.clientWidth, stage.clientHeight, devicePixelRatio);
  stage.dataset.dark = String(dark);
  soundState();
  state('title');
  requestAnimationFrame(animate);
} catch (e) {
  $('loading').textContent = 'Suntrail needs WebGL 2. Try a browser with hardware acceleration enabled.';
  console.error(e);
}
