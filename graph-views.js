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
  const flatLabel = svg.getAttribute('aria-label');
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const { cos, sin, PI } = Math;

  // graph.js batches M…L… and M…Q… segments by highlight group. Resolve
  // endpoints to the original vertex indices once, before any rotation.
  const original = vertices.map(v => [v.getAttribute('cx'), v.getAttribute('cy')]);
  const index = new Map(original.map((p, i) => [p.join(' '), i]));
  const flat = original.map(([x, y]) => [Number(x), Number(y), 0]);
  const spiral = flat.map(([x, y], i) => [x, y, i < 90 ? 58 * (4.7 - Math.floor(i / 9)) : -418]);
  const rings = flat.map((_, i) => {
    if (i >= 90) return [i === 90 ? -27 : 27, 0, -276.8];
    const h = Math.floor(i / 9);
    // Keep the source order and use the same lane order on all interior rings.
    const order = h === 0 ? [7,8,5,4,2,6,0,1,3] : laneOrder;
    const angle = order.indexOf(i % 9) * 2 * PI / 9 + .35 * h;
    return [67 * sin(angle), -67 * cos(angle), (4.65 - h) * 48];
  });
  const paths = Array.from(svg.querySelectorAll('path.edge'), path => {
    const d = path.getAttribute('d');
    const segments = d.slice(1).split('M').map(segment => {
      const [start, rest] = segment.split(/[LQ]/);
      const parts = rest.split(' ');
      const a = index.get(start), b = index.get(parts.slice(-2).join(' '));
      if (a == null || b == null) throw new Error('Unrecognized Figure 5 edge');
      if (parts.length === 2) return [a, b];
      // The spiral lifts the original bends. Rings use straight chords.
      const control = flat.length;
      const x = Number(parts[0]), y = Number(parts[1]);
      flat.push([x, y, 0]);
      spiral.push([x, y, (spiral[a][2] + spiral[b][2]) / 2]);
      rings.push(rings[a].map((v, j) => (v + rings[b][j]) / 2));
      return [a, b, control];
    });
    return {path, d, segments};
  });

  const layouts = {
    flat: {points: flat, angles: [0, 0, 0], text: description.textContent},
    spiral: {
      points: spiral, angles: [-2.4276, 1.094, -.5], eye: 4500,
      text: 'Each arm holds one layer of nine vertices. The ten layers sit at different heights.'
    },
    rings: {
      points: rings, angles: [.17, 1.118, -.92], eye: 3300,
      text: 'Each of the ten rings is a layer of nine vertices. Every pair in a ring is connected.'
    }
  };
  let layout = 'flat', angles = layouts.flat.angles.slice();
  let current = flat, frame = 0, drag = null;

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
    const nodes = rotated.slice(0, vertices.length);
    const xs = nodes.map(p => p[0]), ys = nodes.map(p => p[1]);
    const l = Math.min(...xs), r = Math.max(...xs), t = Math.min(...ys), b = Math.max(...ys);
    const scale = 374 / Math.max(r - l, b - t, layout === 'rings' ? 240 : 300);
    return rotated.map(([x,y,z]) => [(x - (l+r)/2) * scale, (y - (t+b)/2) * scale, z]);
  }

  // Keep the labels beside their own targets and clear of other dots.
  function labelTargets(coords) {
    const occupied = coords.slice(0, vertices.length);
    targets.forEach((label, i) => {
      const [x,y] = coords[90+i];
      const [otherX, otherY] = coords[91-i];
      let best, clearance = -Infinity;
      for (let j = 0; j < 12; j++) {
        const a = j * PI / 6;
        const tx = x + 17 * sin(a), ty = y + 17 * cos(a);
        let distance = 400;
        for (const [u,v] of occupied) {
          if (u !== x || v !== y) distance = Math.min(distance, (tx-u)**2 + (ty-v)**2);
        }
        // Prefer the outside of the target pair, away from the joining edge.
        const score = distance + (x-otherX)*sin(a) + (y-otherY)*cos(a) + 10*cos(a);
        if (score > clearance) {
          clearance = score;
          best = [tx, ty];
        }
      }
      occupied.push(best);
      label.setAttribute('x', best[0]);
      label.setAttribute('y', best[1]);
    });
  }

  function draw(coords) {
    current = coords;
    const xy = coords.map(([x,y]) => x.toFixed(3) + ' ' + y.toFixed(3));
    for (const {path,d,segments} of paths) {
      path.setAttribute('d', coords === flat ? d : segments.map(([a,b,c]) =>
        'M' + xy[a] + (c == null ? 'L' : 'Q' + xy[c] + ' ') + xy[b]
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
      targets.forEach((label, i) => {
        label.setAttribute('x', original[90+i][0]);
        label.setAttribute('y', '19');
      });
    } else labelTargets(coords);
  }

  function moveTo(dest, animate) {
    cancelAnimationFrame(frame);
    if (!animate || reducedMotion?.matches) {
      svg.removeAttribute('data-moving');
      draw(dest);
      return;
    }
    svg.setAttribute('data-moving', '');
    const start = performance.now(), from = current;
    function update(now) {
      const t = Math.max(0, (now - start) / 520);
      if (t >= 1) {
        draw(dest);
        svg.removeAttribute('data-moving');
        return;
      }
      const k = t * t * (3 - 2 * t);
      draw(from.map((p,i) => p.map((v,j) => v + (dest[i][j] - v) * k)));
      frame = requestAnimationFrame(update);
    }
    frame = requestAnimationFrame(update);
  }

  function select(next, animate = true) {
    drag = null;
    layout = next;
    angles = layouts[next].angles.slice();
    explorer.dataset.layout = next;
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.layout === next));
    description.textContent = layouts[next].text;
    if (next === 'flat') {
      svg.removeAttribute('tabindex');
      svg.removeAttribute('aria-describedby');
      svg.setAttribute('aria-label', flatLabel);
      moveTo(flat, animate);
    } else {
      svg.setAttribute('tabindex','0');
      svg.setAttribute('aria-describedby','rotate-hint');
      svg.setAttribute('aria-label', 'Graph J9. ' + layouts[next].text + ' The nine open circles are sources. X and Y are adjacent targets.');
      moveTo(project(), animate);
    }
  }
  function turn(dx, dy) {
    angles[0] += dx;
    angles[1] += dy;
    cancelAnimationFrame(frame);
    svg.removeAttribute('data-moving');
    frame = requestAnimationFrame(() => draw(project()));
  }
  function reset() {
    angles = layouts[layout].angles.slice();
    moveTo(project(), true);
  }
  for (const button of buttons) button.addEventListener('click', () => {
    if (layout !== button.dataset.layout) select(button.dataset.layout);
  });
  document.getElementById('reset-view').addEventListener('click', reset);
  svg.addEventListener('pointerdown', e => {
    if (layout === 'flat' || e.button !== 0 || !e.isPrimary) return;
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
  function rotateWithKeys(e) {
    if (layout === 'flat') return;
    const step = {ArrowLeft:[-.16,0],ArrowRight:[.16,0],ArrowUp:[0,.16],ArrowDown:[0,-.16]}[e.key];
    if (!step && e.key !== 'Home') return;
    e.preventDefault();
    if (step) turn(...step);
    else reset();
  }
  svg.addEventListener('keydown', rotateWithKeys);
  switcher.addEventListener('keydown', rotateWithKeys);
  document.getElementById('view-graph').addEventListener('click', () => {
    if (layout !== 'flat' || current !== flat) select('flat', false);
    document.getElementById('graph-dialog').scrollTop = 0;
  });
  switcher.hidden = false;
})();
