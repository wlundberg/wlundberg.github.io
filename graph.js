/* Construction in section 6 of A counterexample to the target pebbling conjecture.
   Each group of nine is a layer. In the interior, sites are ordered
   X0,X1,X2, Y0,Y1,Y2, P0,P1,P2. Vertices 90 and 91 are X and Y. */
function makeGraph() {
  const edges = [];
  for (let h = 0; h <= 9; h++) {
    for (let i = 0; i < 9; i++) {
      for (let j = i + 1; j < 9; j++) edges.push([9*h+i, 9*h+j]);
      if (h > 0 && h < 9) edges.push([9*h+i, 9*(h+1)+i]);
    }
  }
  for (let i = 0; i < 9; i++) {
    const row = Math.floor(i/3), col = i%3;
    for (let j = 0; j < 3; j++) {
      if (row !== j) edges.push([i, 9+j]);
      if (col !== j) edges.push([i, 12+j]);
      if (row !== j && col !== j) edges.push([i, 15+j]);
    }
    if (i < 3 || i >= 6) edges.push([81+i, 90]);
    if (i >= 3) edges.push([81+i, 91]);
  }
  edges.push([90,91]);
  return edges;
}

function drawGraph(svg) {
  const points = Array.from({length:90}, (_,i) => {
    const j = i % 9;
    const r = 180 - j * 13.4;
    const t = Math.floor(i/9) * Math.PI/5 + j * 0.354 - Math.PI/2;
    return [(Math.cos(t)*r).toFixed(2), (Math.sin(t)*r).toFixed(2)];
  });
  points.push([-13,0],[13,0]);
  const paths = {tie:[], layer:[], source:[], cross:[], target:[], pair:[]};
  // Keep the overview as one drawing. Only the larger figure has layer controls.
  const detailed = !!svg.closest('.explorer');
  const layerLines = Array.from({length: 9}, () => []);
  for (const [a,b] of makeGraph()) {
    const set = a >= 90 ? 'pair' : b >= 90 ? 'target' : b < 9 ? 'source' :
      a < 9 ? 'cross' : Math.floor(a/9) === Math.floor(b/9) ? 'layer' : 'tie';
    const line = 'M'+points[a].join(' ')+'L'+points[b].join(' ');
    paths[set].push(line);
    if (detailed && set === 'layer') layerLines[Math.floor(a/9)-1].push(line);
  }
  const lines = Object.entries(paths).map(([key,parts]) =>
    '<path class="edge '+key+'" d="'+parts.join('')+'"/>');
  if (detailed) {
    layerLines.forEach((parts,i) => lines.push(
      '<path class="layer-trace" data-layer="'+(i+1)+'" d="'+parts.join('')+'"/>'));
  }
  const nodes = points.map(([cx,cy],i) => {
    const type = i >= 90 ? 'goal' : i < 9 ? 'origin' : 'site';
    const j = i % 9;
    const r = i >= 90 ? 5.35 : [4.85,3.8,3.35,3.8,3.25,3.75,3.55,3.35,3.9][j];
    const layer = detailed && type === 'site' ? ' data-layer="'+Math.floor(i/9)+'"' : '';
    return '<circle class="vertex '+type+' v'+j+'"'+layer+' cx="'+cx+'" cy="'+cy+'" r="'+r+'"/>';
  });
  const labels = !detailed ? [] : ['X', 'Y'].map((name, i) =>
    '<text aria-hidden="true" class="graph-label" x="'+points[90+i][0]+'" y="-12">'+name+'</text>');
  svg.innerHTML = lines.join('') + nodes.join('') + labels.join('');
}
if (typeof document !== 'undefined') document.querySelectorAll('.graph').forEach(drawGraph);
