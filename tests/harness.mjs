/* Loads the real game script from an html file into Node with a pretend page, so tests use the game's own rules. */
import fs from 'node:fs';
import vm from 'node:vm';
export function loadGame(file){
  const html = fs.readFileSync(file, 'utf8');
  const code = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
  const blank = () => new Proxy(function(){}, {
    get: (o, k) => k === Symbol.toPrimitive ? () => 0 : k in o ? o[k] : (o[k] = blank()), set: (o, k, v) => (o[k] = v, true), apply: () => blank() });
  const el = () => { const o = { style: {}, dataset: {}, listeners: {}, classList: { add(){}, remove(){}, toggle(){} }, innerHTML: '', textContent: '',
    addEventListener(n, f){ o.listeners[n] = f; }, appendChild(){}, setAttribute(){}, setPointerCapture(){}, querySelector: () => el(),
    getContext: () => blank(), getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 700 }) }; return o; };
  const ids = {}, store = {};
  const g = { console, Math, JSON, performance, document: { hidden: false, getElementById: id => ids[id] ||= el(), createElement: el, querySelectorAll: () => [], addEventListener(){} },
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } }, requestAnimationFrame(){}, addEventListener(){}, innerWidth: 1000, innerHeight: 700, devicePixelRatio: 1 };
  g.window = g; g.globalThis = g;
  const ctx = vm.createContext(g);
  vm.runInContext(code, ctx, { filename: file });
  return { run: s => vm.runInContext(s, ctx), ids, store };
}
