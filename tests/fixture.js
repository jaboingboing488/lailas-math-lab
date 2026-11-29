/* Made-up practice history and room for the tests. Nothing here comes from the real database. */
const STARS = 4920;
const day = i => new Date(Date.parse('2026-10-05T12:00:00Z') + i * 864e5).toISOString().slice(0, 10);
/* practice days, counted from October 5: includes a five-day run and Thanksgiving week */
const DAYS = [0, 2, 5, 8, 11, 12, 13, 14, 15, 18, 20, 21, 22, 23, 24, 26, 28, 31, 35, 36, 38, 40, 41, 42, 44, 45, 49, 50, 52, 53, 54];
const KINDS = [
  ['guided', i => ({ t: 'sub2', ok: i % 5 ? 1 : 0, h: 0 })],
  ['spell', i => ({ w: ['because', 'fiber', 'open', 'unit'][i % 4], ok: 1, h: 0 })],
  ['spell', i => ({ t: 'es', w: ['sol', 'luna', 'casa', 'gato'][i % 4], ok: 1, h: 0 })],
  ['geo', i => ({ t: 'geo', g: 'gcap', c: 'capital', k: 'g:' + ['FL', 'TX', 'GA', 'OH'][i % 4], ok: 1, h: 0 })],
  ['soc', i => ({ t: 'soc', c: 'rule', k: 's:r' + (i % 4), ok: 1, h: 0 })]
];
const sessions = [];
DAYS.forEach((d, n) => KINDS.forEach(([mode, item], k) => {
  if (k === 4 && n % 3) return;
  const items = Array.from({ length: 10 }, (_, i) => Object.assign(item(i), n % 4 === 3 && i === 0 ? { a: 'rev:' + mode } : {}));
  sessions.push({ id: 'f' + n + '-' + k, ts: Date.parse(day(d) + 'T2' + (k % 3) + ':' + (10 + k) + ':00Z'), mode, home: n % 2 ? "Mom's home" : "Dad's home", correct: 10, total: 10, secs: 120, stars: 0, items });
}));
/* share the stars out so the total is exact and no session passes the database limit of 100 */
const each = Math.floor(STARS / sessions.length);
sessions.forEach((s, i) => { s.stars = each + (i < STARS - each * sessions.length ? 1 : 0) });
const profile = {
  avatar: {
    skin: 3, hair: 0, style: 'curls3a', outfit: 0, head: 'bow', top: 'tee', extra: [], house: 'g',
    room: {
      sheets: 'lav', pillows: 'heart', frame: 'pink', rug: 'mermaid', rug2: 'rainbow', deskcol: 'oak', dlamp: 'lamp', dmid: 'books', dright: 'trophy', wallcol: 'blush',
      posters: ['castle', 'galaxy', 'mine', 'soccer', ''], mine: { icon: 'star', bg: 'night', text: 'HELLO' }, hook: 'backpack', curtains: 'pink', view: 'snow', windec: [], dcol: 'wood',
      dtop: ['cup', 'shells', 'doll'], shelf: ['cup', 'shells', 'doll', 'kitten'], ushelfM: 'books', ushelfR: 'snow', floorx: ['beanbag', 'ball'], laundry: 'basket', laundry2: 'hamperp',
      walldeco: ['clock', 'lights', 'shelf', 'pennants']
    }
  }
};
module.exports = { sessions, profile };
