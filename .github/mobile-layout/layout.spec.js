const { test, expect } = require('@playwright/test');
const fallback = require('../verification.json');

// Exercise the paper's live status without depending on GitHub availability or API quota.
const repo = 'wlundberg/target-pebbling-lean4';
const api = `https://api.github.com/repos/${repo}/actions/workflows/lean.yml/runs?branch=main&per_page=10`;
const archiveApi = `https://api.github.com/repos/${repo}/contents/last-success.json?ref=verification-history`;
const paper = '/target-pebbling-conjecture/';
const emptyHistory = { total_count: 0, workflow_runs: [] };
const published = new Date(fallback.verified_at_utc);
const fallbackDate = published.toLocaleDateString('en-GB', { dateStyle: 'long', timeZone: 'UTC' });
// Keep simulated history newer than the published HTML, even after repeated refreshes.
const year = published.getUTCFullYear() + 1;
const archiveDate = `1 December ${year}`;
const runDate = `28 December ${year}`;
const fixture = offset => ({ id: fallback.id + offset, run_number: fallback.run_number + offset });
const run = {
  ...fixture(2), run_attempt: 1, head_branch: 'main', head_repository: { full_name: repo }, event: 'push',
  status: 'completed', conclusion: 'success', head_sha: 'abcdef12'.repeat(5),
  updated_at: `${year}-12-28T23:59:00Z`,
};
const unsuccessful = {
  ...run, ...fixture(3), event: 'schedule', conclusion: 'failure',
  head_sha: '12345678'.repeat(5), updated_at: `${year + 1}-01-01T04:41:00Z`,
};
const fields = [
  'leanchecker_fresh_exit', 'lean4lean_exit', 'nanoda_exit', 'con_leche_exit', 'con_ron_exit',
  'leanchecker_paranoid_exit', 'con_agua_exit', 'doppio_exit', 'soulgem_exit', 'comparator_exit',
  'soulgem_unproved', 'negative_controls_passed',
];
const checks = Object.fromEntries(fields.map((key, index) =>
  [key, { line: 42 + index, value: key === 'negative_controls_passed' ? true : 0 }]));
const archived = {
  checks,
  ...fixture(1), run_attempt: 2, head_sha: '76543210'.repeat(5), event: 'schedule',
  status: 'completed', conclusion: 'success', updated_at: `${year}-12-02T00:01:00Z`,
  verified_at_utc: `${year}-12-01T23:59:45.123456+00:00`,
};
const log = record => `https://github.com/${repo}/actions/runs/${record.id}/attempts/${record.run_attempt}`;
const saved = record => `https://github.com/${repo}/blob/verification-history/runs/${record.id}-${record.run_attempt}.json`;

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

async function checkTable(page, record, label, date) {
  const section = page.locator('.proof-checks');
  await expect(section.locator('summary span')).toHaveText(
    `${label} · Run #${record.run_number} · attempt ${record.run_attempt} · ${date}`);
  await expect(section.locator('table')).toHaveAttribute('aria-label',
    `Proof checks for run ${record.run_number}, attempt ${record.run_attempt}`);
  const links = await section.locator('td a').evaluateAll(nodes => nodes.map(a => [a.dataset.check, a.href]));
  expect(links).toEqual(fields.slice(0, 10).map(key => [key, saved(record) + '#L' + record.checks[key].line]));
}

async function checkCitation(page, record, date, label = 'Saved') {
  const panel = page.locator('#verification');
  await expect(panel.locator('.log-link')).toHaveAttribute('href', log(record));
  await expect(panel.locator('.log-link')).toHaveAccessibleName(new RegExp('Run #' + record.run_number + '.*log'));
  const link = panel.locator('.record-link');
  await expect(link).toBeVisible();
  await expect(link).toHaveAccessibleName(/^Saved record/);
  if (record.verified_at_utc) await expect(link).toHaveAttribute('href', saved(record));
  await expect(panel.locator('.verification-result')).toHaveText('Verified with Lean 4');
  await expect(panel.locator('.verification-details')).toHaveText(`Verified ${date} · Commit ${record.head_sha.slice(0, 7)}`);
  await expect(panel.locator('time')).toHaveText(date);
  await expect(panel.locator('.passed')).toBeVisible();
  await expect(panel.locator('time:visible')).toHaveCount(1);
  await expect(panel).not.toContainText(/unsuccessful|failed|pending|unavailable/i);
  if (record.checks) await checkTable(page, record, label, date);
}

// Wait for the fallback response before checking that it didn't replace a better record.
async function afterArchive(page, navigate = () => page.goto(paper)) {
  const response = page.waitForResponse(archiveApi);
  await navigate();
  await (await response).finished();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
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

    const controls = 'a[href]:not(.skip), button, input, summary';
    const name = el => el.id || el.getAttribute('aria-label') || el.title || el.innerText.trim().slice(0, 40);
    const visible = el => el.checkVisibility({ visibilityProperty: true });
    for (const el of root.querySelectorAll(controls)) {
      if (!visible(el)) continue;
      el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
      const boxes = Array.from(el.getClientRects());
      if (boxes.some(r => r.left < -1 || r.right > width + 1) ||
          (el.clientWidth && el.scrollWidth > el.clientWidth + 1)) {
        issues.push(name(el) + ' clipped or outside screen');
      }
      const r = boxes.sort((a, b) => b.width - a.width)[0];
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (!el.contains(hit)) issues.push(name(el) + ' blocked by ' + (hit?.tagName || 'viewport'));
    }
    // Even a partial overlap can leave the centers of both controls clickable.
    const rows = '.masthead, .graph-bar, .layout-switch, .choices, .rotation-tools, .actions, .paper-links, .target-switch, .lane-controls';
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

async function switchToDark(page) {
  const toggle = page.getByRole('button', { name: 'Switch to dark theme' });
  await expect(page.locator('.theme-wrap select')).toHaveCount(0);
  await toggle.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('#theme')).toHaveAccessibleName('Switch to light theme');
}

test('The theme follows the browser again after switching back to its color scheme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await page.locator('#theme').press('Enter');
  await expect(root).toHaveAttribute('data-theme', 'light');
  await page.goto('/research/');
  await expect(root).toHaveAttribute('data-theme', 'light');
  await switchToDark(page);
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(root).toHaveAttribute('data-theme', 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(root).toHaveAttribute('data-theme', 'dark');
});

