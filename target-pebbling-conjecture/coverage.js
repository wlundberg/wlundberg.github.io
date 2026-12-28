// The X_i and Y_j lanes of Figure 4, with rows and columns numbered from zero.
(() => {
  const figure = document.getElementById('coverage');
  const lane = {x: 0, y: 2};
  const cells = {};
  for (const id of ['x', 'y', 'both']) {
    const grid = document.getElementById(id + '-grid');
    cells[id] = Array.from({length: 9}, () => grid.appendChild(document.createElement('span')));
  }

  function update() {
    document.getElementById('x-index').textContent = lane.x;
    document.getElementById('y-index').textContent = lane.y;
    for (let k = 0; k < 9; k++) {
      const dot = Math.floor(k / 3) !== lane.x;
      const ring = k % 3 !== lane.y;
      cells.x[k].classList.toggle('dot', dot);
      cells.y[k].classList.toggle('ring', ring);
      cells.both[k].classList.toggle('dot', dot);
      cells.both[k].classList.toggle('ring', ring);
      cells.both[k].textContent = dot || ring ? '' : 's';
    }
    document.getElementById('miss').textContent =
      'Both lanes miss the source in row ' + lane.x + ', column ' + lane.y + '.';
  }

  for (const control of figure.querySelectorAll('button')) {
    control.addEventListener('click', () => {
      const {lane: key, step} = control.dataset;
      lane[key] = (lane[key] + Number(step) + 3) % 3;
      update();
    });
  }
  update();
  figure.hidden = false;
})();
