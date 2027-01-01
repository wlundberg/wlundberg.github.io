(() => {
  if (!graphCamera) return;
  const panel = $('figure-exports');
  const formats = panel.querySelector('.export-formats');
  const graph = explorer.querySelector('svg.graph');
  const transparent = $('transparent-figure');
  const status = $('export-status');
  const author = 'William Lundberg';
  const source = 'https://wlundberg.github.io/target-pebbling-conjecture/';
  const license = 'https://creativecommons.org/licenses/by/4.0/';
  const copyright = `© 2026 ${author}`;
  const pixels = 4096;
  const layouts = {flat:'2D', spiral:'3D spiral', rings:'3D rings'};

  function title() {
    const {layout, mode} = explorer.dataset;
    const highlights = {
      all:'Overview', sources:'Sources', targets:'Targets', layers:`Layer ${$('layer').value}`,
      lanes:`Lane ${$('track').getAttribute('aria-valuetext').replace(' ', '')}`
    };
    return `Graph J9 - ${layouts[layout]} - ${highlights[mode]}`;
  }

  // The graph uses sRGB colors, including color-mix(in srgb, ...).
  function hex(color) {
    const scale = color.startsWith('color(srgb') ? 255 : 1;
    const parts = color.match(/[\d.]+(?:e[+-]?\d+)?/gi);
    return '#' + parts.slice(0,3).map(n => Math.round(n*scale).toString(16).padStart(2,'0')).join('');
  }

  // Copy the actual projected paths, including their control points. Resolve
  // highlights at full scale without changing the visitor's theme or camera.
  function snapshot() {
    const shell = document.createElement('div');
    shell.className = explorer.className + ' export-snapshot scrubbing';
    shell.dataset.mode = explorer.dataset.mode;
    shell.inert = true;
    const svg = graph.cloneNode(true);
    svg.removeAttribute('style');
    svg.setAttribute('viewBox','-216 -216 432 432');
    shell.append(svg);
    document.body.append(shell);
    try {
      const outlines = style => ({
        stroke:hex(style.stroke), width:parseFloat(style.strokeWidth), opacity:Number(style.opacity)
      });
      const edges = Array.from(svg.querySelectorAll('.edge'), path => ({
        d:path.getAttribute('d'), ...outlines(getComputedStyle(path))
      }));
      const nodes = Array.from(svg.querySelectorAll('.vertex'), node => {
        const style = getComputedStyle(node);
        const fill = style.fill.startsWith('url(')
          ? (node.classList.contains('goal') ? 'goal' : 'site') : hex(style.fill);
        return {
          x:+node.getAttribute('cx'), y:+node.getAttribute('cy'), r:parseFloat(style.r),
          fill, ...outlines(style)
        };
      });
      const labels = [];
      for (const label of svg.querySelectorAll('text')) {
        const style = getComputedStyle(label);
        if (style.display === 'none') continue;
        labels.push({
          text:label.textContent, x:+label.getAttribute('x'), y:+label.getAttribute('y'),
          fill:hex(style.fill), size:parseFloat(style.fontSize), bold:Number(style.fontWeight)>=600,
          italic:style.fontStyle === 'italic', halo:style.stroke !== 'none'
        });
      }
      const bounds = svg.getBBox();
      const side = Math.ceil(Math.max(bounds.width,bounds.height)) + 20;
      const box = [bounds.x+(bounds.width-side)/2, bounds.y+(bounds.height-side)/2, side, side];
      return {
        title:title(), author, source, license, transparent:transparent.checked,
        box, edges, nodes, labels,
        gradients:{site:['#a8badd','#2553a2','#1c3d78'], goal:['#e9b79f','#c74a1b','#76382d']}
      };
    } finally {
      shell.remove();
    }
  }

  // Standalone vector drawing. No HTML, external assets or scripts travel with it.
  function vector(scene) {
    const [x,y,size] = scene.box;
    const parts = [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${pixels}" height="${pixels}" viewBox="${scene.box.join(' ')}">`,
      `<title>${scene.title}</title>`,
      '<desc>Graph J9 with 92 vertices and 493 edges. Open circles are the nine sources. X and Y are the two targets.</desc>',
      `<metadata>
        <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:cc="http://creativecommons.org/ns#">
          <cc:Work rdf:about="">
            <dc:title>${scene.title}</dc:title><dc:creator>${author}</dc:creator>
            <dc:rights>${copyright} · CC BY 4.0</dc:rights><dc:source>${source}</dc:source>
            <cc:license rdf:resource="${license}"/>
          </cc:Work>
        </rdf:RDF>
      </metadata>`
    ];
    for (const [key,colors] of Object.entries(scene.gradients)) {
      if (!scene.nodes.some(n => n.fill === key)) continue;
      parts.push(`<defs><radialGradient id="${key}" cx="34%" cy="28%" r="76%">
        <stop offset="0" stop-color="${colors[0]}"/><stop offset=".46" stop-color="${colors[1]}"/>
        <stop offset="1" stop-color="${colors[2]}"/></radialGradient></defs>`);
    }
    if (!scene.transparent) parts.push(`<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="#fff"/>`);
    const outline = o => `stroke="${o.stroke}" stroke-width="${o.width}" opacity="${o.opacity}"`;
    for (const edge of scene.edges) parts.push(`<path d="${edge.d}" fill="none" ${outline(edge)}/>`);
    for (const n of scene.nodes) {
      const color = n.fill.startsWith('#') ? n.fill : `url(#${n.fill})`;
      parts.push(`<circle cx="${n.x}" cy="${n.y}" r="${n.r}" fill="${color}" ${outline(n)}/>`);
    }
    parts.push('<g font-family="Times New Roman, Times, serif" text-anchor="middle">');
    for (const l of scene.labels) {
      const style = (l.italic ? ' font-style="italic"' : '') + (l.bold ? ' font-weight="bold"' : '') +
        (l.halo ? ' stroke="#fff" stroke-width="3" stroke-linejoin="round" paint-order="stroke"' : '');
      parts.push(`<text x="${l.x}" y="${l.y+.33*l.size}" font-size="${l.size}" fill="${l.fill}"${style}>${l.text}</text>`);
    }
    return parts.concat('</g>','</svg>').join('\n');
  }

  // PNG tEXt chunks are Latin-1. Insert the credit after the fixed-size
  // header, keeping the browser's lossless image data intact.
  function pngText(key, value) {
    const data = `tEXt${key}\0${value}`;
    const bytes = new Uint8Array(data.length+8);
    const view = new DataView(bytes.buffer);
    view.setUint32(0, data.length-4);
    let crc = 0xffffffff;
    for (let i=0; i<data.length; i++) {
      bytes[i+4] = data.charCodeAt(i);
      crc ^= bytes[i+4];
      for (let bit=0; bit<8; bit++) crc = (crc>>>1) ^ ((crc&1) ? 0xedb88320 : 0);
    }
    view.setUint32(data.length+4, ~crc);
    return bytes;
  }

  async function raster(scene) {
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(vector(scene));
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = pixels;
    try {
      canvas.getContext('2d').drawImage(img, 0, 0, pixels, pixels);
      const raw = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      return new Blob([
        raw.slice(0,33), pngText('Title',scene.title), pngText('Author',author),
        pngText('Copyright',copyright), pngText('License',`CC BY 4.0 ${license}`),
        pngText('Source',source), raw.slice(33)
      ], {type:'image/png'});
    } finally {
      canvas.width = canvas.height = 0;
    }
  }

  let clear;
  function message(text, delay = 0) {
    clearTimeout(clear);
    status.textContent = text;
    if (delay) clear = setTimeout(() => { status.textContent = ''; }, delay);
  }
  async function download(format) {
    if (formats.getAttribute('aria-busy') === 'true') return;
    formats.setAttribute('aria-busy','true');
    try {
      message(format === 'png' ? 'Preparing PNG…' : '');
      // Do not export an intermediate frame between two layouts.
      while (graph.hasAttribute('data-moving')) await new Promise(requestAnimationFrame);
      if ($('graph-dialog').open === false) return;
      let file, filename;
      if (format === 'html') {
        file = interactiveGraphFile({author, source, license, copyright});
        filename = 'lundberg-j9-interactive.html';
      } else {
        const scene = snapshot();
        file = format === 'pdf' ? graphPDF(scene) : format === 'png' ? await raster(scene)
          : new Blob([vector(scene)], {type:'image/svg+xml;charset=utf-8'});
        const name = scene.title.toLowerCase().replace('graph ', 'lundberg-').replace(/ - | /g, '-');
        filename = name + (scene.transparent ? '-transparent' : '') + '.' + format;
      }
      const link = document.createElement('a');
      link.download = filename;
      const url = URL.createObjectURL(file);
      link.href = url;
      panel.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      message('');
    } catch (error) {
      console.error(error);
      message(`Couldn’t create the ${format.toUpperCase()}. Try another format.`);
    } finally {
      formats.removeAttribute('aria-busy');
    }
  }

  onGraphActivation($('copy-attribution'), async (event, fromPointer) => {
    const text = `${title().replace('J9','J₉')} · ${copyright}. ${source} · CC BY 4.0 ${license}`;
    try {
      await navigator.clipboard.writeText(text);
      message('Attribution copied.', 2500);
    } catch {
      message('Select and copy the credit below.');
      const field = document.createElement('input');
      field.readOnly = true;
      field.value = text;
      field.setAttribute('aria-label','Figure attribution');
      status.append(field);
      field.addEventListener('pointerdown', () => markGraphPointerFocus(field));
      if (fromPointer) markGraphPointerFocus(field);
      field.select();
    }
  });
  for (const button of panel.querySelectorAll('[data-export]')) {
    button.insertAdjacentHTML('afterbegin','<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>');
    button.addEventListener('click', () => download(button.dataset.export));
  }
  // This checkbox is independent of the sliders that refocus the camera.
  transparent.addEventListener('input', event => event.stopPropagation());
  $('view-graph')?.addEventListener('click', () => {
    transparent.checked = false;
    message('');
  });
  $('copy-attribution').hidden = panel.hidden = false;
  if (typeof interactiveGraphFile === 'function' && typeof graphCamera === 'function') {
    panel.querySelector('.interactive-download').hidden = false;
  }
})();