async function check3DOverview(overview, layout) {
  const rings = layout === 'rings';
  const unit = rings ? 'ring' : 'spiral arm';
  const sequence = rings ? 'stack of rings' : 'spiral';
  await expect(overview.first()).toHaveText(
    `Each ${unit} represents a layer of nine pairwise adjacent vertices. ` +
    'Layer 0 contains the nine sources, shown as open circles. ' +
    `Layers 1–9 follow in sequence along the ${sequence}. ` +
    'The two orange vertices, X and Y, form layer 10 and are the targets.'
  );
  await expect(overview.last()).toHaveText(
    'Edges meet only at shared vertices. Apparent crossings depend on the viewing angle. ' +
    'Rotate the graph to see how the edges pass one another. ' +
    'A pebbling move removes two pebbles from one vertex and places one on an adjacent vertex.'
  );
}

// Compare positions within the document so scrolling to tap a tab is harmless.
async function checkGraphPositions(page, activate) {
  const positions = () => page.locator('.explorer').evaluate(root => {
    const viewer = root.closest('#graph-dialog');
    const top = node => node.getBoundingClientRect().top + window.scrollY + viewer.scrollTop;
    return ['#graph-title', '.choices', '.explanation', '.graph-links'].map(s => top(root.querySelector(s)));
  });
  const start = await positions();
  for (const layout of ['flat', 'spiral', 'rings']) {
    if (layout !== 'flat') await activate(`button[data-layout="${layout}"]`);
    for (const mode of ['sources', 'layers', 'lanes', 'targets', 'all']) {
      await activate(`button[data-mode="${mode}"]`);
      await expect(page.locator('[data-part]:visible')).toHaveAttribute('data-part', mode);
      await expect(page.getByRole('slider')).toHaveCount(['layers', 'lanes'].includes(mode) ? 1 : 0);
      const current = await positions();
      current.forEach((y, i) => expect(Math.abs(y - start[i]), layout + ' / ' + mode).toBeLessThan(1));
    }
  }
  await activate('button[data-layout="flat"]');
}

