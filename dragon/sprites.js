const { sin, cos, PI } = Math;
const TAU = 2 * PI;
export function tools(c) {
  function poly(color, ...p) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    c.closePath();
    c.fill();
  }
  function ellipse(color, x, y, w, h = w) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, TAU);
    c.fill();
  }
  function rect(color, x, y, w, h) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function glow(x, y, r, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color + 'df');
    g.addColorStop(0.38, color + '65');
    g.addColorStop(1, color + '00');
    rect(g, x - r, y - r, 2 * r, 2 * r);
  }
  function star(x, y, r, col) {
    poly(
      col,
      x,
      y - r,
      x + r * 0.23,
      y - r * 0.22,
      x + r * 0.75,
      y,
      x + r * 0.22,
      y + r * 0.2,
      x,
      y + r,
      x - r * 0.22,
      y + r * 0.2,
      x - r * 0.75,
      y,
      x - r * 0.2,
      y - r * 0.23,
    );
  }
  return { poly, ellipse, rect, glow, star };
}
export function paintObject(c, type, t, dark) {
  const { poly, rect, ellipse, glow, star } = tools(c);
  const navy = '#233148',
    ink = '#192237',
    gold = '#ec8b30',
    cream = '#ffea95',
    red = '#e44035',
    light = '#fff9ce';
  if (type === 'coin') {
    glow(0, 0, 70, '#ffb329');
    const stretch = 0.86 + 0.14 * cos(t * 5);
    c.scale(stretch, 1);
    ellipse('#ab4817', 0, 3, 33);
    ellipse('#fff7ab', 0, 0, 33);
    ellipse('#ffae17', 0, 1, 29);
    ellipse('#e57211', 0, 0, 23);
    ellipse('#ffad0f', 0, 3, 22);
    star(0, -1, 26, '#fff89a');
    star(-1, -5, 15, '#fffef3');
    star(21, -22, 11 + 6 * sin(6 * t), '#fff');
    return;
  }
  if (type === 'gate') {
    // Carved obsidian sentinel, 2.2 metres wide.
    rect(ink, -106, -45, 212, 45);
    rect('#40606a', -105, -39, 201, 24);
    rect(navy, -97, -38, 179, 35);
    rect(ink, -91, -228, 182, 193);
    rect('#37495a', -83, -224, 165, 184);
    for (const s of [-1, 1]) {
      c.save();
      c.scale(s, 1);
      poly(ink, 0, -201, 106, -259, 94, -112, 59, -49, 0, -82);
      poly('#556877', 0, -199, 99, -242, 77, -168, 13, -135);
      poly('#274458', 0, -193, 77, -210, 59, -156, 10, -129);
      poly('#b34b24', 2, -185, 103, -244, 104, -210, 0, -153);
      poly('#ffc344', 0, -200, 109, -255, 99, -225, 0, -169);
      poly(cream, 0, -198, 109, -255, 105, -245, 0, -192);
      poly('#ffd277', 100, -165, 87, -95, 57, -56, 58, -76);
      poly(gold, 84, -128, 58, -61, 27, -52, 42, -101);
      poly('#8198a0', 90, -179, 107, -167, 96, -145, 88, -105, 72, -111, 85, -143);
      glow(45, -144, 72, '#eb2824');
      poly('#ff4a2d', 10, -136, 76, -166, 59, -130, 23, -122);
      poly('#ffeb92', 19, -136, 68, -155, 51, -135, 27, -130);
      poly(cream, 30, -100, 24, -58, 54, -109);
      poly('#eb7228', 0, -88, 28, -111, 11, -141, 0, -147);
      c.restore();
    }
    poly('#ffda6d', 0, -225, 19, -193, 0, -156, -19, -193);
    poly('#c14a1d', 0, -215, 9, -192, 0, -174, -9, -192);
    poly('#f03f24', 0, -78, 13, -63, 0, -48, -13, -63);
    glow(0, -62, 32, '#ff6032');
    rect('#c59350', -109, -47, 218, 8);
    return;
  }
  if (type === 'bar') {
    // The gold arrow repeated on each lane is the leap cue.
    for (const x of [-427, -142, 142, 427]) {
      rect(navy, x - 21, -109, 42, 110);
      rect('#866458', x - 16, -102, 11, 101);
      rect(gold, x - 25, -104, 50, 12);
      rect(cream, x - 24, -109, 48, 6);
      rect('#793423', x - 25, -22, 50, 15);
    }
    rect('#702d2e', -441, -78, 882, 62);
    rect('#bd332e', -440, -73, 880, 47);
    rect('#eb5536', -440, -75, 880, 18);
    rect('#ffb749', -442, -82, 884, 10);
    rect(cream, -440, -83, 880, 4);
    for (let i = -2; i <= 2; i++) {
      const x = i * 142;
      if (i % 2 !== 0) continue;
      c.save();
      c.translate(x, -53);
      poly('#611e30', -55, 0, 0, -56, 55, 0, 0, 50);
      poly('#ffa230', -50, 0, 0, -52, 50, 0, 0, 45);
      poly('#a32231', -44, 0, 0, -45, 44, 0, 0, 39);
      poly(light, -28, 3, 0, -30, 28, 3, 18, 14, 0, -6, -18, 14);
      c.restore();
      for (const s of [-1, 1])
        for (let j = 0; j < 2; j++) {
          const a = x + s * (64 + j * 34);
          poly('#ffbd56', a - 14, -32, a + 5, -65, a + 22, -65, a + 3, -32);
        }
    }
    return;
  }
  if (type === 'bird') {
    const flap = sin(t * 12);
    for (const s of [-1, 1]) {
      c.save();
      c.scale(s, 1);
      const v = flap * 64 - 16;
      for (let i = 0; i < 5; i++) {
        let x = 157 - i * 14;
        poly(ink, 9, -14, 68, v * 0.6 - 16, x + 6, v + i * 12, x - 24, v + 16 + i * 13, 23, 20);
        poly(
          i % 2 ? '#a82c42' : '#ce4140',
          14,
          -17,
          64,
          v * 0.65 - 16,
          x,
          v + i * 12,
          x - 28,
          v + 11 + i * 13,
          22,
          17,
        );
      }
      poly('#f66438', 20, -11, 68, v * 0.68 - 20, 144, v + 4, 62, v * 0.6 + 9, 20, 19);
      poly('#ffbe53', 20, -14, 68, v * 0.68 - 23, 146, v + 4, 63, v * 0.5 - 9);
      poly(navy, 0, -27, 46, -46, 29, 18, 0, 40);
      poly('#f96827', 4, -13, 36, -26, 20, -2, 7, -4);
      ellipse('#fff682', 15, -9, 5);
      poly(cream, 10, 21, 24, 18, 24, 38, 19, 29, 10, 35);
      c.restore();
    }
    poly('#fff081', -11, 4, 0, -8, 11, 4, 0, 26);
    glow(0, -8, 33, '#f23422');
  }
}
