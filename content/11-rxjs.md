=== observables | Observables: streams of values over time | 16 | core
Angular uses **RxJS** throughout: `HttpClient` returns Observables, and so do router events and reactive form value changes. RxJS is often the hardest part of Angular for newcomers. Take it slowly; every block here runs.

## The idea

| | One value | Many values over time |
|---|---|---|
| **Pull** (you ask) | a function return | an iterator / Java Stream |
| **Push** (it tells you) | a **Promise** | an **Observable** |

An Observable is a **lazy, push-based stream** of zero or more values, followed by either **complete** or **error**.

```ts
import { Observable } from 'rxjs';

const numbers$ = new Observable<number>(subscriber => {
  console.log('  (producer started)');
  subscriber.next(1);
  subscriber.next(2);
  setTimeout(() => {
    subscriber.next(3);
    subscriber.complete();
  }, 200);
});

console.log('before subscribe: nothing has happened yet (lazy!)');
numbers$.subscribe({
  next: v => console.log('next', v),
  error: e => console.log('error', e),
  complete: () => console.log('complete'),
});
console.log('after subscribe');
```

The `$` suffix (`numbers$`) is just a naming convention meaning "this is an Observable".

## Lazy and unicast: each subscribe starts the work again

```ts
import { Observable } from 'rxjs';

let calls = 0;
const request$ = new Observable<string>(sub => {
  calls++;
  console.log(`HTTP request #${calls} sent`);
  sub.next('response');
  sub.complete();
});

request$.subscribe(r => console.log('A got', r));
request$.subscribe(r => console.log('B got', r));
```

That's exactly what happens with `HttpClient`: **no subscribe means no request**, and **two subscribes means two requests**.

## Creating observables

```ts
import { of, from, interval, timer, take } from 'rxjs';

of('a', 'b', 'c').subscribe(v => console.log('of:', v));               // fixed values, then complete
from([10, 20]).subscribe(v => console.log('from array:', v));           // from an array or Promise
interval(100).pipe(take(3)).subscribe(v => console.log('interval:', v)); // 0, 1, 2 every 100 ms
timer(350).subscribe(() => console.log('timer fired once after 350 ms'));
```

| Promise | Observable |
|---|---|
| **Eager**: starts when created | **Lazy**: starts on subscribe |
| Exactly one value | Zero, one or many values |
| Not cancellable | `unsubscribe()` cancels (aborts an HTTP call!) |
| `.then` | `.pipe(operators…).subscribe(…)` |

> [!JAVA] An Observable is like a Java `Stream` turned inside out: values are **pushed** to you over time instead of pulled, and the pipeline only starts when someone subscribes (like a terminal operation). Operators like `map` and `filter` look the same. If you've seen Project Reactor's `Flux`/`Mono` in Spring WebFlux, it's the same family. RxJava was the original.

```quiz
`const tasks$ = this.http.get('/api/tasks');` with no subscribe. Is a request sent?
- Yes, immediately
* No: Observables are lazy, so nothing happens until something subscribes
? HttpClient returns a cold observable. The request fires per subscription.

You subscribe twice to the same `http.get(...)` observable. How many HTTP requests?
- 1
* 2
? Each subscription runs the producer again. Share the result (shareReplay, or a signal) if you need it twice.
```

=== rx-operators | Operators: map, filter, tap and friends | 16 | core
Operators are functions you put in `.pipe(...)`. Each one takes an Observable and returns a new one:

```ts
import { from, map, filter, tap, reduce, scan, take } from 'rxjs';

interface Task { title: string; points: number; done: boolean }
const tasks: Task[] = [
  { title: 'API', points: 5, done: true },
  { title: 'UI', points: 3, done: false },
  { title: 'DB', points: 8, done: false },
];

from(tasks).pipe(
  tap(t => console.log('  saw', t.title)),       // side effect: debug logging, doesn't change values
  filter(t => !t.done),
  map(t => t.title.toUpperCase()),
).subscribe(v => console.log('open:', v));

from([5, 3, 8]).pipe(scan((total, p) => total + p, 0)).subscribe(t => console.log('running total', t));
from([5, 3, 8]).pipe(reduce((total, p) => total + p, 0)).subscribe(t => console.log('final total', t));
```

`scan` emits every intermediate result, which makes it great for accumulating state. `reduce` emits only the final one.

## Time-based operators: why RxJS exists

These make typical UI problems short. Here's a simulated search box. The user types fast, and we only want to search when they **pause**:

```ts
import { Subject, debounceTime, distinctUntilChanged, filter, map } from 'rxjs';

