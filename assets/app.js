/* Springboard: the app. No build step, no framework.
   Content lives in content/*.md; the manifest is content/course.json.
   TypeScript runs in a Web Worker (assets/ts-worker.js); Java output comes from content/java-outputs.json,
   which tools/check.mjs records by running every Java block on a real JDK. */
{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KEY = 'springboard:v1';
const { javaProgram, javaExercise, hash } = window.SpringboardJava;

/* ---------------- state ---------------- */
let state = {};
try { state = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { state = {}; }
state.done ??= {}; state.quiz ??= {}; state.ex ??= {};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };

/* ---------------- theme ---------------- */
const applyTheme = () => { if (state.theme) document.documentElement.dataset.theme = state.theme; };
applyTheme();
$('#theme').onclick = () => {
  const dark = state.theme ? state.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  state.theme = dark ? 'light' : 'dark'; save(); applyTheme();
};

/* ---------------- course loading ---------------- */
const COURSE = { modules: [], lessons: [], byId: {}, javaOut: {} };
const TRACKS = {
  start: { name: 'Start here', color: 'var(--ink)' },
  backend: { name: 'Backend · Java & Spring Boot', color: 'var(--spring)' },
  frontend: { name: 'Frontend · TypeScript & Angular', color: 'var(--ng)' },
  fullstack: { name: 'Full stack · put it together', color: 'var(--gold)' },
};

function parseModule(text, mod) {
  return text.split(/^=== /m).slice(1).map(p => {
    const nl = p.indexOf('\n');
    const [id, title, minutes, tags = ''] = p.slice(0, nl).split('|').map(s => s.trim());
    return { id, title, minutes: +minutes || 10, tags: tags.split(',').map(s => s.trim()).filter(Boolean), body: p.slice(nl + 1), module: mod };
  });
}

async function loadCourse() {
  const manifest = await (await fetch('content/course.json')).json();
  const [texts, javaOut] = await Promise.all([
    Promise.all(manifest.modules.map(m => fetch('content/' + m.file).then(r => r.text()))),
    fetch('content/java-outputs.json').then(r => (r.ok ? r.json() : {})).catch(() => ({})),
  ]);
  COURSE.javaOut = javaOut;
  manifest.modules.forEach((m, i) => {
    m.index = i;
    m.lessons = parseModule(texts[i], m);
    COURSE.modules.push(m);
    m.lessons.forEach(l => { l.n = COURSE.lessons.length; COURSE.lessons.push(l); COURSE.byId[l.id] = l; });
  });
}

/* ---------------- TypeScript engine (Web Worker) ---------------- */
const tsEngine = {
  worker: null, ready: false, seq: 0, jobs: new Map(),
  start() {
    if (this.worker) return;
    this.worker = new Worker('assets/ts-worker.js');
    this.worker.onmessage = ({ data }) => {
      if (data.type === 'ready') { this.ready = true; return; }
      const job = this.jobs.get(data.id);
      if (!job) return;
      if (data.type === 'chunk') job.onChunk(data.stream, data.text);
      else { clearTimeout(job.timer); this.jobs.delete(data.id); job.resolve(data); }
    };
    this.worker.onerror = e => {
      e.preventDefault();
      const msg = 'Could not start the TypeScript runner (offline? the compiler loads from cdn.jsdelivr.net the first time).';
      for (const job of this.jobs.values()) { clearTimeout(job.timer); job.onChunk('stderr', msg); job.resolve({ returncode: 1, ms: 0, phase: 'load' }); }
      this.jobs.clear(); this.kill();
    };
  },
  kill() { this.worker?.terminate(); this.worker = null; this.ready = false; },
  run(code, onChunk) {
    this.start();
    const id = ++this.seq;
    return new Promise(resolve => {
      const timer = setTimeout(() => {
        // An infinite loop never yields, so the only way out is to stop the worker.
        this.jobs.delete(id); this.kill();
        onChunk('stderr', 'Stopped after 20 seconds. Is there an infinite loop?');
        resolve({ returncode: 1, ms: 20000, phase: 'run' });
      }, 20000);
      this.jobs.set(id, { onChunk, resolve, timer });
      this.worker.postMessage({ id, code });
    });
  },
};

/* ---------------- markdown with Springboard blocks ---------------- */
const FENCE = /^```([^\n]*)\n([\s\S]*?)^```[ \t]*$/gm;
const LANG = { ts: 'typescript', typescript: 'typescript', java: 'java', html: 'xml', xml: 'xml', yaml: 'yaml', yml: 'yaml', json: 'json', bash: 'bash', sh: 'bash', sql: 'sql', properties: 'ini', ini: 'ini', css: 'css', scss: 'scss', kotlin: 'kotlin', dockerfile: 'bash', text: 'plaintext', http: 'plaintext', diff: 'diff', js: 'javascript', javascript: 'javascript' };

function preprocess(md, lessonId) {
  const blocks = [];
  const fences = [...md.matchAll(FENCE)];
  let out = '', last = 0, qi = 0, ei = 0;
  const lastEx = { ts: null, java: null };
  const ph = i => `\n\n<div class="ph" data-b="${i}"></div>\n\n`;
  for (let i = 0; i < fences.length; i++) {
    const f = fences[i];
    let [lang = '', mode = ''] = f[1].trim().split(/\s+/);
    if (lang === 'typescript') lang = 'ts';
    const code = f[2].replace(/\n$/, '');
    out += md.slice(last, f.index);
    last = f.index + f[0].length;
    if ((lang === 'ts' || lang === 'java') && mode !== 'static') {
      let test = null, key = null;
      if (mode === 'exercise') {
        const n = fences[i + 1];
        if (n && n[1].trim() === 'test' && md.slice(last, n.index).trim() === '') { test = n[2]; last = n.index + n[0].length; i++; }
        key = `${lessonId}:ex${ei++}`;
        lastEx[lang] = { test, key };
      }
      if (mode === 'solution' && lastEx[lang]) ({ test, key } = lastEx[lang]);
      blocks.push({ kind: lang, code, test, mode, key });
    } else if (lang === 'quiz') {
      blocks.push({ kind: 'quiz', src: code, key: `${lessonId}:q${qi++}` });
    } else if (lang === 'test') {
      continue;
    } else {
      blocks.push({ kind: 'static', code, lang: lang || 'text' });
    }
    out += ph(blocks.length - 1);
  }
  out += md.slice(last);
  return { md: out, blocks };
}

function hl(code, lang) {
  const l = LANG[lang] || lang;
  try { return window.hljs && hljs.getLanguage(l) ? hljs.highlight(code, { language: l }).value : esc(code); }
  catch { return esc(code); }
}

function copy(text, btn) {
  const label = btn.textContent;
  navigator.clipboard?.writeText(text).then(() => { btn.textContent = 'Copied ✓'; setTimeout(() => (btn.textContent = label), 1300); }, () => { btn.textContent = 'Select & copy'; });
}

const FILE_LABEL = { java: 'Java', ts: 'TypeScript', html: 'HTML template', yaml: 'YAML', yml: 'YAML', properties: 'properties', json: 'JSON', bash: 'Terminal', sh: 'Terminal', sql: 'SQL', xml: 'XML', css: 'CSS', scss: 'SCSS', text: '', http: 'HTTP', dockerfile: 'Dockerfile', diff: 'diff', js: 'JavaScript' };

function buildStatic(b, labelOverride) {
  const d = document.createElement('div');
  d.className = 'static';
  const label = labelOverride ?? FILE_LABEL[b.lang] ?? b.lang;
  d.innerHTML = `${label ? `<div class="code-bar"><span class="lbl">${esc(label)}</span><button type="button" class="copy">Copy</button></div>` : '<button type="button" class="copy float">Copy</button>'}<pre><code>${hl(b.code, b.lang)}</code></pre>`;
  $('.copy', d).onclick = e => copy(b.code, e.target);
  return d;
}

/* ----- Java: verified output, predict-then-reveal ----- */
function buildJava(b) {
  if (b.mode === 'exercise') return buildJavaExercise(b);
  if (b.mode === 'solution') return wrapSolution(buildStatic({ code: b.code, lang: 'java' }, 'Java · solution'));
  const box = document.createElement('div');
  box.className = 'runner java';
  const rec = COURSE.javaOut[hash(b.code)];
  const canReveal = b.mode !== 'nocheck' && rec;
  box.innerHTML = `<div class="runner-bar"><span class="lbl">Java${canReveal ? ' · predict the output, then reveal' : ''}</span>
    <button type="button" class="cp">Copy</button><button type="button" class="cpm" title="A complete Main.java you can run with: java Main.java">Copy as Main.java</button>${canReveal ? '<button type="button" class="run">Reveal output</button>' : ''}</div>
    <pre class="jcode"><code>${hl(b.code, 'java')}</code></pre><div class="out" hidden></div>`;
  $('.cp', box).onclick = e => copy(b.code, e.target);
  $('.cpm', box).onclick = e => copy(javaProgram(b.code), e.target);
  if (canReveal) {
    $('.run', box).onclick = e => {
      const out = $('.out', box);
      out.hidden = !out.hidden;
      e.target.textContent = out.hidden ? 'Reveal output' : 'Hide output';
      out.innerHTML = (rec.out ? esc(rec.out) : rec.err ? '' : '<span class="meta-l">(no output)</span>') +
        (rec.err ? `${rec.out ? '\n' : ''}<span class="err">${esc(rec.err)}</span>` : '') +
        '<div class="meta-l">real output, recorded on a JDK 21+</div>';
    };
  }
  return box;
}

function buildJavaExercise(b) {
  const box = document.createElement('div');
  box.className = 'runner java';
  const passed = state.ex[b.key];
  box.innerHTML = `<div class="runner-bar"><span class="lbl ex">Exercise · solve it in your IDE${passed ? ' · solved ✓' : ''}</span>
    <button type="button" class="cpm" title="Starter code plus the checks, as one Main.java">Copy as Main.java</button><button type="button" class="chk">${passed ? 'Solved ✓' : 'I solved it'}</button></div>
    <pre class="jcode"><code>${hl(b.code, 'java')}</code></pre>
    <div class="out howto">Copy it, run <code>java Main.java</code> (or press Run in IntelliJ). It prints <b>PASS</b> when every check passes.${b.test ? `<details><summary>The checks your code must pass</summary><pre><code>${hl(b.test.replace(/\n$/, ''), 'java')}</code></pre></details>` : ''}</div>`;
  $('.cpm', box).onclick = e => copy(javaExercise(b.code, b.test || ''), e.target);
  $('.chk', box).onclick = e => {
    state.ex[b.key] = !state.ex[b.key]; save(); renderNav();
    e.target.textContent = state.ex[b.key] ? 'Solved ✓' : 'I solved it';
    $('.lbl', box).textContent = 'Exercise · solve it in your IDE' + (state.ex[b.key] ? ' · solved ✓' : '');
  };
  return box;
}

function wrapSolution(el) {
  const d = document.createElement('div');
  d.className = 'sol-wrap';
  d.innerHTML = '<button type="button" class="sol-btn">Show solution</button>';
  el.hidden = true;
  d.append(el);
  $('.sol-btn', d).onclick = e => { el.hidden = !el.hidden; e.target.textContent = el.hidden ? 'Show solution' : 'Hide solution'; };
  return d;
}

/* ----- TypeScript: editable and runnable ----- */
function makeEditor(initial, onRun) {
  const ed = document.createElement('div');
  ed.className = 'ed';
  ed.innerHTML = '<div class="ed-in"><pre aria-hidden="true"><code></code></pre><textarea spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="TypeScript code editor"></textarea></div>';
  const ta = $('textarea', ed), codeEl = $('code', ed);
  const paint = () => { codeEl.innerHTML = hl(ta.value, 'ts') + '\n'; };
  ta.value = initial; paint();
  ta.addEventListener('input', paint);
  ta.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); onRun(); return; }
    if (e.key === 'Escape') { ta.blur(); return; }
    if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); document.execCommand('insertText', false, '  '); return; }
    if (e.key === 'Enter' && !e.shiftKey) {
      const before = ta.value.slice(0, ta.selectionStart);
      const line = before.slice(before.lastIndexOf('\n') + 1);
      let indent = line.match(/^\s*/)[0];
      if (/[{([]\s*$/.test(line)) indent += '  ';
      e.preventDefault(); document.execCommand('insertText', false, '\n' + indent);
    }
  });
  return { el: ed, get: () => ta.value, set: v => { ta.value = v; paint(); } };
}

