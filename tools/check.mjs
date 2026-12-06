#!/usr/bin/env node
// Validate every lesson and record the real output of every Java example.
//
//   node tools/check.mjs          check everything (needs Node 20+ and a JDK 21+ on PATH)
//   node tools/check.mjs 09       only modules whose file name starts with 09
//
// Fences (same grammar as assets/app.js):
//   ```ts                 type-checks and runs, must exit 0
//   ```ts typeerror       must FAIL type-checking (shows the compiler protecting you)
//   ```ts throws          type-checks, must throw at runtime
//   ```ts nocheck         type-checked only (network calls)
//   ```ts exercise        starter must type-check; followed by ```test
//   ```ts solution        solution + preceding test must pass
//   ```java               runs with `java --source 21`; output saved to content/java-outputs.json
//   ```java throws        must exit non-zero; output (with the exception) is saved
//   ```java exercise      starter must compile; followed by ```test (Java statements using check(...))
//   ```java solution      solution + preceding test must pass
//   ```<lang> static      display only (Spring, Angular, config files...)
//   ```quiz               exactly one correct (*) option per question
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const ROOT = new URL('..', import.meta.url).pathname;
const ts = require('typescript');
require('../assets/vendor/ts-libs.js');
const rxjs = require('../assets/vendor/rxjs.umd.min.js');
const { create } = require('../assets/ts-runtime.js');
const { javaProgram, javaExercise, hash } = require('../assets/java-shared.js');
const rt = create({ ts, libs: globalThis.TS_LIBS, rxjs });
process.on('unhandledRejection', r => rt.unhandled(r));

const FENCE = /^```([^\n]*)\n([\s\S]*?)^```[ \t]*$/gm;
const prefix = process.argv[2] || '';
const manifest = JSON.parse(readFileSync(join(ROOT, 'content/course.json'), 'utf8'));

const lessons = text => text.split(/^=== /m).slice(1).map(p => {
  const nl = p.indexOf('\n');
  return { id: p.slice(0, nl).split('|')[0].trim(), body: p.slice(nl + 1) };
});

const tsJobs = [], javaJobs = [], problems = [], ids = new Set();
for (const m of manifest.modules) {
  const text = readFileSync(join(ROOT, 'content', m.file), 'utf8');
  for (const { id, body } of lessons(text)) {
    if (ids.has(id)) problems.push(`duplicate lesson id: ${id}`);
    ids.add(id);
    if (!m.file.startsWith(prefix)) continue;
    const fences = [...body.matchAll(FENCE)];
    let lastTest = { ts: null, java: null };
    for (let i = 0; i < fences.length; i++) {
      const [lang0 = '', mode = ''] = fences[i][1].trim().split(/\s+/);
      const lang = lang0 === 'typescript' ? 'ts' : lang0;
      const code = fences[i][2].replace(/\n$/, '');
      const where = `${m.file} › ${id} › block ${i}${mode ? ' (' + mode + ')' : ''}`;
      if (mode === 'static') continue;
      if (lang === 'quiz') {
        code.trim().split(/\n\s*\n/).forEach((q, qi) => {
          const right = q.split('\n').filter(l => l.startsWith('* ')).length;
          if (right !== 1) problems.push(`${where}: quiz question ${qi + 1} has ${right} correct answers`);
          if (!q.split('\n').some(l => l.startsWith('? '))) problems.push(`${where}: quiz question ${qi + 1} has no explanation`);
        });
        continue;
      }
      let test = null;
      if (mode === 'exercise') {
        const n = fences[i + 1];
        if (n && n[1].trim() === 'test') { test = n[2]; i++; } else problems.push(`${where}: exercise without a test block`);
        lastTest[lang] = test;
      }
      if (lang === 'ts') {
        if (mode === 'exercise') tsJobs.push({ where, code, expect: 'run' });
        else if (mode === 'solution') tsJobs.push({ where, code: code + '\n\n// ---- checks ----\n' + lastTest.ts, expect: 'run' });
        else tsJobs.push({ where, code, expect: { '': 'run', typeerror: 'type', throws: 'throws', nocheck: 'typeonly' }[mode] ?? 'run' });
      } else if (lang === 'java') {
        if (mode === 'nocheck') continue;
        if (mode === 'exercise') javaJobs.push({ where, src: javaExercise(code, ''), expect: 0 });
        else if (mode === 'solution') javaJobs.push({ where, src: javaExercise(code, lastTest.java || ''), expect: 0, mustPrint: 'PASS' });
        else javaJobs.push({ where, src: javaProgram(code), expect: mode === 'throws' ? 1 : 0, key: hash(code) });
      }
    }
  }
}

