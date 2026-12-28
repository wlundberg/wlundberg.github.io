// One self-contained vector page for a snapshot of the graph explorer.
function graphPDF(scene) {
  const number = n => Number(n.toFixed(5));
  const rgb = hex => [1,3,5].map(i => number(parseInt(hex.slice(i,i+2),16) / 255)).join(' ');
  const [left, top, size] = scene.box;
  const scale = 432 / size;
  // Change to the drawing's downward y axis and fit it on a six-inch square.
  const ops = [];
  if (!scene.transparent) ops.push('1 g 0 0 432 432 re f');
  ops.push(`${number(scale)} 0 0 ${number(-scale)} ${number(-left*scale)} ${number(432+top*scale)} cm`);

  const alphas = new Map();
  function alpha(opacity) {
    if (opacity === 1) return '';
    if (!alphas.has(opacity)) alphas.set(opacity, '/A' + alphas.size);
    return alphas.get(opacity) + ' gs';
  }

  // Each subpath from graph.js has a single line or quadratic Bézier.
  // Degree elevation preserves the curve as a PDF cubic.
  for (const {d, stroke, width, opacity} of scene.edges) {
    ops.push(`q ${alpha(opacity)} ${rgb(stroke)} RG ${number(width)} w`);
    for (const segment of d.split('M').slice(1)) {
      const [x,y,u,v,a,b] = segment.trim().split(/[LQ,\s]+/).map(Number);
      ops.push(`${x} ${y} m`);
      if (a === undefined) ops.push(`${u} ${v} l`);
      else ops.push([ (x+2*u)/3, (y+2*v)/3, (a+2*u)/3, (b+2*v)/3, a, b ].map(number).join(' ') + ' c');
    }
    ops.push('S Q');
  }

  // Share two radial shadings across all the unit circles in a 3D view.
  const gradients = new Set();
  const circle = '1 0 m 1 .552285 .552285 1 0 1 c -.552285 1 -1 .552285 -1 0 c ' +
    '-1 -.552285 -.552285 -1 0 -1 c .552285 -1 1 -.552285 1 0 c h';
  for (const {x,y,r,fill,stroke,width,opacity} of scene.nodes) {
    ops.push(`q ${alpha(opacity)} ${number(r)} 0 0 ${number(r)} ${number(x)} ${number(y)} cm`,
      `${rgb(stroke)} RG ${number(width/r)} w`);
    if (fill === 'site' || fill === 'goal') {
      gradients.add(fill);
      ops.push(`q ${circle} W n /${fill} sh Q`, circle, 'S');
    } else {
      ops.push(rgb(fill) + ' rg', circle, 'B');
    }
    ops.push('Q');
  }
  function shading(key) {
    const [light,mid,dark] = scene.gradients[key].map(rgb);
    const ramp = (a,b) => `<< /FunctionType 2 /Domain [0 1] /C0 [${a}] /C1 [${b}] /N 1 >>`;
    return `/${key} << /ShadingType 3 /ColorSpace /DeviceRGB
      /Coords [-.32 -.44 0 -.32 -.44 1.52] /Extend [true true]
      /Function << /FunctionType 3 /Domain [0 1] /Bounds [.46] /Encode [0 1 0 1]
      /Functions [${ramp(light,mid)} ${ramp(mid,dark)}] >> >>`;
  }

  const fonts = new Set();
  for (const {text,x,y,fill,size,italic,bold,halo} of scene.labels) {
    if (!/^[0-9XY]$/.test(text)) throw new Error('Unexpected graph label');
    const font = italic ? (bold ? 'BoldItalic' : 'Italic') : (bold ? 'Bold' : 'Roman');
    fonts.add(font);
    // Center Times figures and italic capitals, reversing the axis for text.
    const dx = text === 'X' ? .32 : text === 'Y' ? .36 : .25;
    ops.push(`q ${rgb(fill)} rg`);
    if (halo) ops.push('1 G 3 w 1 j');
    ops.push(`BT /${font} ${number(size)} Tf`,
      `1 0 0 -1 ${number(x-dx*size)} ${number(y+.33*size)} Tm`);
    if (halo) ops.push(`1 Tr (${text}) Tj T* 0 Tr`);
    ops.push(`(${text}) Tj ET Q`);
  }
  const resources = `<<
    /Font << ${Array.from(fonts, f => `/${f} << /Type /Font /Subtype /Type1 /BaseFont /Times-${f} >>`).join(' ')} >>
    /ExtGState << ${Array.from(alphas, ([a,key]) => `${key} << /CA ${number(a)} /ca ${number(a)} >>`).join(' ')} >>
    /Shading << ${Array.from(gradients, shading).join(' ')} >>
  >>`;
  // ASCII-only serialization keeps string lengths equal to byte offsets.
  function literal(value) {
    if (/[^\x20-\x7e]/.test(value)) {
      return '<FEFF' + value.split('').map(c => c.charCodeAt(0).toString(16).padStart(4,'0')).join('') + '>';
    }
    return '(' + value.replace(/[()\\]/g, '\\$&') + ')';
  }
  const stream = ops.join('\n') + '\n';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 432 432] /Resources ${resources} /Contents 4 0 R >>`,
    `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
    `<< /Title ${literal(scene.title)} /Author ${literal(scene.author)}
       /Subject ${literal('© 2026 ' + scene.author + ' · CC BY 4.0')}
       /Keywords ${literal('CC BY 4.0, ' + scene.license + ', ' + scene.source)} >>`
  ];
  let pdf = '%PDF-1.4\n';
  const xref = ['0000000000 65535 f '];
  objects.forEach((object,i) => {
    xref.push(String(pdf.length).padStart(10,'0') + ' 00000 n ');
    pdf += `${i+1} 0 obj\n${object}\nendobj\n`;
  });
  pdf += `xref\n0 ${xref.length}\n${xref.join('\n')}\ntrailer\n<< /Size ${xref.length} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${pdf.length}\n%%EOF\n`;
  return new Blob([pdf], {type:'application/pdf'});
}
