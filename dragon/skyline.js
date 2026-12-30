import * as T from './three.module.min.js';
import { seed, tau } from './pass.js';

// Four rock profiles in azimuth order. The larger distances have sharper
// alpine ridges. Nearer, old fractures leave narrow limestone spires.
function strata() {
  const count = 4096,
    rng = seed(271828),
    heights = new Uint8Array(count * 4);
  const { sin, cos, abs, min, max, exp, PI, floor } = Math;
  function layer(j) {
    const N = [23, 23, 24, 16][j];
    const spikes = [];
    for (let i = 0; i < N; i++) {
      const x = ((i + rng() * 0.65) / N) * tau - PI;
      const h = 0.11 + rng() * 0.136 - j * 0.027;
      const w = (((0.58 + 0.76 * rng()) * tau) / N) * (j === 0 ? 1.32 : 1);
      spikes.push([x, w, h, j === 0 ? 1.13 + 0.85 * abs(sin(i)) : 1.75 + rng() * 1.8]);
      if (j > 0) spikes.push([x + w * 0.37, w * 0.39, h * (0.69 + rng() * 0.37), 1.25 + rng() * 2.2]);
    }
    if (j === 2)
      spikes.push(
        [-0.59, 0.11, 0.265, 2.45],
        [-0.512, 0.148, 0.218, 3.8],
        [0.63, 0.19, 0.19, 2.9],
        [0.49, 0.041, 0.19, 2.55],
        [0.564, 0.111, 0.156, 3.5],
      );
    if (j === 3) spikes.push([-0.86, 0.32, 0.25, 2.7], [0.99, 0.23, 0.27, 2.9], [1.94, 0.28, 0.18, 2.36]);
    const planes = [];
    for (let i = 0; i < 8; i++) {
      const len = 2 ** i * 27;
      planes.push(Array.from({ length: len }, () => rng() - 0.5));
    }
    return (u) => {
      const a = u * tau - PI;
      let y = 0;
      for (const [x, w, h, p] of spikes) {
        const warp =
          a +
          (j === 0
            ? 0.016 * sin(29 * a) + 0.016 * sin(15 * a) + 0.007 * cos(64 * a)
            : 0.006 * cos(52 * a) + 0.004 * sin(103 * a));
        const dx = min(abs(warp - x), tau - abs(warp - x));
        if (dx < 2 * w) y = max(y, h * exp(-((dx / w) ** p) * 2.5));
      }
      for (let i = 0; i < planes.length; i++) {
        const values = planes[i],
          p = values.length * u,
          k = floor(p),
          f = p - k;
        y +=
          (j === 0 ? 0.165 : 0.106) *
          (values[k] * (1 - f) + values[(k + 1) % values.length] * f) *
          (j === 0 ? 0.59 : 0.545) ** i;
      }
      const valley = 1 - 0.56 * exp(-((a - 0.08) ** 2) * 9) - 0.38 * exp(-((a - 0.29) ** 2) * 85);
      const amplitude = y * (1 - 0.055 * j) * valley;
      return min(0.45, max(-0.14, amplitude + 0.028 - 0.033 * j));
    };
  }
  const ranges = Array.from({ length: 4 }, (_, j) => layer(j));
  for (let i = 0; i < count; i++)
    ranges.forEach((f, j) => {
      heights[i * 4 + j] = Math.round((f(i / count) + 0.15) * 408);
    });
  const table = new T.DataTexture(heights, count, 1);
  table.minFilter = table.magFilter = T.LinearFilter;
  table.wrapS = T.RepeatWrapping;
  table.needsUpdate = true;
  return table;
}

// Small repeating source of random values. No external textures or resources.
function weather() {
  const rng = seed(13579),
    N = 512;
  const data = new Uint8Array(N * N * 4);
  for (let i = 0; i < data.length; i++) data[i] = rng() * 256;
  const tx = new T.DataTexture(data, N, N);
  tx.minFilter = tx.magFilter = T.LinearFilter;
  tx.wrapS = tx.wrapT = T.RepeatWrapping;
  tx.needsUpdate = true;
  return tx;
}

