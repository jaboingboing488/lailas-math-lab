/* Rebuilds usmap.js:   node tools/make-map.js <states-albers-10m.json>
   Input: U.S. Census state outlines from the us-atlas package, version 3 (ISC licence). Only JSON is read. */
const fs = require('fs');
const path = require('path'), root = path.join(__dirname, '..');
if (!process.argv[2]) { console.log('give the path of states-albers-10m.json'); process.exit(1) }
const T = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const load = require('../tests/load.js'); console.warn = () => {};
const L = load(fs.readFileSync(path.join(root, 'index.html'), 'utf8'), { now: Date.now(), storage: {} });
const STATES = JSON.parse(L.ev('JSON.stringify(STATES.map(s=>[s.name,s.ab]))')), abOf = Object.fromEntries(STATES);
const { scale, translate } = T.transform;
const arcs = T.arcs.map(a => { let x = 0, y = 0; return a.map(([dx, dy]) => { x += dx; y += dy; return [x * scale[0] + translate[0], y * scale[1] + translate[1]] }) });
function simplify(p, tol) {
  if (p.length < 3) return p;
  const [a, b] = [p[0], p[p.length - 1]]; let best = 0, at = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[i][0] - a[0]) * dx + (p[i][1] - a[1]) * dy) / l)) : 0;
    const d = Math.hypot(p[i][0] - a[0] - t * dx, p[i][1] - a[1] - t * dy); if (d > best) { best = d; at = i }
  }
  return best > tol ? simplify(p.slice(0, at + 1), tol).slice(0, -1).concat(simplify(p.slice(at), tol)) : [a, b];
}
const slim = arcs.map(a => { const closed = a.length > 3 && Math.hypot(a[0][0] - a[a.length - 1][0], a[0][1] - a[a.length - 1][1]) < .01; if (closed) { const m = a.length >> 1; return simplify(a.slice(0, m + 1), .7).slice(0, -1).concat(simplify(a.slice(m), .7)) } return simplify(a, .7) });
const ring = ids => { const out = []; ids.forEach(i => { const a = i < 0 ? slim[~i].slice().reverse() : slim[i]; out.push(...(out.length ? a.slice(1) : a)) }); return out };
const area = r => { let s = 0, cx = 0, cy = 0; for (let i = 0; i < r.length; i++) { const [x0, y0] = r[i], [x1, y1] = r[(i + 1) % r.length], f = x0 * y1 - x1 * y0; s += f; cx += (x0 + x1) * f; cy += (y0 + y1) * f } return { a: Math.abs(s / 2), c: s ? [cx / (3 * s), cy / (3 * s)] : r[0] } };
const num = v => +v.toFixed(1);
const out = {};
for (const g of T.objects.states.geometries) {
  const ab = abOf[g.properties.name]; if (!ab) continue;
  const polys = g.type === 'Polygon' ? [g.arcs] : g.arcs;
  let d = '', big = { a: -1 };
  polys.forEach(poly => poly.forEach((ids, k) => {
    const r = ring(ids), A = area(r); if (k === 0 && A.a > big.a) big = A;
    if (A.a < 3 && polys.length > 1) return;
    let px = num(r[0][0]), py = num(r[0][1]); d += `M${px} ${py}l`;
    const steps = [];
    for (let i = 1; i < r.length; i++) { const x = num(r[i][0]), y = num(r[i][1]); if (x === px && y === py) continue; steps.push(`${num(x - px)} ${num(y - py)}`); px = x; py = y }
    d += steps.join(' ').replace(/ -/g, '-') + 'z';
  }));
  const nudge = { FL: [14, 6], LA: [-8, 0], MI: [8, 12], CA: [-4, 4], ID: [0, 12], MN: [-6, 0], KY: [6, 4], VA: [8, 4], OK: [8, 0], HI: [8, 8], AK: [0, 0] }[ab] || [0, 0];
  out[ab] = [d, Math.round(big.c[0] + nudge[0]), Math.round(big.c[1] + nudge[1]), Math.round(big.a)];
}
const missing = STATES.filter(([, ab]) => !out[ab]); if (missing.length) throw new Error('missing ' + missing);
const js = `/* ===== a real map of the United States =====
   Outlines from the U.S. Census Bureau by way of us-atlas (ISC licence), simplified. Each state: [path, label x, label y, area]. */
const USMAP=${JSON.stringify(out)};
/* box: which part to show. tag: what color class each state gets. */
function usMap(tag,sel,box,label){
  const small=box?0:1400;
  return\`<svg class="usmap" viewBox="\${box||'-4 -4 984 616'}" role="group" aria-label="\${label||'Map of the United States'}">\`
    +Object.entries(USMAP).map(([ab,m])=>\`<path class="st \${tag(ab)}\${sel===ab?' sel':''}" d="\${m[0]}" data-act="mapst" data-v="\${ab}"><title>\${ab}</title></path>\`).join('')
    +Object.entries(USMAP).filter(([,m])=>m[3]>small).map(([ab,m])=>\`<text x="\${m[1]}" y="\${m[2]+(box?3:5)}" style="font-size:\${box?9:15}px">\${ab}</text>\`).join('')+'</svg>';
}
`;
fs.writeFileSync(path.join(root, 'usmap.js'), js);
console.log('states', Object.keys(out).length, 'bytes', js.length);
console.log(['ME', 'VT', 'NH', 'MA', 'RI', 'CT', 'NY', 'NJ', 'DE', 'MD', 'PA', 'VA'].map(a => a + ' ' + out[a][1] + ',' + out[a][2] + ' a' + out[a][3]).join(' | '));
