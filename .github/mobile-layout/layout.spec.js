const { test, expect } = require('@playwright/test');

// Exercise the paper's live status without depending on GitHub availability or API quota.
const repo = 'wlundberg/target-pebbling-lean4';
const api = `https://api.github.com/repos/${repo}/actions/workflows/lean.yml/runs?branch=main&per_page=10`;
const archiveApi = `https://api.github.com/repos/${repo}/contents/status.json?ref=verification-history`;
const historyApi = `https://api.github.com/repos/${repo}/commits?sha=verification-history&path=status.json&per_page=100`;
const revision = 'c0ffee12'.repeat(5);
const priorApi = `https://api.github.com/repos/${repo}/contents/status.json?ref=${revision}`;
const emptyHistory = { total_count: 0, workflow_runs: [] };
const run = {
  id: 123, run_number: 15, run_attempt: 1, head_branch: 'main', head_repository: { full_name: repo }, event: 'push',
  status: 'completed', conclusion: 'success', head_sha: 'abcdef12'.repeat(5),
  updated_at: '2026-12-28T23:59:00Z',
};
const unsuccessful = {
  ...run, id: 456, run_number: 16, event: 'schedule', conclusion: 'failure',
  head_sha: '12345678'.repeat(5), updated_at: '2027-01-01T04:41:00Z',
};
const archived = {
  id: 987, run_attempt: 2, run_number: 14, head_sha: run.head_sha, event: 'schedule',
  status: 'completed', conclusion: 'success', updated_at: '2026-12-02T00:01:00Z',
  verified_at_utc: '2026-12-01T23:59:45.123456+00:00',
};
const savedRecord = `https://github.com/${repo}/blob/verification-history/runs/987-2.json`;

// Routes registered by each test take priority. Never contact GitHub on a mismatch.
test.beforeEach(async ({ page }) => {
  await page.route('https://api.github.com/**', route => route.abort());
});

async function mockArchive(page) {
  const requests = [];
  await page.route(archiveApi, route => {
    requests.push(route.request().headers().accept);
    return route.fulfill({ json: archived });
  });
  return requests;
}

async function mockHistory(page, number, attempt) {
  const message = `Lean replay #${number} attempt ${attempt} (success)`;
  await page.route(historyApi, route => route.fulfill({ json: [{ sha: revision, commit: { message } }] }));
}

const screens = [
  ['phone', 320, 568],
  ['phone', 375, 667],
  ['phone', 390, 844],
  ['phone', 430, 932],
  ['tablet', 768, 1024],
  ['tablet', 1024, 768],
  ['desktop', 1440, 900],
];
const pages = [
  { path: '/', dialog: true },
  { path: '/research/' },
  { path: '/target-pebbling-conjecture/', dialog: true },
  { path: '/graphs/j9/', layout: 'flat' },
  { path: '/graphs/j9/spiral/', layout: 'spiral' },
  { path: '/graphs/j9/rings/', layout: 'rings' },
  { path: '/404.html' },
];

