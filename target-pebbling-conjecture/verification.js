// Documentation-only changes can skip the full replay. Identify the commit it checked.
(() => {
  const repo = 'wlundberg/target-pebbling-lean4';
  const api = `https://api.github.com/repos/${repo}`;
  const runsUrl = `${api}/actions/workflows/lean.yml/runs?branch=main&per_page=10`;
  const archiveUrl = `${api}/contents/status.json?ref=verification-history`;
  const events = ['push', 'workflow_dispatch', 'schedule'];
  const panel = document.getElementById('verification');
  const result = panel.querySelector('.verification-result');
  const details = panel.querySelector('.verification-details');
  const link = panel.querySelector('a');
  let active;

  function describe(run) {
    if (run.status === 'in_progress') return 'in progress';
    if (run.status !== 'completed') return 'pending';
    switch (run.conclusion) {
      case 'success': return 'passed';
      case 'failure': return 'failed';
      case 'cancelled': return 'cancelled';
      case 'timed_out': return 'timed out';
      case 'skipped': return 'skipped';
      default: return 'inconclusive';
    }
  }

  async function read(url, signal) {
    const response = await fetch(url, {
      signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
      headers: { Accept: url === archiveUrl ? 'application/vnd.github.raw+json' : 'application/vnd.github+json' },
    });
    if (response.status !== 200) throw new Error('GitHub unavailable');
    return response.json();
  }

  const positive = n => Number.isSafeInteger(n) && n > 0;

  function show(run, archived) {
    const passed = run.status === 'completed' && run.conclusion === 'success';
    const failed = run.status === 'completed' && run.conclusion === 'failure';
    const hasLink = positive(run.id) && (!archived || positive(run.run_attempt));
    // The audit stores microseconds in UTC. Normalize to JavaScript milliseconds.
    const stamp = archived && passed ? run.verified_at_utc : run.updated_at;
    const date = new Date(typeof stamp === 'string' ? stamp.replace(/(\.\d{3})\d+/, '$1') : NaN);
    const hasDetails = /^[0-9a-f]{40}$/.test(run.head_sha) && Number.isFinite(date.getTime());
    if (passed && !(hasLink && hasDetails)) throw new Error('Incomplete run');

    if (archived && passed) {
      result.textContent = 'Archived Lean 4 verification';
      panel.dataset.result = 'archived';
    } else {
      result.textContent = (archived ? 'Archived' : 'Full') + ' Lean 4 verification ' + describe(run);
      if (passed || failed) panel.dataset.result = run.conclusion;
    }
    // A failure remains visible even if its metadata is incomplete.
    if (hasLink) {
      const path = archived ? `blob/verification-history/runs/${run.id}-${run.run_attempt}.json`
                            : `actions/runs/${run.id}`;
      link.href = `https://github.com/${repo}/${path}`;
      link.querySelector('span').textContent = archived ? 'View saved record' : 'View verification log';
      link.hidden = false;
    }
    if (hasDetails) {
      const time = details.querySelector('time');
      time.dateTime = date.toISOString();
      time.textContent = date.toLocaleDateString('en-GB', { dateStyle: 'long', timeZone: 'UTC' });
      details.querySelector('code').textContent = run.head_sha.slice(0, 7);
      details.hidden = false;
    }
  }

  async function refresh() {
    // A delayed response from before a back/forward navigation must not replace a newer result.
    active?.abort();
    const controller = new AbortController();
    active = controller;
    panel.hidden = false;
    delete panel.dataset.result;
    result.textContent = 'Checking Lean 4 verification…';
    details.hidden = link.hidden = true;
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const { total_count, workflow_runs } = await read(runsUrl, controller.signal);
      if (controller !== active) return;
      if (!Array.isArray(workflow_runs)) throw new Error('Invalid run list');
      // Only a confirmed empty history permits the archive. Never search for an older pass.
      if (total_count === 0 && workflow_runs.length === 0) {
        const saved = await read(archiveUrl, controller.signal);
        if (controller !== active) return;
        if (!events.includes(saved.event) || !positive(saved.run_number) ||
            saved.status !== 'completed' || !saved.conclusion) throw new Error('Incomplete archive');
        show(saved, true);
        return;
      }
      const run = workflow_runs.find(item => item.head_branch === 'main' && events.includes(item.event));
      if (run?.head_repository?.full_name !== repo) throw new Error('No trusted verification run');
      show(run, false);
    } catch {
      if (controller !== active) return;
      result.textContent = 'Live Lean 4 verification status unavailable';
    } finally {
      clearTimeout(timeout);
    }
  }

  refresh();
  window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
})();
