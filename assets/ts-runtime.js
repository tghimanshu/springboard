/* Springboard TypeScript runtime: type-check, transpile and run a lesson snippet.
   Shared by the browser worker (assets/ts-worker.js) and the content checker (tools/check.mjs),
   so a block that passes the checker behaves the same on the site. */
(function (root) {
  'use strict';

  const AMBIENT = `
interface Console {
  log(...data: any[]): void; info(...data: any[]): void; warn(...data: any[]): void;
  error(...data: any[]): void; debug(...data: any[]): void; table(data: any): void;
}
declare var console: Console;
declare function setTimeout(handler: (...args: any[]) => void, timeout?: number, ...args: any[]): number;
declare function clearTimeout(id: number | undefined): void;
declare function setInterval(handler: (...args: any[]) => void, timeout?: number, ...args: any[]): number;
declare function clearInterval(id: number | undefined): void;
declare function queueMicrotask(callback: () => void): void;
declare function structuredClone<T>(value: T): T;
declare function atob(data: string): string;
declare function btoa(data: string): string;
declare class TextEncoder { encode(input?: string): Uint8Array; }
declare class TextDecoder { decode(input?: Uint8Array): string; }
interface Response {
  ok: boolean; status: number; statusText: string;
  json(): Promise<any>; text(): Promise<string>;
}
interface RequestInit { method?: string; headers?: Record<string, string>; body?: string }
declare function fetch(input: string, init?: RequestInit): Promise<Response>;
/** Throws if condition is falsy. Used by exercise checks. */
declare function assert(condition: unknown, message?: string): asserts condition;
/** Deep-equality check. Used by exercise checks. */
declare function assertEqual<T>(actual: T, expected: T, message?: string): void;
/** Passes only if fn throws. */
declare function assertThrows(fn: () => unknown, message?: string): void;
`;

  /* ---------- console formatting (close to Node's util.inspect) ---------- */
  const IDENT = /^[A-Za-z_$][\w$]*$/;
  function inspect(v, depth, seen) {
    depth = depth || 0; seen = seen || new Set();
    const t = typeof v;
    if (t === 'string') return depth ? `'${v.replace(/'/g, "\\'")}'` : v;
    if (t === 'number' || t === 'boolean' || v === undefined || v === null) return Object.is(v, -0) ? '-0' : String(v);
    if (t === 'bigint') return v + 'n';
    if (t === 'symbol') return v.toString();
    if (t === 'function') {
      if (/^class[\s{]/.test(Function.prototype.toString.call(v))) return `[class ${v.name || '(anonymous)'}]`;
      return v.name ? `[Function: ${v.name}]` : '[Function (anonymous)]';
    }
    if (seen.has(v)) return '[Circular]';
    if (v instanceof Error) return depth ? `[${v.name}: ${v.message}]` : `${v.name}: ${v.message}`;
    if (v instanceof Date) return isNaN(v) ? 'Invalid Date' : v.toISOString();
    if (v instanceof RegExp) return String(v);
    if (typeof Promise !== 'undefined' && v instanceof Promise) return 'Promise { <pending> }';
    if (depth > 3) return Array.isArray(v) ? '[Array]' : '[Object]';
    seen.add(v);
    let open, close, items;
    const sub = x => inspect(x, depth + 1, seen);
    if (Array.isArray(v)) {
      open = '['; close = ']';
      items = v.map(sub);
    } else if (v instanceof Map) {
      open = `Map(${v.size}) {`; close = '}';
      items = [...v].map(([k, x]) => `${sub(k)} => ${sub(x)}`);
    } else if (v instanceof Set) {
      open = `Set(${v.size}) {`; close = '}';
      items = [...v].map(sub);
    } else {
      const proto = Object.getPrototypeOf(v);
      const name = proto === null ? '[Object: null prototype]' : proto.constructor && proto.constructor.name !== 'Object' ? proto.constructor.name : '';
      open = (name ? name + ' ' : '') + '{'; close = '}';
      items = Object.keys(v).map(k => `${IDENT.test(k) ? k : `'${k}'`}: ${sub(v[k])}`);
    }
    seen.delete(v);
    if (!items.length) return open === '[' ? '[]' : open + '}';
    const one = `${open} ${items.join(', ')} ${close}`;
    if (one.length <= 72 && !one.includes('\n')) return one;
    const pad = '  '.repeat(depth + 1);
    return `${open}\n${items.map(s => pad + s).join(',\n')}\n${'  '.repeat(depth)}${close}`;
  }
  const fmtArgs = args => args.map(a => inspect(a)).join(' ');

  /* ---------- deep equality for assertEqual ---------- */
  function deepEqual(a, b) {
    if (Object.is(a, b)) return true;
    if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
    if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
    if (a instanceof Date) return a.getTime() === b.getTime();
    if (a instanceof Map || a instanceof Set) {
      if (a.size !== b.size) return false;
      if (a instanceof Set) return [...a].every(x => b.has(x));
      return [...a].every(([k, v]) => b.has(k) && deepEqual(v, b.get(k)));
    }
    const ka = Object.keys(a), kb = Object.keys(b);
    return ka.length === kb.length && ka.every(k => Object.prototype.hasOwnProperty.call(b, k) && deepEqual(a[k], b[k]));
  }
  class AssertionError extends Error { constructor(m) { super(m); this.name = 'AssertionError'; } }
  const helpers = {
    assert(cond, msg) { if (!cond) throw new AssertionError(msg || 'assertion failed'); },
    assertEqual(actual, expected, msg) {
      if (!deepEqual(actual, expected)) throw new AssertionError(`${msg ? msg + ': ' : ''}expected ${inspect(expected, 1)} but got ${inspect(actual, 1)}`);
    },
    assertThrows(fn, msg) {
      let threw = false;
      try { fn(); } catch { threw = true; }
      if (!threw) throw new AssertionError(msg || 'expected the function to throw, but it did not');
    },
  };

  function create({ ts, libs, rxjs }) {
    const OPTIONS = {
      strict: true,
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      lib: ['lib.es2023.d.ts'],
      paths: { 'rxjs': ['/rxjs/index.d.ts'], 'rxjs/operators': ['/rxjs/operators/index.d.ts'] },
      types: [],
      noEmit: true,
      skipLibCheck: true,
      useDefineForClassFields: true,
      experimentalDecorators: false,
    };
    const libCache = new Map();
    const libName = f => f.replace(/^\//, '');

    function typeCheck(code) {
      const files = { '/main.ts': code + '\nexport {};\n', '/runtime.d.ts': AMBIENT };
      const host = {
        getSourceFile(fn, lang) {
          if (files[fn] != null) return ts.createSourceFile(fn, files[fn], lang);
          const n = libName(fn);
          if (libs[n] == null) return undefined;
          if (!libCache.has(n)) libCache.set(n, ts.createSourceFile(fn, libs[n], lang));
          return libCache.get(n);
        },
        getDefaultLibFileName: () => '/lib.es2023.d.ts',
        getDefaultLibLocation: () => '/',
        writeFile() {},
        getCurrentDirectory: () => '/',
        getDirectories: () => [],
        fileExists: fn => files[fn] != null || libs[libName(fn)] != null,
        readFile: fn => files[fn] ?? libs[libName(fn)],
        getCanonicalFileName: f => f,
        useCaseSensitiveFileNames: () => true,
        getNewLine: () => '\n',
      };
      const program = ts.createProgram({ rootNames: ['/main.ts', '/runtime.d.ts'], options: OPTIONS, host });
      return ts.getPreEmitDiagnostics(program).map(d => {
        const msg = ts.flattenDiagnosticMessageText(d.messageText, '\n  ');
        if (d.file && d.start != null && d.file.fileName === '/main.ts') {
          const { line, character } = d.file.getLineAndCharacterOfPosition(d.start);
          return `line ${line + 1}:${character + 1}  error TS${d.code}: ${msg}`;
        }
        return `error TS${d.code}: ${msg}`;
      });
    }

    function transpile(code) {
      return ts.transpileModule(code, {
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true, useDefineForClassFields: true },
        reportDiagnostics: false,
      }).outputText;
    }

    let sinkForUnhandled = null;
    // Browsers throw "Illegal invocation" if timers or fetch are called detached from the global object.
    const G = globalThis;
    const orig = { setTimeout: G.setTimeout, clearTimeout: G.clearTimeout, setInterval: G.setInterval, clearInterval: G.clearInterval };
    const real = Object.fromEntries(Object.entries(orig).map(([k, f]) => [k, f.bind(G)]));
    const realFetch = typeof G.fetch === 'function' ? G.fetch.bind(G) : null;

    /* Run code. emit(stream, text) streams output; resolves to { returncode, phase, ms }. */
    async function run(code, emit, opts) {
      opts = opts || {};
      const waitLimit = opts.waitLimit || 8000;
      const t0 = Date.now();
      const diags = typeCheck(code);
      if (diags.length) {
        emit('stderr', `TypeScript refused to compile (${diags.length} error${diags.length > 1 ? 's' : ''}):\n` + diags.join('\n'));
        return { returncode: 2, phase: 'type', ms: Date.now() - t0 };
      }
      const js = transpile(code);
      const pending = new Map();
      let fetches = 0;
      const sT = (fn, ms, ...a) => {
        const id = real.setTimeout(() => { pending.delete(id); try { fn(...a); } catch (e) { fail(e); } }, ms);
        pending.set(id, real.clearTimeout); return id;
      };
      const cT = id => { if (pending.has(id)) { real.clearTimeout(id); pending.delete(id); } };
      const sI = (fn, ms, ...a) => {
        const id = real.setInterval(() => { try { fn(...a); } catch (e) { fail(e); } }, ms);
        pending.set(id, real.clearInterval); return id;
      };
      const cI = id => { if (pending.has(id)) { real.clearInterval(id); pending.delete(id); } };
      let rc = 0;
      const fail = e => {
        rc = 1;
        if (e && typeof e === 'object' && 'message' in e) emit('stderr', `Uncaught ${e.name || 'Error'}: ${e.message}`);
        else emit('stderr', `Uncaught ${inspect(e, 1)}`);
      };
      sinkForUnhandled = fail;
      const con = {
        log: (...a) => emit('stdout', fmtArgs(a)),
        info: (...a) => emit('stdout', fmtArgs(a)),
        debug: (...a) => emit('stdout', fmtArgs(a)),
        warn: (...a) => emit('stderr', fmtArgs(a)),
        error: (...a) => emit('stderr', fmtArgs(a)),
        table: data => emit('stdout', inspect(data)),
      };
      const trackedFetch = (...a) => {
        if (!realFetch) return Promise.reject(new Error('fetch is not available here'));
        fetches++;
        return realFetch(...a).finally(() => { fetches--; });
      };
      const req = name => {
        if (name === 'rxjs' || name === 'rxjs/operators') {
          if (!rxjs) throw new Error('RxJS is not loaded');
          return rxjs;
        }
        throw new Error(`Cannot find module '${name}'. Only 'rxjs' can be imported in lesson code.`);
      };
      const mod = { exports: {} };
      // Libraries such as RxJS call the global timers, so patch them for the duration of the run.
      Object.assign(G, { setTimeout: sT, clearTimeout: cT, setInterval: sI, clearInterval: cI });
      try {
        const fn = new Function('require', 'exports', 'module', 'console', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'fetch', 'assert', 'assertEqual', 'assertThrows',
          `return (async () => {\n${js}\n})();`);
        await fn(req, mod.exports, mod, con, sT, cT, sI, cI, trackedFetch, helpers.assert, helpers.assertEqual, helpers.assertThrows);
      } catch (e) { fail(e); }
      const deadline = Date.now() + waitLimit;
      while ((pending.size || fetches) && Date.now() < deadline) await new Promise(r => real.setTimeout(r, 10));
      if (pending.size || fetches) {
        for (const [id, clear] of pending) clear(id);
        emit('stderr', `Stopped: timers were still pending after ${waitLimit / 1000}s (a setInterval that is never cleared?).`);
        rc = rc || 1;
      }
      await new Promise(r => real.setTimeout(r, 0));
      Object.assign(G, orig);
      sinkForUnhandled = null;
      return { returncode: rc, phase: 'run', ms: Date.now() - t0 };
    }

    return { run, typeCheck, transpile, unhandled: r => sinkForUnhandled && sinkForUnhandled(r) };
  }

  const api = { create, inspect, AMBIENT };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SpringboardTS = api;
})(typeof self !== 'undefined' ? self : globalThis);
