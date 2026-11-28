// Test headless de la lógica de Caga Tió con DOM/canvas simulados.
// Ejecuta el <script> real del index.html y simula el bucle con reloj virtual.
const fs = require('fs');
const vm = require('vm');
const path = '/opt/data/projects/caga-tio/index.html';
const html = fs.readFileSync(path, 'utf8');
const src = html.match(/<script>([\s\S]*?)<\/script>/)[1];

let vnow = 0;                 // ms virtuales (también reloj de audio)
let rafCb = null;
const timers = new Map();     // id -> {fn, ms, next, once}
let timerId = 0;
let notesPlayed = 0;          // osciladores creados

const ctxProxy = () => new Proxy({}, {
  get(t, k) {
    if (k === 'createLinearGradient' || k === 'createRadialGradient')
      return () => ({ addColorStop() {} });
    if (k === 'getImageData')
      return (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
    if (k === 'measureText') return () => ({ width: 10 });
    if (k in t) return t[k];
    return () => {};
  },
  set(t, k, v) { t[k] = v; return true; }
});

const listeners = {};
const canvas = {
  width: 900, height: 620,
  getContext: () => ctxProxy(),
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 900, height: 620 }),
  addEventListener: (ev, fn) => { (listeners[ev] = listeners[ev] || []).push(fn); },
  dispatchEvent: (ev) => { (listeners[ev.type] || []).forEach(fn => fn(ev)); return true; },
  style: {},
};

class AudioCtxStub {
  constructor() { this.destination = {}; }
  get currentTime() { return vnow / 1000; }
  get state() { return 'running'; }
  resume() {}
  createOscillator() {
    notesPlayed++;
    return { type: '', frequency: { value: 0 }, connect() {}, start() {}, stop() {} };
  }
  createGain() {
    return { gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} };
  }
}

const sandbox = {
  console,
  performance: { now: () => vnow },
  requestAnimationFrame: (cb) => { rafCb = cb; return 1; },
  location: { search: '?debug=1' },
  document: { getElementById: () => canvas, addEventListener: () => {} },
  window: {
    addEventListener: () => {},
    AudioContext: AudioCtxStub,
    webkitAudioContext: AudioCtxStub,
  },
};
sandbox.setTimeout = (fn, ms) => { const id = ++timerId; timers.set(id, { fn, ms, next: vnow + ms, once: true }); return id; };
sandbox.clearTimeout = (id) => timers.delete(id);
sandbox.setInterval = (fn, ms) => { const id = ++timerId; timers.set(id, { fn, ms, next: vnow + ms, once: false }); return id; };
sandbox.clearInterval = (id) => timers.delete(id);

sandbox.window.window = sandbox.window;
sandbox.window.document = sandbox.document;
sandbox.window.requestAnimationFrame = sandbox.requestAnimationFrame;
sandbox.window.performance = sandbox.performance;
sandbox.window.setTimeout = sandbox.setTimeout;
sandbox.window.setInterval = sandbox.setInterval;
sandbox.globalThis = sandbox;

vm.createContext(sandbox);
vm.runInContext(src, sandbox, { filename: 'game.js' });

const G = () => sandbox.window.__game();
const M = () => sandbox.window.__music();
const tap = (x, y) => canvas.dispatchEvent({ type: 'pointerdown', clientX: x, clientY: y, preventDefault() {} });

function frame(ms = 16) {
  vnow += ms;
  const cb = rafCb; rafCb = null;
  if (cb) cb(vnow);
}

function step(n, ms = 16) { for (let i = 0; i < n; i++) frame(ms); }

// Avanza el reloj virtual disparando los timers pendientes (secuenciador de música).
function advance(ms, quantum = 10) {
  const end = vnow + ms;
  while (vnow < end) {
    vnow = Math.min(end, vnow + quantum);
    for (const [id, t] of [...timers]) {
      while (t.next <= vnow) {
        t.fn();
        if (t.once) { timers.delete(id); break; }
        t.next += t.ms;
      }
    }
  }
}

// ── Test ────────────────────────────────────────────────────────────
const results = [];
const assert = (name, cond, extra = '') => results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);

step(2);
assert('arranca en intro', G().mode === 'intro', 'mode=' + G().mode);

tap(450, 310);                 // clic para empezar
step(2);
assert('pasa a play tras el toque', G().mode === 'play', 'mode=' + G().mode);
assert('hay mandarinas', G().oranges.length > 0, 'n=' + G().oranges.length);

// ── Música: el secuenciador debe avanzar y programar notas
const notesBefore = notesPlayed;
advance(2000);
const m = M();
assert('la música arranca y avanza', !!m.timer && m.step > 4, `step=${m.step} timer=${!!m.timer}`);
assert('el secuenciador programa notas', notesPlayed - notesBefore > 6, `notas=${notesPlayed - notesBefore}`);

m.enabled = false;
const notesMuted = notesPlayed;
advance(700);
assert('silenciar no genera notas nuevas', notesPlayed === notesMuted, `notas=${notesPlayed - notesMuted}`);
m.enabled = true;

// Alimentar: tocar la primera mandarina disponible, avanzando frames
function feedToWhack(maxFrames = 1200) {
  for (let i = 0; i < maxFrames && G().phase === 'feed'; i++) {
    const s = G();
    if (s.oranges.length) { const o = s.oranges[0]; tap(o.x, o.y); }
    step(1);
  }
  return G().phase === 'whack';
}

const reachedWhack = feedToWhack();
assert('la panxa se llena y entra en whack', reachedWhack,
  'phase=' + G().phase + ' belly=' + G().belly);
assert('el marc de ritme existe', typeof G().marker === 'number', 'marker=' + G().marker);

// Tocar en momento perfecto: avanzar hasta que el marcador esté en la zona perfecta
let waited = 0;
while (!(G().marker >= 0.755 && G().marker <= 0.795) && waited < 600) { step(1); waited++; }
const before = G().score, perfBefore = G().perfects;
tap(450, 400);
step(1);
assert('toque perfecto suma puntos y cuenta',
  G().score > before && G().perfects > perfBefore,
  `score ${before}->${G().score} perfects ${perfBefore}->${G().perfects}`);

// Fallar: volver a whack y tocar fuera de zona
if (feedToWhack(2000)) {
  let w2 = 0;
  while (!(G().marker < 0.25 || G().marker > 0.97) && w2 < 900) { step(1); w2++; }
  const s0 = G().score, ar0 = G().arengades, cb0 = G().combo;
  tap(450, 400);
  step(1);
  assert('fallar resta puntos y da arengada',
    G().arengades > ar0 && G().score < s0 && G().combo === 0,
    `arengades ${ar0}->${G().arengades} score ${s0}->${G().score} combo ${cb0}->${G().combo}`);
} else {
  assert('fallar resta puntos y da arengada', false, 'no se alcanzó whack');
}

// El tiempo avanza y acaba la partida
for (let i = 0; i < 12000 && G().mode === 'play'; i++) step(1, 16);
assert('la partida termina a los 90s', G().mode === 'over', 'mode=' + G().mode + ' t=' + G().t.toFixed(1));

// Reinicio
tap(450, 310);
step(2);
assert('reinicia tras game over', G().mode === 'play' && G().score === 0, 'mode=' + G().mode + ' score=' + G().score);

console.log(results.join('\n'));
const fails = results.filter(r => r.startsWith('FAIL')).length;
console.log(`\n${results.length - fails}/${results.length} passed`);
process.exit(fails ? 1 : 0);
