/* Loads a version of index.html in Node with a stub page: no network, no real storage. */
const vm = require('vm'), fs = require('fs'), path = require('path');
function stub() {
  const f = function () {};
  let p;
  p = new Proxy(f, {
    get(t, k) {
      if (k === Symbol.toPrimitive) return () => '';
      if (k === Symbol.iterator) return function* () {};
      if (k === 'then') return undefined;
      if (k === 'length') return 0;
      if (k in t && k !== 'name') return t[k];
      return p;
    },
    set() { return true },
    apply() { return p },
    construct() { return p }
  });
  return p;
}
module.exports = function load(html, opts) {
  const dir = opts.dir || path.join(__dirname, '..') + '/';
  const scripts = [...html.matchAll(/<script(?![^>]*(importmap|type="module"))([^>]*)>([\s\S]*?)<\/script>/g)].map(m => { const f = /src="([^"?]+)/.exec(m[2]); return f ? (fs.readFileSync(dir + f[1], 'utf8').replace(/^'use strict';/m, '')) : m[3] });
  const mem = Object.assign({}, opts.storage);
  const clock = { now: opts.now };
  const RealDate = Date;
  class FakeDate extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(clock.now) }
    static now() { return clock.now }
  }
  const localStorage = {
    getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v) },
    removeItem: k => { delete mem[k] }, clear: () => { for (const k in mem) delete mem[k] }
  };
  const el = stub();
  const document = new Proxy({}, { get: (t, k) => (k === 'getElementById' ? id => (opts.dom && opts.dom[id]) || el : k === 'querySelectorAll' ? () => [] : k === 'querySelector' ? () => null : el) , set: () => true});
  const ctx = {
    console, Date: FakeDate, Math, JSON, Intl, localStorage, document,
    window: stub(), navigator: {}, location: { protocol: 'http:', search: '', hash: '', href: '' }, history: stub(),
    setTimeout: () => 0, setInterval: () => 0, clearTimeout() {}, clearInterval() {}, requestAnimationFrame: () => 0,
    matchMedia: () => ({ matches: false, addEventListener() {} }), speechSynthesis: stub(), SpeechSynthesisUtterance: stub(),
    addEventListener() {}, removeEventListener() {}, scrollTo() {}, Image: stub(), Audio: stub(), AudioContext: stub(),
    ResizeObserver: stub(), MutationObserver: stub(), IntersectionObserver: stub(), CSS: stub(), URL, Blob: stub(), performance: { now: () => 0 }
  };
  ctx.globalThis = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  const src = scripts.join('\n;\n') + '\n;globalThis.__ev=function(c){return eval(c)};';
  vm.runInContext(src, ctx, { timeout: 20000 });
  return { ctx, ev: c => ctx.__ev(c), clock, mem };
};