async function checkGraph(page, layout, activate, dialog) {
  await expect(page.locator('.explorer')).toHaveAttribute('data-layout', layout);
  await expect(page.locator('.explorer .graph')).toBeVisible();
  if (!dialog && layout === 'flat') await checkGraphPositions(page, activate);
  const overview = page.locator('[data-part="all"] p:visible');
  await expect(overview).toHaveCount(2);
  if (layout === 'flat') {
    await expect(overview.first()).toContainText('Each numbered arm represents a layer');
    await expect(overview.last()).toContainText('Only marked points are vertices.');
  } else {
    await check3DOverview(overview, layout);
  }
  await checkLayout(page, layout + ' graph');
  await activate('#reuse-figure');
  // The graph title is h1 on its own page and h2 inside the dialog.
  await expect(page.getByRole('heading', {
    name: 'Download current view', exact: true, level: dialog ? 3 : 2,
  })).toBeVisible();
  await expect(page.locator('[data-export="html"]')).toBeVisible();
  if (layout === 'flat') {
    await activate('button[data-layout="spiral"]');
    await check3DOverview(overview, 'spiral');
  }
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
    test('An expired live history links to the saved success', async ({ page }) => {
      await page.route(api, route => route.fulfill({ json: emptyHistory }));
      const archiveRequests = await mockArchive(page);
      await page.goto(paper);
      await checkCitation(page, archived, archiveDate);
      expect(archiveRequests).toEqual(['application/vnd.github.raw+json']);
      await checkLayout(page, 'archive, light');
      await switchToDark(page);
      await checkLayout(page, 'archive, dark');
    });

    test('An unsuccessful recheck keeps the green citation for the last trusted pass', async ({ page }) => {
      const pr = { ...run, event: 'pull_request', head_sha: 'eeeeeeee'.repeat(5) };
      const fork = { ...pr, event: 'push', head_repository: { full_name: 'fork/repo' } };
      await page.route(api, route => route.fulfill({ json: { workflow_runs: [unsuccessful, pr, fork, run] } }));
      await mockArchive(page);
      await afterArchive(page);
      await checkCitation(page, run, runDate);
      await expect(page.getByRole('link', { name: 'Verification history' })).toBeVisible();
      for (const theme of ['light', 'dark']) {
        if (theme === 'dark') await switchToDark(page);
        await checkLayout(page, 'previous pass, ' + theme);
        await expect(page.locator('#verification .passed')).toHaveCSS('color',
          theme === 'dark' ? 'rgb(92, 219, 155)' : 'rgb(24, 129, 84)');
      }
    });

    for (const { path, dialog, layout } of pages) {
      test(path, async ({ page }) => {
        const activate = selector => touch ? page.locator(selector).tap() : page.locator(selector).click();
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        const cancelledPreloads = new Set();
        page.on('requestfailed', req => {
          // Browsers stop a metadata-only transfer early. WebKit may report
          // this before exposing a response, so check the asset below.
          const reason = req.failure().errorText;
          if ((path === '/' || path === paper) && req.url().endsWith('.mp4') &&
              ['net::ERR_ABORTED', 'Load request cancelled', 'NS_BINDING_ABORTED'].includes(reason)) {
            cancelledPreloads.add(req.url());
          } else {
            errors.push(req.url() + ' ' + reason);
          }
        });
        page.on('response', res => {
          if (res.status() >= 400) errors.push(res.url() + ' HTTP ' + res.status());
        });
        if (path === '/' || path === paper) {
          await page.route(api, route => route.fulfill({ json: { workflow_runs: [run] } }));
          await mockArchive(page);
        }
        const response = await page.goto(path);
        expect(response.status()).toBe(200);
        expect(errors, 'Page load').toEqual([]);
        await expect(page.locator('main')).toBeVisible();
        await expect(page.locator('.masthead nav, .graph-bar')).toBeVisible();
        await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
        if (path === '/target-pebbling-conjecture/') {
          await expect(page.locator('.lead')).toContainText('to guarantee one at each of X and Y simultaneously');
          await expect(page.locator('#versions [data-figure-five]')).toHaveAttribute('href', /v2\.pdf#page=17&/);
          await checkCitation(page, run, runDate);
          await activate('.proof-checks summary');
          await expect(page.locator('.proof-checks tbody a')).toHaveCount(9);
          await expect(page.locator('.proof-checks tfoot a')).toHaveText('Both statements matched');
        }
        await checkLayout(page, 'light');
        await switchToDark(page);
        await checkLayout(page, 'dark');

        if (path === '/' || path === '/research/') {
          const title = page.locator('h3 .paper-title-link');
          await expect(title).toHaveCSS('text-decoration-line', 'underline');
          await expect(title.locator('.icon')).toBeVisible();
          await expect(title.locator('.icon path')).toHaveAttribute('d', 'M5 19 19 5M6 5h13v13');
          expect(await title.evaluate(link => link.pathname + link.hash)).toBe(paper);
          const gap = await title.evaluate(link => {
            const lastWord = document.createRange();
            lastWord.selectNodeContents(link.querySelector('span').firstChild);
            return link.querySelector('.icon').getBoundingClientRect().left - lastWord.getBoundingClientRect().right;
          });
          expect(gap).toBeGreaterThanOrEqual(0);
          expect(gap).toBeLessThan(16);
        }
        if (path === '/') {
          await expect(page.locator('#research details, #research [data-corollary]')).toHaveCount(0);
          await expect(page.locator('#details')).toBeVisible();
          await expect(page.locator('#details')).toHaveText('The disproof has been formally verified in Lean 4.');
          const details = page.getByRole('link', { name: 'How the proof works' });
          await expect(details).toBeVisible();
          await expect(details.locator('svg')).toHaveCount(0);
          const box = await details.boundingBox();
          const row = await page.locator('#research .actions').boundingBox();
          if (device === 'phone') {
            expect(Math.abs(box.x - row.x)).toBeLessThan(1);
            expect(box.y).toBeGreaterThan(row.y);
          } else if (width >= 1024) {
            expect(Math.abs(box.x + box.width - row.x - row.width)).toBeLessThan(1);
          }
          expect(await details.evaluate(link => link.pathname + link.hash)).toBe(paper + '#proof');
        }
        if (path === '/research/') {
          const links = page.locator('#target-pebbling-conjecture .actions a');
          const rows = await links.evaluateAll(items =>
            Object.values(Object.groupBy(items, link => link.offsetTop)).map(row => row.length)
          );
          expect(rows, 'Research link wrapping').toEqual(device === 'phone' ? [3, 2] : [5]);
        }
        if (path === '/target-pebbling-conjecture/') {
          const note = page.locator('#author-note-heading');
          await expect(note).toHaveCSS('font-style', 'normal');
          const noteLeft = (await note.boundingBox()).x;
          for (const version of await page.locator('.revision h3').all()) {
            expect(Math.abs((await version.boundingBox()).x - noteLeft)).toBeLessThan(1);
          }
          await expect(page.locator('#coverage')).toBeVisible();
          await activate('#coverage [data-lane="x"][data-step="1"]');
          await expect(page.locator('#x-index')).toHaveText('1');
          await expect(page.locator('#both-grid span').nth(5)).toHaveText('s');
          await activate('#coverage [data-target="stack"]');
          await expect(page.locator('#second-terminal')).toHaveText('X');
          await activate('#coverage [data-lane="y"][data-step="-1"]');
          await expect(page.locator('#y-index')).toHaveText('0');
          await expect(page.locator('#both-grid .dot, #both-grid .ring')).toHaveCount(9);
          await expect(page.locator('#miss')).toContainText('all nine sources');
          await checkLayout(page, 'two at X');
          await activate('#coverage [data-target="split"]');
          await expect(page.locator('#second-terminal')).toHaveText('Y');
          await expect(page.locator('#both-grid span').nth(5)).toHaveText('s');
          await expect(page.locator('#miss')).toContainText('row 1, column 2');
          await checkLayout(page, 'one at each terminal');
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
        if (dialog || layout) {
          const viewer = page.locator('#graph-dialog');
          if (device === 'phone') {
            await expect(viewer).toHaveAttribute('data-phone-view', '');
            await expect(viewer.locator('.graph-zoom span')).toHaveText('100%');
            await expect(viewer.locator('.expand-graph')).toBeHidden();
            const close = page.locator(dialog ? '#graph-dialog .close' : '#exit-graph');
            await expect(close).toBeInViewport();
            await expect(close).toHaveCSS('outline-style', 'none');
            const left = await viewer.locator('.graph-zoom').boundingBox();
            expect(left.x + left.width).toBeLessThan((await close.boundingBox()).x);
          } else {
            await expect(viewer.locator('.graph-zoom')).toBeHidden();
          }
          await checkGraph(page, layout || 'flat', activate, dialog);
        }
        if (path === '/') {
          await activate('#read-result');
          await expect(page).toHaveURL(paper);
          await expect(page.locator('#paper-title')).toBeVisible();
          await expect(page.locator('#proof [data-corollary]')).toBeVisible();
        } else if (path === paper) {
          await activate('#read-result');
          await expect(page).toHaveURL(paper + '#proof');
          await expect(page.locator('#graph-dialog')).not.toBeVisible();
          await expect(page.locator('#proof')).toBeFocused();
        }
        for (const url of cancelledPreloads) {
          const cut = width <= 760 && height >= width ? 'one-more-pebble-vertical' : 'one-more-pebble';
          expect(url).toBe(new URL('/assets/video/' + cut + '.mp4', response.url()).href);
          const file = await page.request.head(url);
          expect(file.status()).toBe(200);
          expect(file.headers()['content-type']).toBe('video/mp4');
          expect(Number(file.headers()['content-length'])).toBeGreaterThan(0);
        }
        expect(errors, 'Browser errors').toEqual([]);
      });
    }
  });
}

for (const path of ['/', paper]) {
  test('Cite opens without outlining Close until Tab on ' + path, async ({ page, browserName }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    await page.locator('#cite').click();
    const panel = page.locator('#cite-dialog');
    const close = panel.getByRole('button', { name: 'Close citation' });
    await expect(panel.locator('#cite-title')).toBeFocused();
    await expect(panel.locator('#cite-title')).toHaveCSS('outline-style', 'none');
    await expect(close).toHaveCSS('outline-style', 'none');
    await expect(close).toBeInViewport();
    const includeButtons = browserName === 'webkit' && process.platform === 'darwin';
    await page.keyboard.press(includeButtons ? 'Alt+Tab' : 'Tab');
    await expect(close).toBeFocused();
    await expect(close).toHaveCSS('outline-style', 'solid');
    await page.keyboard.press('Enter');
    await expect(panel).toBeHidden();
  });
}

