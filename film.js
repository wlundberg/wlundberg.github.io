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
  const controls = feature.querySelector('.feature-switch');
  const options = controls.querySelectorAll('[aria-controls]');
  const cycle = controls.querySelector('.cycle');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');

  function select(index) {
    options.forEach((button, i) => {
      button.setAttribute('aria-pressed', i === index);
      document.getElementById(button.getAttribute('aria-controls')).inert = i !== index;
    });
  }
  function automatic(enabled) {
    feature.classList.toggle('cycling', enabled);
    const label = (enabled ? 'Pause' : 'Resume') + ' automatic switching';
    cycle.setAttribute('aria-label', label);
    cycle.title = label;
  }
  // The underline is also the clock. Pausing it freezes both the indicator
  // and the switch, including while the graph explorer or film is open.
  options.forEach((button, i) => {
    button.addEventListener('click', () => {
      automatic(false);
      select(i);
    });
    button.addEventListener('animationend', event => {
      if (event.animationName === 'feature-progress' && feature.classList.contains('cycling')) {
        select(1 - i);
      }
    });
  });
  cycle.addEventListener('click', () => automatic(!feature.classList.contains('cycling')));
  motion.addEventListener('change', () => automatic(!motion.matches));
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      feature.classList.toggle('offscreen', !entry.isIntersecting);
    }).observe(feature);
  }
  function tabVisibility() {
    feature.classList.toggle('background-tab', document.hidden);
  }
  document.addEventListener('visibilitychange', tabVisibility);
  tabVisibility();
  controls.hidden = false;
  play.hidden = false;
  automatic(!motion.matches);
})();
