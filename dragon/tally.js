// Ink contours in a 42 x 62 cell. The inside of a numeral is a second, reversed cut.
const contours = [
  'M22 1Q43 1 41 26Q42 59 18 60Q-2 58 2 26Q6 1 22 1ZM22 14Q16 14 16 32Q15 48 19 47Q26 47 27 30Q29 14 22 14Z',
  'M2 16L20 2 34 3 28 45 38 45 37 58 3 60 5 47 13 47 17 21 5 29Z',
  'M1 18Q4 1 25 1Q43 0 41 18Q40 30 18 45L40 42 37 58 2 60 1 47Q28 21 25 16Q21 10 16 23Z',
  'M2 7Q28 -2 39 3L39 15 26 27Q44 28 39 44Q33 67 1 56L3 41Q25 51 24 39L10 37 12 28 24 15 3 20Z',
  'M18 1L4 2 1 39 20 41 18 60 33 58 35 41 42 40 42 27 35 28 38 7 23 9 21 28 14 28Z',
  'M7 4L41 1 38 16 18 16 17 23Q44 19 39 43Q34 67 1 56L3 41Q26 51 25 39Q25 32 4 36Z',
  'M41 7Q11 -13 2 26Q-4 59 21 60Q40 61 41 37Q39 19 17 25Q18 10 37 20ZM16 39Q18 33 26 36Q30 49 19 47Q16 45 16 39Z',
  'M3 4L41 1 39 15Q20 42 23 59L5 60Q7 39 24 17L1 20Z',
  'M24 1Q51 2 35 28Q51 60 19 60Q-11 60 8 29Q-4 4 24 1ZM19 15Q15 20 23 24Q32 17 24 14ZM20 36Q10 48 22 48Q31 47 20 36Z',
  'M1 22Q1 2 23 1Q47 0 40 35Q36 68 3 57L7 43Q25 51 25 35Q1 40 1 22ZM16 21Q19 27 27 22Q28 10 20 14Q15 15 16 21Z',
];
export function tally(host) {
  let last = -1,
    show = null;
  return (value, reduced, clear = false) => {
    if (value === last && !clear) return;
    const gained = value > last;
    last = value;
    show?.cancel();
    if (clear || !gained || !value) {
      host.style.opacity = 0;
      return;
    }
    const digits = String(value),
      ink = Array.from(
        digits,
        (n, i) =>
          '<path fill-rule="evenodd" transform="translate(' +
          (i * 44 + 6) +
          ' 4)" d="' +
          contours[+n] +
          '"/>',
      ).join('');
    const W = digits.length * 44 + 11;
    host.innerHTML =
      '<img alt="" src="./plumage.svg"/><svg role="img" aria-label="' +
      value +
      ' gold birds" viewBox="0 0 ' +
      W +
      ' 74" style="width:' +
      W / 74 +
      'em"><defs><linearGradient id="ochre" x2="0" y2="1"><stop stop-color="#fffad4"/><stop offset=".12" stop-color="#fff075"/><stop offset=".45" stop-color="#ffbd1a"/><stop offset=".84" stop-color="#ff7303"/><stop offset="1" stop-color="#f64404"/></linearGradient></defs><g stroke-linejoin="round"><g stroke="#210d11" stroke-width="6" transform="translate(0 4)">' +
      ink +
      '</g><g stroke="#260d11" stroke-width="5" fill="#8f2606">' +
      ink +
      '</g><g fill="#fff6ae">' +
      ink +
      '</g><g fill="url(#ochre)" transform="translate(0 1.8)">' +
      ink +
      '</g></g></svg>';
    host.style.opacity = 0;
    show = host.animate(
      [
        { opacity: 1, transform: reduced ? 'none' : 'scale(1.13)' },
        { opacity: 1, transform: 'none', offset: 0.11 },
        { opacity: 1, offset: 0.71 },
        { opacity: 0 },
      ],
      { duration: 970, easing: 'ease-out' },
    );
  };
}