const keystrokes$ = new Subject<string>();       // stands in for an input's value changes

keystrokes$.pipe(
  map(s => s.trim()),
  filter(s => s.length >= 2),           // don't search for 1 letter
  debounceTime(300),                    // wait for 300 ms of silence
  distinctUntilChanged(),               // skip if same as the last search
).subscribe(q => console.log(`🔎 search API for "${q}"`));

// simulate typing: "a", "an", "ang" quickly, a pause, then "angu", "angular", a pause
const typed: [number, string][] = [[0, 'a'], [50, 'an'], [100, 'ang'], [600, 'angu'], [650, 'angular'], [1200, 'angular ']];
for (const [at, text] of typed) setTimeout(() => { console.log(`typed "${text}"`); keystrokes$.next(text); }, at);
setTimeout(() => keystrokes$.complete(), 1700);
```

Six keystrokes, two API calls. The trailing space trimmed down to the same query, so `distinctUntilChanged` skipped it.

## The operators you'll actually use

| Operator | Does | Java stream analogue |
|---|---|---|
| `map` | transform each value | `map` |
| `filter` | keep some values | `filter` |
| `tap` | side effect (logging, setting a flag) | `peek` |
| `take(n)` / `first()` | take n then complete | `limit` / `findFirst` |
| `scan` | running accumulation | — |
| `debounceTime` | wait for silence | — |
| `distinctUntilChanged` | skip consecutive duplicates | — |
| `startWith` | emit an initial value first | — |
| `catchError` | handle errors (lesson 4) | — |
| `switchMap` & co. | chain async calls (next lesson) | `flatMap` |
| `combineLatest`, `forkJoin` | combine streams (next lesson) | — |

```ts exercise
import { from, Observable, filter, map, take, toArray } from 'rxjs';

// Given a stream of numbers, emit the SQUARES of the first 3 EVEN numbers, as one array.
function firstEvenSquares(nums$: Observable<number>): Observable<number[]> {
  return nums$.pipe(toArray());
}
```
```test
let result: number[] = [];
firstEvenSquares(from([1, 2, 3, 4, 5, 6, 7, 8])).subscribe(v => (result = v));
assertEqual(result, [4, 16, 36]);
```
```ts solution
import { from, Observable, filter, map, take, toArray } from 'rxjs';

function firstEvenSquares(nums$: Observable<number>): Observable<number[]> {
  return nums$.pipe(
    filter(n => n % 2 === 0),
    take(3),
    map(n => n * n),
    toArray(),
  );
}
```

```quiz
The user types "angular" quickly, one letter every 50 ms. With `debounceTime(300)`, how many values come out?
- 7
* 1 ("angular"), 300 ms after the last keystroke
- 0
? debounceTime waits for a quiet period and then emits only the latest value.

Which operator should you use to log values without changing them?
- map
* tap
- filter
? tap is for side effects. It passes each value through unchanged.
```

=== flattening | switchMap and friends: async inside async | 16 | core
The most important RxJS topic for Angular work, and the most asked about in interviews.

**The problem:** each value from one stream (a route param, a search term, a click) needs to trigger an **async** call (HTTP). `map` would give you an Observable *of Observables*. You need to **flatten** it, and the four flattening operators differ in what they do when a new value arrives **while the previous call is still running**.

Three "searches" fire at 0, 100 and 200 ms. The fake API is slowest for the first one (540 ms) and fastest for the last (180 ms), just like real servers, where response times vary. Predict what each operator delivers:

```ts
import { of, from, delay, concatMap, mergeMap, switchMap, exhaustMap, Observable } from 'rxjs';

// fake HTTP: 'a' takes 540 ms, 'ab' 360 ms, 'abc' 180 ms
const api = (q: string): Observable<string> => of(q).pipe(delay((4 - q.length) * 180));

function demo(name: string, flatten: typeof switchMap) {
  const got: string[] = [];
  from(['a', 'ab', 'abc']).pipe(
    concatMap((q, i) => of(q).pipe(delay(i === 0 ? 0 : 100))),  // emit at 0, 100, 200 ms
    flatten(q => api(q)),
  ).subscribe({
    next: r => got.push(r),
    complete: () => console.log(`${name.padEnd(10)} → [${got.join(', ')}]`),
  });
}

