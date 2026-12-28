// Reposition the existing Figure 5 drawing. The thumbnail, adjacency and
// highlight groups are still defined by graph.js.
(() => {
  const explorer = document.querySelector('#graph-dialog .explorer');
  const svg = explorer.querySelector('.graph');
  const vertices = Array.from(svg.querySelectorAll('.vertex'));
  const targets = svg.querySelectorAll('.graph-label');
  const switcher = explorer.querySelector('.layout-switch');
  const buttons = switcher.querySelectorAll('button');
  const description = document.getElementById('layout-description');
  const crossingNote = document.getElementById('crossing-note');
  const flatNote = crossingNote.textContent;
  const spaceNote = 'In both 3D views, edges meet only at shared vertices. Apparent crossings depend on the viewing angle.';
  const flatLabel = svg.getAttribute('aria-label');
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const { cos, sin, PI } = Math;

  // graph.js batches M…L… and M…Q… segments by highlight group. Resolve
  // endpoints to the original vertex indices once, before any rotation.
  const original = vertices.map(v => [v.getAttribute('cx'), v.getAttribute('cy')]);
  const index = new Map(original.map((p, i) => [p.join(' '), i]));
  const flat = original.map(([x, y]) => [Number(x), Number(y), 0]);
  // Slots run from the inside of a Figure 5 arm to its tip.
  const sourceOrder = [7,8,5,4,2,6,0,1,3];
  const slot = i => (i < 9 ? sourceOrder : laneOrder).indexOf(i % 9);

  // Keep the spiral vertices fixed. Within each arm, separate the Bézier
  // curves in depth. Row i lists control-point lifts to slots i+1 through 8.
  const lifts = [
    [0, -16.82, -10.22, 3.41, -12.57, 0.55, 1.36, -22],
    [0, 6.46, 2.21, -8.96, -1.42, -4.16, -13],
    [0, 10.33, -3.79, -3.95, -6.57, -9.17],
    [0, -17.94, -11.63, -17.95, 19.29],
    [0, -13.07, 10.91, 5.97],
    [0, 13.8, 5.4],
    [0, -17.79],
    [0]
  ];
  const spiral = flat.map(([x, y], i) => [x, y, i < 90 ? (2726 - 580 * Math.floor(i / 9)) / 10 : -418]);

  // Offset each ring's vertices along its axis so straight chords pass
  // above or below one another. Keep the tested coordinates to 6 decimals.
  const sourceHeights = [12, -4.33, 11.82, -2.65, 1.43, 10.39, -8.8, -2.23, -0.06];
  const laneHeights = [-12, 11.65, 1.26, 5.92, 2.97, -12, 10.64, -7.17, 4.68];
  const rings = flat.map((_, i) => {
    if (i >= 90) return [i === 90 ? -27 : 27, 0, -276.8];
    const h = Math.floor(i / 9), s = slot(i);
    const angle = s * 2 * PI / 9 + .35 * h;
    const z = 223.2 - h * 48 + (h === 0 ? sourceHeights : laneHeights)[s];
    return [67 * sin(angle), -67 * cos(angle), z].map(v => Math.round(v * 1e6) / 1e6);
  });
  const paths = Array.from(svg.querySelectorAll('path.edge'), path => {
    const d = path.getAttribute('d');
    const segments = d.slice(1).split('M').map(segment => {
      const [start, rest] = segment.split(/[LQ]/);
      const parts = rest.split(' ');
      const a = index.get(start), b = index.get(parts.slice(-2).join(' '));
      if (a == null || b == null) throw new Error('Unrecognized Figure 5 edge');
      if (parts.length === 2) return [a, b];
      const control = flat.length;
      const x = Number(parts[0]), y = Number(parts[1]);
      flat.push([x, y, 0]);
      let z = (spiral[a][2] + spiral[b][2]) / 2;
      if (b < 90 && Math.floor(a / 9) === Math.floor(b / 9)) {
        const i = slot(a), j = slot(b);
        z += lifts[Math.min(i,j)][Math.abs(i-j)-1];
      }
      spiral.push([x, y, Math.round(z * 100) / 100]);
      // Collinear controls let a curved edge animate smoothly to a line.
      rings.push(rings[a].map((v, j) => (v + rings[b][j]) / 2));
      return [a, b, control];
    });
    return {path, d, segments};
  });

  const layouts = {
    flat: {points: flat, angles: [0, 0, 0], text: description.textContent},
    spiral: {
      points: spiral, angles: [-2.4276, 1.094, -.5], eye: 4500,
      text: 'Each spiral arm is one layer of nine vertices.'
    },
    rings: {
      points: rings, angles: [.17, 1.118, -.92], eye: 3300,
      text: 'Each ring is one layer of nine vertices.'
    }
  };
  let layout = 'flat', angles = layouts.flat.angles.slice();
  let current = flat, frame = 0, drag = null, transition = null;
  const directions = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]};
  const held = new Set(), pending = [0,0];
  let keyTime = null;

  // Project into the same square viewBox at every screen size.
  function project() {
    const {points, eye} = layouts[layout];
    const [yaw, pitch, roll] = angles;
    const cy = cos(yaw), sy = sin(yaw), cp = cos(pitch), sp = sin(pitch);
    const cr = cos(roll), sr = sin(roll);
    const rotated = points.map(([x, y, z]) => {
      const u = x * cy - y * sy, v = x * sy + y * cy;
      const vertical = v * cp - z * sp, depth = v * sp + z * cp;
      const k = 1 / (1 - depth / eye);
      return [(u * cr - vertical * sr) * k, (u * sr + vertical * cr) * k, depth];
    });
    // Perspective turns a quadratic into a rational curve. Match its
    // endpoints and midpoint with one SVG quadratic for smooth rotation.
    if (layout === 'spiral') {
      for (const {segments} of paths) for (const [a,b,c] of segments) {
        if (c == null) continue;
        const p = rotated[a], q = rotated[b], control = rotated[c];
        const weight = (eye - control[2]) / Math.sqrt((eye - p[2]) * (eye - q[2]));
        for (let j = 0; j < 2; j++) {
          control[j] += (weight - 1) / (weight + 1) * (control[j] - (p[j] + q[j]) / 2);
        }
      }
    }
    const nodes = rotated.slice(0, vertices.length);
    const xs = nodes.map(p => p[0]), ys = nodes.map(p => p[1]);
    const l = Math.min(...xs), r = Math.max(...xs), t = Math.min(...ys), b = Math.max(...ys);
    const scale = 374 / Math.max(r - l, b - t, layout === 'rings' ? 240 : 300);
    return rotated.map(([x,y,z]) => [(x - (l+r)/2) * scale, (y - (t+b)/2) * scale, z]);
  }

  // Follow each target without delay. Only the angle of its label can
  // change, so the letters stay upright at a fixed distance from the dots.
  const labelAngles = [PI/2, PI/2];
  const shortest = a => Math.atan2(sin(a), cos(a));
  let labelTime = 0;
  function labelTargets(coords, moving) {
    const now = performance.now();
    const dt = Math.min(34, now - labelTime);
    labelTime = now;
    const [x0,y0] = coords[90], [x1,y1] = coords[91];
    const axis = Math.atan2(y0-y1, x0-x1);
    // As the targets pass in front of one another, the projected axis
    // can reverse. Turn the labels together instead of through each other.
    const previousAxis = labelAngles[0] + shortest(labelAngles[1] + PI - labelAngles[0]) / 2;
    const swing = shortest(axis - previousAxis);
    const together = Math.abs(swing) > PI/2 && Math.cos(labelAngles[1]-labelAngles[0]) < 0;
    let settling = false;
    targets.forEach((label, i) => {
      const [x,y] = coords[90+i];
      const previous = labelAngles[i];
      const away = axis + i * PI;
      let best = away, clearance = -Infinity;
      // Prefer opposite sides of the pair. Keep the current side of an
      // obstruction until the other side offers appreciably more space.
      for (let j = -4; j <= 4; j++) {
        const a = away + j * PI / 12;
        const tx = x + 19 * cos(a), ty = y + 19 * sin(a);
        let distance = 16**2;
        for (let v = 0; v < 90; v++) {
          distance = Math.min(distance, (tx-coords[v][0])**2 + (ty-coords[v][1])**2);
        }
        const score = distance - 3*j*j + 32*cos(a-previous);
        if (score > clearance) {
          clearance = score;
          best = a;
        }
      }
      if (layout === 'flat') best = PI/2;
      else if (together && !reducedMotion?.matches) best = previous + swing;
      const delta = shortest(best - previous);
      if (Math.abs(delta) > .002 && !reducedMotion?.matches) {
        const step = delta * (1 - Math.exp(-dt / 58));
        labelAngles[i] = previous + Math.max(-dt*.009, Math.min(dt*.009, step));
        settling = true;
      } else labelAngles[i] = best;
      label.setAttribute('x', x + 19 * cos(labelAngles[i]));
      label.setAttribute('y', y + 19 * sin(labelAngles[i]));
    });
    if (settling && !moving) frame = requestAnimationFrame(() => labelTargets(coords, false));
  }

  function draw(coords, tweening = false) {
    current = coords;
    const xy = coords.map(([x,y]) => x.toFixed(3) + ' ' + y.toFixed(3));
    const straight = layout === 'rings' && !tweening;
    for (const {path,d,segments} of paths) {
      path.setAttribute('d', coords === flat ? d : segments.map(([a,b,c]) =>
        'M' + xy[a] + (straight || c == null ? 'L' : 'Q' + xy[c] + ' ') + xy[b]
      ).join(''));
    }
    vertices.forEach((vertex, i) => {
      const [x,y] = coords === flat ? original[i] : xy[i].split(' ');
      vertex.setAttribute('cx', x);
      vertex.setAttribute('cy', y);
      if (coords === flat) vertex.style.removeProperty('--depth');
      else vertex.style.setProperty('--depth', (1 + coords[i][2] / 1800).toFixed(3));
    });
    if (coords === flat) {
      labelAngles.fill(PI/2);
      targets.forEach((label, i) => {
        label.setAttribute('x', original[90+i][0]);
        label.setAttribute('y', '19');
      });
    } else labelTargets(coords, tweening || keyTime !== null);
  }

  // Keep the camera live during a layout change or reset. Turning partway
  // through the transition should not jump straight to the final pose.
  function update(now) {
    if (keyTime !== null) advanceKeys(now);
    const dest = layout === 'flat' ? flat : project();
    if (transition) {
      const {start, from} = transition;
      const t = Math.max(0, (now - start) / 520);
      if (t < 1) {
        const k = t * t * (3 - 2 * t);
        draw(from.map((p,i) => p.map((v,j) => v + (dest[i][j] - v) * k)), true);
        frame = requestAnimationFrame(update);
        return;
      }
      transition = null;
      svg.removeAttribute('data-moving');
    }
    draw(dest);
    if (keyTime !== null) frame = requestAnimationFrame(update);
  }
  function moveTo(animate) {
    cancelAnimationFrame(frame);
    if (!animate || reducedMotion?.matches) {
      transition = null;
      svg.removeAttribute('data-moving');
      draw(layout === 'flat' ? flat : project());
      return;
    }
    svg.setAttribute('data-moving', '');
    transition = {start:performance.now(), from:current};
    frame = requestAnimationFrame(update);
  }

  function select(next, animate = true) {
    stopKeys();
    svg.removeAttribute('data-pointer-focus');
    drag = null;
    layout = next;
    angles = layouts[next].angles.slice();
    explorer.dataset.layout = next;
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.layout === next));
    description.textContent = layouts[next].text;
    crossingNote.textContent = next === 'flat' ? flatNote : spaceNote;
    if (next === 'flat') {
      svg.removeAttribute('tabindex');
      svg.removeAttribute('aria-describedby');
      svg.setAttribute('aria-label', flatLabel);
    } else {
      svg.setAttribute('tabindex','0');
      svg.setAttribute('aria-describedby','rotate-hint');
      svg.setAttribute('aria-label', 'Graph J9. ' + layouts[next].text + ' The nine open circles are sources. X and Y are adjacent targets.');
    }
    moveTo(animate);
  }
  function turn(dx, dy) {
    angles[0] += dx;
    angles[1] += dy;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(update);
  }
  function reset() {
    stopKeys();
    angles = layouts[layout].angles.slice();
    moveTo(true);
  }
  for (const button of buttons) button.addEventListener('click', () => {
    if (layout !== button.dataset.layout) select(button.dataset.layout);
  });
  document.getElementById('reset-view').addEventListener('click', reset);
  svg.addEventListener('pointerdown', e => {
    if (layout === 'flat' || e.button !== 0 || !e.isPrimary) return;
    stopKeys();
    svg.setAttribute('data-pointer-focus', '');
    svg.focus({preventScroll:true});
    svg.setPointerCapture(e.pointerId);
    drag = {id:e.pointerId, x:e.clientX, y:e.clientY, unit:4.4 / svg.getBoundingClientRect().width};
  });
  svg.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    const c = cos(angles[2]), s = sin(angles[2]);
    turn((dx*c + dy*s) * drag.unit, (dx*s - dy*c) * drag.unit);
    drag.x = e.clientX;
    drag.y = e.clientY;
  });
  svg.addEventListener('lostpointercapture', () => { drag = null; });
  // A tap adds a small turn. Held keys add travel by elapsed time,
  // independent of the operating system's key repeat delay and rate.
  function stopKeys() {
    held.clear();
    pending.fill(0);
    keyTime = null;
  }
  function advanceKeys(now) {
    const dt = Math.max(0, Math.min(now - keyTime, 40));
    keyTime = now;
    const ease = reducedMotion?.matches ? 1 : 1 - Math.exp(-dt / 60);
    for (let axis = 0; axis < 2; axis++) {
      for (const key of held) pending[axis] += directions[key][axis] * dt * .0011;
      const step = pending[axis] * ease;
      angles[axis] += step;
      pending[axis] -= step;
    }
    if (!held.size && Math.hypot(...pending) < .0003) stopKeys();
  }
  function rotateWithKeys(e) {
    if (!drag) svg.removeAttribute('data-pointer-focus');
    if (layout === 'flat' || e.altKey || e.ctrlKey || e.metaKey) return;
    const direction = directions[e.key];
    if (!direction && e.key !== 'Home') return;
    e.preventDefault();
    if (e.repeat || drag) return;
    if (!direction) return reset();
    held.add(e.key);
    pending[0] += direction[0] * .066;
    pending[1] += direction[1] * .066;
    if (keyTime === null) {
      cancelAnimationFrame(frame);
      keyTime = performance.now();
      frame = requestAnimationFrame(update);
    }
  }
  for (const control of [svg, switcher]) {
    control.addEventListener('keydown', rotateWithKeys);
    control.addEventListener('keyup', e => held.delete(e.key));
    control.addEventListener('focusout', stopKeys);
  }
  svg.addEventListener('blur', () => svg.removeAttribute('data-pointer-focus'));
  window.addEventListener('blur', stopKeys);
  document.getElementById('graph-dialog').addEventListener('close', stopKeys);
  document.getElementById('view-graph').addEventListener('click', () => {
    if (layout !== 'flat' || current !== flat) select('flat', false);
    document.getElementById('graph-dialog').scrollTop = 0;
  });
  switcher.hidden = false;
})();