/* ---------- TypeScript ---------- */
let tsBad = 0;
for (const job of tsJobs) {
  let out = '';
  const emit = (s, t) => { out += t + '\n'; };
  let ok, why = '';
  if (job.expect === 'typeonly' || job.expect === 'type') {
    const d = rt.typeCheck(job.code);
    ok = job.expect === 'type' ? d.length > 0 : d.length === 0;
    why = d.join('\n') || 'expected a type error, but it compiled';
  } else {
    const res = await rt.run(job.code, emit, { waitLimit: 8000 });
    ok = job.expect === 'throws' ? res.phase === 'run' && res.returncode !== 0 : res.returncode === 0;
    why = out || (job.expect === 'throws' ? 'expected a runtime error' : '');
  }
  if (!ok) { tsBad++; problems.push(`${job.where}\n${why.slice(-1200)}`); }
}

/* ---------- Java ---------- */
const run = (src) => new Promise(resolve => {
  const dir = mkdtempSync(join(tmpdir(), 'sb-java-'));
  writeFileSync(join(dir, 'Main.java'), src);
  const done = (err, stdout, stderr) => {
    rmSync(dir, { recursive: true, force: true });
    resolve({ code: err ? (typeof err.code === 'number' ? err.code : 1) : 0, stdout, stderr });
  };
  // -g keeps local variable names, so NullPointerException messages name the variable.
  execFile('javac', ['--release', '21', '-g', '-encoding', 'UTF-8', 'Main.java'], { cwd: dir, timeout: 60000 }, (err, stdout, stderr) => {
    if (err) return done(err, stdout, 'compilation failed\n' + stderr);
    execFile('java', ['-Dstdout.encoding=UTF-8', '-cp', '.', 'Main'], { cwd: dir, timeout: 30000 }, done);
  });
});
const outFile = join(ROOT, 'content/java-outputs.json');
const outputs = prefix && existsSync(outFile) ? JSON.parse(readFileSync(outFile, 'utf8')) : {};
let javaBad = 0, next = 0;
async function worker() {
  while (next < javaJobs.length) {
    const job = javaJobs[next++];
    const r = await run(job.src);
    const compiled = !r.stderr.startsWith('compilation failed');
    const ok = compiled && (job.expect === 0 ? r.code === 0 : r.code !== 0) && (!job.mustPrint || r.stdout.includes(job.mustPrint));
    if (!ok) { javaBad++; problems.push(`${job.where}\n${(r.stderr || r.stdout).slice(-1200)}`); continue; }
    if (job.key) {
      const lines = r.stderr.split('\n').filter(Boolean);
      // Synthetic lambda names (lambda$main$0 vs $1) differ between JDK versions, so drop the counter.
      const err = [lines[0], lines.find(l => /\bat Main\b/.test(l))].filter(Boolean).join('\n').replace(/(lambda\$\w+)\$\d+/g, '$1');
      outputs[job.key] = { out: r.stdout.replace(/\n$/, ''), ...(job.expect ? { err } : {}) };
    }
  }
}
if (javaJobs.length) await Promise.all(Array.from({ length: 6 }, worker));
const sorted = Object.fromEntries(Object.entries(outputs).sort());
writeFileSync(outFile, JSON.stringify(sorted, null, 1) + '\n');

for (const p of problems) console.log('\n✗ ' + p);
console.log(`\n${ids.size} lessons · ${tsJobs.length} TypeScript checks (${tsBad} failing) · ${javaJobs.length} Java checks (${javaBad} failing) · ${problems.length} problems`);
process.exit(problems.length ? 1 : 0);
