// Stockfish in a Web Worker. One shared engine per page; calls are queued so they never overlap.
// Usage:
//   const engine = getEngine();          // starts the worker
//   await engine.ready;                  // resolves when Stockfish answers "uciok"
//   const e = await engine.evaluate(fen) // { cp?, mate?, pv: ['e2e4', ...] } from the side to move
//   const lines = await engine.multi(fen, 4, 6) // top-4 moves: [{ uci, cp }]
const DEFAULT_PATH = '/engine/stockfish-19-lite-single.js';
export const DEFAULT_DEPTH = 10;

export function createEngine(path = DEFAULT_PATH) {
  let worker = null, listener = null, queue = Promise.resolve();
  const ready = new Promise((resolve, reject) => {
    try { worker = new Worker(path); } catch (e) { reject(e); return; }
    const timer = setTimeout(() => reject(new Error('Engine did not start')), 25000);
    worker.onmessage = (ev) => {
      const line = String(ev.data);
      if (line === 'uciok') { clearTimeout(timer); resolve(); }
      if (listener) listener(line);
    };
    worker.onerror = (e) => { clearTimeout(timer); reject(e); };
    worker.postMessage('uci');
  });

  const run = (job) => { const p = queue.then(() => ready).then(job); queue = p.catch(() => {}); return p; };

  function evaluate(fen, depth = DEFAULT_DEPTH) {
    return run(() => new Promise((resolve) => {
      let last = { cp: 0, pv: [] };
      listener = (line) => {
        if (line.startsWith('info') && line.includes(' pv ')) {
          const cp = / score cp (-?\d+)/.exec(line), mt = / score mate (-?\d+)/.exec(line);
          last = { cp: cp ? +cp[1] : undefined, mate: mt ? +mt[1] : undefined, pv: line.split(' pv ')[1].trim().split(' ') };
        }
        if (line.startsWith('bestmove')) { listener = null; resolve(last); }
      };
      worker.postMessage('position fen ' + fen);
      worker.postMessage('go depth ' + depth);
    }));
  }

  function multi(fen, n = 4, depth = 6) {
    return run(() => new Promise((resolve) => {
      const lines = [];
      listener = (line) => {
        if (line.startsWith('info') && line.includes(' pv ')) {
          const k = +((/ multipv (\d+)/.exec(line) || [0, 1])[1]);
          const cp = / score cp (-?\d+)/.exec(line), mt = / score mate (-?\d+)/.exec(line);
          lines[k - 1] = { uci: line.split(' pv ')[1].trim().split(' ')[0], cp: cp ? +cp[1] : (mt ? (+mt[1] > 0 ? 10000 : -10000) : 0) };
        }
        if (line.startsWith('bestmove')) { listener = null; worker.postMessage('setoption name MultiPV value 1'); resolve(lines.filter(Boolean)); }
      };
      worker.postMessage('setoption name MultiPV value ' + n);
      worker.postMessage('position fen ' + fen);
      worker.postMessage('go depth ' + depth);
    }));
  }

  function terminate() { try { worker && worker.terminate(); } catch {} }
  return { ready, evaluate, multi, terminate };
}

let shared = null;
export function getEngine(path) { return shared || (shared = createEngine(path)); }