const TS_LABEL = {
  '': ['TypeScript · editable', ''],
  nocheck: ['TypeScript · editable · calls the internet', ''],
  typeerror: ['TypeScript · run it: the compiler should stop you', 'warn'],
  throws: ['TypeScript · run it: this one crashes on purpose', 'warn'],
  exercise: ['Exercise · your turn', 'ex'],
  solution: ['Solution', 'sol'],
  play: ['TypeScript playground', ''],
};

function buildTs(b) {
  const box = document.createElement('div');
  box.className = 'runner';
  const label = TS_LABEL[b.mode] || TS_LABEL[''];
  const passed = b.mode === 'exercise' && b.key && state.ex[b.key];
  box.innerHTML = `<div class="runner-bar"><span class="lbl ${label[1]}">${label[0]}${passed ? ' · passed ✓' : ''}</span>
    <button type="button" class="rst">Reset</button>${b.test ? '<button type="button" class="chk">Check</button>' : ''}<button type="button" class="run">Run ▶</button></div><div class="out" hidden></div>`;
  const out = $('.out', box);
  const exec = async withTests => {
    const buttons = $$('button', box);
    buttons.forEach(x => (x.disabled = true));
    out.hidden = false;
    out.innerHTML = `<span class="meta-l">${tsEngine.ready ? 'Compiling…' : 'Loading the TypeScript compiler (first run only, a few seconds)…'}</span>`;
    let started = false;
    const onChunk = (stream, text) => {
      if (!started) { out.innerHTML = ''; started = true; }
      out.insertAdjacentHTML('beforeend', stream === 'stderr' ? `<span class="err">${esc(text)}</span>\n` : esc(text) + '\n');
    };
    try {
      const code = withTests ? editor.get() + '\n\n// ---- checks ----\n' + b.test : editor.get();
      const res = await tsEngine.run(code, onChunk);
      if (!started) out.innerHTML = '<span class="meta-l">(no output)</span>\n';
      if (withTests) {
        const ok = res.returncode === 0;
        out.insertAdjacentHTML('afterbegin', ok ? '<div class="pass">✓ All checks passed. Nice.</div>' : '<div class="fail">✗ Not yet. Read the message below, fix, and check again.</div>');
        if (ok && b.key) { state.ex[b.key] = true; save(); renderNav(); $('.lbl', box).textContent = label[0] + ' · passed ✓'; }
      }
      const phase = res.phase === 'type' ? 'stopped at compile time' : res.phase === 'load' ? 'not run' : `exit ${res.returncode}`;
      out.insertAdjacentHTML('beforeend', `<div class="meta-l">${phase} · ${res.ms} ms · runs in your browser</div>`);
    } finally { buttons.forEach(x => (x.disabled = false)); }
  };
  const editor = makeEditor(b.code, () => exec(false));
  box.insertBefore(editor.el, out);
  $('.run', box).onclick = () => exec(false);
  $('.rst', box).onclick = () => { editor.set(b.code); out.hidden = true; };
  if (b.test) $('.chk', box).onclick = () => exec(true);
  box.editor = editor;
  return b.mode === 'solution' ? wrapSolution(box) : box;
}

