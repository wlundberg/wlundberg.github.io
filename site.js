const $ = id => document.getElementById(id);
const root = document.documentElement;
const theme = $('theme');
function themeLabel() {
  const title = root.dataset.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
  theme.setAttribute('aria-label', title);
  theme.title = title;
}
themeLabel();
theme.addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('wl-theme', root.dataset.theme); } catch {}
  themeLabel();
});

if ($('about')) {
  const contact = document.querySelector('nav a[href="#contact"]');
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
$('cite')?.addEventListener('click', () => {
  $('bib-status').textContent = '';
  $('cite-dialog').showModal();
});
function initExplorer(explorer) {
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
    $('track-description').textContent = kind === 'P'
      ? 'Four sources connect to the start of this lane. It runs through all nine layers and ends next to both X and Y.'
      : 'Six sources connect to the start of this lane. It runs through all nine layers and ends next to '+kind+' only.';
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
const explorer = document.querySelector('.explorer');
if (explorer) initExplorer(explorer);

function copyButton(button, source, status, message) {
  let clear;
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