test.describe('Desktop mouse after keyboard navigation', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('Closing a dialog by mouse keeps focus without a ring on its opener', async ({ page, browserName }) => {
    await page.goto('/');
    const tab = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
    for (const [trigger, dialog] of [
      ['#cite', '#cite-dialog'], ['.play-film', '#film-dialog'], ['#view-graph', '#graph-dialog'],
    ]) {
      const opener = page.locator(trigger);
      const close = page.locator(dialog + ' .close');
      await opener.press('Enter');
      await expect(close).toBeVisible();
      await page.keyboard.press(tab);
      await expect(close).toBeFocused();
      await expect(close).toHaveCSS('outline-style', 'solid');
      await close.click();
      await expect(opener).toBeFocused();
      await expect(opener).toHaveCSS('outline-style', 'none');
      await page.keyboard.press('ArrowDown');
      await expect(opener).toHaveCSS('outline-style', 'solid');
    }
  });

  test('The graph shows its keyboard cue again after a mouse interaction', async ({ page }) => {
    await page.goto('/graphs/j9/spiral/');
    const graph = page.locator('.graph-panel svg.graph');
    const hint = page.locator('#rotate-hint');
    await graph.click();
    await expect(graph).toBeFocused();
    await expect(hint).toHaveCSS('text-decoration-line', 'none');
    await page.keyboard.press('ArrowRight');
    await expect(hint).toHaveCSS('text-decoration-line', 'underline');
    await graph.click();
    await expect(hint).toHaveCSS('text-decoration-line', 'none');
  });

  test('Clicking the focused control or a proof comparison clears its keyboard ring', async ({ page }) => {
    await page.goto(paper);
    const theme = page.locator('#theme');
    await theme.press('ArrowDown');
    await expect(theme).toHaveCSS('outline-style', 'solid');
    await theme.click();
    await expect(theme).toHaveCSS('outline-style', 'none');
    await page.locator('#view-graph').click();
    await page.locator('#read-result').press('Enter');
    const proof = page.locator('#proof');
    await expect(proof).toHaveCSS('outline-style', 'solid');
    await page.locator('button[data-target=stack]').click();
    await expect(proof).toHaveCSS('outline-style', 'none');
    await expect(page.locator('button[data-target=stack]')).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('Tablet graph navigation', () => {
  test.use({ hasTouch: true, viewport: { width: 834, height: 1194 } });

  test('Back after a tap or mouse click restores focus without the keyboard outline', async ({ page }) => {
    await page.goto('/');
    const opener = page.locator('#view-graph');
    const sources = page.locator('#graph-dialog button[data-mode="sources"]');
    for (const action of ['tap', 'click']) {
      await opener.press('Enter');
      await sources[action]();
      await expect(sources).toHaveAttribute('aria-pressed', 'true');
      await page.goBack();
      await expect(opener).toBeFocused();
      await expect(opener).toHaveCSS('outline-style', 'none');
      await page.keyboard.press('ArrowDown');
      await expect(opener).toHaveCSS('outline-style', 'solid');
    }

    // Returning to the keyboard inside the viewer must keep its focus cue.
    await opener.press('Enter');
    await sources.tap();
    await page.keyboard.press('ArrowDown');
    await page.goBack();
    await expect(opener).toBeFocused();
    await expect(opener).toHaveCSS('outline-style', 'solid');
  });
});

test.describe('Graph focus after a tap', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test('Opening the proof keeps its place without boxing the section', async ({ page }) => {
    await page.goto(paper);
    const proof = page.locator('#proof');
    await page.locator('#view-graph').tap();
    await page.locator('#read-result').tap();
    await expect(proof).toBeFocused();
    await expect(proof).toHaveCSS('outline-style', 'none');

    await page.locator('#view-graph').tap();
    const link = page.locator('#read-result');
    await expect(link).toBeVisible();
    await link.focus();
    await expect(link).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#graph-dialog')).toBeHidden();
    await expect(proof).toBeFocused();
    await expect(proof).toHaveCSS('outline-style', 'solid');
  });

  test('Blocked clipboard keeps the credit selected without a tap outline', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async () => { throw new Error('Clipboard disabled'); } },
    }));
    await page.goto('/graphs/j9/');
    await page.locator('#reuse-figure').tap();
    await page.locator('#copy-attribution').tap();
    const credit = page.getByRole('textbox', { name: 'Figure attribution' });
    await expect(credit).toHaveCSS('outline-style', 'none');
    expect(await credit.evaluate(field =>
      field.value.length > 0 && field.selectionStart === 0 && field.selectionEnd === field.value.length
    )).toBe(true);
    await page.locator('#transparent-figure').tap();
    await credit.tap();
    await expect(credit).toBeFocused();
    await expect(credit).toHaveCSS('outline-style', 'none');
    await credit.press('ArrowLeft');
    await expect(credit).toHaveCSS('outline-style', 'solid');
  });
});

test('The graph opens quietly and the expanded description scrolls with the viewer', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/');
  await page.locator('#view-graph').click();
  const panel = page.locator('#graph-dialog');
  await expect(panel.locator('.dialog-body')).toBeFocused();
  await expect(panel.locator('.close')).toHaveCSS('outline-style', 'none');
  // macOS WebKit uses Option-Tab to include buttons in keyboard navigation.
  const includeButtons = browserName === 'webkit' && process.platform === 'darwin';
  await page.keyboard.press(includeButtons ? 'Alt+Tab' : 'Tab');
  await expect(panel.locator('.close')).toBeFocused();
  await expect(panel.locator('.close')).toHaveCSS('outline-style', 'solid');
  await expect(panel).toHaveAttribute('data-expanded', '');
  const top = selector => panel.locator(selector).evaluate(el => el.getBoundingClientRect().top);
  expect(await top('#graph-title')).toBeLessThan(await top('.graph-properties'));
  expect(await top('.graph-properties')).toBeLessThan(await top('.choices'));
  expect(await top('.choices')).toBeLessThan(await top('.explanation'));
  await panel.evaluate(el => { el.scrollTop = el.scrollHeight; });
  await expect(panel.locator('.graph-toolbar')).toBeInViewport({ ratio: .99 });
  await expect(panel.locator('.explanation .graph-note:visible')).toBeInViewport({ ratio: .99 });
  await expect(panel.locator('.graph-links')).toBeInViewport({ ratio: .99 });
  const scroll = await panel.evaluate(el => el.scrollTop);
  expect(scroll).toBeGreaterThan(0);
  await panel.locator('button[data-mode=layers]').click();
  await expect(panel.locator('#layer')).toBeInViewport({ ratio: .99 });
  expect(await panel.evaluate(el => el.scrollTop)).toBe(scroll);
  await expect(panel.locator('.close')).toBeInViewport();
  await panel.locator('.close').click();
  await expect(panel).toBeHidden();
  await expect(page).toHaveURL('/');
  await page.goForward();
  await expect(panel).toHaveAttribute('data-phone-view', '');
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL('/');
});

