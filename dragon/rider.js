import * as T from './three.module.min.js';

const { sin, cos, min, max, sqrt, PI } = Math;
const V = (x, y, z) => new T.Vector3(x, y, z);

function streamer(node, silk) {
  const shape = [];
  node.traverse((m) => {
    if (!m.isMesh) return;
    const attr = m.geometry.getAttribute('position');
    attr.setUsage(T.DynamicDrawUsage);
    const rest = attr.array.slice(),
      w = [];
    for (let i = 0; i < attr.count; i++) {
      const t = Math.min(1, Math.max(0, rest[3 * i + 2] / (silk ? 1.14 : 0.34)));
      w.push(t);
    }
    shape.push({ attr, rest, w });
    m.frustumCulled = false;
  });
  return function wave(t, phase, speed, lean, air, flight, rest, pitch = 0) {
    for (const src of shape) {
      const { attr, rest: p, w } = src;
      for (let j = 0; j < attr.count; j++) {
        const u = w[j],
          i = 3 * j,
          x = p[i],
          y = p[i + 1],
          z = p[i + 2];
        const swing = sin(phase - 5 * u) * speed;
        if (silk) {
          const bias = speed * (0.102 * sin(t * 4.4 - 5.8 * u) + 0.061 * swing);
          const drop = rest * 0.46 - bias + 0.084 * air * cos(PI * flight) - pitch;
          const a = drop * u;
          const c = cos(a),
            s = sin(a);
          attr.setXYZ(
            j,
            x + u * (0.063 * sin(t * 4.8 - 4 * u) - 0.145 * lean + speed * 0.036 * sin(phase - 3 * u)),
            y * c - z * s + u * 0.035 * sin(t * 7.7 - 6 * u),
            z * c + y * s + u * 0.024 * sin(phase - 4 * u),
          );
        } else {
          const a = u * (speed * 0.3 + 0.114 * swing + air * 0.285 - 0.035 * cos(t * 3 - 3 * u));
          const c = cos(a),
            s = sin(a);
          attr.setXYZ(
            j,
            x + u * (0.021 * sin(t * 3.1 - 3 * u) + 0.027 * swing - 0.074 * lean),
            c * y + s * z,
            c * z - s * y,
          );
        }
      }
      attr.needsUpdate = true;
    }
  };
}

// A closed two-link IK chain lets both palms stay on the pommel as the shoulders roll.
function grip(find, side, sign) {
  const arm = find('Shoulder' + side),
    cuff = find('Cuff' + side);
  const pivot = arm.position.clone().sub(find('Bodice').position);
  const hand = find('Hand' + side).position.clone();
  const upper = cuff.position.clone().sub(arm.position);
  const lower = hand.clone().sub(cuff.position);
  const l1 = upper.length(),
    l2 = lower.length();
  upper.normalize();
  lower.normalize();
  const n = V(),
    h = V(),
    bend = V(),
    b = V(),
    f = V();
  return function follow(spine) {
    arm.position.copy(pivot).applyQuaternion(spine.quaternion).add(spine.position);
    n.subVectors(hand, arm.position);
    const L = max(0.01, n.length());
    n.multiplyScalar(1 / L);
    const s = (L * L + l1 * l1 - l2 * l2) / (2 * L);
    h.set(sign * 0.52, -1, 0.49);
    bend.copy(h).addScaledVector(n, -h.dot(n)).normalize();
    cuff.position
      .copy(arm.position)
      .addScaledVector(n, s)
      .addScaledVector(bend, sqrt(max(0, l1 * l1 - s * s)));
    b.subVectors(cuff.position, arm.position);
    f.subVectors(hand, cuff.position);
    arm.scale.setScalar(max(1, b.length() / l1));
    cuff.scale.setScalar(max(1, f.length() / l2));
    arm.quaternion.setFromUnitVectors(upper, b.normalize());
    cuff.quaternion.setFromUnitVectors(lower, f.normalize());
  };
}

export function makeCourier(root) {
  const find = (name) => root.getObjectByName(name);
  const body = find('Bodice'),
    head = find('Portrait'),
    y = body.position.y,
    z = body.position.z;
  const left = find('BootPort'),
    right = find('BootStarboard');
  const hair = streamer(find('Mane'), false),
    sash = streamer(find('Sash'), true);
  const L = grip(find, 'Port', -1),
    R = grip(find, 'Starboard', 1);
  function update({
    time: t = 0,
    phase = 0,
    air = 0,
    flight = 0,
    lean = 0,
    idle = false,
    landing = 0,
    speed = 0,
  }) {
    const rest = idle ? 1 : 0;
    const gait = (1 - rest) * (1 - air) * min(1, speed / 6);
    const contact = sin(phase - 0.69) * gait;
    const absorb = 0.024 * cos(2 * phase - 2.44) * gait;
    const tuck = air * (0.51 + 0.49 * sin(flight * PI));
    const breathe = sin(2.6 * t + 0.38);
    const roll = lean * 0.29;
    const pitch =
      -0.143 * (1 - rest) -
      0.302 * tuck -
      0.153 * landing +
      0.026 * contact -
      0.076 * gait * cos(phase - 1.11);
    body.rotation.set(pitch + 0.013 * breathe, -lean * 0.18 - 0.024 * gait * sin(phase), -roll, 'ZXY');
    body.position.set(
      0.033 * lean,
      y + 0.012 * contact + absorb + 0.013 * gait + 0.003 * breathe + 0.032 * tuck - 0.023 * landing,
      z - 0.012 * gait * cos(phase) - 0.012 * tuck,
    );
    head.rotation.set(
      -pitch * 0.7 + 0.016 * sin(t * 2.6) + 0.035 * gait * sin(phase - 1.6),
      -0.23 * lean + rest * (0.25 * sin(t * 0.71) - 0.087),
      0.45 * roll + 0.016 * sin(phase - 0.25) * gait,
      'YXZ',
    );
    left.rotation.x = 0.066 * contact + 0.17 * tuck - 0.07 * lean;
    right.rotation.x = 0.066 * contact + 0.17 * tuck + 0.07 * lean;
    L(body);
    R(body);
    const wind = (1 - rest) * min(1, 0.48 + speed * 0.05);
    sash(t, phase, wind, lean, air, flight, rest, pitch);
    hair(t, phase, wind, lean, air, flight, rest);
  }
  return { root, update };
}
