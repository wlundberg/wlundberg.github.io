// Painted roadside silhouettes. All dimensions use a 300-unit height.
// The small brush marks are seeded so cached poses keep the same details.
export function drawProp(ctx, kind, dark, time = 0) {
  ctx.save();
  let seed = 134333;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const c = (day, night) => (dark ? night : day);
  const leaf = dark
    ? ['#112543', '#153650', '#13505d', '#197074', '#329287', '#6dcba3']
    : ['#123f45', '#125e52', '#208458', '#5aa442', '#99c942', '#dce76a'];
  const gold = c('#ffcc53', '#ec973c'),
    brass = c('#c06f2a', '#9b4c29');
  const glint = c('#fff5b1', '#ffdc7b');
  function path(color, d) {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(d));
  }
  function dot(color, x, y, rx, ry = rx, angle = 0) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    ctx.fill();
  }
  function stripe(x0, x1, ...stops) {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    stops.forEach(([at, col]) => g.addColorStop(at, col));
    return g;
  }
  function flowers(x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    for (let i = 0; i < 34; i++) {
      const u = rand() * 2 - 1;
      const h = 7 + (1 - Math.abs(u) * 0.6) * rand() * 24;
      const a = u * 24,
        b = a + u * (8 + 10 * rand()) - 4 + rand() * 8;
      path(leaf[1 + (i % 4)], `M${a - 4} 0 Q${a - 5} ${-h * 0.6} ${b} ${-h} L${a + 4} 0Z`);
    }
    for (let i = 0; i < 9; i++) {
      const u = rand() * 2 - 1;
      const col = [c('#ffe797', '#ffb254'), c('#ff6260', '#df5079'), c('#fffad9', '#c9deff')][i % 3];
      const a = u * 30,
        b = -8 - rand() * 19;
      for (let j = 0; j < 5; j++) {
        const t = j * Math.PI * 0.4;
        dot(col, a + Math.cos(t) * 2, b + Math.sin(t) * 2, 2.1, 1.5, t);
      }
      dot(brass, a, b, 1.2);
    }
    ctx.restore();
  }

  function cypress() {
    // Tall tapered crown with small lateral breaks at the branch tips.
    const outline =
      'M8 -300 Q8 -275 17 -255 L17 -263 Q30 -221 27 -197 L31 -203 Q40 -171 34 -146 L40 -152 Q48 -123 38 -101 L43 -105 Q38 -64 5 -67 Q-29 -59 -38 -89 L-34 -88 Q-47 -112 -39 -133 L-36 -124 Q-38 -162 -28 -188 L-27 -179 Q-25 -207 -15 -229 L-15 -222 Q-10 -251 0 -269 L1 -258Z';
    path(c('#743d30', '#302839'), 'M-9 -44 Q-4 -79 -12 -109 L9 -109 Q3 -80 9 -44Z');
    path(leaf[0], outline);
    ctx.save();
    ctx.clip(new Path2D(outline));
    path(leaf[1], 'M-60 -300H17 C11 -225 37 -176 13 -130 L25 -142 Q20 -100 -29 -69 H-60Z');
    path(leaf[2], 'M-58 -300H8 Q0 -253 12 -233 L5 -238 C25 -171 -2 -169 2 -143 L9 -153 Q2 -124 -45 -96Z');
    path(
      leaf[3],
      'M-63 -300H7 L0 -266 Q2 -230 -13 -192 L-8 -201 Q-12 -169 -20 -159 L-17 -170 Q-28 -152 -44 -110Z',
    );
    path(leaf[4], 'M-60 -300H9 Q-15 -200 -19 -200 L-25 -169 L-44 -129Z');
    for (let i = 0; i < 213; i++) {
      const y = rand() * 220 - 299;
      const r = 8 + Math.sin((y + 300) * 0.0057) * 37;
      const u = rand() * 2 - 1;
      const x = u * r + 4;
      const shade = Math.max(0, Math.min(5, Math.round(2.4 - u * 2.3 + rand() * 2 - 1)));
      dot(leaf[shade], x, y, 1 + rand() * 3, 3 + rand() * 8, u * 0.57 + 0.12);
    }
    ctx.restore();
    // Limestone amphora, its lips pick up the sky.
    const stone = stripe(
      -41,
      40,
      [0, c('#fece7e', '#686ba3')],
      [0.24, c('#fff2be', '#a6cbea')],
      [0.51, c('#fadc97', '#767db2')],
      [0.52, c('#d19364', '#4f508c')],
      [0.86, c('#ad6751', '#333a69')],
      [1, c('#ebad78', '#6b7baa')],
    );
    flowers(-12, -47, 0.92);
    flowers(23, -47, 0.7);
    path(
      stone,
      'M-41 -52H41 V-44L36 -39 Q33 -24 18 -17 V-10 L26 -7V0H-26V-7L-18 -10V-17 Q-33 -24 -36 -39L-41 -44Z',
    );
    path(c('#91443355', '#17223e88'), 'M-38 -44 H38 L32 -34 H-32 Z M-21 -20H21L18 -13H-18Z');
    path(c('#fffbd3', '#c8e3fc'), 'M-41 -52H40L9 -49H-41Z M-25 -7H11L-26 -4Z');
    path(leaf[1], 'M-34 -37 H34L32 -33H-32Z');
    for (let i = -2; i <= 2; i++) dot(gold, 12 * i, -35, 1.6);
    path(c('#fff5ce', '#adc5ea'), 'M-29 -31L-8 -31L-6 -19Q-20 -19 -29 -31');
  }

  function standard() {
    const iron = c('#153947', '#17213a');
    const metal = stripe(
      -8,
      8,
      [0, iron],
      [0.22, c('#589596', '#45638a')],
      [0.36, c('#2d6769', '#263955')],
      [0.57, iron],
      [1, iron],
    );
    const trim = stripe(
      -12,
      10,
      [0, brass],
      [0.29, glint],
      [0.5, gold],
      [0.65, brass],
      [1, c('#98452b', '#653444')],
    );
    path(metal, 'M-7 -245H7L9 -36L17 -26L19 -11L24 -8V0H-24V-8L-19 -11L-17 -26L-9 -36Z');
    path(trim, 'M-14 -34H14V-28H-14Z M-12 -50H12V-44H-12Z M-19 -13H19V-10H-19Z M-10 -201H10V-194H-10Z');
    path(iron, 'M-16 -224H73V-218H-16Z M6 -173 Q6 -210 46 -220L49 -218Q15 -206 10 -173Z');
    path(trim, 'M-18 -223H73V-221H-18Z M-10 -214H11V-208H-10Z');
    dot(gold, 74, -221, 5);
    dot(glint, 73, -223, 2);

    // Flowing swallowtail hanging from two straps.
    const wave = Math.sin((time * Math.PI * 2) / 3);
    const curl = wave * 6;
    ctx.save();
    ctx.translate(17, -216);
    path(gold, 'M4 -7H10V3H4Z M44 -7H50V3H44Z');
    const cloth = stripe(
      -3,
      59,
      [0, c('#ff8450', '#ed6046')],
      [0.24, c('#ff4836', '#c53146')],
      [0.7, c('#da2138', '#a12547')],
      [0.93, c('#a02643', '#751d42')],
      [1, c('#fd5c35', '#db3d4c')],
    );
    path(
      cloth,
      `M0 0 H54 C48 45 67 69 ${49 + curl} 131 L${25 + curl} 100 L${-4 + curl} 126 C10 74 -8 48 0 0Z`,
    );
    path(
      gold,
      `M1 0 H54V4H1Z M3 9Q-2 62 ${5 + curl} 95 L${-1 + curl} 118 L${25 + curl} 94 L${48 + curl} 122 Q60 88 53 53 Q56 85 ${47 + curl} 115 L${25 + curl} 87 L${4 + curl} 110 C12 86 -1 33 3 9Z`,
    );
    ctx.translate(27, 45);
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      path(gold, i % 2 ? 'M-2 -14L0 -20L2 -14Z' : 'M-3 -14L0 -24L3 -14Z');
    }
    dot(gold, 0, 0, 12);
    dot(c('#e93938', '#a2294d'), 0, 0, 9);
    dot(glint, 0, 0, 6.8);
    path(gold, 'M0 22L3 28L0 34L-3 28Z');
    ctx.restore();

    path(
      iron,
      'M-13 -225L-19 -235L-24 -273L-30 -277L-12 -287L0 -295L12 -287L30 -277L24 -273L19 -235L13 -225Z',
    );
    path(trim, 'M-30 -277H30L26 -273H-26Z M-20 -237H20L16 -233H-16Z M-13 -287L0 -295L12 -287Z');
    path(c('#447678', '#375977'), 'M-22 -280L-10 -286L-4 -286L-10 -280Z');
    dot(gold, 0, -296, 4);
    const glow = ctx.createRadialGradient(0, -255, 1, 0, -255, 44);
    glow.addColorStop(0, dark ? '#ff8b16eb' : '#ffb12888');
    glow.addColorStop(1, '#ffb32500');
    dot(glow, 0, -255, 44);
    path('#ffac33', 'M-20 -269H20L16 -240H-16Z');
    path('#ffed87', 'M-12 -269H12L10 -240H-10Z');
    path('#fffde4', 'M0 -268L8 -253L0 -241L-8 -253Z');
    path(iron, 'M-14 -270H-11L-9 -239H-12Z M11 -270H14L12 -239H9Z');
  }
  function umbrella() {
    const bark = c('#582f3a', '#242139'),
      umber = c('#914739', '#47354e'),
      warm = c('#cb7950', '#6c5283');
    // Branch forks against the sky, with the crown swept out to the east.
    path(
      bark,
      'M-48 0L-21 -15Q-22 -36 2 -76 Q10 -93 -35 -140L-92 -174L-146 -199L-135 -205L-85 -184L-88 -210L-80 -213L-74 -181L-24 -152L-48 -218L-32 -214L-8 -160L16 -140L24 -168L15 -221L26 -224L35 -185L59 -225L72 -216L40 -158L38 -124L82 -155L99 -198L108 -196L99 -166L164 -198L169 -188L92 -143L42 -96Q36 -65 15 -38L16 -13L40 0Z',
    );
    path(
      umber,
      'M-37 -2L-15 -16Q-15 -34 9 -80Q8 -114 -51 -158L-88 -178L-42 -159L-13 -138L-42 -211L-18 -169L9 -134L19 -123L31 -151L30 -112L50 -120L90 -151L139 -177L63 -125L29 -85Q24 -68 6 -45L0 -23L6 -6Z',
    );
    path(
      warm,
      'M-30 -3L-16 -14Q-14 -39 7 -67L16 -91L16 -70Q-5 -39 -7 -12Z M-69 -168Q-13 -147 12 -94Q-19 -143 -69 -168 M22 -118L27 -157L42 -189L31 -150Z',
    );
    path(bark, 'M26 -108Q18 -76 5 -63L20 -98L-9 -141L18 -116Z M13 -53L13 -23L22 -8L13 -13L7 -32Z');
    // Flat needles, layered canopies and small rim-lit clumps.
    function tuft(x, y, rx, ry, bright) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(rx / 80, ry / 40);
      path(
        leaf[0],
        'M-80 6Q-75 -6 -66 -6Q-65 -21 -50 -20 Q-35 -37 -14 -31 Q6 -44 30 -28 Q54 -28 58 -13 Q76 -13 80 7 Q64 23 43 20 Q37 31 16 26 Q-3 42 -27 29 Q-38 34 -53 21 Q-72 23 -80 6',
      );
      for (let i = 0; i < 56; i++) {
        const u = rand() * 2 - 1;
        const a = u * 68,
          b = (rand() - 0.59) * Math.sqrt(1 - u * u) * 49;
        dot(leaf[1], a, b, rand() * 8 + 9, rand() * 6 + 5, -0.06);
      }
      path(
        leaf[bright - 1],
        'M-80 6Q-75 -6 -66 -6Q-65 -21 -50 -20 Q-35 -37 -14 -31 Q6 -44 30 -28 Q54 -28 58 -13 Q76 -13 77 5 Q62 7 28 -2 Q0 16 -13 8 Q-31 22 -41 8Q-57 14 -80 6Z',
      );
      for (let i = 0; i < 94; i++) {
        const u = rand() * 2 - 1;
        const a = u * 67,
          b = -Math.sqrt(1 - u * u) * 28 + rand() * 27 - 4;
        const shade = bright + (b + u * 6 < -21 ? 1 : 0) - (rand() > 0.68 ? 1 : 0);
        dot(leaf[shade], a, b, 3 + rand() * 10, 2 + rand() * 4, -0.17);
      }
      for (let i = 0; i < 46; i++) {
        const a = rand() * 116 - 60,
          b = rand() * 18 - 25 + a * 0.1;
        dot(leaf[bright + 1], a, b, 1.3 + rand() * 2, 1.3, -0.25);
      }
      ctx.restore();
    }
    tuft(88, -224, 84, 38, 3);
    tuft(-118, -202, 69, 32, 3);
    tuft(-47, -233, 91, 36, 3);
    tuft(41, -264, 99, 39, 4);
    tuft(127, -192, 66, 33, 3);
    tuft(47, -203, 58, 27, 3);
    tuft(-60, -189, 65, 26, 4);
    flowers(-25, -1, 1);
    flowers(26, 0, 1.28);
    flowers(1, 0, 0.68);
  }

  if (kind === 'pine') cypress();
  if (kind === 'banner') standard();
  if (kind === 'tree') umbrella();
  ctx.restore();
}