async function checkLayout(page, state) {
  const problems = await page.evaluate(async width => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(resolve));
    const issues = [];
    const dialog = document.querySelector('dialog[open]');
    const root = dialog || document.body;

    // Mobile browsers can enlarge the layout viewport to hide overflow.
    if (innerWidth !== width) issues.push('Viewport expanded to ' + innerWidth);
    for (const box of [document.documentElement, document.body, dialog]) {
      if (box && box.scrollWidth > box.clientWidth) {
        issues.push(box.tagName + ' overflows by ' + (box.scrollWidth - box.clientWidth) + 'px');
      }
    }
    window.scrollTo({ left: 2000, behavior: 'instant' });
    if (scrollX) issues.push('Page scrolls sideways by ' + scrollX + 'px');
    window.scrollTo({ left: 0, behavior: 'instant' });

    // At tablet and desktop sizes these sections should sit side by side.
    if (width > 760) {
      for (const section of root.querySelectorAll('.intro, .paper-head, .spread, .explorer')) {
        if (!section.checkVisibility()) continue;
        const [left, right] = Array.from(section.children, el => el.getBoundingClientRect());
        if (left.right > right.left + 1 || left.top >= right.bottom || right.top >= left.bottom) {
          issues.push(section.className + ' columns overlap or stack');
        }
        if (section.matches('.explorer')) {
          // The desktop 3D drawing can extend past its column, but must clear the text.
          const graph = section.querySelector('.graph').getBoundingClientRect();
          if (graph.left < -1 || graph.right > right.left + 1) issues.push('Graph outside its available space');
          const centerY = box => box.top + box.height / 2;
          if (Math.abs(centerY(left) - centerY(right)) > 2) issues.push('Graph and text columns misaligned');
        }
      }
    }

    // Treat the visible theme label as the hit target for its native select.
    const controls = 'a[href]:not(.skip), button, input, summary, .theme-options';
    const name = el => el.id || el.getAttribute('aria-label') || el.title || el.innerText.trim().slice(0, 40);
    const visible = el => el.checkVisibility({ visibilityProperty: true });
    for (const el of root.querySelectorAll(controls)) {
      if (!visible(el)) continue;
      el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
      const boxes = Array.from(el.getClientRects());
      if (boxes.some(r => r.left < -1 || r.right > width + 1) ||
          (!el.matches('.theme-options') && el.clientWidth && el.scrollWidth > el.clientWidth + 1)) {
        issues.push(name(el) + ' clipped or outside screen');
      }
      const r = boxes.sort((a, b) => b.width - a.width)[0];
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      const target = el.matches('.theme-options') ? el.querySelector('select') : el;
      if (!target.contains(hit)) issues.push(name(el) + ' blocked by ' + (hit?.tagName || 'viewport'));
    }
    // Even a partial overlap can leave the centers of both controls clickable.
    const rows = '.masthead, .graph-bar, .layout-switch, .choices, .rotation-tools, .actions, .paper-links, .lane-controls';
    for (const row of root.querySelectorAll(rows)) {
      const targets = Array.from(row.querySelectorAll(controls)).filter(visible);
      for (const [i, el] of targets.entries()) {
        const a = el.getBoundingClientRect();
        for (const other of targets.slice(i + 1)) {
          const b = other.getBoundingClientRect();
          if (a.right > b.left + 1 && b.right > a.left + 1 && a.bottom > b.top + 1 && b.bottom > a.top + 1) {
            issues.push(name(el) + ' overlaps ' + name(other));
          }
        }
      }
    }
    return issues;
  }, page.viewportSize().width);
  expect(problems, state).toEqual([]);
}

async function checkThemeMenu(page) {
  const menu = page.locator('.theme-options select');
  // Simulate a wide native menu even when the runner's default font is narrow.
  const width = await menu.evaluate(select => {
    const before = select.style.minWidth;
    try {
      select.style.minWidth = '12rem';
      return document.documentElement.scrollWidth;
    } finally {
      select.style.minWidth = before;
    }
  });
  expect(width, 'Wide theme menu extends the page').toBeLessThanOrEqual(page.viewportSize().width);
  await menu.selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
}

async function checkGraph(page, layout, activate, dialog) {
  await expect(page.locator('.explorer')).toHaveAttribute('data-layout', layout);
  await expect(page.locator('.explorer .graph')).toBeVisible();
  await checkLayout(page, layout + ' graph');
  await activate('#reuse-figure');
  // The graph title is h1 on its own page and h2 inside the dialog.
  await expect(page.getByRole('heading', {
    name: 'Download current view', exact: true, level: dialog ? 3 : 2,
  })).toBeVisible();
  await expect(page.locator('[data-export="html"]')).toBeVisible();
  if (layout === 'flat') await activate('button[data-layout="spiral"]');
  await activate('#camera-toggle');
  await expect(page.locator('#camera-controls')).toBeVisible();
  for (const mode of ['layers', 'lanes']) {
    await activate('button[data-mode="' + mode + '"]');
    await expect(page.locator('.explorer')).toHaveAttribute('data-mode', mode);
    await checkLayout(page, mode + ' with camera and download controls');
  }
}