/* ----- quizzes ----- */
function parseQuiz(src) {
  return src.trim().split(/\n\s*\n/).map(chunk => {
    const q = { text: [], opts: [], why: '' };
    chunk.split('\n').forEach(line => {
      if (/^[-*] /.test(line)) q.opts.push({ text: line.slice(2), right: line[0] === '*' });
      else if (/^\? /.test(line)) q.why += line.slice(2) + ' ';
      else q.text.push(line);
    });
    return q;
  });
}

function buildQuiz(b) {
  const wrap = document.createElement('div');
  parseQuiz(b.src).forEach((q, qi) => {
    const key = `${b.key}.${qi}`;
    const d = document.createElement('div');
    d.className = 'quiz';
    d.innerHTML = `<div class="qh">Quick check</div><div class="qq">${marked.parse(q.text.join('\n'))}</div><div class="opts">${q.opts.map((o, i) => `<button type="button" class="opt" data-i="${i}">${marked.parseInline(o.text)}</button>`).join('')}</div><div class="why" hidden></div>`;
    $$('.opt', d).forEach(btn => btn.onclick = () => {
      if (!$('.why', d).hidden) return;
      const picked = +btn.dataset.i;
      $$('.opt', d).forEach((x, i) => { if (q.opts[i].right) x.classList.add('right'); else if (i === picked) x.classList.add('wrong'); });
      const right = q.opts[picked]?.right;
      const why = $('.why', d);
      why.hidden = false;
      why.innerHTML = `<b>${right ? 'Correct.' : 'Not quite.'}</b> ${marked.parseInline(q.why.trim())}`;
      state.quiz[key] = !!right; save();
    });
    wrap.append(d);
  });
  return wrap;
}