test('A phone opens the standalone graph with a direct return to Research', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/research/');
  await page.getByText('Interactive graph', { exact: true }).click();
  await expect(page.locator('.graph-zoom span')).toHaveText('100%');
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator('.graph-zoom span')).toHaveText('125%');
  await page.locator('#exit-graph').click();
  await expect(page).toHaveURL('/research/');
});

test('The paper prepares the matching video within one viewport of the preview', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'connection', {
    value: { effectiveType: '4g', saveData: false },
  }));
  await page.route('**/*.mp4', route => route.abort());
  const video = page.locator('#pebble-film');
  const preview = page.locator('#video .play-film');
  for (const [width, height, cut] of [
    [390, 630, 'one-more-pebble-vertical'],
    [1440, 410, 'one-more-pebble'],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto(paper);
    await page.evaluate(() => document.fonts.ready);
    // Put the top of the preview just outside, then just inside, the margin.
    const move = offset => preview.evaluate((button, delta) => {
      window.scrollBy({ top: button.getBoundingClientRect().top - 2 * innerHeight - delta, behavior: 'instant' });
      return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }, offset);
    await move(50);
    expect((await preview.boundingBox()).y).toBeGreaterThan(2 * height);
    await expect(video).toHaveAttribute('preload', 'none');
    await expect(video).not.toHaveAttribute('src', /.+/);
    await move(-50);
    await expect(video).toHaveAttribute('preload', 'metadata');
    await expect(video).toHaveAttribute('src', new URL('/assets/video/' + cut + '.mp4', page.url()).href);
    await expect(preview).not.toBeInViewport();
    await expect(video).toBeHidden();
    expect(await video.evaluate(v => v.paused)).toBe(true);
  }
});

test('Opening the graph cannot change the path to the paper video', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'connection', {
    value: { effectiveType: '4g', saveData: false },
  }));
  await page.route('**/*.mp4', route => route.abort());
  await page.setViewportSize({ width: 375, height: 560 });
  await page.goto(paper);
  const video = page.locator('#pebble-film');
  const source = new URL('/assets/video/one-more-pebble-vertical.mp4', page.url()).href;
  await page.locator('#view-graph').click();
  await expect(page).toHaveURL(/\/graphs\/j9\//);
  await expect(video).toHaveAttribute('preload', 'none');
  await page.setViewportSize({ width: 375, height: 950 });
  await expect(video).toHaveAttribute('preload', 'metadata');
  await expect(video).toHaveAttribute('src', source);
});

for (const path of ['/', paper]) {
  test('Video links stay valid if the graph opens before the player loads on ' + path, async ({ page }) => {
    let resume;
    const delayed = new Promise(resolve => { resume = resolve; });
    await page.route('**/film.js*', async route => {
      await delayed;
      await route.continue();
    });
    await page.setViewportSize({ width: 375, height: 560 });
    await page.goto(path, { waitUntil: 'commit' });
    try {
      await page.locator('#view-graph').click();
      await expect(page).toHaveURL(/\/graphs\/j9\//);
      const media = page.locator(
        '#pebble-film source, #pebble-film a, .film-downloads a[download], .play-film img, .play-film source[srcset]');
      const urls = await media.evaluateAll(nodes => nodes.map(node =>
        node.srcset ? new URL(node.srcset, document.baseURI).href : node.href || node.src));
      expect(urls).toHaveLength(path === paper ? 7 : 4);
      for (const url of new Set(urls)) {
        expect(new URL(url).pathname).toMatch(/^\/assets\/video\//);
        expect((await page.request.head(url)).status()).toBe(200);
      }
    } finally {
      resume();
    }
    await page.waitForLoadState('load');
  });
}

test('The paper offers both video downloads under CC BY 4.0', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'connection', {
    value: { effectiveType: '4g', saveData: false },
  }));
  await page.route(api, route => route.fulfill({ json: { workflow_runs: [run] } }));
  for (const [width, height] of [[390, 844], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    await page.goto(paper + '#video');
    await expect(page.locator('#pebble-film')).toHaveAttribute('preload', 'metadata');
    const reuse = page.locator('#video .film-reuse');
    await expect(reuse.locator('a[download]').first()).toBeHidden();
    await reuse.locator('summary').click();
    await expect(reuse.locator('a[download]')).toHaveCount(2);
    await expect(reuse.locator('a[download]').first()).toHaveAttribute('href', '/assets/video/one-more-pebble.mp4');
    await expect(reuse.locator('a[download]').last()).toHaveAttribute('href', '/assets/video/one-more-pebble-vertical.mp4');
    await expect(reuse.locator('[rel=license]')).toHaveAttribute('href', 'https://creativecommons.org/licenses/by/4.0/');
    await expect(reuse).toContainText('© 2026 William Lundberg');
    await checkLayout(page, 'video downloads in light mode');
    await switchToDark(page);
    await checkLayout(page, 'video downloads in dark mode');
    await reuse.locator('summary').click();
    await expect(reuse.locator('a[download]').first()).toBeHidden();
    await page.locator('#theme').click();
  }
});