for (const [device, width, height] of screens) {
  const touch = device !== 'desktop';
  test.describe(device + ' ' + width + 'x' + height, () => {
    test.use({ viewport: { width, height }, isMobile: touch, hasTouch: touch });
    test('Archived verification when GitHub confirms an empty run history', async ({ page }) => {
      await page.route(api, route => route.fulfill({ json: emptyHistory }));
      const archiveRequests = await mockArchive(page);
      await page.goto('/target-pebbling-conjecture/');
      const panel = page.locator('#verification');
      await expect(panel.getByText('Archived Lean 4 verification')).toBeVisible();
      await expect(panel.locator('.clock')).toBeVisible();
      await expect(panel.locator('.passed')).toBeHidden();
      await expect(panel.locator('.info')).toBeHidden();
      await expect(panel.locator('.verification-previous')).toBeHidden();
      expect(archiveRequests).toEqual(['application/vnd.github.raw+json']);
      await expect(panel.locator('.verification-details:visible')).toHaveText('1 December 2026 · Commit abcdef1');
      await expect(panel.getByRole('link')).toHaveAccessibleName('View saved record');
      await expect(panel.getByRole('link')).toHaveAttribute('href', savedRecord);
      await checkLayout(page, 'archive, light');
      await checkThemeMenu(page);
      await checkLayout(page, 'archive, dark');
    });

    test('An unsuccessful recheck keeps its own log and shows the previous main pass', async ({ page }) => {
      const pr = { ...run, event: 'pull_request', head_sha: 'eeeeeeee'.repeat(5) };
      const fork = { ...pr, event: 'push', head_repository: { full_name: 'fork/repo' } };
      await page.route(api, route => route.fulfill({ json: { workflow_runs: [unsuccessful, pr, fork, run] } }));
      await page.goto('/target-pebbling-conjecture/');
      const panel = page.locator('#verification');
      const prior = panel.locator('.verification-previous');
      await expect(panel).toHaveAttribute('data-result', 'failure');
      await expect(panel.locator('.verification-result')).toHaveText('Latest Lean 4 recheck unsuccessful');
      await expect(panel.locator('.verification-details')).toHaveText('1 January 2027 · Commit 1234567');
      await expect(panel.getByRole('link')).toHaveAttribute('href', `https://github.com/${repo}/actions/runs/456`);
      await expect(prior).toContainText('Last successful verification');
      await expect(prior.locator('time')).toHaveText('28 December 2026');
      await expect(prior.locator('code')).toHaveText('abcdef1');
      await expect(panel.locator('.passed')).toBeHidden();
      await expect(panel.locator('.info')).toBeVisible();
      for (const theme of ['light', 'dark']) {
        if (theme === 'dark') await checkThemeMenu(page);
        await checkLayout(page, 'unsuccessful recheck, ' + theme);
        const neutral = await panel.locator('.verification-details').evaluate(el => getComputedStyle(el).color);
        await expect(panel.locator('.info')).toHaveCSS('color', neutral);
      }
    });

    for (const { path, dialog, layout } of pages) {
      test(path, async ({ page }) => {
        const activate = selector => touch ? page.locator(selector).tap() : page.locator(selector).click();
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        page.on('requestfailed', req => errors.push(req.url() + ' ' + req.failure().errorText));
        page.on('response', res => {
          if (res.status() >= 400) errors.push(res.url() + ' HTTP ' + res.status());
        });
        if (path === '/target-pebbling-conjecture/') {
          await page.route(api, route => route.fulfill({ json: { workflow_runs: [run] } }));
        }
        const response = await page.goto(path);
        expect(response.status()).toBe(200);
        expect(errors, 'Page load').toEqual([]);
        await expect(page.locator('main')).toBeVisible();
        await expect(page.locator('.masthead nav, .graph-bar')).toBeVisible();
        await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
        if (path === '/target-pebbling-conjecture/') {
          const panel = page.locator('#verification');
          await expect(panel).toContainText('Full Lean 4 verification passed');
          await expect(panel.locator('.passed')).toBeVisible();
          await expect(panel.locator('.info')).toBeHidden();
          await expect(panel.locator('.verification-previous')).toBeHidden();
          await expect(panel.locator('.clock')).toBeHidden();
          await expect(panel).toContainText('28 December 2026 · Commit abcdef1');
          await expect(panel.getByRole('link', { name: 'View verification log' }))
            .toHaveAttribute('href', `https://github.com/${repo}/actions/runs/123`);
        }
        await checkLayout(page, 'light');
        await checkThemeMenu(page);
        await checkLayout(page, 'dark');

        if (path === '/') {
          await activate('#details summary');
          await expect(page.locator('#details .more')).toBeVisible();
          await checkLayout(page, 'expanded result');
        }
        if (path === '/research/') {
          const links = page.locator('#target-pebbling-conjecture .actions a');
          const rows = await links.evaluateAll(items =>
            Object.values(Object.groupBy(items, link => link.offsetTop)).map(row => row.length)
          );
          expect(rows, 'Research link wrapping').toEqual(device === 'phone' ? [3, 2] : [5]);
        }
        if (path === '/target-pebbling-conjecture/') {
          await expect(page.locator('#coverage')).toBeVisible();
          await activate('#coverage [data-lane="x"][data-step="1"]');
          await expect(page.locator('#x-index')).toHaveText('1');
          await checkLayout(page, 'updated source grids');
        }
        if (dialog) {
          await activate('#cite');
          await expect(page.locator('#cite-dialog')).toBeVisible();
          await checkLayout(page, 'citation');
          await activate('#cite-dialog .close');
          if (path === '/') {
            await activate('nav a[href="#contact"]');
            await expect(page.locator('nav a[href="#contact"]')).toHaveAttribute('aria-current', 'location');
          }
          await activate('#view-graph');
          await expect(page.locator('dialog#graph-dialog')).toBeVisible();
        }
        if (dialog || layout) await checkGraph(page, layout || 'flat', activate, dialog);
        if (path === '/') {
          await activate('#read-result');
          await expect(page).toHaveURL('/#details');
          await expect(page.locator('#details .more')).toBeVisible();
          await expect(page.locator('nav a[href="#contact"]')).not.toHaveAttribute('aria-current');
        }
        expect(errors, 'Browser errors').toEqual([]);
      });
    }
  });
}