const CALLOUTS = { JAVA: 'Coming from Java', WORK: 'At work & in interviews', GOTCHA: 'Gotcha', TIP: 'Tip', NOTE: 'Note' };

function renderMarkdown(md, lessonId) {
  const { md: pre, blocks } = preprocess(md, lessonId);
  const div = document.createElement('div');
  div.className = 'prose';
  div.innerHTML = marked.parse(pre);
  $$('.ph', div).forEach(ph => {
    const b = blocks[+ph.dataset.b];
    ph.replaceWith(b.kind === 'ts' ? buildTs(b) : b.kind === 'java' ? buildJava(b) : b.kind === 'quiz' ? buildQuiz(b) : buildStatic(b));
  });
  $$('blockquote', div).forEach(bq => {
    const p = $('p', bq);
    const m = p && p.innerHTML.match(/^\[!(\w+)\]\s*/);
    if (!m || !CALLOUTS[m[1]]) return;
    bq.classList.add('callout', m[1].toLowerCase());
    p.innerHTML = p.innerHTML.slice(m[0].length);
    bq.insertAdjacentHTML('afterbegin', `<div class="callout-h">${CALLOUTS[m[1]]}</div>`);
  });
  $$('table', div).forEach(t => { const w = document.createElement('div'); w.className = 'tbl'; t.replaceWith(w); w.append(t); });
  $$('a[href^="http"]', div).forEach(a => { a.target = '_blank'; a.rel = 'noopener'; });
  return div;
}