test('Expand the graph on a tablet and keep the selection through rotation and collapse', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto('/');
  await page.locator('#view-graph').click();
  const graph = page.locator('.explorer .graph');
  const normal = await graph.boundingBox();
  const initial = await graph.getAttribute('viewBox');
  await page.getByRole('button', { name: 'Expand graph' }).click();
  const large = await graph.boundingBox();
  expect(Math.min(large.width, large.height)).toBeGreaterThan(normal.width);
  await expect(graph.locator('.arm-label:visible')).toHaveCount(10);
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
  await expect(graph).not.toHaveAttribute('viewBox', initial);
  await page.locator('#camera-toggle').click();
  const crop = await graph.getAttribute('viewBox');
  await page.getByRole('button', { name: 'Pan left' }).click();
  await expect(graph).not.toHaveAttribute('viewBox', crop);
  await page.locator('#reset-view').click();
  await expect(graph).toHaveAttribute('viewBox', initial);
  await page.locator('button[data-mode=lanes]').click();
  await page.locator('#track').press('ArrowRight');
  await page.locator('[data-camera=fit]').click();
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(page.locator('#track')).toBeInViewport();
  await page.locator('button[data-layout=rings]').click();
  await expect(page.getByRole('button', { name: 'Rotate left' })).toBeVisible();
  await page.getByRole('button', { name: 'Collapse graph' }).click();
  await expect(page.locator('.explorer')).toHaveAttribute('data-layout', 'rings');
  await expect(page.locator('#track')).toHaveValue('1');
  await page.locator('#graph-dialog .close').click();
  await expect(page).toHaveURL('/');
});

test('The video opens and resumes without outlining Close until Tab', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/*.mp4', route => route.abort());
  await page.goto('/');
  const panel = page.locator('#film-dialog');
  const close = panel.locator('.close');
  const includeButtons = browserName === 'webkit' && process.platform === 'darwin';
  for (const label of ['Watch video', 'Resume video']) {
    if (label === 'Resume video') {
      await page.evaluate(() => sessionStorage.setItem('wl-one-more-pebble-time', '42'));
      await page.reload();
    }
    await page.getByRole('button', { name: label + ', One More Pebble' }).click();
    await expect(panel.locator('#film-title')).toBeFocused();
    await expect(panel.locator('#film-title')).toHaveCSS('outline-style', 'none');
    await expect(close).toHaveCSS('outline-style', 'none');
    await expect(close).toBeInViewport();
    await page.keyboard.press(includeButtons ? 'Alt+Tab' : 'Tab');
    await expect(close).toBeFocused();
    await expect(close).toHaveCSS('outline-style', 'solid');
    await close.click();
    await expect(panel).toBeHidden();
  }
});

test('Homepage prepares one video and checks the orientation again on play', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'connection', {
    value: { effectiveType: '4g', saveData: false },
  }));
  // The layout suite runs without MP4 codecs on some platforms.
  await page.route('**/*.mp4', route => route.abort());
  const video = page.locator('#pebble-film');
  for (const [width, height, first, rotated] of [
    [390, 844, 'one-more-pebble-vertical.mp4', 'one-more-pebble.mp4'],
    [1440, 720, 'one-more-pebble.mp4', 'one-more-pebble-vertical.mp4'],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('.film-reuse')).toHaveCount(0);
    await expect(video).toHaveAttribute('preload', 'metadata');
    await expect(video).toHaveAttribute('src', new URL('/assets/video/' + first, page.url()).href);
    await expect(page.locator('#film-dialog')).toBeHidden();
    await page.setViewportSize({ width: height, height: width });
    await page.locator('.play-film').click();
    await expect(video).toHaveAttribute('src', new URL('/assets/video/' + rotated, page.url()).href);
    await expect(video).toBeVisible();
    await page.locator('#film-dialog .close').click();
  }
});

test('Playback resumes between pages and both cuts until the film finishes', async ({ page }) => {
  // Supply a media clock even on CI browsers without H.264 support.
  await page.route('**/*.mp4', route => route.abort());
  const video = page.locator('#pebble-film');
  const button = page.locator('.play-film');
  async function checkLabel(text, name = 'Resume video, One More Pebble') {
    await expect(button).toHaveText(text);
    await expect(button).toHaveAccessibleName(name);
  }
  async function open(path, ready, resume = false) {
    await page.goto(path);
    if (resume) await checkLabel('Resume video');
    else if (path === '/') await checkLabel('Watch video', 'Watch video, One More Pebble');
    else await checkLabel('Play video', 'Play One More Pebble');
    await video.evaluate((v, ready) => {
      Object.defineProperties(v, {
        duration: { value: 254 },
        currentTime: { value: 0, writable: true },
        readyState: { value: ready ? 1 : 0, writable: true },
        currentSrc: { get: () => v.src },
        error: { value: null },
        play: { value: async () => {
          if (!v.readyState) {
            v.readyState = 1;
            v.dispatchEvent(new Event('loadedmetadata'));
          }
        } },
      });
    }, ready);
    expect(await video.evaluate(v => v.currentTime)).toBe(0);
    await page.locator('.play-film').click();
    return video.evaluate(v => v.currentTime);
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  expect(await open('/', true)).toBe(0);
  await video.evaluate(v => {
    v.currentTime = 4.99;
    v.dispatchEvent(new Event('pause'));
  });
  await page.locator('#film-dialog .close').click();
  await checkLabel('Watch video', 'Watch video, One More Pebble');
  expect(await open(paper + '#video', true)).toBe(4.99);
  await video.evaluate(v => {
    v.currentTime = 5;
    v.dispatchEvent(new Event('pause'));
  });
  expect(await open('/', true, true)).toBe(5);
  await video.evaluate(v => {
    v.currentTime = 130.5;
    v.dispatchEvent(new Event('pause'));
  });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await open(paper + '#video', false, true)).toBe(130.5);
  await video.evaluate(v => {
    v.currentTime = 165;
    v.dispatchEvent(new Event('seeked'));
  });
  expect(await open('/', true, true)).toBe(165);
  await video.evaluate(v => {
    v.currentTime = v.duration;
    v.dispatchEvent(new Event('ended'));
  });
  await page.locator('#film-dialog .close').click();
  await checkLabel('Watch video', 'Watch video, One More Pebble');
  expect(await open(paper + '#video', true)).toBe(0);
});

test('Data Saver leaves the homepage video on demand', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'connection', {
    value: { effectiveType: '4g', saveData: true },
  }));
  await page.route('**/*.mp4', route => route.abort());
  await page.goto('/');
  const video = page.locator('#pebble-film');
  await expect(page.locator('.board-preview')).toBeInViewport();
  await expect(video).toHaveAttribute('preload', 'none');
  await expect(video).not.toHaveAttribute('src', /.+/);
  await page.locator('.play-film').click();
  await expect(video).toBeVisible();
  await expect(video).toHaveAttribute('src', /\.mp4$/);
});

