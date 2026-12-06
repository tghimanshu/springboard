/* Runs TypeScript lesson code off the main thread, so an infinite loop can be stopped. */
/* global ts, TS_LIBS, rxjs, SpringboardTS */
importScripts(
  'https://cdn.jsdelivr.net/npm/typescript@6.0.3/lib/typescript.js',
  'vendor/ts-libs.js',
  'vendor/rxjs.umd.min.js',
  'ts-runtime.js'
);
const rt = SpringboardTS.create({ ts, libs: TS_LIBS, rxjs });
self.addEventListener('unhandledrejection', e => { e.preventDefault(); rt.unhandled(e.reason); });
let queue = Promise.resolve();
self.onmessage = ({ data }) => {
  queue = queue.then(async () => {
    const emit = (stream, text) => self.postMessage({ id: data.id, type: 'chunk', stream, text });
    try {
      const res = await rt.run(data.code, emit);
      self.postMessage({ id: data.id, type: 'done', ...res });
    } catch (e) {
      emit('stderr', 'Runner error: ' + (e && e.message || e));
      self.postMessage({ id: data.id, type: 'done', returncode: 1, phase: 'run', ms: 0 });
    }
  });
};
self.postMessage({ type: 'ready', version: ts.version });
