// The full replay skips documentation-only changes. Always identify the commit it ran on.
(() => {
  const repo = 'wlundberg/target-pebbling-lean4';
  const endpoint = `https://api.github.com/repos/${repo}/actions/workflows/lean.yml/runs?branch=main&per_page=10`;
  const panel = document.getElementById('verification');
  const result = panel.querySelector('.verification-result');
  const details = panel.querySelector('.verification-details');
  const link = panel.querySelector('a');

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
    panel.hidden = false;
    delete panel.dataset.result;
    result.textContent = 'Checking Lean 4 verification…';
    details.hidden = link.hidden = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(endpoint, {
        credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller.signal,
      });
      if (!response.ok) throw new Error('GitHub unavailable');
      const { workflow_runs } = await response.json();
      // Exclude pull requests, including forks with a branch called main.
      const run = workflow_runs.find(item => item.head_branch === 'main' &&
        item.head_repository?.full_name === repo && ['push', 'workflow_dispatch'].includes(item.event));
      if (!run || !Number.isSafeInteger(run.id) || !/^[0-9a-f]{40}$/.test(run.head_sha) ||
          !run.updated_at || !Number.isFinite(Date.parse(run.updated_at))) {
        throw new Error('No matching verification run');
      }

      const date = new Date(run.updated_at);
      const time = details.querySelector('time');
      time.dateTime = date.toISOString();
      time.textContent = date.toLocaleDateString('en-GB', { dateStyle: 'long', timeZone: 'UTC' });
      details.querySelector('code').textContent = run.head_sha.slice(0, 7);
      link.href = `https://github.com/${repo}/actions/runs/${run.id}`;
      result.textContent = 'Latest full Lean 4 verification ' + describe(run);
      if (run.status === 'completed') panel.dataset.result = run.conclusion;
      details.hidden = link.hidden = false;
    } catch {
      // Verification history remains available even when the API is rate-limited.
      result.textContent = 'Live Lean 4 verification status unavailable';
    } finally {
      clearTimeout(timeout);
    }
  }

  refresh();
  window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
})();
