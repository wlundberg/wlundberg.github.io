const $ = id => document.getElementById(id);
// Explicit choices override system preferences and carry across pages and tabs.
function preference(key, media, on, off, render) {
  const system = window.matchMedia?.(media);
  let choice;
  function apply() {
    const manual = choice === on || choice === off;
    render(manual ? choice === on : !!system?.matches, manual ? choice : 'system');
  }
  function restore() {
    try { choice = localStorage.getItem(key); } catch {}
    apply();
  }
  restore();
  system?.addEventListener?.('change', apply);
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) restore();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) restore();
  });
  return value => {
    choice = value;
    try {
      if (value === 'system') localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {}
    apply();
  };
}

function initTheme() {
  const root = document.documentElement;
  const button = $('theme');
  const menu = document.createElement('label');
  menu.className = 'theme-options';
  menu.title = 'Theme options';
  menu.innerHTML = `
    <svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>
    <select aria-label="Theme preference">
      <option value="system">System</option>
      <option value="light">Light</option>
      <option value="dark">Dark</option>
    </select>`;
  const select = menu.querySelector('select');
  const choose = preference('wl-theme', '(prefers-color-scheme: dark)', 'dark', 'light', (dark, choice) => {
    select.value = choice;
    const theme = dark ? 'dark' : 'light';
    if (root.dataset.theme !== theme) {
      root.classList.add('switching-theme');
      root.dataset.theme = theme;
      // Resolve the new colors before restoring interaction transitions.
      void root.offsetWidth;
      root.classList.remove('switching-theme');
    }
    button.title = dark ? 'Switch to light theme' : 'Switch to dark theme';
    button.setAttribute('aria-label', button.title);
  });
  select.addEventListener('change', () => choose(select.value));
  button.addEventListener('click', () => choose(root.dataset.theme === 'dark' ? 'light' : 'dark'));
  button.after(menu);
  button.hidden = false;
}

function initContrast(explorer) {
  const button = $('graph-contrast');
  const choose = preference('wl-graph-contrast', '(prefers-contrast: more)', 'strong', 'normal', strong => {
    button.setAttribute('aria-pressed', String(strong));
    if (explorer.classList.contains('strong-lines') === strong) return;
    // Apply width, opacity and color in the same frame, even if a highlight
    // is fading. Restore transitions for the next change of highlight.
    explorer.classList.add('switching-contrast');
    explorer.classList.toggle('strong-lines', strong);
    void explorer.offsetWidth;
    explorer.classList.remove('switching-contrast');
  });
  button.addEventListener('click', () => choose(explorer.classList.contains('strong-lines') ? 'normal' : 'strong'));
  button.hidden = false;
}
initTheme();

// At 100%, v2 page 17 is 794 CSS pixels wide. Corollary 6.6 starts at
// y=394, Figure 5 at 515 and its caption ends at 1027. Leave room for
// the viewer toolbar and sidebar. The HTML fallback fits the whole page.
function initPaperLinks() {
  const links = document.querySelectorAll('a[data-figure-five], a[data-corollary]');
  if (!links.length) return;
  function frameLinks() {
    for (const link of links) {
      const [top, height] = link.hasAttribute('data-corollary') ? [386, 656] : [500, 580];
      const zoom = Math.floor(100 * Math.min((innerHeight - 80) / height, (innerWidth - 340) / 794));
      const view = zoom >= 50 && innerWidth > innerHeight ? `zoom=${zoom},0,${top}` : 'view=Fit';
      link.hash = 'page=17&' + view;
    }
  }
  frameLinks();
  window.addEventListener('resize', frameLinks);
}
initPaperLinks();

const contact = document.querySelector('nav a[href="#contact"]');
if (contact) {
  function markSection() {
    if (location.hash === '#contact') contact.setAttribute('aria-current','location');
    else contact.removeAttribute('aria-current');
    if (location.hash === '#details') $('details').open = true;
  }
  markSection();
  window.addEventListener('hashchange', markSection);
}

for (const modal of document.querySelectorAll('dialog')) {
  modal.querySelector('.close').addEventListener('click', () => modal.close());
  modal.addEventListener('click', e => {
    if (e.target === modal) modal.close();
  });
}
if ($('cite-dialog')?.showModal) {
  $('cite').addEventListener('click', () => {
    $('bib-status').textContent = '';
    $('cite-dialog').showModal();
  });
  $('cite').hidden = false;
  document.querySelector('.citation-fallback').remove();
}
// In the enlarged view, label Figure 5's source arm as layer 0.
// The remaining arms follow clockwise at 36-degree intervals.
function labelGraph(svg) {
  for (const target of svg.querySelectorAll('.graph-label')) target.setAttribute('y', '19');
  for (let layer = 0; layer <= 9; layer++) {
    const angle = layer * Math.PI / 5;
    const label = document.createElementNS(svg.namespaceURI, 'text');
    label.setAttribute('class', 'arm-label');
    label.setAttribute('aria-hidden', 'true');
    label.setAttribute('x', (201 * Math.sin(angle)).toFixed(4));
    label.setAttribute('y', (-201 * Math.cos(angle)).toFixed(4));
    label.dataset.layer = layer;
    label.textContent = String(layer);
    svg.append(label);
  }
}

