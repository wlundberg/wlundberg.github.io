// Track the gesture on the initiating control. A click count alone does
// not reliably identify keyboard activation of a link in Firefox.
function onGraphActivation(control, activate) {
  let pointer = false;
  control.addEventListener('pointerdown', () => { pointer = true; });
  control.addEventListener('pointercancel', () => { pointer = false; });
  control.addEventListener('keydown', () => { pointer = false; });
  control.addEventListener('click', event => {
    const fromPointer = pointer;
    pointer = false;
    activate(event, fromPointer);
  });
}

// The same URL opens a standalone page or restores an in-page explorer.
// Lane labels are mathematical names. The slider follows drawing order.
const graphCamera = (() => {
  const panel = $('graph-dialog');
  const opener = $('view-graph');
  if (!explorer?.querySelector('.vertex') ||
      (opener && (!panel.showModal || !opener.querySelector('.vertex')))) return null;

  const paths = {flat:'/graphs/j9/', spiral:'/graphs/j9/spiral/', rings:'/graphs/j9/rings/'};
  const titles = {
    flat:'Explore the graph J₉ · William Lundberg',
    spiral:'Explore J₉ in 3D · Spiral · William Lundberg',
    rings:'Explore J₉ in 3D · Rings · William Lundberg'
  };
  const lanes = laneOrder.map(n => 'XYP'[Math.floor(n/3)] + n%3);
  let updateTimer, feedbackTimer;
  const highlights = initExplorer(explorer);
  const camera = initGraphViews(explorer, undefined, scheduleUpdate);
  const copy = $('copy-graph');
  const label = copy.querySelector('span');

  function readView() {
    const params = new URLSearchParams(location.search);
    // The path wins on the two 3D pages. Older links selected the layout
    // with ?view= on the original page, sometimes alongside camera settings.
    const page = location.pathname.replace(/index\.html$/, '');
    const view = page === paths.flat ? params.get('view') : Object.keys(paths).find(key => paths[key] === page);
    const layout = view === 'spiral' || view === 'rings' ? view : 'flat';
    const layer = params.get('layer');
    const track = lanes.indexOf(params.get('lane')?.toUpperCase());
    const mode = params.get('mode');
    const state = {layout, mode:'all'};
    if (/^[1-9]$/.test(layer)) Object.assign(state, {mode:'layers', layer});
    else if (track >= 0) Object.assign(state, {mode:'lanes', track});
    else if (['sources','targets','layers','lanes'].includes(mode)) state.mode = mode;
    if (layout !== 'flat') {
      function number(key, min, max, fallback) {
        const raw = params.get(key);
        const value = Number(raw);
        return raw?.trim() && value >= min && value <= max ? value : fallback;
      }
      state.yaw = number('yaw', -3.142, 3.142);
      state.pitch = number('pitch', -3.142, 3.142);
      state.zoom = number('zoom', .75, 3, 1);
      state.x = number('x', -180, 180, 0);
      state.y = number('y', -180, 180, 0);
    }
    return state;
  }

  function linkForView() {
    const {layout, mode} = explorer.dataset;
    const url = new URL(paths[layout], location.origin);
    const params = url.searchParams;
    if (mode === 'layers') params.set('layer', $('layer').value);
    else if (mode === 'lanes') params.set('lane', lanes[$('track').valueAsNumber]);
    else if (mode !== 'all') params.set('mode', mode);
    if (layout !== 'flat') {
      const {yaw, pitch, zoom, x, y} = camera.position();
      const angle = n => +Math.atan2(Math.sin(n),Math.cos(n)).toFixed(5);
      if (yaw !== null) params.set('yaw', angle(yaw));
      if (pitch !== null) params.set('pitch', angle(pitch));
      if (zoom !== 1) params.set('zoom', +zoom.toFixed(5));
      if (x) params.set('x', +x.toFixed(3));
      if (y) params.set('y', +y.toFixed(3));
    }
    return url.href;
  }

  // Never push a history entry for a rotation or slider step. Keep history
  // writes out of the rendering loop and ignore timers after the dialog closes.
  function updateAddress() {
    clearTimeout(updateTimer);
    if (opener && (!panel.open || !history.state?.j9)) return;
    const url = linkForView();
    if (url !== location.href) {
      history.replaceState(history.state, '', url);
      const title = titles[explorer.dataset.layout];
      if (document.title !== title) document.title = title;
      if (label.textContent === 'Copied' && url !== copy.dataset.copied) label.textContent = 'Copy link';
    }
  }
  function scheduleUpdate() {
    clearTimeout(updateTimer);
    updateTimer = setTimeout(updateAddress, 220);
  }
  explorer.addEventListener('click', event => {
    if (event.target.closest('button[data-layout],button[data-mode],#reset-view')) updateAddress();
  });
  explorer.addEventListener('change', event => {
    if (event.target.type === 'range') updateAddress();
  });

  function restore() {
    const state = readView();
    highlights(state);
    camera.restore(state);
    clearTimeout(updateTimer);
    document.title = titles[state.layout];
    // Upgrade old URLs in place without reloading or adding a Back step.
    const url = new URL(location.href);
    if (url.searchParams.has('view')) {
      url.pathname = paths[state.layout];
      url.searchParams.delete('view');
      history.replaceState(history.state, '', url);
    }
    label.textContent = 'Copy link';
    if (opener && !panel.open) panel.showModal();
    panel.scrollTop = 0;
  }
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    const link = linkForView();
    try {
      await navigator.clipboard.writeText(link);
      clearTimeout(feedbackTimer);
      copy.dataset.copied = link;
      label.textContent = 'Copied';
      feedbackTimer = setTimeout(() => label.textContent = 'Copy link', 2200);
    } catch {
      window.prompt('Copy this link to the current view', link);
    }
  });

  if (opener) {
    // Preserve native open-in-new-tab and copy-link behavior on the thumbnail.
    const originalTitle = document.title;
    // Back closes the viewer without a click on its close button. Remember
    // the last input inside it so a previous keyboard outline doesn't return.
    let pointerInPanel = false;
    panel.addEventListener('pointerdown', () => { pointerInPanel = true; }, true);
    // A tap in Safari can leave the document itself receiving keystrokes.
    document.addEventListener('keydown', () => {
      if (panel.open) pointerInPanel = false;
    }, true);
    // Firefox can restore focus on Back without matching :focus-visible,
    // even on the next arrow key. Scope the cue to that one focus visit.
    const clearReturn = () => opener.removeAttribute('data-return-focus');
    opener.addEventListener('blur', clearReturn);
    opener.addEventListener('pointerdown', clearReturn);
    const plainClick = e => !e.button && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
    onGraphActivation(opener, (event, fromPointer) => {
      if (!plainClick(event)) return;
      event.preventDefault();
      pointerInPanel = fromPointer;
      history.pushState({j9:true}, '', paths.flat);
      restore();
    });
    panel.addEventListener('close', () => {
      if (panel.open) return;
      document.title = originalTitle;
      if (history.state?.j9) history.back();
    });
    window.addEventListener('popstate', () => {
      if (history.state?.j9) restore();
      else if (panel.open) {
        panel.close();
        if (document.activeElement === opener) {
          opener.setAttribute('data-return-focus', '');
          if (pointerInPanel) markPointerFocus(opener);
        }
      }
    });
    const result = $('read-result');
    onGraphActivation(result, (event, fromPointer) => {
      // Only the paper's own graph links to a section in this document.
      const section = result.hash && $(result.hash.slice(1));
      if (!plainClick(event) || !section) return;
      event.preventDefault();
      history.pushState(null, '', result.href);
      panel.close();
      section.tabIndex = -1;
      if (fromPointer) markPointerFocus(section);
      else section.removeAttribute('data-pointer-focus');
      section.focus({preventScroll:true, focusVisible:!fromPointer});
      section.scrollIntoView();
    });
    opener.hidden = false;
    document.querySelector('.figure-fallback').remove();
  } else {
    // Standalone links have no dialog opener. Return to a known entry page,
    // with the paper as the destination for a shared link or a new tab.
    const from = document.referrer && new URL(document.referrer);
    if (from && from.origin === location.origin && ['/', '/research/'].includes(from.pathname)) {
      $('exit-graph').href = from.pathname;
    }
    restore();
    document.querySelector('.graph-fallback').remove();
    explorer.hidden = false;
  }
  return camera;
})();
