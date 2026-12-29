// The full replay skips documentation-only changes. Always identify the commit it ran on.
(() => {
  const repo = 'wlundberg/target-pebbling-lean4';
  const endpoint = `https://api.github.com/repos/${repo}/actions/workflows/lean.yml/runs?branch=main&per_page=10`;
  const panel = document.getElementById('verification');
  const live = panel.querySelector('div.verification-live');
  const result = live.querySelector('.verification-result');
  const details = live.querySelector('.verification-details');
  const link = panel.querySelector('a.verification-live');
  const archive = panel.querySelectorAll('.verification-archive');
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

  async function refresh() {
    // A response from before a back/forward navigation must not replace a newer result.
    active?.abort();
    const controller = new AbortController();
    active = controller;
    for (const element of archive) element.hidden = true;
    panel.hidden = live.hidden = false;
    delete panel.dataset.result;
    result.textContent = 'Checking Lean 4 verification…';
    details.hidden = link.hidden = true;
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(endpoint, {
        cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller.signal,
      });
      if (response.status !== 200) throw new Error('GitHub unavailable');
      const { total_count, workflow_runs } = await response.json();
      if (controller !== active) return;
      if (!Array.isArray(workflow_runs)) throw new Error('Invalid run list');
      // Only a confirmed empty history permits the archive. Never infer expiry
      // from age, an API error or a page of unrelated runs.
      if (total_count === 0 && workflow_runs.length === 0) {
        live.hidden = true;
        for (const element of archive) element.hidden = false;
        panel.dataset.result = 'archived';
        return;
      }
      // Exclude pull requests, including forks with a branch called main.
      const run = workflow_runs.find(item => item.head_branch === 'main' &&
        ['push', 'workflow_dispatch'].includes(item.event));
      if (run?.head_repository?.full_name !== repo) throw new Error('No trusted verification run');

      // Require provenance for a pass, but show a failure even with incomplete metadata.
      const hasLink = Number.isSafeInteger(run.id) && run.id > 0;
      const hasDetails = /^[0-9a-f]{40}$/.test(run.head_sha) && Number.isFinite(Date.parse(run.updated_at));
      if (run.conclusion === 'success' && !(hasLink && hasDetails)) throw new Error('Incomplete run');
      result.textContent = 'Full Lean 4 verification ' + describe(run);
      if (run.status === 'completed' && ['success', 'failure'].includes(run.conclusion)) {
        panel.dataset.result = run.conclusion;
      }
      if (hasLink) {
        link.href = `https://github.com/${repo}/actions/runs/${run.id}`;
        link.hidden = false;
      }
      if (hasDetails) {
        const date = new Date(run.updated_at);
        const time = details.querySelector('time');
        time.dateTime = date.toISOString();
        time.textContent = date.toLocaleDateString('en-GB', { dateStyle: 'long', timeZone: 'UTC' });
        details.querySelector('code').textContent = run.head_sha.slice(0, 7);
        details.hidden = false;
      }
    } catch {
      if (controller !== active) return;
      // Verification history remains available even when the API is rate-limited.
      result.textContent = 'Live Lean 4 verification status unavailable';
    } finally {
      clearTimeout(timeout);
    }
  }

  refresh();
  window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
})();