// The native range handles touch, keyboard and pointer input. Its value
// drives the tick marks and graph together, before the next paint.
function markRange(input, names, select) {
  const marks = document.createElement('div');
  marks.className = 'marks';
  marks.setAttribute('aria-hidden', 'true');
  const ticks = names.map((name, i) => {
    const tick = document.createElement('span');
    tick.textContent = name;
    tick.style.left = (100 * i / (names.length - 1)) + '%';
    marks.append(tick);
    return tick;
  });
  input.before(marks);
  function update() {
    const index = input.valueAsNumber - Number(input.min);
    marks.style.setProperty('--at', ticks[index].style.left);
    ticks.forEach((tick, i) => {
      tick.className = i === index ? 'current' : i < index ? 'past' : '';
    });
    select(input.value, names[index]);
  }
  input.addEventListener('input', () => {
    input.closest('.explorer').classList.add('scrubbing');
    update();
  });
  return (value = input.min) => {
    input.value = value;
    update();
  };
}

// The standalone file and both website dialogs use the same highlighting rules.
function initHighlights(explorer) {
  labelGraph(explorer.querySelector('.graph'));
  const modes = explorer.querySelectorAll('.choices button');
  const layerControl = $('layer');
  const layeredParts = explorer.querySelectorAll('[data-layer]');
  const resetLayer = markRange(layerControl, Array.from({length:9}, (_,i) => i+1), value => {
    $('layer-number').textContent = value;
    layerControl.setAttribute('aria-valuetext', value+' of 9');
    for (const part of layeredParts) part.classList.toggle('selected', part.dataset.layer === value);
  });
  const trackControl = $('track');
  const trackParts = explorer.querySelectorAll('[data-track]');
  const endpoints = explorer.querySelectorAll('[data-ends]');
  const laneNames = laneOrder.map(track => 'XYP'[Math.floor(track/3)] + '₀₁₂'[track%3]);
  // Stack the three possible descriptions in one grid cell. Switching from
  // a short description to a longer one must never move a slider mid-drag.
  const descriptions = ['X','Y','P'].map(kind => {
    const text = document.createElement('span');
    text.dataset.kind = kind;
    text.textContent = 'This lane links one vertex in each of layers 1–9. ' + (kind === 'P'
      ? 'Four sources connect to its start. Its end connects to both X and Y.'
      : 'Six sources connect to its start. Its last vertex has just one neighbor in layer 10, '+kind+'.');
    $('track-description').append(text);
    return text;
  });
  const resetTrack = markRange(trackControl, laneNames, (value, name) => {
    const track = laneOrder[value];
    const kind = name[0];
    $('track-name').textContent = name;
    trackControl.setAttribute('aria-valuetext', kind+' '+(track%3));
    for (const part of trackParts) part.classList.toggle('traced', part.dataset.track === String(track));
    for (const node of endpoints) node.classList.toggle('linked', node.dataset.ends.split(' ').includes(String(track)));
    for (const text of descriptions) text.classList.toggle('current', text.dataset.kind === kind);
  });
  function highlight(mode) {
    explorer.classList.remove('scrubbing');
    explorer.dataset.mode = mode;
    for (const button of modes) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
    for (const p of explorer.querySelectorAll('[data-part]')) p.hidden = p.dataset.part !== mode;
  }
  for (const button of modes) button.addEventListener('click', () => highlight(button.dataset.mode));
  return ({layer, track, mode = 'all'} = {}) => {
    resetLayer(layer);
    resetTrack(track);
    highlight(mode);
  };
}

function initExplorer(explorer) {
  const resetHighlights = initHighlights(explorer);
  const reuse = $('reuse-figure');
  const credit = $('figure-credit');
  function showCredit(open) {
    reuse.setAttribute('aria-expanded', String(open));
    credit.hidden = !open;
    if (open) credit.scrollIntoView({block:'nearest', behavior:'instant'});
  }
  reuse.addEventListener('click', () => showCredit(credit.hidden));
  $('view-graph').addEventListener('click', () => {
    showCredit(false);
    resetHighlights();
    $('graph-dialog').showModal();
  });
  $('read-result').addEventListener('click', () => {
    $('graph-dialog').close();
    if (!$('details')) return;
    $('details').open = true;
    $('details').querySelector('summary').focus({preventScroll:true});
  });
}
// Keep the static figure and PDF link until both SVGs and the dialog are ready.
const explorer = document.querySelector('.explorer');
if (explorer && $('graph-dialog').showModal && explorer.querySelector('.vertex') &&
    $('view-graph').querySelector('.vertex')) {
  initExplorer(explorer);
  initContrast(explorer);
  $('view-graph').hidden = false;
  document.querySelector('.figure-fallback').remove();
}

function copyButton(button, source, status, message) {
  let clear;
  $(button).hidden = false;
  $(button).addEventListener('click', async () => {
    clearTimeout(clear);
    const text = $(source).textContent;
    let copied = false;
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents($(source));
      selection.removeAllRanges();
      selection.addRange(range);
      try { copied = document.execCommand('copy'); } catch {}
      if (copied) selection.removeAllRanges();
    }
    $(status).textContent = copied ? message : 'Text selected. Copy it with your keyboard.';
    clear = setTimeout(() => $(status).textContent = '', 3500);
  });
}
if ($('copy-email')) copyButton('copy-email', 'address', 'email-status', 'Copied');
if ($('copy-bib')) copyButton('copy-bib', 'bibtex', 'bib-status', 'BibTeX copied');