/* ---------------- navigation ---------------- */
let filter = 'all', query = '', currentId = null;

function matches(l) {
  const t = l.module.track;
  if (filter !== 'all' && t !== filter && t !== 'start' && t !== 'fullstack') return false;
  if (!query) return true;
  const q = query.toLowerCase();
  return l.title.toLowerCase().includes(q) || l.module.title.toLowerCase().includes(q) || l.body.toLowerCase().includes(q);
}

function renderNav() {
  let lastTrack = null;
  const html = COURSE.modules.map(m => {
    const ls = m.lessons.filter(matches);
    if (!ls.length) return '';
    const done = m.lessons.filter(l => state.done[l.id]).length;
    const open = query || ls.some(l => l.id === currentId);
    const head = m.track !== lastTrack ? `<div class="trk ${m.track}">${TRACKS[m.track].name}</div>` : '';
    lastTrack = m.track;
    return `${head}<details class="mod ${m.track}${done === m.lessons.length ? ' complete' : ''}" ${open ? 'open' : ''}>
      <summary><span class="num">${String(m.index).padStart(2, '0')}</span><span class="mt">${esc(m.title)}</span><span class="mc">${done}/${m.lessons.length}</span></summary>
      <ul>${ls.map(l => `<li class="${state.done[l.id] ? 'done' : ''}"><a href="#/lesson/${l.id}" class="${l.id === currentId ? 'cur' : ''}"><span class="dot"></span><span>${esc(l.title)}</span>${l.tags.includes('core') ? '<span class="star" title="Must-know: used daily at work and asked in interviews">★</span>' : ''}</a></li>`).join('')}</ul>
    </details>`;
  }).join('');
  $('#nav').innerHTML = html || '<p class="empty" style="color:var(--side-muted);padding:8px">No lessons match.</p>';
}

