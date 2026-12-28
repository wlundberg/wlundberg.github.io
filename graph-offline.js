// Runs before graph.js and site.js. Keep only the original viewer controls,
// before any dynamic vertices, ticks, page links or session state are added.
const interactiveGraphFile = (() => {
  const panel = document.querySelector('#graph-dialog .explorer');
  const controls = panel.querySelector('.graph-panel').outerHTML;
  const details = ['.graph-properties', '.choices', '.explanation']
    .map(selector => panel.querySelector(selector).outerHTML).join('\n');
  const lights = document.querySelector('.icons defs').outerHTML;
  const theme = document.getElementById('theme').outerHTML;

  // Copy the site's own rules, leaving out the web fonts. The downloaded
  // document uses system fonts and makes no requests, even on first open.
  function styles() {
    const rules = [];
    for (const link of document.querySelectorAll('link[data-explorer-style]')) {
      for (const rule of link.sheet.cssRules) {
        if (rule.type !== CSSRule.FONT_FACE_RULE) rules.push(rule.cssText);
      }
    }
    return rules.join('\n');
  }

  function start(saved) {
    const explorer = document.querySelector('.explorer');
    drawGraph(explorer.querySelector('svg.graph'));
    initHighlights(explorer)(saved);
    initGraphViews(explorer, saved);
    initTheme();
    initPaperLinks();
    initContrast(explorer);
    if (saved.strong && !explorer.classList.contains('strong-lines')) $('graph-contrast').click();
  }

  return ({author, source, license, copyright}) => {
    const saved = {
      ...graphCamera(), mode:explorer.dataset.mode,
      layer:$('layer').valueAsNumber, track:$('track').valueAsNumber,
      strong:explorer.classList.contains('strong-lines')
    };
    // Package the exact functions running this viewer. No second copy of
    // the graph definition, 3D control points or camera logic to maintain.
    const code = [
      `const $ = ${$};`,
      `const laneOrder = ${JSON.stringify(laneOrder)};`,
      makeGraph, drawGraph, labelGraph, markRange, initHighlights, initGraphViews,
      preference, initTheme, initPaperLinks, initContrast, start,
      `start(${JSON.stringify(saved).replaceAll('<','\\u003c')});`
    ].join('\n');
    const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))));
    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="author" content="${author}">
  <meta name="description" content="Explore the 92 vertices and 493 edges of J9 in two and three dimensions.">
  <title>The graph J₉ · ${author}</title>
  <style>
${styles()}
  :root { --serif:Georgia, 'Times New Roman', serif; --sans:system-ui, sans-serif }
  main { min-height:100vh; min-height:100dvh; display:grid; align-items:center; margin:auto }
  .viewer-heading { display:flex; align-items:center; justify-content:space-between; margin-bottom:.4rem }
  .viewer-heading h1 { font-size:clamp(1.65rem,3vw,2.1rem); letter-spacing:-.03em }
  .viewer-heading .theme-wrap { margin:0 }
  .viewer-heading .theme-options { overflow:hidden }
  .viewer-credit { border-top:1px solid var(--hair); padding-top:1rem }
  .viewer-credit a { display:inline-block; padding-block:.25rem }
  .viewer-credit p { margin:0 }
  .viewer-credit p:first-child { font-size:.94rem }
  #graph-dialog .dialog-body { min-width:0 }
  @media (max-width:760px) {
    #graph-dialog .dialog-body { padding-top:1rem }
    .viewer-heading { margin-bottom:.15rem }
  }
  </style>
</head>
<body>
  <svg aria-hidden="true" class="icons" xmlns="http://www.w3.org/2000/svg">${lights}</svg>
  <main id="graph-dialog">
    <div class="dialog-body">
      <noscript>Open this file in a browser with JavaScript enabled to explore the graph.</noscript>
      <div class="explorer" data-mode="all" data-layout="flat">
        ${controls}
        <div>
          <div class="viewer-heading">
            <h1 id="graph-title">The graph <i>J<sub>9</sub></i></h1>
            <div class="theme-wrap">${theme}</div>
          </div>
          ${details}
          <div class="figure-credit viewer-credit">
            <p><a href="${source}" target="_blank" rel="noopener noreferrer">A counterexample to the target pebbling conjecture ↗</a></p>
            <p><a href="${source}lundberg-target-pebbling-v2.pdf#page=17&amp;view=Fit" data-corollary target="_blank" rel="noopener noreferrer">Corollary 6.6 (PDF) ↗</a></p>
            <p>Graph drawings ${copyright} · <a href="${license}" target="_blank" rel="license noopener noreferrer">CC BY 4.0</a></p>
          </div>
        </div>
      </div>
    </div>
  </main>
  <script nonce="${nonce}">
${code}
  </script>
</body>
</html>`;
    return new Blob([html], {type:'text/html;charset=utf-8'});
  };
})();
