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
  const results = document.querySelector('.proof-checks');
  const summary = results.querySelector('summary span');
  const links = [...results.querySelectorAll('a[data-check]')];
  const required = [...links.map(link => link.dataset.check), 'soulgem_unproved', 'negative_controls_passed'];
  let archivedLabel;
  let archiveId = Number(panel.dataset.runId);
  let archiveSha = panel.dataset.sha;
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

  // Accept the record as a unit. Never mix checker links from separate attempts.
  function validChecks(checks) {
    const lines = new Set();
    return required.every(key => {
      const field = checks?.[key];
      if (!positive(field?.line) || lines.has(field.line) ||
          field.value !== (key === 'negative_controls_passed' ? true : 0)) return false;
      lines.add(field.line);
      return true;
    });
  }

  function publishTable(run, date) {
    const { run_number: number, run_attempt: attempt } = run;
    for (const link of links) {
      link.href = record.href + '#L' + run.checks[link.dataset.check].line;
    }
    results.querySelector('table').setAttribute('aria-label', `Proof checks for run ${number}, attempt ${attempt}`);
    archivedLabel = `Run #${number} · attempt ${attempt} · ${date}`;
  }

  function labelLinks() {
    const sameRun = panel.dataset.runNumber === record.dataset.runNumber;
    const sameAttempt = sameRun && panel.dataset.attempt === record.dataset.attempt;
    const suffix = element => '#' + element.dataset.runNumber +
      (sameRun && !sameAttempt ? ' · attempt ' + element.dataset.attempt : '');
    record.querySelector('span').textContent = sameAttempt ? 'Saved record' : 'Saved record ' + suffix(record);
    log.querySelector('span').textContent = 'Run ' + suffix(panel) + ' log';
    if (archivedLabel) summary.textContent = (sameAttempt ? 'Saved · ' : 'Earlier record · ') + archivedLabel;
  }

  function cite(run, saved) {
    if (run?.status !== 'completed' || run.conclusion !== 'success' ||
        !['push', 'workflow_dispatch', 'schedule'].includes(run.event) ||
        !positive(run.id) || !positive(run.run_number) || !positive(run.run_attempt) ||
        typeof run.head_sha !== 'string' || !/^[0-9a-f]{40}$/.test(run.head_sha)) return false;

    if (saved) {
      if (!validChecks(run.checks) || order(run, record) < 0) return false;
      if (run.run_number === Number(record.dataset.runNumber) &&
          (run.id !== archiveId || run.head_sha !== archiveSha)) return false;
      if (run.head_branch !== undefined && run.head_branch !== 'main') return false;
      if (run.head_repository !== undefined && run.head_repository?.full_name !== repo) return false;
    }
    if (run.run_number === Number(panel.dataset.runNumber) &&
        (run.id !== Number(panel.dataset.runId) || run.head_sha !== panel.dataset.sha)) return false;

    const stamp = saved ? run.verified_at_utc : run.updated_at;
    if (typeof stamp !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|\+00:00)$/.test(stamp)) return false;
    const date = new Date(stamp.replace(/(\.\d{3})\d+/, '$1'));
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== stamp.slice(0, 10)) return false;

    // Publication can lag behind Actions. Advance the two links independently.
    const label = date.toLocaleDateString('en-GB', { dateStyle: 'long', timeZone: 'UTC' });
    if (saved) {
      track(record, run);
      archiveId = run.id;
      archiveSha = run.head_sha;
      record.href = `https://github.com/${repo}/blob/verification-history/runs/${run.id}-${run.run_attempt}.json`;
      publishTable(run, label);
    }
    if (order(run, panel) > 0 || (saved && order(run, panel) === 0)) {
      track(panel, run);
      panel.dataset.runId = run.id;
      panel.dataset.sha = run.head_sha;
      time.dateTime = date.toISOString();
      time.textContent = label;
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
      // The public archive can outlive Actions logs or preserve a successful earlier retry.
      const [data, saved] = await Promise.all([runsUrl, archiveUrl].map(url =>
        read(url, controller.signal).catch(() => null)));
      if (controller !== active) return;
      const runs = Array.isArray(data?.workflow_runs) ? data.workflow_runs.filter(run =>
        run?.head_branch === 'main' && run.head_repository?.full_name === repo &&
        ['push', 'workflow_dispatch', 'schedule'].includes(run.event)) : [];
      for (const run of runs) if (order(run, panel) > 0) cite(run, false);
      const conflict = runs.some(run => saved && run.run_number === saved.run_number &&
        (run.id !== saved.id || run.head_sha !== saved.head_sha ||
          (run.run_attempt === saved.run_attempt && (run.status !== 'completed' || run.conclusion !== 'success'))));
      if (!conflict) cite(saved, true);
    } finally {
      clearTimeout(timeout);
    }
  }

  refresh();
  window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
})();
