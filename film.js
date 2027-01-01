(() => {
  const film = document.getElementById('pebble-film');
  const play = document.querySelector('.play-film');
  const dialog = document.getElementById('film-dialog');
  const [portrait, landscape] = film.querySelectorAll('source');
  const phone = matchMedia(portrait.media);
  const player = film.parentElement;
  let started = false;

  function selectCut() {
    const source = phone.matches ? portrait : landscape;
    if (film.error || film.src !== source.src) film.src = source.src;
    player.classList.toggle('vertical-film', phone.matches);
  }

  if (dialog) {
    dialog.addEventListener('close', () => film.pause());
  } else {
    film.hidden = true;
    play.hidden = false;
  }
  play.addEventListener('click', () => {
    // Recheck orientation on the first click. Keep the same cut and
    // position on resume, even if the viewer has since rotated the phone.
    if (!started || film.ended) selectCut();
    started = true;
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
  let inView = !('IntersectionObserver' in window);
  let hovering = false;
  let keyboardFocus = false;
  let swipe;
  let timer;

  // Warm the homepage player only after the page loads and its preview
  // is visible. Set the source first to avoid starting a second request.
  function prepareFilm() {
    if (started || film.hasAttribute('src') || document.hidden || !inView ||
        document.readyState !== 'complete' || !navigator.onLine) return;
    const connection = navigator.connection;
    if (connection?.saveData || ['slow-2g', '2g', '3g'].includes(connection?.effectiveType) ||
        matchMedia('(prefers-reduced-data: reduce)').matches) return;
    selectCut();
    film.preload = 'metadata';
  }

  // Keep one timer for both directions. Interaction only pauses this loop.
  function paused() {
    return motion.matches || document.hidden || !inView || hovering || swipe ||
      keyboardFocus || document.querySelector('dialog[open]');
  }
  function schedule() {
    clearTimeout(timer);
    if (paused()) return;
    timer = setTimeout(() => {
      if (!paused()) preview(!feature.classList.contains('show-graph'), false);
    }, 5000);
  }
  function preview(showGraph, manual = true) {
    // Start transitions on the first change, so the diagram never flashes on load.
    feature.classList.add('cycling');
    feature.classList.toggle('manual', manual);
    feature.classList.toggle('show-graph', showGraph);
    schedule();
  }

  for (const control of [play, graph]) {
    const select = () => preview(control === graph);
    control.addEventListener('focus', () => {
      keyboardFocus = control.matches(':focus-visible');
      select();
    });
    control.addEventListener('click', select);
    control.addEventListener('pointerover', event => {
      if (event.pointerType !== 'mouse') return;
      hovering = true;
      clearTimeout(timer);
      if (!event.target.closest('.board-preview, .graph')) select();
    });
    control.addEventListener('pointerleave', event => {
      if (event.pointerType !== 'mouse') return;
      hovering = false;
      schedule();
    });
  }
  feature.addEventListener('focusout', () => {
    keyboardFocus = false;
    schedule();
  });
  feature.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch') return;
    swipe = [event.clientX, event.clientY];
    clearTimeout(timer);
  });
  feature.addEventListener('pointercancel', () => {
    swipe = null;
    schedule();
  });
  feature.addEventListener('pointerup', event => {
    if (!swipe) return;
    const dx = event.clientX - swipe[0], dy = event.clientY - swipe[1];
    swipe = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > 1.5 * Math.abs(dy)) preview(dx < 0);
    else schedule();
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      prepareFilm();
      schedule();
    }).observe(feature);
  }
  window.addEventListener('load', prepareFilm, { once: true });
  document.addEventListener('visibilitychange', () => {
    prepareFilm();
    schedule();
  });
  motion.addEventListener('change', schedule);
  for (const modal of document.querySelectorAll('dialog')) {
    modal.addEventListener('toggle', schedule);
    modal.addEventListener('close', () => {
      // A dialog restores focus to its opener, even after a mouse click.
      keyboardFocus = false;
      schedule();
    });
  }
  play.hidden = false;
  schedule();
})();
