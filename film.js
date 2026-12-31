(() => {
  const film = document.getElementById('pebble-film');
  const play = document.querySelector('.play-film');
  const dialog = document.getElementById('film-dialog');
  const [portrait, landscape] = film.querySelectorAll('source');
  const phone = matchMedia(portrait.media);
  const player = film.parentElement;

  // Choose the cut on play. Keep the same cut and position if the viewer
  // turns the phone or resizes the window during playback.
  if (dialog) {
    dialog.addEventListener('close', () => film.pause());
  } else {
    film.hidden = true;
    play.hidden = false;
  }
  play.addEventListener('click', () => {
    if (!film.hasAttribute('src') || film.ended) {
      const source = phone.matches ? portrait : landscape;
      if (film.src !== source.src) film.src = source.src;
      player.classList.toggle('vertical-film', phone.matches);
    }
    if (dialog) {
      dialog.showModal();
    } else {
      play.hidden = true;
      film.hidden = false;
      film.focus({preventScroll: true});
    }
    // Leave the native controls available if the browser blocks playback.
    film.play().catch(() => {});
  });

  const feature = document.querySelector('.feature');
  if (!feature) return;
  const graph = feature.querySelector('#view-graph');
  if (graph.hidden) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let inView = true;
  let timer;

  // Make one quiet introduction. Once a visitor takes control, stay there.
  function showGraph(show, manual = true) {
    clearTimeout(timer);
    feature.classList.toggle('manual', manual);
    feature.classList.toggle('show-graph', show);
  }
  function schedule() {
    clearTimeout(timer);
    if (!inView || document.hidden || motion.matches ||
        feature.matches('.manual, .show-graph, :focus-within') ||
        document.querySelector('dialog[open]')) return;
    timer = setTimeout(() => showGraph(true, false), 6000);
  }
  for (const control of [play, graph]) {
    const preview = () => showGraph(control === graph);
    control.addEventListener('focus', preview);
    control.addEventListener('click', preview);
    control.addEventListener('pointerover', event => {
      if (event.pointerType !== 'mouse') return;
      // Let the reader inspect the artwork. Hovering a link previews its view.
      if (event.target.closest('.board-preview, .graph')) clearTimeout(timer);
      else preview();
    });
    control.addEventListener('pointerleave', schedule);
  }
  let swipe;
  feature.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch') swipe = [event.clientX, event.clientY];
  });
  feature.addEventListener('pointercancel', () => { swipe = null; });
  feature.addEventListener('pointerup', event => {
    if (!swipe) return;
    const dx = event.clientX - swipe[0], dy = event.clientY - swipe[1];
    swipe = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > 1.5 * Math.abs(dy)) {
      showGraph(dx < 0);
    }
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.intersectionRatio >= .5;
      schedule();
    }, {threshold: .5}).observe(feature);
  }
  document.addEventListener('visibilitychange', schedule);
  motion.addEventListener('change', schedule);
  for (const modal of document.querySelectorAll('dialog')) {
    modal.addEventListener('toggle', schedule);
  }
  play.hidden = false;
  schedule();
})();