$('#search').addEventListener('input', e => { query = e.target.value.trim(); renderNav(); });
$$('.seg button').forEach(b => b.onclick = () => { filter = b.dataset.filter; $$('.seg button').forEach(x => x.classList.toggle('on', x === b)); renderNav(); });
document.addEventListener('keydown', e => {
  if (e.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); openSide(true); $('#search').focus(); }
});
const openSide = on => { $('#side').classList.toggle('open', on); $('#scrim').classList.toggle('open', on); };
$('#menu').onclick = () => openSide(true);
$('#scrim').onclick = () => openSide(false);
$('#reset').onclick = e => {
  const b = e.currentTarget;
  if (!b.classList.contains('arm')) { b.classList.add('arm'); b.textContent = 'Click again to wipe'; setTimeout(() => { b.classList.remove('arm'); b.textContent = 'Reset progress'; }, 3000); return; }
  state = { done: {}, quiz: {}, ex: {}, theme: state.theme }; save(); b.classList.remove('arm'); b.textContent = 'Reset progress'; route();
};

/* ---------------- views ---------------- */
const view = () => $('#view');
const totals = () => {
  const total = COURSE.lessons.length;
  const done = COURSE.lessons.filter(l => state.done[l.id]).length;
  const minsLeft = COURSE.lessons.filter(l => !state.done[l.id]).reduce((s, l) => s + l.minutes, 0);
  const qs = Object.values(state.quiz);
  const acc = qs.length ? Math.round(100 * qs.filter(Boolean).length / qs.length) + '%' : '–';
  return { total, done, minsLeft, acc, ex: Object.values(state.ex).filter(Boolean).length };
};
const nextLesson = () => (state.last && COURSE.byId[state.last] && !state.done[state.last] ? COURSE.byId[state.last] : COURSE.lessons.find(l => !state.done[l.id])) || COURSE.lessons[0];
const pct = m => m.lessons.filter(l => state.done[l.id]).length / (m.lessons.length || 1);

/* Two rails (backend left, frontend right) rise from "Start" and meet at the full-stack summit. */
function tracksSVG() {
  const cur = nextLesson();
  const bez = (p, t) => { const u = 1 - t; return [0, 1].map(k => u * u * u * p[0][k] + 3 * u * u * t * p[1][k] + 3 * u * t * t * p[2][k] + t * t * t * p[3][k]); };
  const rails = {
    backend: [[240, 330], [40, 300], [50, 120], [240, 92]],
    frontend: [[240, 330], [440, 300], [430, 120], [240, 92]],
  };
  const pos = {};
  for (const tr of ['backend', 'frontend']) {
    const ms = COURSE.modules.filter(m => m.track === tr);
    ms.forEach((m, i) => { pos[m.index] = bez(rails[tr], 0.1 + 0.8 * i / Math.max(1, ms.length - 1)); });
  }
  COURSE.modules.filter(m => m.track === 'start').forEach((m, i) => { pos[m.index] = [240, 344 - i * 22]; });
  COURSE.modules.filter(m => m.track === 'fullstack').forEach((m, i) => { pos[m.index] = [240, 84 - i * 44]; });
  const col = { start: '#e8edf5', backend: 'var(--spring)', frontend: 'var(--ng)', fullstack: 'var(--gold)' };
  const stations = COURSE.modules.map(m => {
    const [x, y] = pos[m.index];
    const p = pct(m), isCur = cur && cur.module === m;
    const r = m.track === 'fullstack' || m.track === 'start' ? 13 : 9;
    const right = x >= 240;
    return `<a href="#/lesson/${(m.lessons.find(l => !state.done[l.id]) || m.lessons[0]).id}"><title>${String(m.index).padStart(2, '0')} · ${esc(m.title)} (${Math.round(p * 100)}%)</title>
      <circle cx="${x}" cy="${y}" r="${r}" fill="${p === 1 ? col[m.track] : '#1c2430'}" stroke="${col[m.track]}" stroke-width="${isCur ? 3.5 : 2}"/>
      ${p > 0 && p < 1 ? `<circle cx="${x}" cy="${y}" r="${r / 2}" fill="${col[m.track]}"/>` : ''}
      ${isCur ? `<circle cx="${x}" cy="${y}" r="${r + 6}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2"><animate attributeName="r" values="${r + 3};${r + 12};${r + 3}" dur="2.4s" repeatCount="indefinite"/><animate attributeName="stroke-opacity" values=".6;0;.6" dur="2.4s" repeatCount="indefinite"/></circle>` : ''}
      ${isCur ? `<text x="${right ? x + r + 8 : x - r - 8}" y="${y + 5}" text-anchor="${right ? 'start' : 'end'}">${esc(m.title)}</text>` : ''}</a>`;
  }).join('');
  const d = p => `M${p[0]} C${p[1]} ${p[2]} ${p[3]}`;
  return `<svg viewBox="0 0 480 380" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Course map: a backend rail and a frontend rail meeting at the full-stack capstone">
    <path d="${d(rails.backend)}" fill="none" stroke="var(--spring)" stroke-opacity=".55" stroke-width="3" stroke-linecap="round"/>
    <path d="${d(rails.frontend)}" fill="none" stroke="var(--ng)" stroke-opacity=".55" stroke-width="3" stroke-linecap="round"/>
    <path d="M240 92 V 10" stroke="var(--gold)" stroke-opacity=".55" stroke-width="3" stroke-dasharray="2 6" stroke-linecap="round"/>
    <text class="rail" x="22" y="210" fill="var(--spring)">BACKEND</text>
    <text class="rail" x="458" y="210" text-anchor="end" fill="var(--ng)">FRONTEND</text>
    ${stations}
  </svg>`;
}

