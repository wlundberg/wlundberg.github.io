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
    explorer.classList.toggle('strong-lines', strong);
  });
  button.addEventListener('click', () => choose(explorer.classList.contains('strong-lines') ? 'normal' : 'strong'));
  button.hidden = false;
}
initTheme();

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

function initExplorer(explorer) {
  labelGraph(explorer.querySelector('.graph'));
  const modes = explorer.querySelectorAll('.choices button');
  const layerControl = $('layer');
  const layeredParts = explorer.querySelectorAll('[data-layer]');
  function selectLayer() {
    const value = layerControl.value;
    $('layer-number').textContent = value;
    layerControl.setAttribute('aria-valuetext', value+' of 9');
    for (const part of layeredParts) part.classList.toggle('selected', part.dataset.layer === value);
  }
  layerControl.addEventListener('input', selectLayer);
  const trackControl = $('track');
  const trackParts = explorer.querySelectorAll('[data-track]');
  const endpoints = explorer.querySelectorAll('[data-ends]');
  function selectTrack() {
    const track = laneOrder[Number(trackControl.value)];
    const kind = 'XYP'[Math.floor(track/3)];
    const name = kind + '₀₁₂'[track%3];
    $('track-name').textContent = name;
    trackControl.setAttribute('aria-valuetext', 'Lane '+kind+' '+(track%3));
    for (const part of trackParts) part.classList.toggle('traced', part.dataset.track === String(track));
    for (const node of endpoints) node.classList.toggle('linked', node.dataset.ends.split(' ').includes(String(track)));
    $('track-description').textContent = 'This lane links one vertex in each of layers 1–9. ' + (kind === 'P'
      ? 'Four sources connect to its start. Its end connects to both X and Y.'
      : 'Six sources connect to its start. Its last vertex has just one neighbor in layer 10, '+kind+'.');
  }
  trackControl.addEventListener('input', selectTrack);
  function highlight(mode) {
    explorer.dataset.mode = mode;
    for (const button of modes) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
    for (const p of explorer.querySelectorAll('[data-part]')) p.hidden = p.dataset.part !== mode;
  }
  for (const button of modes) button.addEventListener('click', () => highlight(button.dataset.mode));
  $('view-graph').addEventListener('click', () => {
    layerControl.value = '1';
    selectLayer();
    trackControl.value = '0';
    selectTrack();
    highlight('all');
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
