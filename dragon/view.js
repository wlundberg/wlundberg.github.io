import * as T from './three.module.min.js';
import { axis, heading, height, level, width, deck, seed, smooth, tau, clamp } from './pass.js';
import { mount } from './models.js';
import { voidAt, ridge } from './pass.js';
import { objects, shadow } from './objects.js';
import { sky } from './skyline.js';
import { createWorld } from './world.js';
const { sin, cos, min, max, abs } = Math;
export class View {
  constructor(canvas) {
    const scene = (this.scene = new T.Scene());
    const renderer = (this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
    }));
    const camera = (this.camera = new T.PerspectiveCamera(54, 1, 0.095, 210));
    this.sky = sky(scene, renderer);
    this.world = createWorld(scene);
    this.objects = objects(scene);
    this.rider = mount();
    this.contact = shadow(1.75, 3.15);
    scene.add(this.rider.root, this.contact);
    this.dust = Array.from({ length: 10 }, () => {
      const p = shadow(0.6, 0.6);
      p.material.color.set('#e5c494');
      scene.add(p);
      return p;
    });
    this.rings = [];
    const glint = new T.MeshBasicMaterial({ color: '#fff4aa' });
    const flecks = new T.InstancedMesh(new T.OctahedronGeometry(1), glint, 48);
    flecks.frustumCulled = false;
    flecks.count = 0;
    scene.add(flecks);
    this.flecks = flecks;
    this.previousCoins = 0;
    const rng = seed(726),
      motes = new T.InstancedMesh(
        new T.OctahedronGeometry(1),
        new T.MeshBasicMaterial({ color: '#ffca69' }),
        184,
      );
    motes.frustumCulled = false;
    scene.add(motes);
    this.motes = motes;
    this.particles = Array.from({ length: 184 }, (_, i) => ({
      x: rng() * 28 - 14,
      y: rng() * 9,
      z: rng() * 42,
      a: tau * rng(),
    }));
    // Thin maple leaves tumble along a moving section of the pass.
    const leaf = new T.Shape();
    const outline = [
      [0, -0.8],
      [0.08, -0.28],
      [0.62, -0.36],
      [0.48, -0.17],
      [0.97, 0.2],
      [0.59, 0.23],
      [0.62, 0.61],
      [0.22, 0.34],
      [0, 1.08],
      [-0.22, 0.34],
      [-0.62, 0.61],
      [-0.59, 0.23],
      [-0.97, 0.2],
      [-0.48, -0.17],
      [-0.62, -0.36],
      [-0.08, -0.28],
    ];
    for (const [u, v] of outline) leaf.lineTo(u, v);
    this.leaves = new T.InstancedMesh(
      new T.ShapeGeometry(leaf),
      new T.MeshLambertMaterial({ side: T.DoubleSide, emissive: '#5c1402' }),
      66,
    );
    this.leaves.frustumCulled = false;
    for (let i = 0; i < 66; i++)
      this.leaves.setColorAt(i, new T.Color(['#ff8b16', '#eb4611', '#efb324', '#bd1e08'][i % 4]));
    scene.add(this.leaves);
    this.transform = new T.Object3D();
    this.dir = new T.Vector3();
    this.camPos = new T.Vector3();
    this.aim = new T.Vector3();
  }
  resize(w, h, dpr = 1) {
    this.w = w;
    this.h = h;
    const pixels = min(1.16, max(360 / h, 500 / Math.max(w, h)), 500 / h);
    this.renderer.setSize(Math.round(w * pixels), Math.round(h * pixels), false);
    this.camera.aspect = w / h;
  }
  paint(ride, t, mode, dark, reduced = false, zoom = 0) {
    const { w, h, camera, renderer, rider } = this;
    const title = mode === 'title',
      s = title ? 18 : ride.s,
      x = ride.x;
    const ground = level(s, x);
    const position = rider.root.position;
    position.set(axis(s) + x, ground + ride.y + 0.025, -s);
    const lean = ride.lean;
    const air = smooth(ride.y / 0.68);
    const slope = Math.atan((level(s + 1, x) - level(s - 1, x)) * 0.5);
    const bank = Math.atan(level(s, x + 0.5) - level(s, x - 0.5));
    rider.root.rotation.set(
      title ? 0 : slope * (1 - 0.59 * air) + air * ride.vy * 0.022,
      title ? 0.29 : -heading(s) - lean * 0.45,
      title ? 0 : bank * 0.41 * (1 - air) - lean * 0.055,
      'YXZ',
    );
    rider.update({
      time: t,
      phase: ride.phase,
      air,
      flight: ride.flight,
      lean,
      idle: title || ride.finished,
      landing: ride.squash / 0.16,
      speed: title ? 0 : ride.speed,
    });
    this.contact.visible = !voidAt(s);
    this.contact.material.opacity = 0.79 - air * 0.38;
    this.contact.position.set(position.x, ground + 0.061, -s);
    this.contact.rotation.set(-Math.PI * 0.5 + slope, -heading(s), bank, 'ZYX');
    this.dust.forEach((p, i) => {
      const f = (t * 2.7 + 0.1 * i) % 1;
      p.visible = mode === 'play' && !reduced && !ride.respawn && ride.y < 0.3;
      if (!p.visible) return;
      const side = i % 2 ? 1 : -1,
        z = s - 0.75 - f * ride.speed * 0.31;
      p.position.set(
        axis(z) + x - ride.vx * f * 0.26 + side * (0.14 + 0.72 * f),
        level(z, x) + 0.09 + f * 0.42,
        -z,
      );
      p.scale.setScalar((0.19 + f * 1.1) * (ride.dash ? 1.38 : 1));
      p.rotation.set(0, 0, i);
      p.material.opacity = 0.29 * (1 - f);
    });
    this.world(s);
    this.objects(title ? { items: [] } : ride, t);
    this.sky.set(dark);
    const portrait = clamp((1.24 - w / h) * 1.5, 0, 1);
    camera.clearViewOffset();
    if (title) {
      const orbit = 2.49 + (reduced ? 0 : 0.062 * sin(t * 0.31));
      const d = 6.59 + portrait * 2.8;
      camera.position.set(
        position.x - d * sin(orbit),
        ground + 2.18 + portrait * 0.38,
        -s - d * cos(orbit),
      );
      camera.lookAt(position.x, ground + 1.31, -s);
      camera.fov = 39 + portrait * 7;
      camera.setViewOffset(w, h, 0, -h * (0.136 - portrait * 0.045), w, h);
    } else {
      // Frame the road, allowing the cat to cross the frame. Limit yaw to protect peripheral vision.
      const dist = (9.54 + portrait * 0.18) * (1 - zoom * 0.1);
      const yaw = Math.atan((axis(s + 3) - axis(s - 9)) / 12);
      const pitch = Math.atan((height(s + 7) - height(s - 6)) / 13);
      const back = s - dist * cos(yaw),
        edge = width(back) - 0.62;
      const follow = 0.34 + portrait * 0.5;
      const safe = axis(back) + clamp(axis(s) - dist * sin(yaw) - axis(back) + x * follow, -edge, edge);
      const rise = dist * (0.537 + portrait * 0.061 - pitch * 0.65) + max(0, ride.y) * 0.118;
      let eye = height(s) + rise + ridge(s, x) * 0.72;
      for (let j = 0; j < 7; j++) {
        const f = j / 8,
          z = back + (s - back) * f,
          u = safe + (position.x - safe) * f - axis(z);
        const clearance = level(z, u) + (abs(u) > width(z) ? 1.54 : 0.77);
        eye = max(eye, (clearance - f * (ground + 1.2)) / (1 - f));
      }
      camera.position.set(safe, eye, -back);
      camera.fov = 47.5 + portrait * 9 + (reduced ? 0 : clamp((ride.speed - 10) * 0.67, -0.9, 4));
      const dip =
        Math.atan((eye - height(s) - ridge(s, x) * 0.72 - max(0, ride.y) * 0.118) / dist) -
        Math.atan((0.554 - portrait * 0.093) * Math.tan((camera.fov * Math.PI) / 360));
      const pivot = Math.atan2(axis(s) + x * (follow - 0.05) - safe, dist * cos(yaw));
      camera.rotation.set(-dip, -pivot, 0, 'YXZ');
    }
    camera.updateProjectionMatrix();
    this.sky.move(camera, position, t, reduced);
    const o = this.transform;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const ds = ((p.z - (ride.distance % 42) + 42) % 42) - 7;
      o.position.set(
        axis(s + ds) + p.x + sin(t * 0.42 + p.a),
        height(s + ds) + p.y + 0.78 * cos(t * 0.72 + p.a),
        -s - ds,
      );
      o.rotation.set(t * 1.3 + p.a, p.a + t * 1.6, t * 0.84 + p.a);
      const a = (0.014 + 0.014 * (1 + sin(t * 2 + p.a))) * smooth((ds + 7) / 3) * smooth((35 - ds) / 6);
      o.scale.set(a * 0.92, a * 0.44, a * 0.27);
      o.updateMatrix();
      this.motes.setMatrixAt(i, o.matrix);
    }
    this.motes.instanceMatrix.needsUpdate = true;
    this.leaves.visible = !reduced;
    if (!reduced) {
      for (let i = 0; i < 66; i++) {
        const p = this.particles[i],
          h = (p.y + 10 - ((t * 0.77) % 10)) % 10,
          ds = ((p.z - (ride.distance % 42) + 42) % 42) - 10;
        const swirl = p.a + t * 1.52;
        const u = p.x * 0.75 + sin(swirl * 0.78) * 1.24;
        o.position.set(
          axis(s + ds) + u,
          height(s + ds) + h + 0.32 * cos(swirl),
          -s - ds + sin(p.a + t * 0.7),
        );
        const size =
          (0.052 + 0.032 * sin(p.a)) *
          smooth(h * 2.7) *
          smooth(10 - h) *
          smooth((ds + 10) / 2) *
          smooth((32 - ds) / 8);
        o.scale.setScalar(size);
        o.rotation.set(swirl, 1.4 * sin(swirl * 0.75), swirl * 0.7);
        o.updateMatrix();
        this.leaves.setMatrixAt(i, o.matrix);
      }
      this.leaves.instanceMatrix.needsUpdate = true;
    }
    if (ride.coins > this.previousCoins && !reduced)
      this.rings.push({ start: t, x: position.x, y: position.y + 1, z: -s });
    if (ride.coins < this.previousCoins || title) this.rings = [];
    this.previousCoins = ride.coins;
    this.rings = this.rings.filter((f) => t - f.start < 0.42 && t >= f.start).slice(-4);
    let index = 0;
    for (const p of this.rings) {
      const f = (t - p.start) / 0.42;
      for (let j = 0; j < 12; j++) {
        const a = (j * tau) / 12 + f * 0.42,
          r = 0.35 + f * 1.35;
        o.position.set(p.x + r * cos(a), p.y + r * sin(a) + 0.9 * f, p.z - 3.1 * f + sin(a * 4));
        o.rotation.set(0, 0, a);
        const k = 0.08 * (1 - f);
        o.scale.set(k * 2, k * 0.57, k * 0.51);
        o.updateMatrix();
        this.flecks.setMatrixAt(index++, o.matrix);
      }
    }
    this.flecks.count = index;
    if (index) this.flecks.instanceMatrix.needsUpdate = true;
    renderer.render(this.scene, camera);
  }
}
