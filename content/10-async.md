=== event-loop | One thread and the event loop | 14 | core
Here's a fact that surprises every Java developer: **your Angular app runs on a single thread.** There's no `Thread`, no `ExecutorService`, no `synchronized`. So how does it fetch data without freezing the page?

## Waiting without blocking

When JavaScript starts something slow (an HTTP call, a timer), it **doesn't wait**. It registers a callback and carries on. When the result is ready, the callback is queued, and the **event loop** runs it once the current code has finished.

Predict the output order, then run it:

```ts
console.log('1. start');

setTimeout(() => console.log('4. timer callback (0 ms!)'), 0);

Promise.resolve().then(() => console.log('3. promise callback (microtask)'));

console.log('2. end of the script');
```

<div class="diagram"><svg viewBox="0 0 700 200" font-family="Inter, sans-serif" font-size="13" fill="currentColor">
<rect x="10" y="20" width="200" height="160" rx="12" fill="none" stroke="currentColor" stroke-opacity=".5" stroke-width="2"/>
<text x="24" y="44" font-weight="700">Call stack</text>
<text x="24" y="70">runs your code,</text>
<text x="24" y="88">one function at a time</text>
<rect x="260" y="20" width="200" height="70" rx="12" fill="none" stroke="#E4194B" stroke-width="2"/>
<text x="274" y="44" font-weight="700" fill="#E4194B">Microtask queue</text>
<text x="274" y="68">promise callbacks</text>
<rect x="260" y="110" width="200" height="70" rx="12" fill="none" stroke="#6DB33F" stroke-width="2"/>
<text x="274" y="134" font-weight="700" fill="#6DB33F">Task queue</text>
<text x="274" y="158">timers, HTTP, clicks</text>
<rect x="510" y="20" width="180" height="160" rx="12" fill="none" stroke="currentColor" stroke-opacity=".5" stroke-width="2" stroke-dasharray="4 4"/>
<text x="524" y="44" font-weight="700">Browser APIs</text>
<text x="524" y="70">timers counting,</text>
<text x="524" y="88">network in flight</text>
<text x="524" y="106">(other threads, not yours)</text>
<path d="M210 100 H 250" stroke="currentColor" stroke-width="1.5"/>
<text x="24" y="150" font-size="12" opacity=".8">When the stack is empty:</text>
<text x="24" y="166" font-size="12" opacity=".8">all microtasks, then 1 task</text>
</svg></div>

1. The whole script runs to the end first (1, 2). Nothing interrupts it.
2. Then **all microtasks** run (promise callbacks: 3).
3. Then **one task** from the task queue (timers, network responses, clicks: 4), then microtasks again, and so on.

## The flip side: don't block the thread

Because there's only one thread, a long loop freezes **everything**: clicks, rendering, timers:

```ts
const t0 = Date.now();
setTimeout(() => console.log(`timer wanted 10 ms, fired after ${Date.now() - t0 >= 300 ? '300+' : Date.now() - t0} ms`), 10);

let x = 0;
while (Date.now() - t0 < 300) x++;   // 300 ms of busy work: the timer can't fire until this ends
console.log('busy loop done');
```

> [!JAVA] Java handles concurrency with **threads**: a blocking call parks its thread while others continue. JavaScript handles it with **one thread + non-blocking I/O + callbacks**. The Spring MVC server you write uses a thread per request; the Angular client uses an event loop. Interviewers love asking you to contrast them.

> [!GOTCHA] No threads means no data races, so you don't need `synchronized` or locks. But it also means heavy computation in a component makes the UI janky. Move it to the server, or to a Web Worker (which is how this course runs your code).

```quiz
`setTimeout(f, 0)`: when does f run?
- Immediately
* After the current script finishes and any pending microtasks (promise callbacks) have run
- Exactly 0 ms later, interrupting the current code
? Timers only queue the callback. The event loop runs it when the stack is empty, after the microtasks.

Can two pieces of your JavaScript code run at the same time on the main thread?
- Yes, like Java threads
* No: one runs to completion, then the event loop picks the next callback
? Single-threaded run-to-completion is why JS needs no locks.
```

=== promises | Promises | 14 | core
A **Promise** is an object representing a value that isn't available **yet**. It's similar to Java's `CompletableFuture`.

| State | Meaning |
|---|---|
| pending | still waiting |
| fulfilled | finished with a value |
| rejected | failed with an error |