demo('switchMap', switchMap);     // cancel the previous call, keep only the latest
demo('mergeMap', mergeMap);       // run all in parallel, results in completion order
demo('concatMap', concatMap);     // queue: one at a time, in order
demo('exhaustMap', exhaustMap);   // ignore new values while busy
```

Notice that `mergeMap` delivered the results **out of order**: the stale 'a' result arrived last. In a search box, that's the classic bug of old results overwriting new ones.

| Operator | When a new value arrives during a running call | Use it for |
|---|---|---|
| **`switchMap`** | **cancel** the old call, start the new one | **Search boxes, route params**: only the latest matters |
| `mergeMap` | run both in parallel | Independent work, e.g. upload several files |
| `concatMap` | wait, then run in order | Writes that must not reorder (save, then save again) |
| `exhaustMap` | ignore the new one | **Submit buttons**: prevent double submit, login |

## The real Angular pattern

```ts static
// Load the task whenever the :id route param changes; cancel stale requests
task$ = this.route.paramMap.pipe(
  map(params => Number(params.get('id'))),
  switchMap(id => this.taskService.get(id)),
);

// Search as you type
results$ = this.searchControl.valueChanges.pipe(
  debounceTime(300),
  distinctUntilChanged(),
  switchMap(q => this.api.search(q)),
);

// Save button: ignore clicks while a save is in flight
this.saveClicks$.pipe(exhaustMap(() => this.api.save(this.form.value))).subscribe();
```

## Combining streams

```ts
import { forkJoin, combineLatest, of, timer, map, take, delay } from 'rxjs';

// forkJoin: wait for ALL to complete, emit the last values once (like Promise.all)
forkJoin({
  user: of({ name: 'Asha' }).pipe(delay(200)),
  tasks: of([1, 2, 3]).pipe(delay(100)),
}).subscribe(({ user, tasks }) => console.log('forkJoin:', user.name, 'has', tasks.length, 'tasks'));

// combineLatest: emit whenever ANY input emits (once all have emitted at least once)
const filter$ = timer(0, 150).pipe(take(3), map(i => ['all', 'open', 'done'][i]));
const page$ = timer(70, 200).pipe(take(2), map(i => i + 1));
combineLatest([filter$, page$]).subscribe(([f, p]) => console.log(`combineLatest: filter=${f} page=${p}`));
```

> [!WORK] *"What's the difference between switchMap, mergeMap, concatMap and exhaustMap?"* is close to a guaranteed Angular interview question. Answer with the use cases: **switch** for search (cancel stale), **merge** for parallel independent work, **concat** for ordered writes, **exhaust** for ignoring double-clicks.

```quiz
Search-as-you-type: the user types fast and older requests may return after newer ones. Which operator?
* switchMap
- mergeMap
- concatMap
? switchMap unsubscribes from the previous inner observable, which cancels the stale HTTP call, so old results never overwrite new ones.

A "Pay now" button must never send two payments if double-clicked. Which operator?
- switchMap
- mergeMap
* exhaustMap
? exhaustMap ignores new clicks while the first payment request is still in flight.

You need the user, their tasks and their settings: three independent HTTP calls, and render when all are done.
* forkJoin
- combineLatest
- concatMap
? forkJoin waits for every observable to complete and emits their final values together, like Promise.all.
```

=== subjects | Subjects and BehaviorSubject | 12
A **Subject** is both an Observable (you can subscribe to it) **and** an observer (you can push values with `.next()`). It's **multicast**: every subscriber gets the same values.

```ts
import { Subject, BehaviorSubject, ReplaySubject } from 'rxjs';

const events$ = new Subject<string>();
events$.subscribe(e => console.log('A:', e));
events$.next('first');                         // only A is listening
events$.subscribe(e => console.log('B:', e));  // B joins late: misses 'first'
events$.next('second');

// BehaviorSubject: holds a CURRENT value; new subscribers get it immediately
const user$ = new BehaviorSubject<string | null>(null);
user$.subscribe(u => console.log('header shows user:', u));
user$.next('asha');
console.log('current value (sync read):', user$.value);
user$.subscribe(u => console.log('late subscriber immediately gets:', u));

// ReplaySubject: replays the last N values to new subscribers
const log$ = new ReplaySubject<string>(2);
['boot', 'login', 'load'].forEach(m => log$.next(m));
log$.subscribe(m => console.log('replayed:', m));
```

| Type | New subscriber receives | Typical use |
|---|---|---|
| `Subject` | only future values | event bus, "trigger" streams |
| `BehaviorSubject` | the current value, then future ones | **state** (current user, selected item), pre-signals |
| `ReplaySubject(n)` | the last n values, then future ones | caching |

## The classic "state service" pattern (pre-signals)

You'll find this in many existing Angular codebases:

```ts
import { BehaviorSubject, map } from 'rxjs';