test('Homepage loops from the video preview to the graph and back, including after exploration', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.install();
  await page.goto('/');
  const feature = page.locator('.feature');
  const board = feature.locator('.board-preview');
  const diagram = feature.locator('.graph');
  await expect(board).toBeInViewport();
  await expect(diagram).toHaveCSS('pointer-events', 'none');
  await page.clock.fastForward(4400);
  await expect(diagram).toHaveCSS('pointer-events', 'none');
  await page.clock.fastForward(700);
  await expect(board).toHaveCSS('pointer-events', 'none');
  await page.clock.fastForward(5100);
  await expect(diagram).toHaveCSS('pointer-events', 'none');

  await page.locator('#view-graph').press('Enter');
  await expect(page.locator('#graph-dialog')).toBeVisible();
  await page.clock.fastForward(5100);
  await expect(board).toHaveCSS('pointer-events', 'none');
  await page.keyboard.press('Escape');
  await expect(page.locator('#graph-dialog')).toBeHidden();
  await expect(page).toHaveURL('/');
  await page.clock.fastForward(5100);
  await expect(diagram).toHaveCSS('pointer-events', 'none');
});

test('Old result bookmarks lead to the Lean summary and a direct link to the proof idea', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route(api, route => route.fulfill({ json: { workflow_runs: [run] } }));
  await page.goto('/#details');
  await expect(page.locator('#details')).toBeInViewport();
  await page.getByRole('link', { name: 'How the proof works' }).press('Enter');
  await expect(page).toHaveURL(paper + '#proof');
  await expect(page.getByRole('heading', { name: 'Proof idea', exact: true })).toBeInViewport();
  expect(errors).toEqual([]);
});

test('A newer run log keeps the last saved record while the archive catches up', async ({ page }) => {
  const requests = await mockArchive(page);
  for (const event of ['push', 'schedule', 'workflow_dispatch']) {
    const latest = { ...run, event, run_attempt: 2 };
    await page.route(api, route => route.fulfill({ json: { workflow_runs: [latest, run] } }), { times: 1 });
    await afterArchive(page);
    await checkCitation(page, latest, runDate);
    await expect(page.locator('.record-link')).toHaveAttribute('href', saved(archived));
    await expect(page.locator('.record-link')).toHaveAccessibleName(`Saved record #${archived.run_number}`);
    await checkTable(page, archived, 'Earlier record', archiveDate);
  }
  expect(requests).toHaveLength(3);
});

test('A matching saved record and the log stay accessible together', async ({ page }) => {
  const match = { ...run, checks, verified_at_utc: `${year}-12-28T23:58:00Z` };
  await page.route(api, route => route.fulfill({ json: { workflow_runs: [run] } }));
  await page.route(archiveApi, route => route.fulfill({ json: match }));
  await afterArchive(page);
  await checkCitation(page, match, runDate);
  await expect(page.locator('.record-link')).toHaveAccessibleName('Saved record');
  await expect(page.locator('.verification-details time')).toHaveAttribute('datetime', `${year}-12-28T23:58:00.000Z`);
});

test('The built-in run keeps both links when a legacy archive has no checker data', async ({ page }) => {
  const current = { ...run, ...fallback, checks: undefined };
  await page.route(archiveApi, route => route.fulfill({ json: current }));
  await page.route(api, route => route.fulfill({ json: { workflow_runs: [current] } }));
  await afterArchive(page);
  await checkCitation(page, fallback, fallbackDate, 'Fallback');
  await expect(page.locator('.record-link')).toHaveAccessibleName('Saved record');
});

test('A complete archive confirms the built-in result, including every evidence link', async ({ page }) => {
  await page.route(api, route => route.fulfill({ json: { workflow_runs: [{ ...run, ...fallback }] } }));
  await page.route(archiveApi, route => route.fulfill({ json: fallback }));
  await afterArchive(page);
  await checkCitation(page, fallback, fallbackDate);
});

test('Older successes and a failed retry cannot displace the published run', async ({ page }) => {
  const older = { ...run, ...fixture(-1), checks, verified_at_utc: run.updated_at };
  const failed = { ...run, ...fallback, run_attempt: fallback.run_attempt + 1, conclusion: 'failure' };
  await page.route(api, route => route.fulfill({ json: { workflow_runs: [failed, older] } }));
  for (const record of [older, failed]) {
    await page.route(archiveApi, route => route.fulfill({ json: record }), { times: 1 });
    await afterArchive(page);
    await checkCitation(page, fallback, fallbackDate, 'Fallback');
  }
});

test.describe('Without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('The published fallback includes the full public evidence', async ({ page }) => {
    await page.goto(paper);
    await checkCitation(page, fallback, fallbackDate, 'Fallback');
    const panel = page.locator('#verification');
    await expect(panel).toHaveAttribute('data-run-id', String(fallback.id));
    await expect(panel).toHaveAttribute('data-sha', fallback.head_sha);
    for (const element of [panel, panel.locator('.record-link')]) {
      await expect(element).toHaveAttribute('data-run-number', String(fallback.run_number));
      await expect(element).toHaveAttribute('data-attempt', String(fallback.run_attempt));
    }
    await page.locator('.proof-checks summary').click();
    await expect(page.locator('.proof-checks table')).toBeVisible();
    await expect(page.locator('.proof-checks tbody a')).toHaveCount(9);
    await expect(page.locator('.proof-checks tfoot a')).toHaveText('Both statements matched');
  });
});

test('Returning to a page never regresses a verified citation', async ({ page }) => {
  let runs = [];
  await page.route(api, route => route.fulfill({ json: { total_count: runs.length, workflow_runs: runs } }));
  await mockArchive(page);
  const restore = () => page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await page.goto(paper);
  await checkCitation(page, archived, archiveDate);
  runs = [run];
  await restore();
  await checkCitation(page, run, runDate);
  runs = [unsuccessful];
  await afterArchive(page, restore);
  await checkCitation(page, run, runDate);
});

