(() => {
  const film = document.getElementById('pebble-film');
  const play = document.querySelector('.play-film');
  const dialog = document.getElementById('film-dialog');
  const [portrait, landscape] = film.querySelectorAll('source');
  const phone = matchMedia(portrait.media);
  // Opening the graph changes the page URL without reloading. Resolve the
  // relative paths now, before the graph can change their base directory.
  const portraitURL = portrait.src;
  const landscapeURL = landscape.src;
  const player = film.parentElement;
  let started = false;

  // Both edits have the same timeline. Share only the playback time in this tab.
  const positionKey = 'wl-one-more-pebble-time';
  const label = play.querySelector('.film-label');
  const originalLabel = label?.textContent;
  const originalName = play.getAttribute('aria-label');

  function savedPosition() {
    try { return Number(sessionStorage.getItem(positionKey)); }
    catch { return film.currentTime; }
  }

  function updateLabel(time) {
    // Short visits still save their exact position. Only the wording changes at 5s.
    const resume = Number.isFinite(time) && time >= 5 &&
      (!Number.isFinite(film.duration) || time < film.duration);
    const text = resume ? 'Resume video' : originalLabel;
    if (!label || label.textContent === text) return;
    label.textContent = text;
    play.setAttribute('aria-label', resume ? 'Resume video, One More Pebble' : originalName);
  }

  updateLabel(savedPosition());
  film.addEventListener('timeupdate', () => {
    if (started) updateLabel(film.currentTime);
  });

  function savePosition() {
    if (!started || !film.readyState || film.error) return;
    const time = film.ended || film.currentTime >= film.duration ? 0 : film.currentTime;
    updateLabel(time);
    try {
      if (time === 0) {
        sessionStorage.removeItem(positionKey);
      } else {
        sessionStorage.setItem(positionKey, String(time));
      }
    } catch {} // Playback still works when storage is disabled.
  }

  function restorePosition() {
    const time = savedPosition();
    if (time >= 0 && time < film.duration && time !== film.currentTime) {
      film.currentTime = time;
    }
  }

  for (const event of ['pause', 'seeked', 'ended']) {
    film.addEventListener(event, savePosition);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) savePosition();
  });
  window.addEventListener('pagehide', () => {
    savePosition();
    if (!film.paused) film.pause();
  });
  window.addEventListener('pageshow', event => {
    // Back or Forward can bring back a player with an older position.
    if (!event.persisted) return;
    updateLabel(savedPosition());
    if (started) restorePosition();
  });

  function selectCut() {
    const url = phone.matches ? portraitURL : landscapeURL;
    if (film.error || film.src !== url) film.src = url;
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
    if (!started || film.ended) {
      selectCut();
      player.classList.toggle('vertical-film', phone.matches);
    }
    if (!started) {
      started = true;
      // Seek only on first play. Metadata may still be loading after rotation
      // or on a slow connection. Keep play() in the original click gesture.
      if (film.readyState && film.currentSrc === film.src) restorePosition();
      else film.addEventListener('loadedmetadata', restorePosition, { once: true });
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

  // Prepare just the selected source. Leave the preview and player size
  // alone until the first click, in case the screen rotates before play.
  function prepareFilm() {
    if (started || film.hasAttribute('src') || document.hidden ||
        document.readyState !== 'complete' || !navigator.onLine) return;
    const connection = navigator.connection;
    if (connection?.saveData || ['slow-2g', '2g', '3g'].includes(connection?.effectiveType) ||
        matchMedia('(prefers-reduced-data: reduce)').matches) return;
    selectCut();
    film.preload = 'metadata';
  }

  if (!dialog) {
    // The inline video is hidden until play. Watch its preview with one
    // viewport of extra room above and below, recalculated on rotation.
    if (!('IntersectionObserver' in window)) return;
    let observer;
    function watchPreview() {
      observer?.disconnect();
      if (document.hidden || film.hasAttribute('src')) return;
      observer = new IntersectionObserver(([entry], current) => {
        if (!entry.isIntersecting) return;
        current.disconnect();
        prepareFilm();
      }, { rootMargin: window.innerHeight + 'px 0px' });
      observer.observe(play);
    }
    window.addEventListener('load', watchPreview, { once: true });
    window.addEventListener('resize', watchPreview);
    document.addEventListener('visibilitychange', watchPreview);
    return;
  }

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
      if (inView) prepareFilm();
      schedule();
    }).observe(feature);
  }
  window.addEventListener('load', () => {
    if (inView) prepareFilm();
  }, { once: true });
  document.addEventListener('visibilitychange', () => {
    if (inView) prepareFilm();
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
