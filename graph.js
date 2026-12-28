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

/* The sources start at twelve o’clock. Each successive layer is a copy
   of this nine-point spiral arm rotated 36 degrees clockwise. */
const laneOrder = [6,0,3,7,1,4,8,2,5]; // P_i, X_i, Y_i from the center out
function drawGraph(svg) {
  const sourceOrder = [7,8,5,4,2,6,0,1,3];
  const slot = v => (v < 9 ? sourceOrder : laneOrder).indexOf(v % 9);
  const points = Array.from({length:90}, (_,v) => {
    const t = 1 - slot(v)/8;
    const theta = (36*Math.floor(v/9) + 100*t) * Math.PI/180;
    const r = 180 - 126 * t**1.5;
    return [r * Math.sin(theta), -r * Math.cos(theta)];
  });
  points.push([-14,0], [14,0]);
  const xy = ([x,y]) => x.toFixed(3) + ' ' + y.toFixed(3);

  // Signed perpendicular offsets for quadratic control points, in chord
  // lengths. These precomputed bends keep curves clear of unrelated dots.
  // Only makeGraph() defines adjacency. A zero bend means a straight line.
  const within = [
    [0,0.092,-0.076,0.08,0.128,0.14,0.152,0.26,0.416],
    [-0.092,0,0.092,-0.076,0.08,0.128,0.14,0.152,0.272],
    [0.076,-0.092,0,0.092,-0.064,0.068,0.128,0.14,0.152],
    [-0.08,0.076,-0.092,0,0.092,-0.064,0.068,0.128,0.14],
    [-0.128,-0.08,0.064,-0.092,0,0.092,-0.052,0.08,0.128],
    [-0.14,-0.128,-0.068,0.064,-0.092,0,0.092,-0.04,0.092],
    [-0.152,-0.14,-0.128,-0.068,0.052,-0.092,0,0.092,-0.028],
    [-0.26,-0.152,-0.14,-0.128,-0.08,0.04,-0.092,0,0.092],
    [-0.416,-0.272,-0.152,-0.14,-0.128,-0.092,0.028,-0.092,0]
  ]; // by inner-to-outer display slots
  const entry = [
    [0,-0.296,-0.092,0,-0.176,-0.092,0,0.004,-0.092],
    [0,0.136,-0.104,-0.092,0,-0.092,0,0,0.16],
    [0,-0.092,-0.092,-0.248,-0.092,0,0,-0.092,0],
    [-0.116,0,0.064,0,0.052,0.328,0,0,0.052],
    [-0.236,0,-0.092,-0.092,0,0.148,-0.392,0,-0.092],
    [-0.092,0,0.136,-0.092,-0.092,0,-0.236,0,0],
    [0.04,-0.14,0,0,-0.092,-0.092,0,-0.26,0],
    [-0.092,0.016,0,-0.092,0,0.064,-0.092,0,0],
    [-0.092,-0.092,0,-0.092,-0.068,0,-0.092,-0.092,0]
  ]; // by source and lane
  const between = [-0.063352, -0.063352, -0.111352, -0.063352, -0.063352, 0.332648, -0.063352, -0.063352, -0.063352]; // by lane
  const exit = [[0, 0], [0, 0], [0.024, 0], [0, 0], [0, 0.144], [0, 0.096], [0, 0], [0, -0.036], [0.156, -0.108]]; // by lane and target

  function route(a,b,group) {
    const p = points[a], q = points[b];
    const k = group === 'pair' ? 0 :
      group === 'target' ? exit[a-81][b-90] :
      group === 'tie' ? between[a%9] :
      group === 'cross' ? entry[a][b-9] : within[slot(a)][slot(b)];
    const segment = k === 0 ? 'L' : 'Q' + xy([
      (p[0]+q[0])/2 - k*(q[1]-p[1]),
      (p[1]+q[1])/2 + k*(q[0]-p[0])
    ]) + ' ';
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
    const rim = i < 90 && slot(i) === 8;
    const r = i >= 90 ? 6 : rim ? 5.1 : i < 9 ? 4.65 : 4.05;
    const [cx,cy] = xy(point).split(' ');
    let data = '';
    if (detailed) data = type === 'site'
      ? ' data-layer="' + Math.floor(i/9) + '" data-track="' + (i%9) + '"'
      : ' data-ends="' + ends[i].join(' ') + '"';
    return '<circle class="vertex '+type+(rim ? ' rim' : '')+'"'+data+' cx="'+cx+'" cy="'+cy+'" r="'+r+'"/>';
  });
  const labels = !detailed ? [] : ['X', 'Y'].map((name, i) =>
    '<text aria-hidden="true" class="graph-label" x="'+points[90+i][0]+'" y="24">'+name+'</text>');
  svg.innerHTML = lines.join('') + nodes.join('') + labels.join('');
}
if (typeof document !== 'undefined') document.querySelectorAll('.graph').forEach(drawGraph);