test('Interrupted and unsuccessful runs never get a verification date', async ({ page }) => {
  await mockArchive(page);
  for (const result of [
    { conclusion: 'failure' }, { conclusion: 'cancelled' }, { conclusion: 'timed_out' },
    { conclusion: 'skipped' }, { status: 'in_progress', conclusion: null }, { status: 'queued', conclusion: null },
  ]) {
    const latest = { ...unsuccessful, ...result };
    await page.route(api, route => route.fulfill({ json: { workflow_runs: [latest] } }), { times: 1 });
    await page.goto(paper);
    await checkCitation(page, archived, archiveDate);
  }
});

test('A failed retry can still cite a saved first attempt until another attempt succeeds', async ({ page }) => {
  const retry = { ...unsuccessful, run_attempt: 2 };
  const first = { ...unsuccessful, checks, conclusion: 'success', verified_at_utc: `${year}-12-31T23:57:00Z` };
  await page.route(api, route => route.fulfill({ json: { workflow_runs: [retry, run] } }));
  await page.route(archiveApi, route => route.fulfill({ json: first }));
  await page.goto(paper);
  await checkCitation(page, first, `31 December ${year}`);
  Object.assign(retry, { run_attempt: 3, conclusion: 'success' });
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await checkCitation(page, retry, `1 January ${year + 1}`);
  await expect(page.locator('.record-link')).toHaveAttribute('href', saved(first));
  await expect(page.locator('.record-link')).toHaveAccessibleName(`Saved record #${first.run_number} · attempt ${first.run_attempt}`);
  await expect(page.locator('.log-link')).toHaveAccessibleName(`Run #${retry.run_number} · attempt ${retry.run_attempt} log`);
  await checkTable(page, first, 'Earlier record', `31 December ${year}`);
  const next = { ...retry, verified_at_utc: retry.updated_at,
    checks: { ...checks, comparator_exit: { line: 607, value: 0 } } };
  await page.route(archiveApi, route => route.fulfill({ json: next }), { times: 1 });
  const restore = () => page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await afterArchive(page, restore);
  await checkCitation(page, next, `1 January ${year + 1}`);
  await afterArchive(page, restore);
  await checkCitation(page, next, `1 January ${year + 1}`);
});

test('A missing or invalid saved pass cannot overwrite a live pass', async ({ page }) => {
  await page.route(api, route => route.fulfill({ json: { workflow_runs: [unsuccessful, run] } }));
  const newer = { ...archived, ...fixture(4) };
  for (const response of [
    { status: 404 }, { status: 500 }, { body: 'invalid JSON' },
    { json: { ...newer, status: 'in_progress' } }, { json: { ...newer, conclusion: 'failure' } },
    { json: { ...newer, verified_at_utc: null } }, { json: { ...newer, head_sha: 'not-a-commit' } },
    { json: { ...newer, event: 'pull_request' } }, { json: { ...newer, run_attempt: 0 } },
    { json: { ...newer, checks: null } }, { json: { ...newer, head_branch: 'dev' } },
    { json: { ...newer, head_repository: { full_name: 'fork/repo' } } },
    { json: { ...run, checks, id: fixture(5).id, verified_at_utc: run.updated_at } },
    { json: { ...newer, run_number: fallback.run_number } },
    { json: { ...unsuccessful, checks, conclusion: 'success', verified_at_utc: unsuccessful.updated_at } },
    ...[
      { lean4lean_exit: null }, { comparator_exit: { line: 200, value: 1 } },
      { soulgem_unproved: { line: 62, value: 1 } }, { negative_controls_passed: { line: 8, value: false } },
      { con_agua_exit: { line: 0, value: 0 } }, { con_ron_exit: { line: '8', value: 0 } },
      { nanoda_exit: { line: 42, value: 0 } }, { doppio_exit: { line: 20, value: '0' } },
    ].map(change => ({ json: { ...newer, checks: { ...checks, ...change } } })),
  ]) {
    await page.route(archiveApi, route => route.fulfill(response), { times: 1 });
    await afterArchive(page);
    await checkCitation(page, run, runDate);
    await checkTable(page, fallback, 'Fallback', fallbackDate);
  }
});

test('The page keeps its built-in saved citation if neither API provides a verified pass', async ({ page }) => {
  await page.route('**/verification.js*', route => route.fulfill({ contentType: 'application/javascript', body: '' }),
    { times: 1 });
  await page.goto(paper);
  const panel = page.locator('#verification');
  const link = panel.locator('.record-link');
  const logHref = await panel.locator('.log-link').getAttribute('href');
  expect(logHref).toMatch(/\/actions\/runs\/\d+\/attempts\/\d+$/);
  const href = await link.getAttribute('href');
  expect(href).toMatch(/\/blob\/verification-history\/runs\/\d+-\d+\.json$/);
  await checkCitation(page, fallback, fallbackDate, 'Fallback');
  const details = await panel.locator('.verification-details').innerText();
  expect(details).toMatch(/^Verified \d+ \w+ \d{4} · Commit [a-f0-9]{7}$/);
  await page.route(api, route => route.fulfill({ status: 403 }));
  await page.route(archiveApi, route => route.fulfill({ status: 500 }));
  await afterArchive(page);
  await expect(panel.locator('.verification-result')).toHaveText('Verified with Lean 4');
  await expect(panel.locator('.verification-details')).toHaveText(details);
  await expect(panel.locator('.passed')).toBeVisible();
  await expect(link).toHaveAttribute('href', href);
  await expect(panel.locator('.log-link')).toHaveAttribute('href', logHref);
  await checkTable(page, fallback, 'Fallback', fallbackDate);
  await expect(page.getByRole('link', { name: 'Verification history' })).toBeVisible();
});

test('A saved success covers missing, malformed or untrusted live results', async ({ page }) => {
  await mockArchive(page);
  for (const response of [
    { status: 403 }, { status: 404 }, { status: 500 }, { body: 'invalid JSON' },
    { json: { workflow_runs: [] } }, { json: { total_count: 1, workflow_runs: [] } },
    { json: { total_count: 0, workflow_runs: null } },
    ...[{ head_sha: null }, { head_repository: null }, { event: 'pull_request' }, { head_branch: 'dev' },
      { id: null }, { run_attempt: 0 }, { updated_at: 'invalid' }].map(change =>
      ({ json: { workflow_runs: [{ ...run, ...change }] } })),
  ]) {
    await page.route(api, route => route.fulfill(response), { times: 1 });
    await page.goto(paper);
    await checkCitation(page, archived, archiveDate);
  }
});
