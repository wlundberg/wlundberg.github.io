// Reposition the existing Figure 5 drawing. The thumbnail, adjacency and
// highlight groups are still defined by graph.js.
function initGraphViews(explorer, saved, onMove) {
  const svg = explorer.querySelector('.graph');
  const vertices = Array.from(svg.querySelectorAll('.vertex'));
  const targets = svg.querySelectorAll('.graph-label');
  const switcher = explorer.querySelector('.layout-switch');
  const buttons = switcher.querySelectorAll('button');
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
    flat: {points: flat, angles: [0, 0, 0]},
    spiral: {
      points: spiral, angles: [-2.4276, 1.094, -.5], eye: 4500,
      text: 'Each spiral arm represents a layer of nine pairwise adjacent vertices.'
    },
    rings: {
      points: rings, angles: [.17, 1.118, -.92], eye: 3300,
      text: 'Each ring represents a layer of nine pairwise adjacent vertices.'
    }
  };
  let layout = 'flat', angles = layouts.flat.angles.slice();
  let current = flat, frame = 0, transition = null;
  const layerNumbers = svg.querySelectorAll('.arm-label');
  let flatFraction = 1;
  const pointers = new Map();
  let expanded = false;
  const interactive = () => expanded || layout !== 'flat';
  const frameSize = box => Math.min(box.width, box.height);
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const directions = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]};
  const held = new Set(), taps = [0,0], pending = [0,0];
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
    // Use smooth extrema (log-sum-exp) so changing the outermost vertex
    // or the limiting axis doesn't create a corner in the camera motion.
    // Only the 92 vertices determine the frame, never curve controls.
    const softness = 15;
    function extent(axis, sign) {
      let sum = 0;
      for (let i = 0; i < vertices.length; i++) {
        sum += Math.exp(sign * rotated[i][axis] / softness);
      }
      return sign * softness * Math.log(sum);
    }
    const l = extent(0,-1), r = extent(0,1), t = extent(1,-1), b = extent(1,1);
    const minimum = layout === 'rings' ? 240 : 300;
    const span = softness * Math.log(Math.exp((r-l)/softness) +
      Math.exp((b-t)/softness) + Math.exp(minimum/softness));
    const scale = 374 / span;
    return rotated.map(([x,y,z]) => [(x - (l+r)/2) * scale, (y - (t+b)/2) * scale, z]);
  }

  // The axis points from Y to X. The other angles are the deviations
  // from that axis and its opposite. In 2D both letters sit below the dots.
  const shortest = a => Math.atan2(sin(a), cos(a));
  let pose = [PI, -PI/2, PI/2];
  function labelPose(coords, rotating = true) {
    if (coords === flat) return [PI, -PI/2, PI/2];
    const [x0,y0] = coords[90], [x1,y1] = coords[91];
    const distance = Math.hypot(x0-x1, y0-y1);
    if (!distance) return [rotating ? pose[0] : PI, 0, 0];
    let axis = Math.atan2(y0-y1, x0-x1);
    // End-on, the projected direction can reverse in a single frame.
    // Keep the previous heading within a shrinking cone until the dots
    // separate. Redrawing a stationary graph never advances the letters.
    const alignment = ease(distance / 16);
    if (rotating && alignment < 1) {
      const slack = PI * (1 - alignment);
      axis += clamp(shortest(pose[0] - axis), -slack, slack);
    }
    // Blend nearby directions using this frame's projected vertices.
    // Taper each vertex's influence smoothly as it leaves the label area.
    function offset(x, y, away) {
      let total = 0, weighted = 0;
      for (let j = -4; j <= 4; j++) {
        const angle = j * PI/12;
        const tx = x + 19*cos(away+angle), ty = y + 19*sin(away+angle);
        let crowding = 0;
        for (let v = 0; v < 90; v++) {
          const dx = tx-coords[v][0], dy = ty-coords[v][1];
          const near = 1 - (dx*dx + dy*dy) / 24**2;
          if (near > 0) crowding += near*near*near;
        }
        const weight = Math.exp(-.11 * j*j) / (1 + crowding)**2;
        total += weight;
        weighted += angle * weight;
      }
      return weighted / total;
    }
    return [axis, alignment * offset(x0,y0,axis), alignment * offset(x1,y1,axis+PI)];
  }

  function draw(coords, anglesForLabels, tweening = false) {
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
    pose = anglesForLabels;
    targets.forEach((label, i) => {
      const [x, y] = coords[90+i];
      const a = pose[0] + i*PI + pose[i+1];
      label.setAttribute('x', coords === flat ? original[90+i][0] : x + 19*cos(a));
      label.setAttribute('y', coords === flat ? '19' : y + 19*sin(a));
    });
    if (subject.length) frameSelection(view.zoom);
  }

  function ease(t) {
    t = clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  }
  function setFlatFraction(value) {
    if (value === 0 && flatFraction === 0) return;
    flatFraction = value;
    // The first quarter of the morph from 3D has no recognizable arms.
    // Follow the same curve in either direction and finish with the vertices.
    const opacity = Math.max(0, (value - .25) / .75) ** 2;
    // Keep the numbers on the rim while the camera returns from a crop.
    const rim = value < 1 && view.zoom !== 1 && opacity > 0
      ? `translate(${view.x} ${view.y}) scale(${1/view.zoom})` : null;
    for (const label of layerNumbers) {
      label.style.opacity = opacity;
      if (rim) label.setAttribute('transform', rim);
      else if (label.hasAttribute('transform')) label.removeAttribute('transform');
    }
  }
  function finishTransition() {
    setFlatFraction(layout === 'flat' ? 1 : 0);
    transition = null;
    svg.removeAttribute('data-moving');
  }

  // Keep the camera live during a layout change or reset. Turning partway
  // through the transition should not jump straight to the final pose.
  function update(now) {
    if (keyTime !== null) advanceKeys(now);
    const dest = layout === 'flat' ? flat : project();
    const endPose = labelPose(dest, !transition);
    if (transition) {
      const {start, from, startPose, startView, startFlatFraction} = transition;
      const t = Math.max(0, (now - start) / 520);
      if (t < 1) {
        const k = ease(t);
        const blend = (v, end) => v + (end - v) * k;
        const labels = startPose.map((v,i) => blend(v, endPose[i]));
        labels[0] = startPose[0] + shortest(endPose[0] - startPose[0]) * k;
        if (startView) {
          const cropped = layout === 'flat' && startView.zoom > 1;
          const remaining = 1 - (cropped ? ease(t / .58) : k);
          setView(1 + (startView.zoom - 1) * remaining, startView.x * remaining, startView.y * remaining);
        }
        setFlatFraction(blend(startFlatFraction, layout === 'flat' ? 1 : 0));
        draw(from.map((p,i) => p.map((v,j) => blend(v,dest[i][j]))), labels, true);
        frame = requestAnimationFrame(update);
        return;
      }
      if (startView) setView(1,0,0);
      finishTransition();
    }
    draw(dest, endPose);
    onMove?.();
    if (keyTime !== null) frame = requestAnimationFrame(update);
  }
  function moveTo(animate) {
    cancelAnimationFrame(frame);
    subject = [];
    if (!animate || reducedMotion?.matches) {
      setView(1,0,0);
      finishTransition();
      const dest = layout === 'flat' ? flat : project();
      draw(dest, labelPose(dest, false));
      return;
    }
    svg.setAttribute('data-moving', '');
    transition = {start:performance.now(), from:current, startPose:pose,
      startView:view.zoom === 1 ? null : view, startFlatFraction:flatFraction};
    frame = requestAnimationFrame(update);
  }

  function select(next, animate = true, orientation = layouts[next].angles) {
    stopInput();
    svg.removeAttribute('data-pointer-focus');
    layout = next;
    angles = orientation.slice();
    explorer.dataset.layout = next;
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.layout === next));
    if (next === 'flat' && !expanded) showControls(false);
    updateControls();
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
  // Magnify the projection only. At or below 1x the full graph is centered.
  // Above 1x, zoom around the cursor or the midpoint of the two fingers.
  const half = 216;
  let view = {zoom:1, x:0, y:0};
  let subject = [];
  function setView(zoom, x, y) {
    // At 3× allow the center to reach ±180, near the outermost vertices.
    // A strict crop of the 1× square would pin their labels to the edge.
    const radius = half / zoom, limit = Math.max(0, half-radius) * 1.25;
    x = clamp(x, -limit, limit);
    y = clamp(y, -limit, limit);
    // Let strokes grow more slowly than the drawing so nearby edges stay distinct.
    if (zoom !== view.zoom) {
      svg.toggleAttribute('data-zoomed', zoom > 1);
      if (zoom > 1) {
        svg.style.setProperty('--edge-unit', (1 / Math.sqrt(zoom)) + 'px');
        svg.style.setProperty('--rim-unit', zoom ** -.4 + 'px');
      } else {
        svg.style.removeProperty('--edge-unit');
        svg.style.removeProperty('--rim-unit');
      }
    }
    view = {zoom, x, y};
    if (expanded) {
      const percent = Math.round(zoom * 100) + '%';
      if (zoomLabel.textContent !== percent) zoomLabel.textContent = percent;
      less.disabled = zoom <= minimumZoom();
      more.disabled = zoom >= 3;
    }
    svg.setAttribute('viewBox', [x-radius, y-radius, 2*radius, 2*radius].join(' '));
    onMove?.();
  }
  // Follow the same highlighted vertices as they turn. Allow extra room
  // around X and Y for their labels, even if they point out of the group.
  function frameSelection(zoom, fit = false) {
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    for (const index of subject) {
      const [x,y] = current[index], pad = index >= 90 ? 34 : 12;
      left = Math.min(left, x-pad);
      right = Math.max(right, x+pad);
      top = Math.min(top, y-pad);
      bottom = Math.max(bottom, y+pad);
    }
    if (fit) zoom = clamp(2 * half / Math.max(right-left, bottom-top), 1, 3);
    setView(zoom, (left+right)/2, (top+bottom)/2);
  }
  function centerSelection(zoom, fit = false) {
    if (transition) transition.startView = null;
    const selector = {
      sources: '.origin',
      layers: '.site.selected',
      lanes: '.site.traced, .linked',
      targets: fit ? '.goal, .site[data-layer="9"]' : '.goal'
    }[explorer.dataset.mode];
    subject = [];
    if (selector && (fit || zoom > 1)) {
      vertices.forEach((vertex, i) => {
        if (vertex.matches(selector)) subject.push(i);
      });
    }
    if (subject.length) frameSelection(zoom, fit);
    else if (fit) setView(1, 0, 0);
    else setView(zoom, view.x, view.y);
  }
  function highlightChanged() {
    if (interactive() && view.zoom > 1) centerSelection(view.zoom);
  }
  explorer.querySelector('.choices').addEventListener('click', highlightChanged);
  explorer.addEventListener('input', highlightChanged);
  const minimumZoom = () => layout === 'flat' ? 1 : .75;
  function magnify(factor, point, previous = point) {
    if (transition) transition.startView = null;
    const zoom = clamp(view.zoom * factor, minimumZoom(), 3);
    if (!Number.isFinite(point?.clientX) || !Number.isFinite(point?.clientY)) {
      return centerSelection(zoom);
    }
    subject = [];
    const box = svg.getBoundingClientRect();
    // SVG fits the square viewBox to the shorter side, including in portrait.
    const unit = 2*half / frameSize(box);
    const shift = (key, center) =>
      unit * ((previous[key]-center)/view.zoom - (point[key]-center)/zoom);
    setView(zoom, view.x + shift('clientX', box.left + box.width/2),
      view.y + shift('clientY', box.top + box.height/2));
  }
  svg.addEventListener('wheel', e => {
    if (!interactive() || !e.deltaY) return;
    if (layout === 'flat' && !e.ctrlKey && view.zoom === 1) return;
    e.preventDefault();
    const units = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 432 : 1;
    const delta = e.deltaY * units * (e.ctrlKey ? .009 : .002);
    magnify(Math.exp(clamp(-delta, -.6, .6)), e);
  }, {passive:false});

  // Safari on macOS reports a trackpad pinch as a gesture, not a wheel.
  let previousScale = null;
  svg.addEventListener('gesturestart', e => {
    if (!interactive()) return;
    e.preventDefault();
    previousScale = e.scale;
  });
  svg.addEventListener('gesturechange', e => {
    if (!interactive() || !previousScale) return;
    e.preventDefault();
    if (pointers.size < 2) magnify(e.scale / previousScale, e);
    previousScale = e.scale;
  });
  svg.addEventListener('gestureend', () => { previousScale = null; });

  function pinch() {
    const [a,b] = pointers.values();
    return {
      clientX: (a.clientX+b.clientX)/2, clientY: (a.clientY+b.clientY)/2,
      distance: Math.max(1, Math.hypot(a.clientX-b.clientX, a.clientY-b.clientY))
    };
  }
  svg.addEventListener('pointerdown', e => {
    if (!interactive() || e.button !== 0 || pointers.size >= 2) return;
    stopKeys();
    svg.setAttribute('data-pointer-focus', '');
    svg.focus({preventScroll:true});
    svg.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
  });
  svg.addEventListener('pointermove', e => {
    const last = pointers.get(e.pointerId);
    if (!last) return;
    const before = pointers.size === 2 && pinch();
    pointers.set(e.pointerId, e);
    if (before) {
      const after = pinch();
      magnify(after.distance / before.distance, after, before);
      return;
    }
    if (layout === 'flat') {
      magnify(1, e, last);
      return;
    }
    const dx = e.clientX - last.clientX, dy = e.clientY - last.clientY;
    const unit = 4.4 / (frameSize(svg.getBoundingClientRect()) * view.zoom);
    const c = cos(angles[2]), s = sin(angles[2]);
    turn((dx*c + dy*s) * unit, (dx*s - dy*c) * unit);
  });
  function release(e) { pointers.delete(e.pointerId); }
  for (const event of ['pointerup','pointercancel','lostpointercapture']) svg.addEventListener(event, release);

  // A tap adds a small turn. Held keys add travel by elapsed time,
  // independent of the operating system's key repeat delay and rate.
  function stopKeys() {
    held.clear();
    taps.fill(0);
    pending.fill(0);
    keyTime = null;
  }
  function advanceKeys(now) {
    const dt = Math.max(0, Math.min(now - keyTime, 40));
    keyTime = now;
    const ease = reducedMotion?.matches ? 1 : 1 - Math.exp(-dt / 60);
    const motion = [0,0];
    for (const key of held) {
      motion[0] += directions[key][0];
      motion[1] += directions[key][1];
    }
    // Combine simultaneous inputs before normalizing their speed. Opposing
    // keys cancel and a diagonal is no faster than a single direction.
    const speed = .0011 / Math.max(1, Math.hypot(...motion));
    const tap = .066 / Math.max(1, Math.hypot(...taps));
    for (let axis = 0; axis < 2; axis++) {
      pending[axis] += motion[axis] * dt * speed + taps[axis] * tap;
      taps[axis] = 0;
      const step = pending[axis] * ease;
      angles[axis] += step;
      pending[axis] -= step;
    }
    if (!held.size && Math.hypot(...pending) < .0003) stopKeys();
  }
  function pan([x,y]) {
    const step = half / (3 * view.zoom);
    subject = [];
    if (transition) transition.startView = null;
    setView(view.zoom, view.x + x*step, view.y - y*step);
  }
  function moveWithKeys(e) {
    if (!interactive() || e.altKey || e.ctrlKey || e.metaKey) return;
    if (['+', '=', '-'].includes(e.key)) {
      e.preventDefault();
      magnify(e.key === '-' ? 1/1.2 : 1.2);
      return;
    }
    if (e.target?.type === 'range') return;
    const direction = directions[e.key];
    if (!direction && e.key !== 'Home') return;
    if (direction && layout === 'flat') {
      e.preventDefault();
      pan(direction);
      return;
    }
    e.preventDefault();
    if (e.repeat || pointers.size) return;
    if (!direction) return reset();
    held.add(e.key);
    taps[0] += direction[0];
    taps[1] += direction[1];
    startKeys();
  }
  function startKeys() {
    if (keyTime === null) {
      cancelAnimationFrame(frame);
      keyTime = performance.now();
      frame = requestAnimationFrame(update);
    }
  }
  // A tap uses the keyboard's easing and respects reduced motion.
  const toggle = document.getElementById('camera-toggle');
  const controls = document.getElementById('camera-controls');
  function showControls(open) {
    toggle.setAttribute('aria-expanded', String(open));
    controls.hidden = !open;
  }
  toggle.addEventListener('click', () => showControls(controls.hidden));
  const actions = [
    ['ArrowLeft', 'Rotate left', 'M20 12H4 M11 5l-7 7 7 7'],
    ['ArrowRight', 'Rotate right', 'M4 12h16 M13 5l7 7-7 7'],
    ['ArrowUp', 'Rotate up', 'M12 20V4 M5 11l7-7 7 7'],
    ['ArrowDown', 'Rotate down', 'M12 4v16 M5 13l7 7 7-7'],
    ['out', 'Zoom out', 'M4 12h16'],
    ['in', 'Zoom in', 'M4 12h16 M12 4v16'],
    ['fit', 'Fit selection', null, 'Frame the highlighted vertices, or the whole graph in Overview, without changing the angle.']
  ];
  controls.innerHTML = actions.map(([name, label, icon, hint = label]) => {
    const body = icon ? '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><path d="' + icon + '"/></svg>' : label;
    return '<button type="button" data-camera="' + name + '" title="' + hint + '" aria-label="' + label + '">' + body + '</button>';
  }).join('');
  controls.addEventListener('click', e => {
    const action = e.target.closest('button')?.dataset.camera;
    if (action === 'fit') centerSelection(1, true);
    else if (action === 'in' || action === 'out') magnify(action === 'in' ? 1.2 : 1/1.2);
    else if (layout === 'flat' && directions[action]) pan(directions[action]);
    else if (directions[action]) {
      const [x,y] = directions[action];
      pending[0] += .18*x;
      pending[1] += .18*y;
      startKeys();
    }
  });
  toggle.hidden = false;

  // Use the same SVG and controls in both sizes, including in offline copies.
  const panel = explorer.closest('#graph-dialog');
  const bar = document.createElement('div');
  bar.className = 'graph-toolbar';
  bar.innerHTML = `
    <button type="button" class="expand-graph" aria-expanded="false" aria-label="Expand graph">
      <svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path class="expand" d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/><path class="contract" d="M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6"/></svg>
      <span>Expand</span>
    </button>
    <div class="graph-zoom" role="group" aria-label="Graph zoom">
      <button type="button" aria-label="Zoom out"><svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h14"/></svg></button>
      <span>100%</span>
      <button type="button" aria-label="Zoom in"><svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h14M12 5v14"/></svg></button>
    </div>`;
  svg.before(bar);
  const [expand, less, more] = bar.querySelectorAll('button');
  const zoomLabel = bar.querySelector('.graph-zoom span');
  const hint = explorer.querySelector('#rotate-hint');
  const originalHint = Array.from(hint.children, el => el.textContent);
  less.addEventListener('click', () => magnify(1/1.25));
  more.addEventListener('click', () => magnify(1.25));

  function updateControls() {
    const flat = layout === 'flat';
    svg.toggleAttribute('data-3d', !flat);
    svg.setAttribute('aria-label', flat ? flatLabel : 'Graph J9. ' + layouts[layout].text +
      ' The nine open circles are sources in layer 0. X and Y are adjacent target vertices in layer 10.');
    if (interactive()) {
      svg.setAttribute('tabindex','0');
      svg.setAttribute('aria-describedby','rotate-hint');
    } else {
      svg.removeAttribute('tabindex');
      svg.removeAttribute('aria-describedby');
    }
    const hints = expanded
      ? [flat ? 'Pinch to zoom.' : 'Drag to rotate.', flat ? 'Drag to pan.' : 'Two fingers to pan or zoom.']
      : originalHint;
    Array.from(hint.children).forEach((el,i) => el.textContent = hints[i]);
    controls.setAttribute('aria-label', flat ? '2D view controls' : '3D view controls');
    for (const [action, label] of actions) {
      if (!directions[action]) continue;
      const button = controls.querySelector('[data-camera="' + action + '"]');
      button.title = flat ? label.replace('Rotate', 'Pan') : label;
      button.setAttribute('aria-label', button.title);
    }
  }

  let previousScroll;
  function setExpanded(open, automatic = false) {
    if (expanded === open) return;
    stopInput();
    if (open) previousScroll = [window.scrollY, panel.scrollTop];
    expanded = open;
    panel.toggleAttribute('data-expanded', open);
    panel.toggleAttribute('data-phone-view', automatic);
    expand.setAttribute('aria-expanded', String(open));
    expand.setAttribute('aria-label', open ? 'Collapse graph' : 'Expand graph');
    expand.querySelector('span').textContent = open ? 'Collapse' : 'Expand';
    updateControls();
    // In the regular 2D view, swiping should scroll the page again.
    if (!open && layout === 'flat') {
      showControls(false);
      if (transition) transition.startView = null;
      subject = [];
      setView(1, 0, 0);
    } else setView(view.zoom, view.x, view.y);
    panel.scrollTop = open ? 0 : previousScroll[1];
    if (!open && !panel.matches('dialog')) window.scrollTo({top:previousScroll[0], behavior:'instant'});
    if (!automatic && (open || !panel.matches('dialog') || panel.open)) expand.focus({preventScroll:true});
  }
  expand.addEventListener('click', () => setExpanded(!expanded));
  // A tap on a button can leave focus on the document in mobile Safari.
  document.addEventListener('keydown', e => {
    if (expanded && !panel.hasAttribute('data-phone-view') && e.key === 'Escape') {
      e.preventDefault();
      setExpanded(false);
    }
  });
  panel.addEventListener('cancel', e => {
    if (!expanded || panel.hasAttribute('data-phone-view')) return;
    e.preventDefault();
    setExpanded(false);
  });
  panel.addEventListener('close', () => setExpanded(false));
  // Keep the shortcuts available after choosing a highlight or resetting.
  // Sliders retain their native arrow and Home key behavior.
  for (const control of [bar, svg, switcher, explorer.querySelector('.choices'), explorer.querySelector('.rotation-tools'),
                         document.getElementById('layer'), document.getElementById('track')]) {
    control.addEventListener('keydown', moveWithKeys);
    control.addEventListener('keyup', e => held.delete(e.key));
    control.addEventListener('focusout', stopKeys);
  }
  svg.addEventListener('blur', () => svg.removeAttribute('data-pointer-focus'));
  function stopInput() {
    pointers.clear();
    previousScale = null;
    stopKeys();
  }
  window.addEventListener('blur', stopInput);
  panel.addEventListener('close', stopInput);
  switcher.hidden = false;
  // Offline files keep the full frame. Shared links can also specify a crop.
  if (saved && saved.layout !== 'flat') select(saved.layout, false, saved.angles);
  const camera = () => ({layout, angles:angles.slice()});
  // Choose once on entry so rotating a phone never drops the current view.
  const phone = matchMedia('(max-width:760px), (pointer:coarse) and (max-width:1024px) and (max-height:520px)');
  camera.restore = ({layout, yaw, pitch, zoom, x, y}) => {
    if (phone.matches) setExpanded(true, true);
    const defaults = layouts[layout].angles;
    select(layout, false, [yaw ?? defaults[0], pitch ?? defaults[1], defaults[2]]);
    if (layout !== 'flat' && zoom) setView(zoom, x, y);
  };
  camera.position = () => {
    const [yaw,pitch] = angles;
    const defaults = layouts[layout].angles;
    // While switching views, share the destination, never an intermediate frame.
    const crop = transition?.startView ? {zoom:1, x:0, y:0} : view;
    return {yaw:yaw === defaults[0] ? null : yaw, pitch:pitch === defaults[1] ? null : pitch, ...crop};
  };
  return camera;
}
