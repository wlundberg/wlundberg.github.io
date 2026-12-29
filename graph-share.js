// The same URL opens a standalone page or restores an in-page explorer.
// Lane labels are mathematical names. The slider follows drawing order.
const graphCamera = (() => {
  const panel = $('graph-dialog');
  const opener = $('view-graph');
  if (!explorer?.querySelector('.vertex') ||
      (opener && (!panel.showModal || !opener.querySelector('.vertex')))) return null;

  const path = '/graphs/j9/';
  const lanes = laneOrder.map(n => 'XYP'[Math.floor(n/3)] + n%3);
  let updateTimer, feedbackTimer;
  const highlights = initExplorer(explorer);
  const camera = initGraphViews(explorer, undefined, scheduleUpdate);
  const copy = $('copy-graph');
  const label = copy.querySelector('span');

  function readView() {
    const params = new URLSearchParams(location.search);
    const view = params.get('view');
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
    const url = new URL(path, location.origin);
    const {layout, mode} = explorer.dataset;
    const params = url.searchParams;
    if (layout !== 'flat') params.set('view', layout);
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
    function openGraph() {
      document.title = 'Explore the graph J₉ · William Lundberg';
      restore();
    }
    const plainClick = e => !e.button && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
    opener.addEventListener('click', event => {
      if (!plainClick(event)) return;
      event.preventDefault();
      history.pushState({j9:true}, '', path);
      openGraph();
    });
    panel.addEventListener('close', () => {
      if (panel.open) return;
      document.title = originalTitle;
      if (history.state?.j9) history.back();
    });
    window.addEventListener('popstate', () => {
      if (history.state?.j9) openGraph();
      else if (panel.open) panel.close();
    });
    const result = $('read-result');
    result.addEventListener('click', event => {
      if (!plainClick(event)) return;
      event.preventDefault();
      history.pushState(null, '', result.href);
      panel.close();
      const section = $(result.hash.slice(1));
      if (section.id === 'details') {
        section.open = true;
        section.querySelector('summary').focus({preventScroll:true});
      } else {
        section.tabIndex = -1;
        section.focus({preventScroll:true});
      }
      section.scrollIntoView();
    });
    opener.hidden = false;
    document.querySelector('.figure-fallback').remove();
  } else {
    restore();
    document.querySelector('.graph-fallback').remove();
    explorer.hidden = false;
  }
  return camera;
})();
