import * as T from './three.module.min.js';

const { sin, cos, hypot, PI, min, max, atan2, acos } = Math;
const tau = 2 * PI;
const mix = (from, to, t) => from + (to - from) * t;
const ease = (t, a, b) => {
  const x = min(1, max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

// Blender's armature has co-oriented controls and a Y-up bind pose.
// Keeping the paw targets in trunk space makes the planted part of a stride
// independent of frame rate. A cycle covers about 4.8 metres.
export function makeCat(gltfScene) {
  const root = gltfScene,
    bones = {},
    bind = {},
    levels = [];
  root.traverse((node) => {
    if (node.isBone) {
      bones[node.name] = node;
      bind[node.name] = node.position.clone();
    }
    if (node.isMesh) {
      node.frustumCulled = false;
      node.castShadow = true;
      node.receiveShadow = true;
      if (node.material.name === 'Coat' && node.material.map) {
        node.material.map.anisotropy = 4;
      }
    }
  });
  const seat = new T.Group();
  seat.name = 'RidingSocket';
  bones.Saddle.add(seat);

  // The left and right paws do not strike simultaneously. The hind pair
  // gathers, pushes off, and extends back as the fore pair reaches.
  const length = (a, b) => a.distanceTo(b);
  const arc = (a, b) => atan2(b.z - a.z, a.y - b.y);
  for (const [key, beat, leading] of [
    ['FL', 0.02, 0],
    ['FR', 0.108, 1],
    ['BL', 0.433, 0],
    ['BR', 0.542, 1],
  ]) {
    const joints = [0, 1, 2, 3].map((i) => bones[key + i]);
    const pts = joints.map((j) => bind[j.name]);
    levels.push({
      fore: key[0] === 'F',
      joints,
      pts,
      beat,
      leading,
      lengths: [length(pts[0], pts[1]), length(pts[1], pts[2]), length(pts[2], pts[3])],
      arcs: [arc(pts[0], pts[1]), arc(pts[1], pts[2]), arc(pts[2], pts[3])],
    });
  }
  function foot(leg, phase, air, flight, running, landing, speed, lift, bend, lean) {
    const { fore, joints, pts, beat, leading, lengths, arcs } = leg;
    const [rise, thigh, hock, paw] = joints;
    const [hip, , , heel] = pts;
    const stride = (phase / tau + 1 - beat) % 1;
    const plant = fore ? 0.2 : 0.215;
    const swing = max(0, (stride - plant) / (1 - plant));
    const wave = sin(swing * PI);
    const reach = plant * 2.4;
    // At lift-off and recontact the paw still moves backwards relative to
    // the cat. The return curve draws a hooked path through the air.
    let z =
      stride < plant ? (stride - plant * 0.5) * 4.8 : reach * cos(PI * swing) + 0.365 * sin(tau * swing);
    let y = (fore ? 0.284 : 0.24) * wave * wave * (1 + (fore ? 0.26 : -0.18) * cos(PI * swing));
    let carpal = arcs[2] + (fore ? -0.95 : 0.65) * wave * wave;
    let curl = -(fore ? 0.93 : 0.72) * sin(tau * swing) * wave;
    const trail = leading ? 0.031 : -0.031;
    const launch = ease(flight, 0.01, 0.46);
    const down = ease(flight, 0.48, 0.96);
    const leapZ = fore ? -0.5 + 0.75 * launch - 0.64 * down : 0.64 - 0.25 * launch - 0.55 * down;
    const leapY = fore ? 0.14 + 0.26 * launch - 0.31 * down : 0.075 + 0.175 * launch - 0.049 * down;
    z = mix(z - trail, leapZ + trail * 2.1, air) * running;
    y = mix(y, leapY + trail, air) * running;
    carpal = mix(arcs[2], mix(carpal, fore ? -1.24 + 0.84 * down : 0.44 - 0.88 * launch, air), running);
    curl = mix(curl, fore ? -0.45 - 0.55 * launch + 0.94 * down : -0.78 + 0.64 * down, air) * running;
    // Scapulae glide over the ribs while paws land. Load transfers to the
    // opposite diagonal before the body reaches the suspension phase.
    const slide = z * (fore ? 0.235 : 0.185);
    const press = sin(PI * min(1, stride / plant)) * (1 - air) * running;
    const side = hip.x < 0 ? -1 : 1;
    const lateral = side * (fore ? -0.076 : 0.102) * ease(z * (fore ? 1 : -1), 0.01, 0.5);
    const startY = hip.y + lift + (fore ? -0.58 : 0.57) * bend - 0.026 * press + 0.008 * side * lean;
    const startZ = hip.z + slide;
    rise.position.set(hip.x, startY, startZ);
    const py = heel.y + y;
    const pz = heel.z + z;
    const endY = py + cos(carpal) * lengths[2];
    const endZ = pz - sin(carpal) * lengths[2];
    const a = lengths[0],
      b = lengths[1];
    const distance = max(0.025, hypot(startY - endY, endZ - startZ));
    const r = min(distance, a + b - 0.00005);
    const alpha =
      atan2(endZ - startZ, startY - endY) +
      (fore ? 1 : -1) * acos(min(1, max(-1, (r * r + a * a - b * b) / (2 * r * a))));
    const midY = startY - a * cos(alpha),
      midZ = startZ + a * sin(alpha);
    const beta = atan2(endZ - midZ, midY - endY);
    thigh.position.set(hip.x + 0.36 * lateral, midY, midZ);
    hock.position.set(hip.x + lateral, endY, endZ);
    paw.position.set(heel.x + lateral, py, pz);
    rise.rotation.x = arcs[0] - alpha;
    thigh.rotation.x = arcs[1] - beta;
    hock.rotation.x = arcs[2] - carpal;
    paw.rotation.x = curl;
  }
  function update({
    time = 0,
    phase = 0,
    air = 0,
    flight = 0,
    lean = 0,
    idle = false,
    landing = 0,
    speed = 10,
  }) {
    phase = ((phase % tau) + tau) % tau;
    const run = idle ? 0 : 1,
      ground = run * (1 - air);
    const pulse = 0.5 + 0.5 * cos(phase * 2 - 2);
    const chest = sin(time * 2.62);
    const lift = ground * (0.033 - 0.103 * pulse) + 0.011 * chest * (1 - run) - landing * 0.112;
    const bend = -0.099 * cos(phase - 0.9) * ground + 0.013 * chest * (1 - run);
    const side = ground * 0.013 * sin(phase) + lean * 0.012;
    function move(name, x, y, z, rx, ry, rz) {
      const o = bones[name];
      o.position.copy(bind[name]);
      o.position.x += x;
      o.position.y += y;
      o.position.z += z;
      o.rotation.set(rx, ry, rz, 'YXZ');
    }
    move('Saddle', side, lift * 0.8, 0, -bend * 0.66, 0, -lean * 0.076 - ground * 0.021 * cos(phase));
    move('Rib', side, lift - 0.54 * bend, 0.015 * ground * cos(phase), -bend * 0.66, 0, -lean * 0.05);
    move('Rump', -side, lift + 0.56 * bend, 0.044 * ground * cos(phase), -bend * 0.55, 0, lean * 0.022);
    move(
      'Withers',
      side,
      lift - 0.625 * bend,
      0.022 * ground * cos(phase),
      -0.55 * bend,
      -lean * 0.07,
      -lean * 0.046,
    );
    move(
      'Skull',
      side + lean * 0.042,
      lift * 0.75 - 0.47 * bend - 0.037 * run,
      0.014 * ground * cos(phase),
      -0.037 * run +
        0.03 * ground * sin(phase - 0.3) +
        0.034 * (1 - run) * sin(time * 1.6) +
        0.102 * air * (flight - 0.5),
      -0.225 * lean - 0.12 * (1 - run) * sin(time * 0.61),
      -0.032 * lean,
    );
    const head = bones.Skull;
    const blink = Math.pow(0.5 + 0.5 * sin(time * 1.87), 640);
    for (const dir of [-1, 1]) {
      const suffix = dir > 0 ? 'R' : 'L';
      for (const type of ['Eye', 'Ear']) {
        const bone = bones[type + suffix];
        bone.position
          .copy(bind[bone.name])
          .sub(bind.Skull)
          .applyQuaternion(head.quaternion)
          .add(head.position);
        bone.quaternion.copy(head.quaternion);
        if (type === 'Eye') bone.scale.y = 1 - 0.94 * blink;
        else {
          const flick = Math.pow(0.5 + 0.5 * sin(time * 2.71 + 0.39 * dir), 27);
          bone.rotateX(0.122 * ground * cos(phase * 2 - 0.42) + 0.026 * chest + 0.37 * air + 0.095 * run);
          bone.rotateZ(-dir * (0.27 * flick + 0.13 * run));
        }
      }
    }
    for (const leg of levels) foot(leg, phase, air, flight, run, landing, speed, lift, bend, lean);
    const rump = bones.Rump;
    const base = bind.Tail0;
    const lead = bones.Tail0;
    lead.position.copy(base).sub(bind.Rump).applyQuaternion(rump.quaternion).add(rump.position);
    for (let i = 0; i < 13; i++) {
      const u = i / 12,
        key = 'Tail' + i;
      const yaw =
        (0.28 * run - 0.085) * cos(time * 2.18 - 3 * u) +
        0.62 * (1 - run) * sin(time * 1.73 - 3 * u) +
        0.143 * ground * sin(phase - 3 * u) -
        lean * 0.72;
      const pitch =
        -0.39 * run +
        0.173 * ground * cos(phase - 2.95 * u) +
        0.16 * sin(time * 2.1 - 3 * u) -
        0.28 * air * cos(PI * flight - 1.6 * u) -
        0.22 * landing;
      const b = bones[key];
      b.rotation.set(pitch, yaw, 0, 'YXZ');
      if (i < 12) {
        const next = 'Tail' + (i + 1);
        bones[next].position.copy(bind[next]).sub(bind[key]).applyQuaternion(b.quaternion).add(b.position);
      }
    }
  }
  update({ idle: true });
  return { root, seat, update };
}
