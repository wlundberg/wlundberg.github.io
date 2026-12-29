// Documentation-only changes can skip the full replay. Identify the commit it checked.
(() => {
  const repo = 'wlundberg/target-pebbling-lean4';
  const api = `https://api.github.com/repos/${repo}`;
  const runsUrl = `${api}/actions/workflows/lean.yml/runs?branch=main&per_page=10`;
  const statusUrl = `${api}/contents/status.json?ref=`;
  const historyUrl = `${api}/commits?sha=verification-history&path=status.json&per_page=100`;
  const events = ['push', 'workflow_dispatch', 'schedule'];
  const panel = document.getElementById('verification');
  const result = panel.querySelector('.verification-result');
  const details = panel.querySelector('.verification-details');
  const previous = panel.querySelector('.verification-previous');
  const link = panel.querySelector('a');
  let active;

  function describe(run) {
    if (run.status === 'in_progress') return 'in progress';
    if (run.status !== 'completed') return 'pending';
    switch (run.conclusion) {
      case 'success': return 'passed';
      case 'cancelled': return 'cancelled';
      case 'timed_out': return 'timed out';
      case 'skipped': return 'skipped';
      default: return 'inconclusive';
    }
  }

  async function read(url, signal) {
    const response = await fetch(url, {
      signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
      headers: { Accept: url.startsWith(statusUrl) ? 'application/vnd.github.raw+json' : 'application/vnd.github+json' },
    });
    if (response.status !== 200) throw new Error('GitHub unavailable');
    return response.json();
  }

  const positive = n => Number.isSafeInteger(n) && n > 0;
  const isCommit = sha => typeof sha === 'string' && /^[0-9a-f]{40}$/.test(sha);
  const mainRun = run => run?.head_branch === 'main' && events.includes(run.event);
  const passed = run => run.status === 'completed' && run.conclusion === 'success';

  function runDate(run, archived) {
    // The audit stores microseconds in UTC. Normalize to JavaScript milliseconds.
    const stamp = archived && passed(run) ? run.verified_at_utc : run.updated_at;
    if (!isCommit(run.head_sha) || typeof stamp !== 'string') return null;
    const date = new Date(stamp.replace(/(\.\d{3})\d+/, '$1'));
    return Number.isFinite(date.getTime()) ? date : null;
  }

  function showDetails(row, date, sha) {
    const time = row.querySelector('time');
    time.dateTime = date.toISOString();
    time.textContent = date.toLocaleDateString('en-GB', { dateStyle: 'long', timeZone: 'UTC' });
    row.querySelector('code').textContent = sha.slice(0, 7);
    row.hidden = false;
  }

  function show(run, archived) {
    const failed = run.status === 'completed' && run.conclusion === 'failure';
    const hasLink = positive(run.id) && (!archived || positive(run.run_attempt));
    const date = runDate(run, archived);
    if (passed(run) && !(hasLink && date)) throw new Error('Incomplete run');

    if (failed) {
      result.textContent = (archived ? 'Archived' : 'Latest') + ' Lean 4 recheck unsuccessful';
      panel.dataset.result = 'failure';
    } else if (archived && passed(run)) {
      result.textContent = 'Archived Lean 4 verification';
      panel.dataset.result = 'archived';
    } else {
      result.textContent = (archived ? 'Archived' : 'Full') + ' Lean 4 verification ' + describe(run);
      if (passed(run)) panel.dataset.result = 'success';
    }
    // A failure remains visible even if its metadata is incomplete.
    if (hasLink) {
      const path = archived ? `blob/verification-history/runs/${run.id}-${run.run_attempt}.json`
                            : `actions/runs/${run.id}`;
      link.href = `https://github.com/${repo}/${path}`;
      link.querySelector('span').textContent = archived ? 'View saved record' : 'View verification log';
      link.hidden = false;
    }
    if (date) showDetails(details, date, run.head_sha);
  }

  // Runs can expire, and a rerun replaces the preceding attempt in the live list.
  // Use commit messages only to locate a candidate, then verify its saved status.
  async function archivedPass(current, signal) {
    if (!positive(current.run_number) || !positive(current.run_attempt)) return;
    const commits = await read(historyUrl, signal);
    for (const commit of commits) {
      const match = /^Lean replay #([1-9]\d*) attempt ([1-9]\d*) \(success\)$/.exec(commit.commit?.message);
      if (!match || !isCommit(commit.sha)) continue;
      const number = Number(match[1]), attempt = Number(match[2]);
      if (number > current.run_number || (number === current.run_number && attempt >= current.run_attempt)) continue;
      const saved = await read(statusUrl + commit.sha, signal);
      if (number === current.run_number && (saved.id !== current.id || saved.head_sha !== current.head_sha)) return;
      if (saved.run_number === number && saved.run_attempt === attempt && positive(saved.id) &&
          events.includes(saved.event) && passed(saved) && runDate(saved, true)) return saved;
      return;
    }
  }

  async function showPrevious(current, olderRuns, controller) {
    let retry = current.run_attempt > 1;
    let live;
    for (const run of olderRuns) {
      if (!mainRun(run) || run.head_repository?.full_name !== repo) continue;
      const date = runDate(run, false);
      if (passed(run) && positive(run.id) && date) {
        showDetails(previous, date, run.head_sha);
        if (!retry) return;
        live = run;
        break;
      }
      if (run.run_attempt > 1) retry = true;
    }
    const saved = await archivedPass(current, controller.signal);
    if (controller === active && saved && (!live || saved.run_number > live.run_number)) {
      showDetails(previous, runDate(saved, true), saved.head_sha);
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
    details.hidden = previous.hidden = link.hidden = true;
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const { total_count, workflow_runs } = await read(runsUrl, controller.signal);
      if (controller !== active) return;
      if (!Array.isArray(workflow_runs)) throw new Error('Invalid run list');
      // Only a confirmed empty history permits the archive to supply the current outcome.
      const archived = total_count === 0 && workflow_runs.length === 0;
      let run, olderRuns = [];
      if (archived) {
        run = await read(statusUrl + 'verification-history', controller.signal);
        if (controller !== active) return;
        if (!events.includes(run.event) || !positive(run.run_number) ||
            run.status !== 'completed' || !run.conclusion) throw new Error('Incomplete archive');
      } else {
        const index = workflow_runs.findIndex(mainRun);
        run = workflow_runs[index];
        if (run?.head_repository?.full_name !== repo) throw new Error('No trusted verification run');
        olderRuns = workflow_runs.slice(index + 1);
      }
      show(run, archived);
      if (!passed(run)) {
        // History is supplementary. A failed lookup must leave the current outcome intact.
        await showPrevious(run, olderRuns, controller).catch(() => {});
      }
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
