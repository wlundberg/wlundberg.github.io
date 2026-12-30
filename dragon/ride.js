import { marque, menuLabel } from './arcade.js';
import { Ride, clamp, sections, width } from './pass.js';
import { Sound } from './sound.js';
import { View } from './view.js';
import { tally } from './tally.js';
const $ = (id) => document.getElementById(id);
const stage = $('stage'),
  canvas = $('world'),
  speaker = $('sound'),
  menu = $('menu'),
  action = $('action'),
  guide = $('guide'),
  count = tally($('flock'));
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
  best = Number(get('record2')) || 0;
let last = 0,
  frame = 0,
  clock = 0,
  acc = 0,
  pointer = null,
  target = null,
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

  pointer = null;
  target = null;
}
function update() {
  label($('metres'), Math.floor(ride.distance));
  if (mode === 'play') count(ride.coins, motion.matches);
  const wipe = mode === 'play' && ride.respawn ? clamp(1.35 - ride.respawn * 2.15, 0, 1) : 0;
  canvas.style.opacity = String(1 - wipe);
  $('hit').style.opacity = motion.matches || mode !== 'play' ? '0' : String(ride.flash * 2);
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
  document.querySelector('nav').hidden = title;
  $('play').hidden = !title;
  menu.hidden = playing || title;
  speaker.hidden = $('light').hidden = playing;
  $('pause').hidden = !playing;
  $('return').hidden = $('result').hidden = title;
  count(ride.coins, motion.matches, true);
  const won = mode === 'finish',
    retry = mode === 'end' && ride.section > 0;
  const seconds = ride.elapsed + ride.penalty;
  const record = won && (!best || seconds < best);
  if (record) {
    best = seconds;
    save('record2', best);
  }
  menuLabel(
    $('title'),
    title
      ? 'Suntrail'
      : paused
        ? 'Paused'
        : won
          ? ride.seals === 3
            ? 'All seals delivered'
            : 'Pass crossed'
          : 'Ride over',
  );
  const stats = won
    ? [(record ? 'New best ' : '') + seconds.toFixed(2) + ' s']
    : [sections[ride.section] + '  ·  ' + Math.floor(ride.distance) + ' m'];
  stats.push(ride.seals + '/3 seals  ·  ' + ride.coins + (ride.coins === 1 ? ' bird' : ' birds'));
  if (paused) stats.push(ride.hp + (ride.hp === 1 ? ' life' : ' lives') + (ride.shield ? '  ·  Shield' : ''));
  if (best && !record) stats.push('Best ' + best.toFixed(2) + ' s');
  label($('result'), stats.join('\n'));
  menuLabel(action, paused ? 'Resume' : retry ? 'Retry gate' : 'Ride again');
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
  else if (mode === 'end' && ride.section > 0) {
    ride.retry();
    audio.play('resume');
  } else {
    ride = new Ride();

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
marque($('brand'));
menuLabel($('guideBtn'), 'How to play');
menuLabel($('return'), 'Title screen');
menuLabel($('ok'), 'Back');
menuLabel($('how'), 'How to play');
$('play').onclick = start;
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
  ShiftLeft: 'go',
  ShiftRight: 'go',
  ArrowDown: 'slow',
  KeyS: 'slow',
  Space: 'jump',
};
window.addEventListener('keydown', (e) => {
  if (guide.open || e.altKey || e.ctrlKey || e.metaKey || !view) return;
  const key = e.code;
  if (mode === 'title' && (key === 'Enter' || keys[key])) {
    e.preventDefault();
    if (!e.repeat) start();
    return;
  }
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
  if (['left', 'right'].includes(keys[key])) target = null;
  if (key === 'Space') ride.jump();
  if (keys[key] === 'go') ride.burst();
});
window.addEventListener('keyup', (e) => held.delete(e.code));
canvas.onpointerdown = (e) => {
  if (mode !== 'play' || e.button !== 0) return;
  if (pointer) {
    ride.jump();
    return;
  }
  target = null;
  pointer = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    t: performance.now(),
    drag: false,
    anchor: ride.x,
    swiped: false,
    startX: e.clientX,
  };
  canvas.setPointerCapture(e.pointerId);
};
function drag(e) {
  if (!pointer || e.pointerId !== pointer.id || mode !== 'play') return;
  const dx = e.clientX - pointer.x,
    dy = pointer.y - e.clientY;
  if (Math.hypot(dx, dy) > 5) pointer.drag = true;
  if (!pointer.drag) return;
  // One short thumb sweep spans the path. Don't keep adding steering while stationary.
  const scale = 9.4 / Math.min(270, innerWidth * 0.53);
  target = clamp(pointer.anchor + dx * scale, -width(ride.s), width(ride.s));
  if (Math.abs(target) === width(ride.s)) {
    pointer.anchor = target;
    pointer.x = e.clientX;
  }
  // A diagonal thumb sweep should steer without an accidental leap.
  if (Math.abs(e.clientX - pointer.startX) > 24 && Math.abs(dy) < 29) {
    pointer.startX = e.clientX;
    pointer.y = e.clientY;
  }
  if (dy > 29 && !pointer.swiped) {
    ride.jump();
    pointer.swiped = true;
  }
  if (dy < -29 && !pointer.swiped) {
    ride.burst();
    pointer.swiped = true;
  }
}
canvas.onpointermove = drag;
canvas.onpointerup = (e) => {
  if (!pointer || e.pointerId !== pointer.id) return;
  drag(e);
  if (!pointer.drag && performance.now() - pointer.t < 380) ride.jump();
  const aim = target;
  release();
  target = aim;
};
canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
  if (pointer?.id === e.pointerId) release();
};
canvas.oncontextmenu = (e) => e.preventDefault();
function input() {
  if (!pointer && target !== null && Math.abs(target - ride.x) < 0.04) target = null;
  const a = held.has('KeyA') || held.has('ArrowLeft'),
    d = held.has('KeyD') || held.has('ArrowRight');
  return {
    axis: Number(d) - Number(a),
    target: target === null ? undefined : target,
    hold: held.has('Space') || !!pointer?.swiped,
    brake: held.has('KeyS') || held.has('ArrowDown'),
  };
}
function sounds() {
  for (const e of ride.events) {
    if (e === 'coin') audio.play('pebble', ride.coins % 3);
    else if (e === 'gate') {
      audio.play('record');
    } else if (e === 'burst') audio.play('steer');
    else if (e === 'seal') {
      audio.play('star');
    } else if (e === 'smash') {
      audio.play('smash');
    } else if (e === 'retry') release();
    else if (e === 'finish') audio.play('record');
    else audio.play(e);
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
      while (acc >= 1 / 120 && (ride.hp || ride.respawn > 0) && !ride.finished) {
        ride.step(1 / 120, ctrl);
        acc -= 1 / 120;
      }
      clock = ride.elapsed;
      sounds();
      if (ride.finished) {
        wait = now + 380;
        state('finish');
      } else if (ride.hp <= 0 && !ride.respawn) {
        wait = now + 350;
        if (!ride.pit) audio.play('fall');
        ride.flash = 0;
        state('end');
      } else {
        update();
        draw();
      }
    } else if (mode === 'title' && !motion.matches && now - frame > 22) {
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