// Bake the detailed atmosphere once per lighting change. All colours in
// this pass are display values, kept at 8 bits per channel for mobile.
const paint = `
 uniform sampler2D profileMap, randomMap;
 uniform float dusk;
 varying vec2 uv0;
 const float tau=6.28318530718;
 const vec2 sun=vec2(.274,.166);
 float field(vec2 p){
   vec2 f=fract(p);
   return texture2D(randomMap, (floor(p)+.5+f*f*(3.-2.*f))*(1./512.)).r;
 }
 float octave(vec2 p){
   mat2 rot=mat2(1.7,-1.23,1.23,1.7);
   float n=.5*field(p);
   p=rot*p; n+= .25*field(p);
   p=rot*p; n+=.125*field(p);
   p=rot*p; n+=.063*field(p);
   p=rot*p; n+=.033*field(p);
   return n-.487;
 }
 vec3 palette(vec3 a,vec3 b){return mix(a,b,dusk);}
 float ridge(float u,int i){vec2 q=vec2(u,.5),b=vec2(.0003,0.);return (.54*texture2D(profileMap,q)[i]+.23*(texture2D(profileMap,q+b)[i]+texture2D(profileMap,q-b)[i]))*.625-.15;}
 vec3 heaven(vec2 p,float dist,float heat){
   float h=max(.0,p.y);
   vec3 zenith=palette(vec3(.048,.269,.573),vec3(.014,.028,.105));
   vec3 cobalt=palette(vec3(.055,.47,.95),vec3(.049,.110,.269));
   vec3 rim=palette(vec3(.39,.824,.98),vec3(.337,.389,.637));
   vec3 sky=mix(rim,cobalt,smoothstep(.011,.26,h));
   sky=mix(sky,zenith,smoothstep(.215,.71,h));
   sky=mix(sky,palette(vec3(1.,.809,.55),vec3(.606,.546,.728)),heat*.52);
   // Cloud sheets lit from behind, with a warmer rim on their sun-facing edges.
   vec2 coord=p*vec2(4.4,8.5)+vec2(12.,17.);
   float billow=octave(coord*2.7);
   float shear=octave(coord*vec2(.63,1.43)+billow*.77);
   float clouds=.8*shear+.31*billow+.055*field(coord*60.);
   float coverage=smoothstep(.022,.14,clouds)*smoothstep(.0,.11,h);
   float topLight=smoothstep(.14,.28,h+shear*.17);
   float shade=smoothstep(.01,.26,clouds*.82-billow*.22);
   vec3 lit=palette(vec3(1.,.989,.896),vec3(.417,.518,.739));
   vec3 base=palette(vec3(.694,.745,.851),vec3(.148,.194,.41));
   vec3 cloud=mix(lit,base,shade*(1.-topLight*.44));
   cloud=mix(cloud,palette(vec3(1.,.775,.582),vec3(.64,.595,.783)),heat*.7);
   float wisps=octave(coord*vec2(1.4,6.)+shear*.89);
   sky=mix(sky,lit,.48*max(.0,wisps+.16));
   sky=mix(sky,cloud,coverage*.83);
   float streak=atan(p.y-sun.y,p.x-sun.x);
   float rays=sin(streak*12.+sin(streak*17.))*sin(streak*28.)+.61*sin(streak*9.);
   sky+=palette(vec3(.365,.198,.069),vec3(.185,.269,.358))
      *(exp(-dist*6.)*(1.+.135*rays)+.45*exp(-dist*21.));
   if(dusk>.5){
     vec2 grid=p*vec2(106.,114.);
     vec4 star=texture2D(randomMap,(floor(grid)+.5)/512.);
     float spark=length(fract(grid)-.2-.6*star.xy);
     sky+=smoothstep(.92,.999,star.b)*(.45+.55*star.a)*exp(-125.*spark*spark)*(1.-coverage)*smoothstep(.025,.25,h);
   }
   float face=1.-smoothstep(.031,.033,dist);
   float textureMoon=.906+.161*octave(p*130.);
   sky=mix(sky,palette(vec3(1.,1.,.957),vec3(.968,.984,1.)*textureMoon),face);
   return sky;
 }
 vec3 cliffs(vec2 p,float u,float rim,int j,float heat,float cloudCover){
   float band=float(j)/3.;
   float depth=max(.0,rim-p.y);
   // Uneven erosion down the slope. A displaced horizontal coordinate
   // projects ledges and snow into the valleys rather than across them.
   vec2 q=p+vec2(float(j)*1.13,.0);
   vec2 uv=q*vec2(57.,26.);
   float folds=octave(uv*vec2(1.33,.75));
   float chisel=octave(uv*vec2(4.,1.41)+folds*1.1);
   float runoff=u+.035*folds*depth+.00143*chisel+.022*depth*(2.+.5*sin(45.*p.x))*sign(p.x-sun.x);
   float tilt=ridge(runoff+.0029,j)-ridge(runoff-.0029,j);
   float detail=ridge(runoff+.00063,j)-ridge(runoff-.00063,j);
   float slope=(tilt*28.+detail*16.)*sign(p.x-sun.x);
   float lit=smoothstep(-.32,.82,slope+folds*1.08+chisel*.91);
   float ledge=smoothstep(.04,.33,chisel*.8-folds*.85+slope*.12);
   vec3 shadow=palette(vec3(.047,.247,.397),vec3(.07,.114,.231));
   vec3 stone=palette(vec3(.452,.616,.613),vec3(.296,.388,.517));
   vec3 ocean=palette(vec3(.033,.288,.279),vec3(.026,.078,.146));
   vec3 pine=palette(vec3(.383,.746,.224),vec3(.084,.233,.296));
   vec3 cliff=mix(shadow,stone,.13+lit*.77);
   cliff*=.928+.39*folds+.45*chisel+.16*field(q*1170.);
   float undergrowth=clamp(.26+ledge*.51+(1.-smoothstep(.0,.038,depth))*.94+folds*.42,.0,1.);
   if(j>0){
     vec3 grass=mix(ocean,pine,lit*.83+.42*chisel+.19*folds);
     cliff=mix(cliff,grass,.26+.74*undergrowth);
   }
   if(j<=1){
     float frost=p.y-.42*depth+.165*chisel+.176*folds-.074*float(j)-.21*max(.0,.6-lit);
     float snow=smoothstep(.127,.148,frost);
     vec3 snowLight=palette(vec3(1.,.945,.794),vec3(.655,.841,.92));
     vec3 ice=palette(vec3(.579,.701,.815),vec3(.316,.442,.628));
     cliff=mix(cliff,mix(ice,snowLight,lit*.91+.093*field(q*1320.)),snow);
   }
   // Diffraction at the edge of a peak. Keep the highest contrast on
   // the closest rock planes, leaving the foreground silhouettes readable.
   float edge=1.-smoothstep(.001,.008,depth);
   cliff+=palette(vec3(.54,.273,.08),vec3(.09,.17,.22))*edge*(lit*.46+heat*.9);
   if(j==2){
    float source=min(min(abs(p.x+.528),abs(p.x-.568)),abs(p.x-1.911));
    float spray=abs(source+.00142*folds-.002+.0015*sin(36.*p.y));
    float fall=(1.-smoothstep(.0007,.005+depth*.022,spray))*smoothstep(.013,.033,depth);
    fall*=.87+.28*chisel+.42*octave(q*vec2(730.,22.));
    cliff=mix(cliff,palette(vec3(.882,.979,1.),vec3(.411,.72,.865)),fall);
   }
   float valley=1.-smoothstep(-.085,.087,p.y+.01*float(j)+.055*cloudCover);
   float veil=(1.-band)*.52+.103;
   float haze=smoothstep(.069,.31,depth+cloudCover*.082);
   float opacity=1.-(1.-veil)*(1.-valley*.86)*(1.-haze*.7);
   vec3 mist=palette(vec3(.32,.761,.95),vec3(.297,.376,.616));
   mist=mix(mist,palette(vec3(1.,.859,.703),vec3(.419,.466,.781)),heat*.32+valley*.12);
   vec3 col=mix(cliff,mist,opacity);
   return col;
 }
 void main(){
   float u=uv0.x;
   vec2 p=vec2((u-.5)*tau,uv0.y*1.1-.32);
   float dist=length(p-sun);
   float heat=exp(-dist*3.47);
   vec3 color=heaven(p,dist,heat);
   if(p.y<.46){
    float cloudCover=octave(p*vec2(8.,56.)+vec2(117.,41.));
    float fog=smoothstep(.023,.277,cloudCover);
    float trees=(field(p*673.)-.5)*.004+(field(p*237.)-.5)*.006;
    for(int j=0;j<4;j++){
      float r=ridge(u,j)+trees;
      if(p.y>r)continue;
      color=cliffs(p,u,r,j,heat,cloudCover);
      float bank=1.-smoothstep(.011,.106,abs(p.y-.047+cloudCover*.081+.011*float(j)));
      float alpha=fog*bank*mix(.4,.74,heat);
      color=mix(color,palette(vec3(.963,.966,.926),vec3(.43,.58,.763)),alpha);
    }
    color+=palette(vec3(.88,.579,.341),vec3(.158,.255,.434))*.42*exp(-dist*9.);
   }
   float grain=field(gl_FragCoord.xy)-.5;
   gl_FragColor=vec4(clamp(color+grain*.009,.0,1.),1.);
 }
`;