function showHome() {
  currentId = null; renderNav();
  const t = totals(), nx = nextLesson();
  const groups = Object.keys(TRACKS).map(tr => {
    const ms = COURSE.modules.filter(m => m.track === tr);
    if (!ms.length) return '';
    return `<h3 class="grp ${tr}">${TRACKS[tr].name}</h3><div class="cards">${ms.map(m => {
      const p = Math.round(100 * pct(m));
      return `<a class="card ${m.track}${p === 100 ? ' full' : ''}" href="#/lesson/${(m.lessons.find(l => !state.done[l.id]) || m.lessons[0]).id}"><div><div class="k">${String(m.index).padStart(2, '0')} · ${m.lessons.length} lessons · ${m.lessons.reduce((s, l) => s + l.minutes, 0)} min</div><h3>${esc(m.title)}</h3></div><p>${esc(m.blurb)}</p><div class="bar"><i style="width:${p}%"></i></div></a>`;
    }).join('')}</div>`;
  }).join('');
  view().innerHTML = `
  <section class="hero">
    <div>
      <h1>Spring Boot + Angular, from your Java to a shipped full-stack app.</h1>
      <p>${COURSE.modules.length} modules, ${t.total} lessons, written for someone who knows some Java and has never touched JavaScript. TypeScript runs right here in the page; every Java example was run on a real JDK.</p>
      <div class="stats">
        <div class="stat"><b>${t.done}/${t.total}</b><span>lessons</span></div>
        <div class="stat"><b>${Math.round(t.minsLeft / 60)}h</b><span>to go</span></div>
        <div class="stat"><b>${t.ex}</b><span>exercises</span></div>
        <div class="stat"><b>${t.acc}</b><span>quiz score</span></div>
      </div>
      <div class="row"><a class="btn primary" href="#/lesson/${nx.id}">${t.done ? `Continue: ${esc(nx.title)}` : 'Start here'} →</a><a class="btn ghost" href="#/playground">TypeScript playground</a></div>
    </div>
    <div class="map">${tracksSVG()}</div>
  </section>
  <section class="wrap">
    <div class="band"><div><h3>Two rails, one destination</h3><p>The <b class="g">backend</b> rail takes your Java to Spring Boot. The <b class="r">frontend</b> rail teaches TypeScript from zero, then Angular. Do them in order or alternate a lesson from each. They meet in the capstone, where you build one app end to end. Lessons marked <b>★</b> are the must-knows for the job and for interviews.</p></div><a class="btn" href="#/lesson/${COURSE.lessons[0].id}">How this course works →</a></div>
    ${groups}
  </section>
  <section class="wrap" style="padding-top:0">
    <h2>How to use it</h2><p class="sub">Twenty focused minutes a day beats a weekend binge.</p>
    <div class="how">
      <div><b>Run the TypeScript</b><p>Every TypeScript block is editable. Change it, press Run (or ⌘/Ctrl+Enter) and see what the compiler says.</p></div>
      <div><b>Predict the Java</b><p>Read the Java, guess the output, then press Reveal. Copy as Main.java to run it yourself.</p></div>
      <div><b>Do the exercise first</b><p>TypeScript exercises check themselves. Java ones print PASS in your IDE. Open the solution last.</p></div>
      <div><b>Mark it complete</b><p>Progress is saved in this browser. The map above fills in as you go.</p></div>
    </div>
  </section>`;
  document.title = 'Springboard · Spring Boot + Angular';
}

