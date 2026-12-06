# Springboard 🚀

**Spring Boot + Angular, from a little Java to a shipped full-stack app.**

Springboard is a self-paced course for someone who knows some Java, has never written JavaScript or TypeScript, and works on a Spring Boot + Angular codebase.

18 modules · 89 lessons · 106 runnable TypeScript examples and exercises · 51 Java examples verified on a real JDK · quizzes everywhere · a capstone app.

## How it works

| Block | What happens |
|---|---|
| TypeScript | Editable and runnable **in the browser**, with the real TypeScript compiler in strict mode (the same settings as an Angular project). RxJS can be imported. |
| Java | Read it, predict the output, then **Reveal** the real output, which was recorded by running the block on a JDK. *Copy as Main.java* gives a complete runnable file. |
| Exercises | TypeScript exercises have a **Check** button. Java exercises copy as a `Main.java` that prints `PASS` when solved. |
| Spring / Angular code | Shown as files, labelled with their type. You build and run them for real in the capstone. |

Progress, quiz scores and exercise state are saved in the browser (localStorage).

## Run it locally

No build step. Any static file server works:

```bash
cd springboard
python3 -m http.server 8080      # or: npx serve .
# open http://localhost:8080
```

Opening `index.html` straight from disk won't work, because browsers block `fetch()` on `file://`.

## Deploy to GitHub Pages

1. Push this folder to a GitHub repo (branch `main`).
2. In the repo, go to **Settings → Pages → Source: GitHub Actions**.
3. Every push to `main` runs `.github/workflows/pages.yml`, which runs every lesson check and then publishes the site.

The site is fully static: `index.html`, `assets/` and `content/`. The TypeScript compiler (about 1.6 MB compressed) loads from jsDelivr the first time a block runs, and is cached afterwards.

## Project layout

```text
springboard/
├── index.html                 app shell
├── assets/
│   ├── app.js                 the course app (no framework)
│   ├── style.css
│   ├── ts-worker.js           runs TypeScript in a Web Worker (stoppable infinite loops)
│   ├── ts-runtime.js          type-check + transpile + run; shared with the checker
│   ├── java-shared.js         how a Java block becomes Main.java; shared with the checker
│   └── vendor/                marked, highlight.js, rxjs, ts-libs.js (generated)
├── content/
│   ├── course.json            module list (title, blurb, track)
│   ├── NN-*.md                lessons
│   └── java-outputs.json      generated: real output of every Java block
└── tools/
    ├── check.mjs              runs every block; regenerates java-outputs.json
    └── build-libs.mjs         regenerates assets/vendor/ts-libs.js
```

## Editing lessons

Each module file contains lessons that start with `=== id | Title | minutes | core` (`core` marks a ★ must-know lesson). Fences:

| Fence | Behaviour |
|---|---|
| ` ```ts ` | Runnable; must type-check and exit cleanly |
| ` ```ts typeerror ` | Must **fail** type-checking (demonstrates the compiler) |
| ` ```ts throws ` | Must throw at runtime |
| ` ```ts nocheck ` | Runnable, only type-checked by the checker (uses the network) |
| ` ```ts exercise ` + ` ```test ` | Exercise with a Check button (`assert`, `assertEqual`, `assertThrows`) |
| ` ```ts solution ` | Hidden solution; must pass the exercise's test |
| ` ```java ` | Statements (wrapped in `main`) or a full `public class Main`; output recorded |
| ` ```java throws ` | Must exit with an exception; the exception is shown |
| ` ```java exercise ` + ` ```test ` | Class members + checks using `check(cond, "msg")` |
| ` ```java solution ` | Must pass the exercise's checks |
| ` ```<lang> static ` | Display only (also any non-ts/java fence: `html`, `yaml`, `bash`…) |
| ` ```quiz ` | `Question`, then `- wrong` / `* right` options, then `? explanation` |

Callouts: `> [!JAVA]` (coming from Java), `> [!WORK]` (at work & in interviews), `> [!GOTCHA]`, `> [!TIP]`, `> [!NOTE]`.

After editing, run the checker (Node 20+ and a JDK 21+ on PATH), then commit the regenerated `content/java-outputs.json`:

```bash
npm install
npm run check            # everything
node tools/check.mjs 09  # only modules whose file starts with 09
```