test('Full replay only reports trusted main runs and never falls back to an older success', async ({ page }) => {
  const archiveRequests = await mockArchive(page);
  const fork = { ...run, event: 'pull_request', head_repository: { full_name: 'fork/repo' } };
  const latest = { ...unsuccessful, event: 'workflow_dispatch' };
  await page.route(api, route => route.fulfill({ json: { workflow_runs: [fork, latest, run] } }));
  await page.goto('/target-pebbling-conjecture/');
  const panel = page.locator('#verification');
  await expect(panel).toContainText('Latest Lean 4 recheck unsuccessful');
  await expect(panel.locator('.info')).toBeVisible();
  await expect(panel.locator('.passed')).toBeHidden();
  await expect(panel.getByRole('link')).toHaveAttribute('href', `https://github.com/${repo}/actions/runs/456`);
  await expect(panel.locator('.clock')).toBeHidden();
  Object.assign(latest, { id: null, updated_at: null, head_sha: null });
  await page.reload();
  await expect(panel.locator('.info')).toBeVisible();
  await expect(panel.locator('.verification-details')).toBeHidden();
  await expect(panel.getByRole('link')).toHaveCount(0);
  latest.status = 'in_progress';
  latest.conclusion = null;
  await page.reload();
  await expect(panel).toContainText('verification in progress');
  await expect(panel.locator('.verification-mark path:visible')).toHaveCount(0);
  await expect(panel).not.toHaveAttribute('data-result', 'success');
  expect(archiveRequests).toHaveLength(0);
});

test('Returning to an archived page shows the new scheduled run, even if it failed', async ({ page }) => {
  const archiveRequests = await mockArchive(page);
  let runs = [];
  await page.route(api, route => route.fulfill({ json: { total_count: runs.length, workflow_runs: runs } }));
  await page.goto('/target-pebbling-conjecture/');
  const panel = page.locator('#verification');
  await expect(panel.locator('.clock')).toBeVisible();
  for (const [conclusion, text] of [['failure', 'Latest Lean 4 recheck unsuccessful'],
    ['cancelled', 'Full Lean 4 verification cancelled'], ['timed_out', 'Full Lean 4 verification timed out']]) {
    runs = [{ ...unsuccessful, id: 789, conclusion }, run];
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
    await expect(panel.locator('.verification-result:visible')).toHaveText(text);
    await expect(panel.getByRole('link')).toHaveAttribute('href', `https://github.com/${repo}/actions/runs/789`);
    await expect(panel.locator('.clock')).toBeHidden();
    await expect(panel.locator('.passed')).toBeHidden();
  }
  expect(archiveRequests).toHaveLength(1);
});

test('An archived failure or interruption remains visible after live history expires', async ({ page }) => {
  await page.route(api, route => route.fulfill({ json: emptyHistory }));
  await mockHistory(page, 13, 1);
  const previous = { ...archived, id: 982, run_number: 13, run_attempt: 1, head_sha: '76543210'.repeat(5) };
  await page.route(priorApi, route => route.fulfill({ json: previous }));
  const panel = page.locator('#verification');
  for (const [conclusion, text] of [['failure', 'Archived Lean 4 recheck unsuccessful'],
    ['cancelled', 'Archived Lean 4 verification cancelled'], ['timed_out', 'Archived Lean 4 verification timed out']]) {
    const record = { ...archived, conclusion, verified_at_utc: undefined };
    await page.route(archiveApi, route => route.fulfill({ json: record }), { times: 1 });
    await page.goto('/target-pebbling-conjecture/');
    await expect(panel.locator('.verification-result')).toHaveText(text);
    await expect(panel.locator('.verification-details')).toHaveText('2 December 2026 · Commit abcdef1');
    await expect(panel.getByRole('link', { name: 'View saved record' })).toHaveAttribute('href', savedRecord);
    await expect(panel.locator('.passed')).toBeHidden();
    if (conclusion === 'failure') {
      await expect(panel.locator('.info')).toBeVisible();
      await expect(panel.locator('.verification-previous time')).toHaveText('1 December 2026');
      await expect(panel.locator('.verification-previous code')).toHaveText('7654321');
    }
  }
});