function showLesson(id) {
  const l = COURSE.byId[id];
  if (!l) return showHome();
  currentId = id; state.last = id; save(); renderNav();
  const prev = COURSE.lessons[l.n - 1], next = COURSE.lessons[l.n + 1];
  const v = view();
  v.innerHTML = `<article class="lesson ${l.module.track}">
    <div class="crumb"><span class="tdot"></span>${String(l.module.index).padStart(2, '0')} · ${esc(l.module.title)} · lesson ${l.module.lessons.indexOf(l) + 1} of ${l.module.lessons.length}</div>
    <h1>${esc(l.title)}</h1>
    <div class="meta"><span class="pill">~${l.minutes} min</span>${l.tags.includes('core') ? '<span class="pill core">★ Must-know</span>' : ''}${state.done[id] ? '<span class="pill ok">Completed</span>' : ''}</div>
    <div id="body"></div>
    <div class="lesson-foot">
      <div>${prev ? `<a href="#/lesson/${prev.id}"><small>Previous</small>← ${esc(prev.title)}</a>` : ''}</div>
      <div class="mid"><button type="button" class="complete-btn${state.done[id] ? ' is' : ''}" id="complete">${state.done[id] ? '✓ Completed' : 'Mark complete'}</button></div>
      <div class="nx">${next ? `<a href="#/lesson/${next.id}"><small>Next</small>${esc(next.title)} →</a>` : '<a href="#/"><small>Finished</small>Back to the map →</a>'}</div>
    </div></article>`;
  try { $('#body', v).append(renderMarkdown(l.body, l.id)); }
  catch (e) { $('#body', v).innerHTML = `<p class="err">Could not render this lesson: ${esc(e.message)}</p>`; }
  $('#complete', v).onclick = () => {
    state.done[id] = !state.done[id]; save();
    if (state.done[id] && next) location.hash = `#/lesson/${next.id}`; else showLesson(id);
  };
  if (/```ts/.test(l.body)) tsEngine.start(); // warm the compiler while they read
  document.title = `${l.title} · Springboard`;
  window.scrollTo(0, 0);
  openSide(false);
}

function showPlayground() {
  currentId = null; renderNav();
  const starter = state.play ?? `// Scratchpad. Anything goes. ⌘/Ctrl+Enter runs it.
interface Task {
  id: number;
  title: string;
  done: boolean;
}

const tasks: Task[] = [
  { id: 1, title: 'Learn TypeScript', done: true },
  { id: 2, title: 'Build an Angular component', done: false },
];

const open = tasks.filter(t => !t.done).map(t => t.title);
console.log('Still to do:', open);
`;
  view().innerHTML = '<section class="play"><h1>TypeScript playground</h1><p class="sub" style="color:var(--muted)">A free scratchpad with the same strict compiler settings as an Angular project. Your code is kept in this browser. You can import from <code>rxjs</code>.</p><div id="pg"></div></section>';
  const r = buildTs({ kind: 'ts', code: starter, mode: 'play' });
  $('#pg').append(r);
  $('textarea', r).addEventListener('input', e => { state.play = e.target.value; save(); });
  $('.rst', r).onclick = () => { state.play = undefined; save(); showPlayground(); };
  tsEngine.start();
  document.title = 'Playground · Springboard';
  openSide(false);
}

function route() {
  const h = location.hash.slice(1);
  if (h.startsWith('/lesson/')) showLesson(decodeURIComponent(h.slice(8)));
  else if (h === '/playground') showPlayground();
  else showHome();
}

/* ---------------- boot ---------------- */
(async () => {
  if (location.protocol === 'file:') {
    view().innerHTML = '<div class="lesson"><h1>Open it through a web server</h1><p>Browsers block loading lesson files straight from disk. In a terminal, run:</p><pre class="static" style="padding:14px">cd springboard\npython3 -m http.server 8080</pre><p>Then open http://localhost:8080. Or use the GitHub Pages link.</p></div>';
    return;
  }
  try { await loadCourse(); }
  catch (e) { view().innerHTML = `<p class="loading">Could not load the course: ${esc(e.message)}</p>`; return; }
  renderNav();
  window.addEventListener('hashchange', route);
  route();
})();
}
