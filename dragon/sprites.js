// The same sprite rows, palette and joint anchors as the profile loop.
// Draw each cel once at native size, then move it at device-pixel precision.
export function makeSprites(ctx) {
  let scale = 1,
    dark = true,
    idle = false,
    flap = 0;
  const PI = Math.PI,
    T = 2 * PI,
    { sin, cos, abs, round, floor, min, max } = Math;
  const mod = (a, n) => ((a % n) + n) % n,
    clamp = (x) => max(0, min(1, x)),
    ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const P = {
    K: '#17243d',
    D: '#17445b',
    s: '#147377',
    t: '#25b092',
    m: '#66e2ac',
    i: '#c9f8c3',
    w: '#fffde3',
    c: '#ffe3a2',
    y: '#ffb445',
    o: '#d86a32',
    r: '#ed4935',
    p: '#ff7843',
    b: '#9a3340',
    A: '#273452',
    B: '#3e547e',
    C: '#657eae',
    E: '#9eb8de',
    F: '#d4e6ed',
    L: '#a26859',
    H: '#935139',
    J: '#ffe273',
    Q: '#c25c42',
  };
  const sx = (x) => round(x * scale);
  const imgCache = new Map();
  function make(w, h) {
    let c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  function tile(rows, key = '') {
    const id = key || rows.join('|');
    if (imgCache.has(id)) return imgCache.get(id);
    const c = make(max(...rows.map((s) => s.length)), rows.length),
      g = c.getContext('2d');
    rows.forEach((s, y) => {
      for (let x = 0; x < s.length; x++) {
        const k = s[x];
        if (k === '.') continue;
        if (!P[k]) throw Error(k);
        g.fillStyle = P[k];
        g.fillRect(x, y, 1, 1);
      }
    });
    imgCache.set(id, c);
    return c;
  }
  function ink(k, x, y, w = 1, h = 1) {
    ctx.fillStyle = P[k] || k;
    ctx.fillRect(sx(x), sx(y), sx(w), sx(h));
  }
  function stamp(a, x, y, q = 1) {
    const s = Array.isArray(a) ? tile(a) : a;
    ctx.drawImage(s, sx(x), sx(y), round(scale * q * s.width), round(scale * q * s.height));
  }
  const face = tile([
    '.KK..........K...........',
    '..KcK.......KcK..........',
    '..KwcKK....KycK..........',
    '...KywcyKKKKKKKK.........',
    '....KyymmiimmmmmKK.......',
    '.KKKKmiiiimmmmmmmmK......',
    '.KimmmimmmttttttmmmK.....',
    '..KmmtmttttttttttttK.....',
    '...KtttttmmtttttttttK....',
    'KKKsstttmtmtttttttttKKKK.',
    '.KmmtttttttttttttttmmmmtK',
    '..KsstttttttttttttmmmtKtK',
    '...KDssstppttttcccccccctK',
    '..KttsssttssccwccwwwwwwwK',
    '...KDsDsssccwcKKccccKKKK.',
    '....KKsssycccccwKKKKcyK..',
    '......KKDsyccccccccyyK...',
    '........KKKKKKKKKKKKK....',
  ]);
  const eyes = [
    tile(['.KKKK.', 'KKKwwK', 'KKKKwK', 'KKKKKK', 'KDKKKK', '.CssD.']),
    tile(['......', '.KKKK.', 'KwwKKK', 'KKKKKK', '.KKKK.', '......']),
    tile(['......', '......', '.KKKK.', 'KK..KK', '......', '......']),
    tile(['..KKKK', 'KKwwKK', '.KwKKK', '.KKKKK', '..KKK.', '......']),
  ];
  const chest = tile([
    '.....KKKKKKK...',
    '...KKmtttttmK..',
    '..KstttttttttK.',
    '.KsmttttttttccK',
    '.KsttttttttcccK',
    'KsttttttstccwcK',
    'KstttttstccccyK',
    'KssstsstcccyycK',
    '.KDssscccycccK.',
    '..KDDsycccyyK..',
    '....KKKyyyKK...',
    '.......KKK.....',
  ]);
  const collar = tile([
    '..KKKKKKKK......',
    '.KprrrppppKKKK..',
    'KpprbrrrrrrrppK.',
    'KrbbKKbbrrrrrbK.',
    '.KKK..KKbbbbKK..',
    '........KKKK....',
  ]);
  const armFront = [
    tile(['KKK.....', 'KtmKKKK.', 'KsttmmtK', '.KssywcK', '..KKKKK.']),
    tile(['KKK...', 'KtmmK.', 'KsttK.', '.KsccK', '..KywK', '...KK.']),
    tile(['..KKK', 'KmmmtK', 'KssttK', '.KKycK', '...KK.']),
  ];
  const wings = [
    tile([
      'KKKK............',
      '.KmmKKKK........',
      '..KtimmmKKK.....',
      '...KstttmmmK....',
      '....KDsttttmK...',
      '...KDstDttttmK..',
      '..KDssDsDtssmK..',
      '..KKKKKssDsttmK.',
      '.......KKKsDtmK.',
      '..........KKstK.',
      '............KK..',
    ]),
    tile([
      'KKKK...........',
      '.KmiKKK........',
      '..KtmimKK......',
      '...KstmimKK....',
      '...KsstttmmK...',
      '...KDssttttmK..',
      '...KsttDstttmK.',
      '..KsstDsDtstmK.',
      '..KssKDsDsDtmK.',
      '.KKKK.KDsKDstmK',
      '.......KK.KDttK',
      '...........KKK.',
    ]),
    tile([
      '..KK........',
      '..KmKK......',
      '...KmiK.....',
      '...KtmiK....',
      '...KstmmK...',
      '...KsttmK...',
      '..KsstttmK..',
      '..KsttDtmK..',
      '.KDstDDstmK.',
      '.KssKKDsttK.',
      'KDKK.KDsDtK.',
      'KK....KDKsK.',
      '.......K.KK.',
    ]),
    tile([
      '.......KK.......',
      '.....KKmmKKK....',
      '...KKmmttmmmKK..',
      '..KstttstttttmK.',
      '.KssDsDDsttttmK.',
      'KDKKssKDsDssttK.',
      'KK..KK.KKKKKKsK.',
      '.............K..',
    ]),
  ];
  const leg = [
    tile(['..KKKK...', '.KtmmtK..', '.KstttK..', '..KsstK..', '..KDtKK..', '.KsttcwK.', '.KKKKKKK.']),
    tile(['....KKKK.', '.KKKsttmK', 'KsctssstK', 'KwcDsKKK.', '.KKKK....']),
    tile(['.KKKK....', 'KtmmtK...', 'KssttK.KK', '.KDssKKcK', '..KDsttcK', '...KKKKK.']),
    tile(['.KKKK..', '.KsttK.', 'KstttK.', 'KssKK..', '.KstcK.', '.KcyyK.', '..KKK..']),
    tile(['..KKKK.', 'KKitttK', 'KssttsK', '.KDsKK.', '..KtcK.', '..KKK..']),
  ];
  function shadowed(c) {
    let d = make(c.width, c.height),
      g = d.getContext('2d');
    g.drawImage(c, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(14,48,76,.43)';
    g.fillRect(0, 0, c.width, c.height);
    return d;
  }
  const backLeg = leg.map(shadowed),
    hind = armFront.map(shadowed);
  // The text rows are the sprite cels. Only their anchors move on the finer 900-pixel grid.
  function ribbon(x, y, len, fn, color, outline = true) {
    const pts = [];
    for (let i = 0; i < len; i++) {
      const [h, w] = fn(i, i / len);
      pts.push([x - i, y + round(h), w]);
    }
    if (outline)
      for (const [a, b, n] of pts) {
        ink('K', a, b - 1, 1, n + 2);
        ink('K', a - 1, b, 3, n);
      }
    pts.forEach(([a, b, n], j) => {
      ink(color[0], a, b, 1, n);
      if (n > 1) ink(color[1], a, b, 1, n - 1);
      if (n > 2 && j % 13 < 10) ink(color[2], a, b, 1, 1);
    });
    return pts[pts.length - 1];
  }
  const flames = [
    tile([
      '.o........',
      '..o..o....',
      '..yo.yo...',
      '.oyyoJyoo.',
      '..oyJJJwo.',
      'oyyJJwwwo.',
      '.oyJJwwyo.',
      '..oyyyyo..',
      '....ooo...',
    ]),
    tile([
      '...o......',
      '...yo.....',
      '.o..yo....',
      '..o.yJo...',
      '..yyJJwoo.',
      '.oyyJwwwo.',
      '.oJJJwwyo.',
      '..oyJJyo..',
      '...oooo...',
    ]),
    tile([
      '.....o....',
      '....oy....',
      '..o.oyo...',
      '.oyo.yyo..',
      '..oyyJJwo.',
      '..oyJwwwo.',
      '.oyJJwwyo.',
      '..oyJJyo..',
      '....ooo...',
    ]),
  ];
  function legs(x, y, u, r, air, idx) {
    let near, far;
    if (air) {
      if (u < 0.17) {
        near = [3, -5, 2];
        far = [1, -11, 0];
      } else if (u < 0.44) {
        near = [4, -2, 1];
        far = [1, -10, 0];
      } else if (u < 0.72) {
        near = [2, 0, 1];
        far = [1, -11, 0];
      } else if (u < 0.91) {
        near = [2, 1, 1];
        far = [3, -7, 2];
      } else {
        near = [0, 0, 3];
        far = [0, -6, 2];
      }
      if (idx % 2 === 1 && u < 0.72) [near, far] = [far, near];
    } else {
      const cycle = [
        [0, 0, 3],
        [0, -1, 3],
        [0, -4, 3],
        [0, -7, 3],
        [1, -10, 1],
        [4, -6, 0],
        [4, -2, 0],
        [2, 1, 0],
      ];
      const s = idle ? 1 : floor(r * 16) % 8;
      near = cycle[s];
      far = idle ? [3, -8, 2] : cycle[(s + 4) % 8];
      if (!idle && idx % 2) [near, far] = [far, near];
    }
    function draw(f, rear) {
      const image = (rear ? backLeg : leg)[f[0]],
        top = air ? y + f[2] : y + 10 - image.height - (f[0] === 0 ? 0 : 1.75);
      stamp(image, x + f[1], top);
    }
    draw(far, true);
    return () => draw(near, false);
  }
  function drake(x, foot, t, idx, r, u, air) {
    const up = air ? sin(PI * u) : 0,
      fly = air ? sin(T * u) : 0;
    const landing = air
      ? 0
      : (1.68 * Math.exp(-(((r - 0.12) / 0.12) ** 2)) + 1.1 * Math.exp(-(((r - 0.86) / 0.1) ** 2))) *
        ease(r * 10) *
        ease((1 - r) * 9);
    const bounce = idle ? 0.48 * sin((t * T) / 1.7) : air ? 0 : -0.78 * sin(4 * PI * r) ** 2;
    const y = foot - 10 + landing + bounce,
      ax = x - 0.5 * landing + 1.6 * up;
    const angle = (T * t) / 1.5;
    const [tx, ty] = ribbon(
      x - 3,
      y + 1,
      22,
      (j, s) => [
        1.8 * sin(PI * s * 1.1) + s * (1.46 * sin(angle * 1.5 - 3 * s) - 1.5 * fly - 1),
        s < 0.19 ? 6 : s < 0.35 ? 5 : s < 0.59 ? 4 : s < 0.88 ? 3 : 2,
      ],
      ['s', 't', 'm'],
    );
    const flick = floor(mod(t * 12, 4));
    stamp(flames[[0, 1, 2, 1][flick]], tx - 8, ty - 5);
    const fl = mod(t * 3, 1);
    if (fl < 0.72) ink('y', tx - 7 - 6 * fl, ty - 4 - 4 * fl, 0.85, 0.85);
    const feet = legs(x, air ? y : y - landing - bounce, u, r, air, idx);
    const fore = air && u < 0.66 ? 0 : 1;
    stamp(hind[fore], ax + 4, y - 0.6 + fly);
    stamp(chest, ax - 8, y - 5);
    feet();
    const wingSeq = [3, 0, 1, 2, 2, 2, 1, 0, 0, 3];
    const phase = air ? min(0.999, u) : mod(t * 2 + 0.07, 1);
    const w =
      flap > 0
        ? [2, 1, 0, 3][min(3, floor((1 - flap) * 4))]
        : air
          ? wingSeq[floor(10 * phase)]
          : r < 0.18 || r > 0.76
            ? 3
            : 0;
    const wing = wings[w];
    const flutter = (j, s) => [
      (-6.3 + 1.35 * fly) * s + (1 + 1.33 * s) * sin(angle * 2 - 6.8 * s) * s,
      j < 4 ? 3 : j < 15 ? 4 : j < 23 ? 3 : j < 26 ? 2 : 1,
    ];
    ribbon(ax - 4, y - 4, 28, flutter, ['b', 'r', 'p']);
    stamp(wing, ax - 2 - wing.width, y + 2 - wing.height + sin(phase * T) * 0.46);
    const hx = ax - 6 + 1.1 * up,
      hy = y - 19 + landing * 0.61 - 1.42 * fly + 0.38 * sin(angle * 2);
    stamp(face, hx, hy);
    const blink = min(...[1.84, 4.92, 7.77, 10.96].map((v) => abs(v - t)));
    const delight = air && idx % 12 === 3 && u > 0.5 && u < 0.68;
    const ep = blink < 0.052 || delight ? 2 : blink < 0.099 ? 1 : air && u > 0.76 ? 3 : 0;
    stamp(eyes[ep], hx + 12, hy + 7);
    if (air && u > 0.18 && u < 0.55) {
      ink('K', hx + 17, hy + 15, 4, 1);
      ink('p', hx + 18, hy + 15, 2, 1);
    }
    if (delight) {
      ink('p', hx + 10, hy + 12, 2, 1);
      ink('K', hx + 17, hy + 15, 4, 1);
      ink('p', hx + 18, hy + 15, 2, 1);
      ink('w', hx + 20, hy + 14);
    }
    stamp(collar, ax - 7, y - 5 + 0.28 * landing);
    let hand = air ? (u < 0.32 ? 1 : u < 0.68 ? 0 : 2) : sin(4 * PI * r) < 0 ? 0 : 1;
    stamp(armFront[hand], ax + (hand === 2 ? -2 : 1), y - 0.2 + (hand === 1 ? 0 : 0.45 * fly));
  }
  const terrain = [
    [
      '.................C..................',
      '.......CE.......CE......E...........',
      '.......ECB......B...BE.CE......CE...',
      '...FFFFFFFFFFFFFFFFFFFFFFFFFFFFFF...',
      '.FEEEEEFFEEEECCCCEEEEEEEEEFFFECEEEF.',
      '.CBCCEEECCCBCCBBBBCCEECCBCECCCCECCC.',
      '..BBCCBBCCBBBABBCCBBCCBBBCCCCBBBCA..',
      '..ABBCCBABAAAABBCBBBCBBBCCBBBBBBAA..',
      '...ABCBBAAAAABBCBAABBBABBBABBAAAA...',
      '...AABBA..AABBBAAAABAAABBAABBAA.....',
      '.....A....AABBAAAABAAAA....AAA......',
      '...........AAAA..ABA.AA......A......',
      '............AA...AA.................',
    ],
    [
      '...................................',
      '...CE..............................',
      '...EC......E............EC.........',
      '...BC..E..CE.........E..EBC........',
      '..FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF..',
      '.EFEEECECFFEEEEEEEEEEFFFECCEEEEEC..',
      '.CCCCBCCCCBBCCCECCBBCECCBCBBCBCCB..',
      '..BBABBCBBABBBCBBAACCBBCBBABCBBA...',
      '...BAABBBAABBCBAAAABBBBBBAABBBBA...',
      '...A.ABBBAACCBAAAABBAABBAA..AAA....',
      '......ABAAABBAA..ABAABABAA...A.....',
      '.......A..ABA....AA..AA.A..........',
      '..........AA.......................',
    ],
    [
      '.............................E........',
      '.........C.................E.E........',
      '....CE..CE...........E.....CEE..C.....',
      '...FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF...',
      '..FFFEEEEEEEEFFEEEEECECFFFFEEEEEEEEE..',
      '..CCCECCCCBCCEECBCCBBBCEEECECCCBBCB...',
      '...BBCCBCBABCBBBABBAABBCBBBCBBABBB....',
      '....BBBBAAAABAAAABAAABCBAABBAAABAA....',
      '....ABBAA..AA....A..ABBBAAABB..A......',
      '.....AA..........A..AABAA..AA.........',
      '.....................AAA..............',
    ],
  ];
  const crag = terrain.map((rows) => tile(rows));
  const world = tile([
    '.........CCCCCC........',
    '.......CEFFFFFFEC......',
    '.....CEEFFFFEEEEEC.....',
    '....CEFFFEEEEEECCC.....',
    '...CEEEECEEECCCCBCC....',
    '..CEEEECCCCCCCBBBCC....',
    '..CECCCCCEEECCCCBBB....',
    '.CCECEEEEECCCCCBBBAA...',
    '.CEEEEECCCCCBBBBBBAA...',
    '.CCCCCCCBBBBBCCCBBAA...',
    '.CCCBBBBBCCCCCBBBAAA...',
    '.BBBBBCCCCCCBBBBAAAA...',
    '..CCCCCCBBBBBBBAAAA....',
    '..CCCBBBBBBBAAAAAAA....',
    '...BBBBBBAAAAAAAAA.....',
    '....AAAAAAAAAAAAA......',
    '.....BAAAAAAAAAA.......',
    '.......AAAAAAA.........',
  ]);
  const gems = [
    tile(['..oo...', '.oyJo..', 'oywwJo.', 'oJwJyo.', 'oyJyoo.', '.oyoH..', '..HH...']),
    tile(['..oo..', '.oyJo.', 'oyJwyo', 'oJwJyo', 'oyJyoH', '.oyoH.', '..HH..']),
    tile(['.oo.', 'oyJo', 'oJyo', 'owyo', 'oJyo', 'oyoH', '.HH.']),
  ];
  function glint(x, y, n, k) {
    if (n <= 0) return;
    ink(k, x - n, y, 1 + 2 * n, 1);
    ink(k, x, y - n - 0.5, 1, 2 + 2 * n);
  }
  function pop(x, y, a, key) {
    const d = 1 - (1 - a) ** 3;
    if (a < 0.48) {
      glint(x, y, round(3 * (1 - a * 2)), dark ? 'w' : 'o');
    }
    for (let j = 0; j < 6; j++) {
      const h = (j * T) / 6 + 0.73 * key,
        r = (7 + (j % 3) * 2) * d;
      const px = x + r * cos(h),
        py = y + r * sin(h) - a * 6 + a * a * 7;
      if (a > 0.64 + (j % 3) * 0.125) continue;
      const k = dark ? (j % 2 ? 'J' : 'w') : j % 2 ? 'o' : 'y';
      if (j % 3 === 0 && a < 0.58) glint(px, py, 1, k);
      else ink(k, px, py, a < 0.39 ? 1.5 : 1, a < 0.39 ? 1.5 : 1);
    }
  }

  // Fit different runway lengths by joining rock cels below a continuous ice lip.
  const shards = tile([
    '........w..........',
    '.......wpr.....c...',
    '...c...wpr.....pr..',
    '..wp...pprb...wpr..',
    '..wpr..pprb...ppr..',
    '..wpr.rprrb..pprb..',
    '..prr.rprrb..prrb..',
    '.wprrbprrrb.prrrb..',
    '.pprrbrrrbb.rrrbb..',
    '.prrbbrrbbbrrrbbb..',
    'brrbbbbbbbbbbbbbbb.',
  ]);
  const flower = tile(['....o...', '...oyr..', '....b...', '..t.s..t', '.ts.stt.', '...ss...', '....s...']);
  const reed = tile(['...i....', '...m..m.', '.i.t..t.', '.m.s.t..', '..tsDs..', '...Ds...']);
  function rock(r, x, y, t) {
    const w = r.right - r.left,
      count = Math.ceil(w / 32);
    for (let j = 0; j < count; j++) {
      const k = r.id * 7 + j,
        variant = [0, 2, 1, 0, 1, 2, 0, 1][k % 8],
        cel = crag[variant];
      const start = x + 2 + (j * (w + 2 - cel.width)) / (count - 1);
      const depth = 1.15 + 0.45 * sin(k * 7.7);
      ctx.drawImage(
        cel,
        sx(start - 2),
        sx(y - (variant === 1 ? 4 : 3) * depth),
        sx(cel.width),
        sx(cel.height * depth),
      );
      for (let h = 0; h < 3; h++) {
        const px = start + 5 + mod(11 * k + 9 * h, 23),
          py = y + 10 * depth + 1 + ((k * h) % 5) + sin(t * 2 + k + 3 * h);
        ink('B', px, py, 1 + (h % 2), 2);
        ink('E', px, py, 1, 1);
      }
    }
    ink('F', x, y, w, 1);
    ink('E', x + 1, y + 1, w - 2, 1);
    for (let j = 0; j < w - 5; j += 7)
      ink((j + r.id) % 3 ? '#effbff' : 'E', x + 2 + j, y, 1 + ((j + r.id) % 4), 1);
    if (r.id % 3 === 0) stamp(reed, x + 6, y - 6);
    if (r.id % 3 === 1) stamp(flower, x + w - 15, y - 7);
    if (r.spikes !== undefined) stamp(shards, x + r.spikes - r.left - 9, y - 11);
  }
  function pebble(x, y, t) {
    const phase = mod(t, 1),
      v = [0, 0, 1, 2, 1, 0, 0, 0][floor(8 * phase)];
    const g = gems[v];
    stamp(g, x - g.width / 2, y - 3.5);
    if (phase > 0.74) glint(x + 2, y - 3, 1, 'w');
  }
  function planet(x, y, q, t) {
    function ring(front) {
      for (let i = 0; i <= 100; i++) {
        const a = (i / 100) * PI + (front ? 0 : PI),
          dx = 17.7 * cos(a);
        const xx = x + round(dx) * q,
          yy = y + round(2.6 * sin(a) - 0.31 * dx) * q;
        ink(front && dx < -6 ? 'F' : front ? 'E' : 'C', xx, yy, q, q);
      }
    }
    function moon() {
      const a = x + 23 * q * sin((T * t) / 26),
        b = y - 5 * q * sin((T * t) / 26) + 6 * q * cos((T * t) / 26);
      ink('B', a, b, 3 * q, 2 * q);
      ink('C', a + 0.5 * q, b - q, 2 * q, 3 * q);
      ink('F', a, b, q, q);
    }
    ring(false);
    if (cos((T * t) / 26) < 0) moon();
    stamp(world, x - 10 * q, y - 9 * q, q);
    ring(true);
    if (cos((T * t) / 26) >= 0) moon();
  }
  function dragon(x, y, t, game, waiting) {
    idle = waiting;
    const air = !game.floor;
    const u = clamp(0.5 + game.vy / 456);
    const r = waiting ? 0 : mod(game.sinceLanding / 0.4, 1);
    flap = game.jumps === 2 ? clamp(1 - game.sinceLeap / 0.24) : 0;
    if (game.floor) {
      ctx.globalAlpha = 0.68;
      ink('B', x - 6, y, 12, 1);
      ink('A', x - 4, y, 8, 1);
      ctx.globalAlpha = 1;
    }
    if (flap > 0)
      for (let j = 0; j < 7; j++) {
        const d = 1 - flap;
        ink(j % 2 ? 'w' : 'F', x - 9 - (j + 2) * d * 2, y + 7 * d - 4 + j, 1 + 3 * flap, 1);
      }
    drake(x, y, t % 12, game.platformID, r, u, air);
  }
  function setup(pixels, night) {
    scale = pixels;
    dark = night;
    ctx.imageSmoothingEnabled = false;
  }
  return { setup, dragon, planet, rock, pebble, pop, ink, glint };
}