```ts
// A fake API call: resolves with tasks after 300 ms
interface Task { id: number; title: string }
function fetchTasks(): Promise<Task[]> {
  return new Promise(resolve => {
    setTimeout(() => resolve([{ id: 1, title: 'Write docs' }, { id: 2, title: 'Fix bug' }]), 300);
  });
}

console.log('requesting…');
fetchTasks()
  .then(tasks => tasks.map(t => t.title))      // transform the value (like thenApply)
  .then(titles => console.log('got', titles))  // use it
  .catch(err => console.error('failed', err))  // any error above lands here (like exceptionally)
  .finally(() => console.log('done, hide the spinner'));
console.log('…and the code keeps running while we wait');
```

## Errors: rejecting

```ts
function fetchTask(id: number): Promise<string> {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (id > 0) resolve(`Task ${id}`);
      else reject(new Error(`invalid id ${id}`));
    }, 100);
  });
}

fetchTask(-1)
  .then(t => console.log('never printed', t))
  .catch((e: Error) => console.log('caught:', e.message));
```

## Running in parallel

```ts
const delay = <T>(ms: number, value: T) => new Promise<T>(r => setTimeout(() => r(value), ms));
const t0 = Date.now();

Promise.all([delay(300, 'user'), delay(200, 'tasks'), delay(100, 'settings')])
  .then(([user, tasks, settings]) => {
    console.log(user, tasks, settings);
    console.log('took about', Math.round((Date.now() - t0) / 100) * 100, 'ms, not 600');
  });

Promise.race([delay(500, 'slow server'), delay(150, 'timeout!')]).then(winner => console.log('race winner:', winner));
```

| Combinator | Resolves when | Rejects when |
|---|---|---|
| `Promise.all` | all fulfil (array of values) | the **first** one rejects |
| `Promise.allSettled` | all finish, either way | never |
| `Promise.race` | the first settles | the first settles with an error |
| `Promise.any` | the first fulfils | all reject |

> [!JAVA] `Promise.all` ≈ `CompletableFuture.allOf`, `.then` ≈ `thenApply`/`thenCompose`, `.catch` ≈ `exceptionally`. A Promise is **eager**: the work starts as soon as it's created, and it delivers **one** value. Hold on to both facts for RxJS.

```quiz
`Promise.all([a, b, c])` where b rejects. What happens?
* The combined promise rejects with b's error (it doesn't wait for c)
- It resolves with [a, undefined, c]
- It waits for c and then resolves
? all fails fast on the first rejection. Use allSettled if you need every outcome.

How many values does one Promise deliver?
* Exactly one (or one error)
- As many as it wants
? A promise settles once. Streams of values over time are what Observables are for.
```

=== async-await | async / await | 14 | core
`async`/`await` lets you write promise code that **reads like normal sequential code**, while still not blocking the thread:

```ts
interface User { id: number; name: string }
interface Task { id: number; title: string; ownerId: number }

const delay = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
async function getUser(id: number): Promise<User> { await delay(100); return { id, name: 'Asha' }; }
async function getTasks(ownerId: number): Promise<Task[]> {
  await delay(100);
  return [{ id: 1, title: 'Write docs', ownerId }, { id: 2, title: 'Review PR', ownerId }];
}

async function dashboard(userId: number): Promise<string> {
  const user = await getUser(userId);          // pause THIS function until the promise settles...
  const tasks = await getTasks(user.id);       // ...the thread is free to do other work meanwhile
  return `${user.name} has ${tasks.length} tasks: ${tasks.map(t => t.title).join(', ')}`;
}

dashboard(7).then(console.log);
console.log('this prints first: dashboard() returned a promise immediately');
```

Rules:

- `await` only works inside an `async` function (or at the top level of a module, like these blocks).
- An `async` function **always returns a Promise**. `return 5` becomes `Promise<number>`.
- `try/catch` works with `await`, just like synchronous Java code.

## Errors with try/catch

```ts
async function loadTask(id: number): Promise<string> {
  await new Promise(r => setTimeout(r, 50));
  if (id === 404) throw new Error('Task 404 not found');
  return `Task ${id}`;
}

async function main() {
  try {
    console.log(await loadTask(1));
    console.log(await loadTask(404));
    console.log('not reached');
  } catch (e) {
    console.log('handled:', e instanceof Error ? e.message : e);
  } finally {
    console.log('cleanup');
  }
}
await main();
```

