// Cite the verified revision. The separate Verification history link covers every attempt.
(() => {
  const repo = 'wlundberg/target-pebbling-lean4';
  const api = `https://api.github.com/repos/${repo}`;
  const runsUrl = `${api}/actions/workflows/lean.yml/runs?branch=main&per_page=10`;
  const archiveUrl = `${api}/contents/last-success.json?ref=verification-history`;
  const panel = document.getElementById('verification');
  const link = panel.querySelector('a');
  const time = panel.querySelector('time');
  const details = panel.querySelector('.verification-details');
  const commit = details.querySelector('code');
  let active;

  async function read(url, signal) {
    const response = await fetch(url, {
      signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
      headers: { Accept: url === archiveUrl ? 'application/vnd.github.raw+json' : 'application/vnd.github+json' },
    });
    if (response.status !== 200) throw new Error('GitHub unavailable');
    return response.json();
  }

  const positive = n => Number.isSafeInteger(n) && n > 0;
  function cite(run, saved) {
    if (run?.status !== 'completed' || run.conclusion !== 'success' ||
        !['push', 'workflow_dispatch', 'schedule'].includes(run.event) ||
        !positive(run.id) || !positive(run.run_number) || !positive(run.run_attempt) ||
        typeof run.head_sha !== 'string' || !/^[0-9a-f]{40}$/.test(run.head_sha)) return false;

    const stamp = saved ? run.verified_at_utc : run.updated_at;
    if (typeof stamp !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|\+00:00)$/.test(stamp)) return false;
    const date = new Date(stamp.replace(/(\.\d{3})\d+/, '$1'));
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== stamp.slice(0, 10)) return false;

    // Match the publisher's ordering. A delayed archive must never displace a newer citation.
    const number = Number(panel.dataset.runNumber);
    const attempt = Number(panel.dataset.attempt);
    if (run.run_number < number) return false;
    if (run.run_number === number && (run.run_attempt < attempt || (saved && run.run_attempt === attempt))) return false;

    const path = saved ? `blob/verification-history/runs/${run.id}-${run.run_attempt}.json`
                       : `actions/runs/${run.id}/attempts/${run.run_attempt}`;
    panel.dataset.runNumber = run.run_number;
    panel.dataset.attempt = run.run_attempt;
    if (!details.classList.contains('refreshed')) {
      time.before('Last verified ');
      // Hide the separator when the commit needs its own line.
      const separator = document.createElement('span');
      separator.className = 'separator';
      separator.textContent = '· ';
      commit.parentElement.replaceChildren(separator, 'Commit ', commit);
      details.classList.add('refreshed');
    }
    time.dateTime = date.toISOString();
    time.textContent = date.toLocaleDateString('en-GB', { dateStyle: 'long', timeZone: 'UTC' });
    commit.textContent = run.head_sha.slice(0, 7);
    link.href = `https://github.com/${repo}/${path}`;
    link.querySelector('span').textContent = saved ? 'View saved record' : 'View verification log';
    return true;
  }

  async function refresh() {
    active?.abort();
    const controller = new AbortController();
    active = controller;
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const data = await read(runsUrl, controller.signal).catch(() => null);
      if (controller !== active) return;
      if (Array.isArray(data?.workflow_runs)) {
        const runs = data.workflow_runs.filter(run => run?.head_branch === 'main' &&
          run.head_repository?.full_name === repo && run.event !== 'pull_request');
        const index = runs.findIndex(run => cite(run, false));
        if (index === 0) return;
      }
      // A retry can obscure a successful earlier attempt, and old logs can expire.
      const saved = await read(archiveUrl, controller.signal);
      if (controller === active) cite(saved, true);
    } catch {
      // Retain the dated citation and its evidence if GitHub is unavailable.
    } finally {
      clearTimeout(timeout);
    }
  }

  refresh();
  window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
})();
