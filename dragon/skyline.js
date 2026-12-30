import * as T from './three.module.min.js';
import { tau, seed } from './pass.js';
import { mesh } from './stone.js';
const { sin, cos, pow, max, abs } = Math;
export function sky(scene, renderer) {
  const hemi = new T.HemisphereLight('#fff9ec', '#b59c9c', 1.68);
  const key = new T.DirectionalLight('#fff3c9', 2.02);
  const fill = new T.DirectionalLight('#ffe3b5', 0.7);
  fill.position.set(6, 5, 4);
  scene.add(hemi, key, key.target, fill);
  key.castShadow = true;
  const map = matchMedia('(pointer:coarse)').matches ? 1024 : 2048;
  key.shadow.mapSize.set(map, map);
  key.shadow.bias = -0.00042;
  key.shadow.normalBias = 0.036;
  Object.assign(key.shadow.camera, { left: -24, right: 24, top: 25, bottom: -25, near: 1, far: 108 });
  key.shadow.camera.updateProjectionMatrix();
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const root = new T.Group();
  scene.add(root);
  const fog = (scene.fog = new T.FogExp2('#ffecd0', 0.016));
  const rng = seed(171717);
  const field = document.createElement('canvas');
  field.width = 1024;
  field.height = 512;
  const g = field.getContext('2d');
  for (let i = 0; i < 42; i++) {
    const x = rng() * 1024,
      y = 40 + rng() * 406,
      w = 80 + rng() * 170;
    for (let n = 0; n < 40; n++) {
      const a = (rng() - 0.5) * 1.6;
      const h = (0.3 + rng()) * (1 - Math.abs(a)) * 0.19 * w;
      g.fillStyle = 'rgba(255,255,255,' + (0.044 + rng() * 0.13) + ')';
      for (let j = -1; j < 2; j++) {
        g.beginPath();
        g.ellipse(x + a * w + j * 1024, y - h * 0.33, w * (rng() * 0.23 + 0.04), h * 0.66, 0, 0, tau);
        g.fill();
      }
    }
  }
  const mist = new T.CanvasTexture(field);
  mist.wrapS = T.RepeatWrapping;
  const sphere = new T.Mesh(
    new T.SphereGeometry(195, 48, 32),
    new T.ShaderMaterial({
      uniforms: { night: { value: 0 }, wind: { value: 0 }, mist: { value: mist } },
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 dir;void main(){ dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 dir;uniform float night;uniform float wind;uniform sampler2D mist;
  void main(){
   vec3 d=normalize(dir);float y=clamp(d.y,0.,1.);vec3 light=normalize(vec3(.4,.26,-1.));
   float r=length(d-light);
   vec3 horizon=mix(vec3(1.,.844,.572),vec3(.385,.27,.54),night);
   vec3 blue=mix(vec3(.125,.54,.91),vec3(.017,.044,.18),night);
   vec3 high=mix(vec3(.025,.182,.44),vec3(.001,.003,.026),night);
   vec3 col=mix(horizon,blue,smoothstep(-.012,.38,y));col=mix(col,high,smoothstep(.22,.96,y));
   float cloud=texture2D(mist,vec2(atan(d.x,-d.z)*.637+wind,y*1.04+.12)).a;
   col=mix(col,mix(vec3(1.,.955,.86),vec3(.46,.51,.89),night),cloud*smoothstep(.0,.13,y)*(.77-.46*night));
   col+=mix(vec3(1.,.63,.19),vec3(.16,.29,.69),night)*(.57*exp(-r*4.)+.64*exp(-r*19.));
   col=mix(col,vec3(1.,1.,.93),1.-smoothstep(.043,.046,r));
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
  }`,
    }),
  );
  sphere.renderOrder = -2;
  sphere.frustumCulled = false;
  root.add(sphere);
  const stars = [];
  for (let i = 0; i < 1700; i++) {
    const u = rng() * tau,
      a = rng();
    stars.push(179 * sin(u) * cos(a), 179 * sin(a), 179 * cos(u) * cos(a));
  }
  const sparks = new T.Points(
    new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(stars, 3)),
    new T.PointsMaterial({
      color: '#fff8eb',
      size: 0.31,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      fog: false,
    }),
  );
  root.add(sparks);
  const ridges = [];
  for (let j = 0; j < 4; j++) {
    const pos = [],
      rgb = [],
      idx = [],
      segments = 620,
      radius = 142 - j * 19,
      offset = rng() * 100;
    for (let i = 0; i <= segments; i++) {
      const t = (i * tau) / segments,
        n = t + offset;
      const v1 = pow(0.5 + 0.5 * cos(n * 11 + 1.6 * sin(n * 6)), 3);
      const v2 = pow(0.5 + 0.5 * cos(n * 17 + 2.6 * sin(n * 7)), 0.72);
      const outline =
        (0.12 + 0.215 * v1 + 0.145 * v2 + 0.008 * sin(71 * t) + 0.024 * rng() - 0.048 * j) *
        (0.95 - 0.38 * pow(max(0, cos(t)), 10));
      for (let k = 0; k < 4; k++) {
        const u = k / 3,
          a = radius * (0.86 + 0.15 * u + 0.02 * sin(n * 23));
        pos.push(a * sin(t), -34 + (outline * radius + 34) * u, -a * cos(t));
        const col = new T.Color('#fffbef').multiplyScalar(0.922 + 0.026 * sin(n * 22) + 0.018 * rng());
        col.lerp(new T.Color('#ffe6cc').multiplyScalar(2.6), (1 - u) ** 1.35);
        rgb.push(col.r, col.g, col.b);
        if (k && i) {
          let q = pos.length / 3 - 1;
          idx.push(q - 5, q - 1, q, q - 5, q, q - 4);
        }
      }
    }
    const ridge = mesh(
      pos,
      idx,
      rgb,
      null,
      new T.MeshBasicMaterial({ fog: false, vertexColors: true, side: T.DoubleSide }),
    );
    root.add(ridge);
    ridges.push(ridge);
  }
  const water = new T.Mesh(new T.PlaneGeometry(380, 380), new T.MeshBasicMaterial({ color: '#62c8c0' }));
  water.rotation.x = -Math.PI / 2;
  root.add(water);

  function set(dark) {
    sphere.material.uniforms.night.value = dark ? 1 : 0;
    fog.color.set(dark ? '#817cae' : '#ffe6c1');
    sparks.visible = dark;
    hemi.color.set(dark ? '#aac6ff' : '#fff8ef');
    hemi.groundColor.set(dark ? '#936893' : '#be9c95');
    hemi.intensity = dark ? 1.51 : 1.85;
    key.color.set(dark ? '#c5dcff' : '#fff0c1');
    key.intensity = dark ? 1.42 : 2.18;
    fill.color.set(dark ? '#ffb4a1' : '#ffe4d5');
    fill.intensity = 0.56;
    water.material.color.set(dark ? '#21496a' : '#5cbac1');
    ridges.forEach((m, j) =>
      m.material.color.set(
        (dark
          ? ['#807bb0', '#585b94', '#3d507d', '#243965']
          : ['#f5d8b8', '#cabfc1', '#95b3b7', '#80aab6'])[j],
      ),
    );
  }
  function move(camera, player, t, reduced) {
    root.position.copy(camera.position);
    water.position.y = -13 - camera.position.y;
    const p = key.target.position;
    p.set(player.x, player.y, player.z - 9);
    key.position.set(p.x + 26, p.y + 42, p.z - 12);
    sphere.material.uniforms.wind.value = reduced ? 0 : t * 0.0025;
  }
  return { move, set };
}
