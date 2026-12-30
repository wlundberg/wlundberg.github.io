// Compare the source incidences in Section 6.2. The grids show direct edges only.
(() => {
  const figure = document.getElementById('coverage');
  const targets = figure.querySelectorAll('[data-target]');
  const first = document.getElementById('x-index');
  const second = document.getElementById('y-index');
  const terminal = document.getElementById('second-terminal');
  const secondControls = terminal.closest('[role="group"]');
  const hint = figure.querySelector('.lane-hint');
  const splitHint = hint.textContent;
  const grids = {};
  for (const id of ['x', 'y', 'both']) {
    const grid = document.getElementById(id + '-grid');
    grids[id] = Array.from({length: 9}, () => grid.appendChild(document.createElement('span')));
  }

  let split = true;
  let row = 0;
  let column = 2;
  let otherRow = 2;

  function update() {
    const index = split ? column : otherRow;
    for (const button of targets) {
      button.setAttribute('aria-pressed', (button.dataset.target === 'split') === split);
    }
    first.textContent = row;
    second.textContent = index;
    terminal.textContent = split ? 'Y' : 'X';
    secondControls.setAttribute('aria-label', 'Second lane to ' + terminal.textContent);
    hint.textContent = split ? splitHint : 'Arrows skip the other selected lane.';

    for (let k = 0; k < 9; k++) {
      const r = Math.floor(k / 3);
      const dot = r !== row;
      const ring = split ? k % 3 !== column : r !== otherRow;
      grids.x[k].classList.toggle('dot', dot);
      grids.y[k].classList.toggle('ring', ring);
      grids.both[k].classList.toggle('dot', dot);
      grids.both[k].classList.toggle('ring', ring);
      grids.both[k].textContent = dot || ring ? '' : 's';
    }
    document.getElementById('miss').textContent = split
      ? `Both entrances miss the source in row ${row}, column ${column}.`
      : `One lane misses row ${row}, the other row ${otherRow}. Together they cover all nine sources.`;
  }

  for (const button of targets) {
    button.addEventListener('click', () => {
      split = button.dataset.target === 'split';
      if (!split && otherRow === row) otherRow = (row + 1) % 3;
      update();
    });
  }

  for (const button of figure.querySelectorAll('[data-lane][data-step]')) {
    button.addEventListener('click', () => {
      const step = Number(button.dataset.step);
      const next = index => (index + step + 3) % 3;
      // The two paths to X must omit distinct rows. Skip the other lane.
      if (button.dataset.lane === 'x') {
        row = next(row);
        if (!split && row === otherRow) row = next(row);
      } else if (split) {
        column = next(column);
      } else {
        otherRow = next(otherRow);
        if (otherRow === row) otherRow = next(otherRow);
      }
      update();
    });
  }
  update();
  figure.hidden = false;
})();
