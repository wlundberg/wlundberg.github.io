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
  let hovering = false;
  let keyboardFocus = false;
  let swipe;
  let timer;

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
    }, 7000);
  }
  function preview(showGraph, manual = true) {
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
      schedule();
    }).observe(feature);
  }
  document.addEventListener('visibilitychange', schedule);
  motion.addEventListener('change', schedule);
  for (const modal of document.querySelectorAll('dialog')) {
    modal.addEventListener('toggle', schedule);
    modal.addEventListener('close', () => {
      // A dialog restores focus to its opener, even after a mouse click.
      keyboardFocus = false;
      schedule();
    });
  }
  if ('registerProperty' in CSS && CSS.supports('mask-image', 'radial-gradient(black, transparent)')) {
    feature.classList.add('radial');
  }
  play.hidden = false;
  schedule();
})();