interface Task { id: number; title: string; done: boolean }

class TaskStore {
  private nextId = 1;
  private readonly tasksSubject = new BehaviorSubject<Task[]>([]);
  readonly tasks$ = this.tasksSubject.asObservable();            // read-only view for components
  readonly openCount$ = this.tasks$.pipe(map(ts => ts.filter(t => !t.done).length));

  add(title: string): number {
    const id = this.nextId++;
    this.tasksSubject.next([...this.tasksSubject.value, { id, title, done: false }]);  // new array, no mutation
    return id;
  }
  toggle(id: number) {
    this.tasksSubject.next(this.tasksSubject.value.map(t => (t.id === id ? { ...t, done: !t.done } : t)));
  }
}

const store = new TaskStore();
store.openCount$.subscribe(n => console.log('open tasks:', n));
const docs = store.add('Write docs');
store.add('Fix bug');
store.toggle(docs);
```

Newer Angular code uses **signals** for this kind of state (module 12). It's simpler, synchronous and needs no subscriptions. Expect to see both in real projects.

```quiz
A header component subscribes to `currentUser$` after login already happened. Which subject type makes it still show the user?
- Subject
* BehaviorSubject
? BehaviorSubject replays its current value to every new subscriber.

Why expose `tasks$ = subject.asObservable()` instead of the subject itself?
* So components can read the stream but can't call next() and change state from outside
- asObservable is faster
? Encapsulation: only the store decides how state changes.
```

=== rx-errors-unsubscribe | Errors and unsubscribing | 12 | core
## An error ends the stream

When an Observable errors, it's **finished**: no more values. Handle errors with `catchError`, which swaps in a fallback observable:

```ts
import { of, throwError, catchError, map, retry, timer, Observable } from 'rxjs';

let attempt = 0;
const flakyApi = new Observable<string[]>(sub => {
  attempt++;
  console.log(`  attempt ${attempt}`);
  if (attempt < 3) sub.error(new Error('503 Service Unavailable'));
  else { sub.next(['task A', 'task B']); sub.complete(); }
});

flakyApi.pipe(
  retry({ count: 3, delay: 100 }),          // re-subscribe up to 3 times, 100 ms apart
  map(tasks => tasks.length),
  catchError(err => {
    console.log('giving up:', err.message);
    return of(0);                            // fall back to a safe value
  }),
).subscribe(n => console.log('task count:', n));

throwError(() => new Error('404')).pipe(
  catchError(() => of('fallback value')),
).subscribe(v => console.log(v));
```

## Unsubscribe, or leak

An Observable that never completes (`interval`, a Subject, `valueChanges`, router events) keeps your callback alive **forever**, even after the component is destroyed. That's a memory leak, and often a bug ("why does this run twice?").

```ts
import { interval, Subject, takeUntil } from 'rxjs';

const destroy$ = new Subject<void>();

interval(100).pipe(takeUntil(destroy$)).subscribe({
  next: i => console.log('polling…', i),
  complete: () => console.log('stopped polling (component destroyed)'),
});

setTimeout(() => { destroy$.next(); destroy$.complete(); }, 350);   // like ngOnDestroy
```

In Angular, you rarely write that by hand anymore:

| Approach | How | Notes |
|---|---|---|
| **`async` pipe** in the template | `@for (t of tasks$ \| async; ...)` | Subscribes and unsubscribes automatically. Classic best practice |
| **`toSignal(obs$)`** | Convert to a signal | Unsubscribes when the component is destroyed. Modern style |
| **`takeUntilDestroyed()`** | `obs$.pipe(takeUntilDestroyed()).subscribe(...)` | Angular 16+, replaces the manual `destroy$` pattern |
| `HttpClient` calls | Complete after one response | Usually safe without unsubscribing, but still cancellable |

> [!GOTCHA] Nested `subscribe` calls (subscribing inside another subscribe callback) are an anti-pattern. They leak, race, and can't be cancelled. Use a flattening operator like `switchMap` instead. Reviewers flag nested subscribes immediately.

```quiz
An HTTP observable errors and you didn't add catchError. What happens to the stream?
* It terminates with the error: no more values, and the subscriber's error callback runs
- It keeps going and skips the bad value
? An error is a terminal event in RxJS. Recover with catchError (and optionally retry).

Easiest way to subscribe to an observable in a template without leaking?
* The async pipe (or convert it with toSignal)
- subscribe in the constructor and never unsubscribe
? The async pipe unsubscribes when the component is destroyed, and toSignal does the same.
```