function panorama(renderer, night, waves) {
  const map = new T.WebGLRenderTarget(Math.min(renderer.capabilities.maxTextureSize, 4096), 768, {
    depthBuffer: false,
    stencilBuffer: false,
    wrapS: T.RepeatWrapping,
    wrapT: T.ClampToEdgeWrapping,
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
    type: T.UnsignedByteType,
  });
  const input = new T.ShaderMaterial({
    uniforms: { profileMap: { value: strata() }, randomMap: { value: waves }, dusk: night },
    vertexShader: `varying vec2 uv0; void main(){ uv0=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: paint,
    depthTest: false,
    depthWrite: false,
  });
  const scene = new T.Scene();
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), input);
  quad.frustumCulled = false;
  scene.add(quad);
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  let dirty = true;
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    dirty = true;
  });
  function draw(changed) {
    if (changed || dirty) {
      const target = renderer.getRenderTarget();
      renderer.setRenderTarget(map);
      renderer.render(scene, camera);
      renderer.setRenderTarget(target);
      dirty = false;
    }
  }
  return { texture: map.texture, draw };
}

// The moving atmosphere and specular glints on the river are separate
// from the static panorama. Only two extra draws are needed during play.
export function sky(scene, renderer) {
  const hemi = new T.HemisphereLight('#fff8eb', '#957d7c', 1.68);
  const key = new T.DirectionalLight('#fff3c9', 2.02);
  const fill = new T.DirectionalLight('#ffe3b5', 0.7);
  fill.position.set(-5, 4, 8);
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
  const fog = (scene.fog = new T.FogExp2('#ffefca', 0.0126));
  const night = { value: -1 },
    clock = { value: 0 },
    waves = weather(),
    layer = panorama(renderer, night, waves);
  const sphere = new T.Mesh(
    new T.SphereGeometry(195, 48, 32),
    new T.ShaderMaterial({
      uniforms: { night, clock, panoramaMap: { value: layer.texture }, waves: { value: waves } },
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 dir; void main(){dir=position; vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}`,
      fragmentShader: `
    varying vec3 dir;uniform float night,clock;uniform sampler2D panoramaMap,waves;
    void main(){
      vec3 d=normalize(dir);
      vec2 p=vec2(atan(d.x,-d.z),asin(d.y));
      vec2 q=vec2(.5+p.x/6.28318530718,(p.y+.32)/1.1);
      vec3 col=texture2D(panoramaMap,q).rgb;
      float breeze=texture2D(waves,p*vec2(.033,.172)+clock*.00052).r*.45;
      breeze+=texture2D(waves,p*vec2(.078,.39)+clock*.00084).g*.34;
      float bank=1.-smoothstep(.0,.11,abs(p.y-.008));
      float a=bank*smoothstep(.429,.72,breeze);
      col=mix(col,mix(vec3(.975,.983,.907),vec3(.486,.56,.744),night),a*.26);
      gl_FragColor=sRGBTransferEOTF(vec4(col,1.));
      #include <colorspace_fragment>
    }`,
    }),
  );
  sphere.renderOrder = 99;
  sphere.frustumCulled = false;
  root.add(sphere);
  const river = new T.Mesh(
    new T.PlaneGeometry(380, 380),
    new T.ShaderMaterial({
      uniforms: { night, clock, waves: { value: waves }, panoramaMap: { value: layer.texture } },
      vertexShader: `
   varying vec3 point;
   void main(){
     vec4 p=modelMatrix*vec4(position,1.);point=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;
   }`,
      fragmentShader: `
   uniform float night,clock;uniform sampler2D waves,panoramaMap; varying vec3 point;
   void main(){
    vec3 ray=point-cameraPosition;
    float distanceFog=smoothstep(15.,140.,length(ray));
    vec2 grid=point.xz*vec2(.00067,.0029);
    float shimmer=texture2D(waves,grid+vec2(.00074,.00027)*clock).r;
    float ripple=texture2D(waves,grid*2.15-vec2(.00069,.00051)*clock).g;
    float angle=atan(ray.x,-ray.z);
    float sun=1.-smoothstep(0.,.31,abs(angle-.274));
    vec3 clear=mix(vec3(.075,.449,.491),vec3(.046,.13,.234),night);
    vec3 mist=mix(vec3(.769,.846,.829),vec3(.353,.425,.65),night);
    float u=angle/6.28318530718+.5;
    float v=asin(ray.y/length(ray));
    vec3 color=mix(clear,mist,distanceFog*.8);
    color+=mix(vec3(.28,.569,.529),vec3(.18,.317,.428),night)*(.123*shimmer+.081*ripple);
    color+=mix(vec3(1.,.865,.669),vec3(.419,.714,.957),night)*(.175+sun)*smoothstep(1.35,1.72,shimmer+ripple)*(1.-distanceFog);
    vec3 reflection=texture2D(panoramaMap,vec2(u+.006*(ripple-.5),(.17-.63*v+.023*shimmer)/1.1)).rgb;
    color=mix(color,reflection*.91,.38);
    vec3 edge=texture2D(panoramaMap,vec2(u,(v+.32)/1.1)).rgb;
    color=mix(color,edge,smoothstep(110.,186.,length(ray)));
    gl_FragColor=sRGBTransferEOTF(vec4(color,1.));
    #include <colorspace_fragment>
   }`,
    }),
  );
  river.rotation.x = -Math.PI * 0.5;
  river.renderOrder = 90;
  root.add(river);
  function set(dark) {
    const next = dark ? 1 : 0,
      changed = night.value !== next;
    night.value = next;
    layer.draw(changed);
    if (!changed) return;
    fog.color.set(dark ? '#545abb' : '#81ccf9');
    hemi.color.set(dark ? '#96baff' : '#e6f5ff');
    hemi.groundColor.set(dark ? '#7b638c' : '#8fa2be');
    hemi.intensity = dark ? 1.38 : 1.56;
    key.color.set(dark ? '#c3e3ff' : '#fff0ce');
    key.intensity = dark ? 1.68 : 2.79;
    fill.color.set(dark ? '#ffd4c5' : '#ffd7a3');
    fill.intensity = dark ? 0.55 : 0.83;
  }
  function move(camera, player, t, reduced) {
    root.position.copy(camera.position);
    river.position.y = -13 - camera.position.y;
    const p = key.target.position;
    p.set(player.x, player.y, player.z - 9);
    key.position.set(p.x + 29, p.y + 34, p.z - 17);
    clock.value = reduced ? 0 : t;
  }
  return { set, move };
}
