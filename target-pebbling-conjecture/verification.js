// Cite the verified revision. The separate Verification history link covers every attempt.
(() => {
  const repo = 'wlundberg/target-pebbling-lean4';
  const api = `https://api.github.com/repos/${repo}`;
  const runsUrl = `${api}/actions/workflows/lean.yml/runs?branch=main&per_page=10`;
  const archiveUrl = `${api}/contents/last-success.json?ref=verification-history`;
  const panel = document.getElementById('verification');
  const record = panel.querySelector('.record-link');
  const log = panel.querySelector('.log-link');
  const time = panel.querySelector('time');
  const commit = panel.querySelector('.verification-details code');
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
  const order = (run, element) => run.run_number - Number(element.dataset.runNumber)
    || run.run_attempt - Number(element.dataset.attempt);
  const track = (element, run) => {
    element.dataset.runNumber = run.run_number;
    element.dataset.attempt = run.run_attempt;
  };

  function labelLinks() {
    const sameRun = panel.dataset.runNumber === record.dataset.runNumber;
    const sameAttempt = sameRun && panel.dataset.attempt === record.dataset.attempt;
    const suffix = element => '#' + element.dataset.runNumber +
      (sameRun && !sameAttempt ? ' · attempt ' + element.dataset.attempt : '');
    record.querySelector('span').textContent = sameAttempt ? 'Saved record' : 'Saved record ' + suffix(record);
    log.querySelector('span').textContent = 'Run ' + suffix(panel) + ' log';
  }

  function cite(run, saved) {
    if (run?.status !== 'completed' || run.conclusion !== 'success' ||
        !['push', 'workflow_dispatch', 'schedule'].includes(run.event) ||
        !positive(run.id) || !positive(run.run_number) || !positive(run.run_attempt) ||
        typeof run.head_sha !== 'string' || !/^[0-9a-f]{40}$/.test(run.head_sha)) return false;

    const stamp = saved ? run.verified_at_utc : run.updated_at;
    if (typeof stamp !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|\+00:00)$/.test(stamp)) return false;
    const date = new Date(stamp.replace(/(\.\d{3})\d+/, '$1'));
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== stamp.slice(0, 10)) return false;

    // Publication can lag behind Actions. Advance the two links independently.
    if (saved && order(run, record) > 0) {
      track(record, run);
      record.href = `https://github.com/${repo}/blob/verification-history/runs/${run.id}-${run.run_attempt}.json`;
    }
    if (order(run, panel) > 0 || (saved && order(run, panel) === 0)) {
      track(panel, run);
      time.dateTime = date.toISOString();
      time.textContent = date.toLocaleDateString('en-GB', { dateStyle: 'long', timeZone: 'UTC' });
      commit.textContent = run.head_sha.slice(0, 7);
      log.href = `https://github.com/${repo}/actions/runs/${run.id}/attempts/${run.run_attempt}`;
    }
    labelLinks();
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
        if (index === 0 && order(runs[0], record) === 0 && order(runs[0], panel) === 0) return;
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
