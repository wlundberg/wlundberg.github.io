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

/* Each spoke is a complete graph on nine vertices. Starting at the upper
   right, read clockwise from the sources to layers 1 through 9. */
const laneOrder = [6,0,3,7,1,4,8,2,5]; // P_i, X_i, Y_i from the center out
function drawGraph(svg) {
  // Display order only. The graph and its vertex IDs above stay unchanged.
  const sourceOrder = [7,8,5,4,2,6,0,1,3];
  const slot = v => (v < 9 ? sourceOrder : laneOrder).indexOf(v % 9);
  const points = Array.from({length:90}, (_,v) => {
    const theta = (Math.floor(v / 9) - 9) * Math.PI / 5;
    const r = 52 + 16 * slot(v);
    return [r * Math.sin(theta), -r * Math.cos(theta)];
  });
  points.push([-14,0], [14,0]);
  const xy = ([x,y]) => x.toFixed(3) + ' ' + y.toFixed(3);
  const tangent = ([x,y], k) => xy([x - k*y, y + k*x]);
  const sweep = 4/3 * Math.tan(Math.PI/20); // circular 36-degree Bézier segment
  function route(a,b,group) {
    const p = points[a], q = points[b];
    let segment = 'L';
    if (group === 'tie' || group === 'cross') {
      segment = 'C' + tangent(p,sweep) + ' ' + tangent(q,-sweep) + ' ';
    } else if (group === 'target') {
      // Fan out the six connections to each target in radial order.
      const i = slot(a), side = b === 90 ? -1 : 1;
      const rank = 2 * Math.floor(i/3) + Number(i % 3 !== 0);
      segment = 'C' + tangent(p,side * (.265 - .016*rank)) + ' ' +
        xy([side * 4 * rank, -25]) + ' ';
    } else if (group === 'source' || group === 'layer') {
      const span = slot(b) - slot(a);
      if (Math.abs(span) > 1) {
        const k = (group === 'source' ? -1 : 1) * Math.sign(span) * (.4 + .036*Math.abs(span));
        segment = 'Q' + xy([(p[0]+q[0])/2 - k*(q[1]-p[1]),
                            (p[1]+q[1])/2 + k*(q[0]-p[0])]) + ' ';
      }
    }
    return 'M' + xy(p) + segment + xy(q);
  }
  // Draw each edge once. Batch by highlight group in the interactive view.
  const detailed = !!svg.closest('.explorer');
  const paths = new Map();
  const ends = Array.from({length:92}, () => []);
  for (const [a,b] of makeGraph()) {
    const group = a >= 90 ? 'pair' : b >= 90 ? 'target' : b < 9 ? 'source' :
      a < 9 ? 'cross' : Math.floor(a/9) === Math.floor(b/9) ? 'layer' : 'tie';
    let data = '';
    if (detailed && group === 'layer') data = ' data-layer="' + Math.floor(a/9) + '"';
    if (detailed && ['cross','tie','target'].includes(group)) {
      const track = (group === 'cross' ? b : a) % 9;
      data = ' data-track="' + track + '"';
      if (group === 'cross') ends[a].push(track);
      if (group === 'target') ends[b].push(track);
    }
    const key = 'class="edge ' + group + '"' + data;
    if (!paths.has(key)) paths.set(key,[]);
    paths.get(key).push(route(a,b,group));
  }
  const lines = Array.from(paths, ([attrs,parts]) =>
    '<path ' + attrs + ' d="' + parts.join('') + '"/>');
  const nodes = points.map((point,i) => {
    const type = i >= 90 ? 'goal' : i < 9 ? 'origin' : 'site';
    const r = i >= 90 ? 6.25 : i < 9 ? 5.15 : 4.25;
    const [cx,cy] = xy(point).split(' ');
    let data = '';
    if (detailed) data = type === 'site'
      ? ' data-layer="' + Math.floor(i/9) + '" data-track="' + (i%9) + '"'
      : ' data-ends="' + ends[i].join(' ') + '"';
    return '<circle class="vertex '+type+'"'+data+' cx="'+cx+'" cy="'+cy+'" r="'+r+'"/>';
  });
  const labels = !detailed ? [] : ['X', 'Y'].map((name, i) =>
    '<text aria-hidden="true" class="graph-label" x="'+points[90+i][0]+'" y="24">'+name+'</text>');
  svg.innerHTML = lines.join('') + nodes.join('') + labels.join('');
}
if (typeof document !== 'undefined') document.querySelectorAll('.graph').forEach(drawGraph);
