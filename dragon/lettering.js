// Seven rows per letter. Render the faces and the stepped bevel into a single
// transparent sprite so that the title can scale without a font request.
const letters = {
  P: '111110 110011 110011 111110 110000 110000 110000',
  E: '111111 110000 110000 111110 110000 110000 111111',
  B: '111110 110011 110011 111110 110011 110011 111110',
  L: '110000 110000 110000 110000 110000 110000 111111',
  D: '111110 110011 110011 110011 110011 110011 111110',
  A: '011110 110011 110011 111111 110011 110011 110011',
  S: '011111 110000 110000 011110 000011 000011 111110',
  H: '110011 110011 110011 111111 110011 110011 110011',
  G: '011110 110011 110000 110111 110011 110011 011110',
  M: '1100011 1110111 1111111 1101011 1100011 1100011 1100011',
  O: '011110 110011 110011 110011 110011 110011 011110',
  V: '110011 110011 110011 110011 110011 011110 001100',
  R: '111110 110011 110011 111110 111100 110110 110011',
  U: '110011 110011 110011 110011 110011 110011 011110',
};
export function logo(text) {
  const sprite = document.createElement('canvas');
  const g = sprite.getContext('2d');
  let cursor = 3;
  const pixels = [];
  let warm = text === 'DASH' || text === 'OVER' || text === 'PAUSED';
  for (const c of text) {
    if (c === ' ') {
      cursor += 9;
      warm = true;
      continue;
    }
    const lines = letters[c].split(' ');
    lines.forEach((row, y) =>
      [...row].forEach((bit, x) => {
        if (bit === '1') pixels.push([cursor + x * 3, 3 + y * 3, warm]);
      }),
    );
    cursor += lines[0].length * 3 + 4;
  }
  sprite.width = cursor - 1;
  sprite.height = 32;
  function paint(x, y, w, h, fill) {
    g.fillStyle = fill;
    g.fillRect(x, y, w, h);
  }
  for (const [x, y] of pixels) paint(x - 3, y - 3, 9, 14, '#101735');
  // Keep the counters of closed letters legible at phone sizes.
  const inside = (x, y) => pixels.some(([a, b]) => a === x && b > y);
  for (const [x, y, gold] of pixels) paint(x, y, 3, inside(x, y) ? 5 : 8, gold ? '#a44432' : '#415789');
  for (const [x, y, gold] of pixels) paint(x, y, 3, inside(x, y) ? 4 : 6, gold ? '#e37435' : '#80a2cf');
  for (const [x, y, gold] of pixels) {
    const color = gold
      ? ['#fff0a1', '#ffdc6b', '#ffc548', '#ffb43f']
      : ['#ffffff', '#fffef6', '#e4f6ff', '#c6e4ff'];
    paint(x, y, 3, 3, color[Math.floor((y - 3) / 6)]);
    if (!pixels.some(([a, b]) => a === x && b === y - 3)) paint(x, y, 3, 1, gold ? '#fff5b4' : '#fff');
  }
  return sprite;
}