test('A successful first attempt can precede a failed rerun of the same commit', async ({ page }) => {
  const retry = { ...unsuccessful, run_attempt: 2 };
  await page.route(api, route => route.fulfill({ json: { workflow_runs: [retry, run] } }));
  await mockHistory(page, 16, 1);
  const first = { ...unsuccessful, conclusion: 'success', verified_at_utc: '2026-12-31T23:57:00Z' };
  await page.route(priorApi, route => route.fulfill({ json: first }));
  await page.goto('/target-pebbling-conjecture/');
  const panel = page.locator('#verification');
  await expect(panel.locator('.verification-previous code')).toHaveText('1234567');
  await expect(panel.locator('.verification-previous time')).toHaveText('31 December 2026');
  await expect(panel).toHaveAttribute('data-result', 'failure');
  Object.assign(retry, { run_attempt: 3, conclusion: 'success' });
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await expect(panel).toHaveAttribute('data-result', 'success');
  await expect(panel.locator('.verification-previous')).toBeHidden();
  await expect(panel.locator('.info')).toBeHidden();
});

test('Missing or invalid history cannot replace an unsuccessful result', async ({ page }) => {
  await page.route(api, route => route.fulfill({ json: { workflow_runs: [unsuccessful] } }));
  await mockHistory(page, 14, 2);
  const panel = page.locator('#verification');
  for (const response of [{ status: 404 }, { json: { ...archived, conclusion: 'failure' } },
    { json: { ...archived, event: 'pull_request' } }, { json: { ...archived, head_sha: 'invalid' } }]) {
    await page.route(priorApi, route => route.fulfill(response), { times: 1 });
    const history = page.waitForResponse(priorApi);
    await page.goto('/target-pebbling-conjecture/');
    await (await history).finished();
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await expect(panel).toHaveAttribute('data-result', 'failure');
    await expect(panel.locator('.verification-previous')).toBeHidden();
    await expect(panel.getByRole('link')).toHaveAttribute('href', `https://github.com/${repo}/actions/runs/456`);
  }
});

test('A missing, incomplete or malformed archive cannot produce a pass', async ({ page }) => {
  await page.route(api, route => route.fulfill({ json: emptyHistory }));
  const panel = page.locator('#verification');
  for (const response of [
    { status: 404 }, { status: 500 }, { body: 'invalid JSON' },
    { json: { ...archived, status: 'in_progress' } },
    { json: { ...archived, verified_at_utc: null } },
    { json: { ...archived, head_sha: 'not-a-commit' } },
    { json: { ...archived, run_attempt: 0 } },
  ]) {
    await page.route(archiveApi, route => route.fulfill(response), { times: 1 });
    await page.goto('/target-pebbling-conjecture/');
    await expect(panel).toContainText('status unavailable');
    await expect(panel.locator('.verification-mark path:visible')).toHaveCount(0);
    await expect(panel.getByRole('link')).toHaveCount(0);
  }
});

test('Verification history remains accessible when no live result is available', async ({ page }) => {
  const archiveRequests = await mockArchive(page);
  const panel = page.locator('#verification');
  for (const response of [
    { status: 403 }, { status: 404 }, { status: 500 }, { body: 'invalid JSON' },
    { json: { workflow_runs: [] } }, { json: { total_count: 1, workflow_runs: [] } },
    { json: { total_count: 0, workflow_runs: null } },
    { json: { total_count: 1, workflow_runs: [{ ...run, head_sha: null }] } },
    { json: { total_count: 2, workflow_runs: [{ ...run, head_repository: null }, run] } },
    { json: { total_count: 1, workflow_runs: [{ ...run, event: 'pull_request' }] } },
  ]) {
    await page.route(api, route => route.fulfill(response), { times: 1 });
    await page.goto('/target-pebbling-conjecture/');
    await expect(panel).toContainText('status unavailable');
    await expect(panel.locator('.verification-mark path:visible')).toHaveCount(0);
    await expect(panel.getByRole('link')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Verification history' })).toBeVisible();
  }
  expect(archiveRequests).toHaveLength(0);
});