## The classic mistake: accidental sequencing

```ts
const delay = <T>(ms: number, v: T) => new Promise<T>(r => setTimeout(() => r(v), ms));

let t0 = Date.now();
const a = await delay(200, 'a');           // waits 200
const b = await delay(200, 'b');           // THEN waits another 200
console.log('sequential:', a, b, Date.now() - t0 >= 390 ? '~400 ms' : 'fast');

t0 = Date.now();
const [c, d] = await Promise.all([delay(200, 'c'), delay(200, 'd')]);   // both start together
console.log('parallel:  ', c, d, Date.now() - t0 < 390 ? '~200 ms' : 'slow');
```

If the calls don't depend on each other, start them together with `Promise.all`.

> [!GOTCHA] Forgetting `await` is a common bug. `const tasks = getTasks()` gives you a **Promise**, not the tasks. TypeScript usually catches it (`Property 'length' does not exist on type 'Promise<Task[]>'`), which is one more reason to use strict types.

```ts exercise
// Retry an async operation up to `attempts` times. Wait `delayMs` between tries.
// Return the first successful result; if all attempts fail, throw the LAST error.
async function retry<T>(op: () => Promise<T>, attempts: number, delayMs: number): Promise<T> {
  return op();
}
```
```test
let calls = 0;
const flaky = async () => { calls++; if (calls < 3) throw new Error(`fail ${calls}`); return 'ok'; };
assertEqual(await retry(flaky, 5, 10), 'ok');
assertEqual(calls, 3);

let n = 0;
const broken = async (): Promise<string> => { n++; throw new Error(`boom ${n}`); };
let message = '';
try { await retry(broken, 2, 10); } catch (e) { message = (e as Error).message; }
assertEqual(message, 'boom 2');
assertEqual(n, 2);
```
```ts solution
async function retry<T>(op: () => Promise<T>, attempts: number, delayMs: number): Promise<T> {
  let lastError: unknown;
  for (let i = 1; i <= attempts; i++) {
    try {
      return await op();          // `return await` so the catch below sees the rejection
    } catch (e) {
      lastError = e;
      if (i < attempts) await new Promise(r => setTimeout(r, delayMs));
    }
  }
  throw lastError;
}
```

```quiz
What does an `async function f(): Promise<number> { return 5; }` call return?
- 5
* A Promise that resolves to 5
? async functions always wrap their result in a Promise.

Two independent API calls written as `const a = await x(); const b = await y();`. How do you make them faster?
* `const [a, b] = await Promise.all([x(), y()]);`
- Add more awaits
- Use a for loop
? Promise.all starts both at once, so the total time is the slower call, not the sum.
```

=== fetch-json | Calling an HTTP API with fetch | 10
Angular apps use `HttpClient` (module 13), but it helps to see the browser's built-in `fetch` first. It's what the HTTP layer boils down to.

```ts nocheck
interface Todo { userId: number; id: number; title: string; completed: boolean }

const res = await fetch('https://jsonplaceholder.typicode.com/todos/1');
console.log(res.status, res.ok);
const todo: Todo = await res.json();
console.log(todo.title, todo.completed);
```

That block calls a free public test API over the internet. Press Run to try it.

## Status codes don't throw

```ts nocheck
const res = await fetch('https://jsonplaceholder.typicode.com/todos/999999');
console.log('status', res.status, 'ok?', res.ok);   // 404, but no exception!
if (!res.ok) console.log('you must check res.ok yourself');
```

> [!GOTCHA] `fetch` only rejects on **network failure**. A 404 or 500 response resolves normally with `ok: false`. Angular's `HttpClient` is different: it treats non-2xx responses as errors, which is usually what you want.

## Sending JSON

```ts nocheck
const res = await fetch('https://jsonplaceholder.typicode.com/todos', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ title: 'Learn fetch', completed: false, userId: 1 }),
});
console.log(res.status, await res.json());
```

This is exactly the request your Spring `@PostMapping` with `@RequestBody CreateTaskRequest` receives.

```quiz
`fetch` gets a 500 response from the server. What happens?
- The promise rejects
* The promise resolves; res.ok is false and res.status is 500
? fetch only rejects for network errors. Check res.ok yourself. HttpClient errors on non-2xx for you.
```
