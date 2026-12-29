const { test, expect } = require('@playwright/test');

const phones = [[320, 568], [375, 667], [390, 844], [430, 932]];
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

    // Treat the visible theme label as the tap target for its native select.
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
      if (!target.contains(hit)) issues.push(name(el) + ' tap blocked by ' + (hit?.tagName || 'viewport'));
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

async function checkGraph(page, layout) {
  await expect(page.locator('.explorer')).toHaveAttribute('data-layout', layout);
  await expect(page.locator('.explorer .graph')).toBeVisible();
  await checkLayout(page, layout + ' graph');
  await page.tap('#reuse-figure');
  await expect(page.locator('[data-export="html"]')).toBeVisible();
  if (layout === 'flat') await page.tap('button[data-layout="spiral"]');
  await page.tap('#camera-toggle');
  await expect(page.locator('#camera-controls')).toBeVisible();
  for (const mode of ['layers', 'lanes']) {
    await page.tap('button[data-mode="' + mode + '"]');
    await expect(page.locator('.explorer')).toHaveAttribute('data-mode', mode);
    await checkLayout(page, mode + ' with camera and download controls');
  }
}

for (const [width, height] of phones) {
  test.describe(width + 'px', () => {
    test.use({ viewport: { width, height } });
    for (const { path, dialog, layout } of pages) {
      test(path, async ({ page }) => {
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        page.on('requestfailed', req => errors.push(req.url() + ' ' + req.failure().errorText));
        page.on('response', res => {
          if (res.status() >= 400) errors.push(res.url() + ' HTTP ' + res.status());
        });
        const response = await page.goto(path);
        expect(response.status()).toBe(200);
        expect(errors, 'Page load').toEqual([]);
        await expect(page.locator('main')).toBeVisible();
        await expect(page.locator('.masthead nav, .graph-bar')).toBeVisible();
        await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
        await checkLayout(page, 'light');
        await checkThemeMenu(page);
        await checkLayout(page, 'dark');

        if (path === '/') {
          await page.tap('#details summary');
          await expect(page.locator('#details .more')).toBeVisible();
          await checkLayout(page, 'expanded result');
        }
        if (path === '/research/') {
          const links = page.locator('#target-pebbling-conjecture .actions a');
          const rows = await links.evaluateAll(items =>
            Object.values(Object.groupBy(items, link => link.offsetTop)).map(row => row.length)
          );
          expect(rows, 'Research links on phones').toEqual([3, 2]);
        }
        if (path === '/target-pebbling-conjecture/') {
          await expect(page.locator('#coverage')).toBeVisible();
          await page.tap('#coverage [data-lane="x"][data-step="1"]');
          await expect(page.locator('#x-index')).toHaveText('1');
          await checkLayout(page, 'updated source grids');
        }
        if (dialog) {
          await page.tap('#cite');
          await expect(page.locator('#cite-dialog')).toBeVisible();
          await checkLayout(page, 'citation');
          await page.tap('#cite-dialog .close');
          await page.tap('#view-graph');
          await expect(page.locator('dialog#graph-dialog')).toBeVisible();
        }
        if (dialog || layout) await checkGraph(page, layout || 'flat');
        expect(errors, 'Browser errors').toEqual([]);
      });
    }
  });
}
