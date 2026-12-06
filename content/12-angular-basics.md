=== angular-intro | What Angular is, and your first project | 14 | core
**Angular** is a complete framework for building single-page applications (SPAs), maintained by Google. "Complete" is the key word. Where React is a UI library you assemble a stack around, Angular ships with routing, HTTP, forms, dependency injection, testing and a CLI.

> [!JAVA] Angular is the **Spring of the frontend**: opinionated, DI-based, everything in the box, built for big teams and long-lived enterprise apps. That's exactly why companies with Spring backends so often choose it.

## Create and run a project

```bash
ng new taskflow-ui        # answers: CSS (or SCSS), no SSR for now
cd taskflow-ui
ng serve                  # http://localhost:4200, rebuilds and reloads on every save
```

## What you get (modern Angular, v17+)

```text
taskflow-ui/
├── package.json             ← dependencies and npm scripts (the pom.xml)
├── angular.json             ← build configuration
├── tsconfig.json            ← TypeScript settings ("strict": true)
└── src/
    ├── index.html           ← the single HTML page; contains <app-root></app-root>
    ├── main.ts              ← entry point: bootstrapApplication(App, appConfig)
    ├── styles.css           ← global styles
    └── app/
        ├── app.ts           ← the root component (app.component.ts in older versions)
        ├── app.html         ← its template
        ├── app.css          ← its styles (scoped to this component)
        ├── app.config.ts    ← app-wide providers: router, HttpClient… (like a @Configuration class)
        └── app.routes.ts    ← URL → component table
```

```ts static
// main.ts: the equivalent of your @SpringBootApplication main()
import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

bootstrapApplication(App, appConfig).catch(err => console.error(err));
```

```ts static
// app.config.ts
import { ApplicationConfig, provideZonelessChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),   // newer projects; older ones use zone.js (module 14)
    provideRouter(routes),
    provideHttpClient(),
  ],
};
```

## The CLI commands you'll use

```bash
ng generate component tasks/task-list     # or: ng g c tasks/task-list
ng generate service tasks/task            # ng g s
ng generate guard auth/auth               # ng g g
ng generate pipe shared/relative-time     # ng g p
ng build                                  # production build → dist/taskflow-ui/browser/
ng test                                   # unit tests
ng update                                 # upgrade Angular with automatic migrations
```

> [!NOTE] **Naming differs by version.** Angular 20+ generates `task-list.ts` with class `TaskList`. Older versions generate `task-list.component.ts` with class `TaskListComponent`. This course uses the longer `.component.ts` style because it's what most existing codebases (probably yours) use. Both work the same way.

> [!WORK] Angular releases a major version every ~6 months with clear deprecation paths. In interviews, know the big modern shifts: **standalone components** (no NgModules needed, default since v19), **signals** (v16+), the **new control flow** `@if`/`@for` (v17+), and **zoneless** change detection (v20+). Your workplace may be a few versions behind, so the last lesson of module 14 covers reading older code.

```quiz
Which file is Angular's equivalent of a Spring `@Configuration` class that registers app-wide providers?
- main.ts
* app.config.ts
- angular.json
? app.config.ts lists providers like the router and HttpClient, which are then available for injection everywhere.

What does `ng serve` do?
* Builds the app in memory and serves it on localhost:4200 with live reload
- Deploys to production
- Starts the Spring backend
? It's the frontend dev server, the counterpart of `./mvnw spring-boot:run`.
```

=== components | Components | 16 | core
An Angular app is a **tree of components**. A component is a TypeScript **class** (state + behaviour) plus an HTML **template** (what it looks like) plus optional **styles**.

```ts static
// task-list.component.ts
import { Component, signal } from '@angular/core';
import { TaskItemComponent } from './task-item.component';

@Component({
  selector: 'app-task-list',                 // used as <app-task-list /> in other templates
  imports: [TaskItemComponent],              // other components/pipes this template uses
  templateUrl: './task-list.component.html',
  styleUrl: './task-list.component.css',
})
export class TaskListComponent {
  title = 'My tasks';
  tasks = signal([
    { id: 1, title: 'Write docs', done: false },
    { id: 2, title: 'Fix login bug', done: true },
  ]);

  toggle(id: number) {
    this.tasks.update(ts => ts.map(t => (t.id === id ? { ...t, done: !t.done } : t)));
  }
}
```

```html static
<!-- task-list.component.html -->
<h2>{{ title }} ({{ tasks().length }})</h2>
<ul>
  @for (task of tasks(); track task.id) {
    <li [class.done]="task.done" (click)="toggle(task.id)">{{ task.title }}</li>
  }
</ul>
```

```css static
/* task-list.component.css: scoped. These styles can't leak into other components */
.done { text-decoration: line-through; opacity: .6; }
```

Use it anywhere: `<app-task-list />`.

## The class is just TypeScript

Strip away the decorator and a component is an ordinary class you can run and test. Here's the same logic without Angular. (Angular's `signal` is replaced by a plain field for now.)

```ts
interface Task { id: number; title: string; done: boolean }

class TaskListComponent {
  title = 'My tasks';
  tasks: Task[] = [
    { id: 1, title: 'Write docs', done: false },
    { id: 2, title: 'Fix login bug', done: true },
  ];

  get openCount() { return this.tasks.filter(t => !t.done).length; }

  toggle(id: number) {
    this.tasks = this.tasks.map(t => (t.id === id ? { ...t, done: !t.done } : t));
  }
}

const c = new TaskListComponent();
console.log(c.openCount);
c.toggle(1);
console.log(c.tasks.map(t => `${t.title}: ${t.done ? '✓' : '·'}`), c.openCount);
```

> [!TIP] Keep logic in the class (or better, in a service) and keep templates simple. Templates should *display* state and *call* methods, not compute things. It makes components easier to test and read.

## Decorators

`@Component({...})` is a **decorator**: metadata attached to a class, much like a Java annotation (`@RestController`). The Angular compiler reads it at build time. You'll also see `@Injectable`, `@Pipe` and `@Directive`, plus older `@Input`/`@Output`.

## Smart vs presentational components

| | Smart (container) | Presentational (dumb) |
|---|---|---|
| Knows about | services, HTTP, the router | only its inputs |
| Talks via | injected services | inputs and outputs |
| Example | `TaskPageComponent` loads tasks | `TaskItemComponent` shows one task |
| Reuse | low | high |

This split is the frontend version of controller vs service: keep the "where data comes from" separate from "how it looks".

```quiz
What is a component made of?
* A TypeScript class, an HTML template, and optional scoped styles
- Only an HTML file
- A Java class compiled to JS
? The class holds state and behaviour, the template renders it, and the styles are scoped to the component.

In a standalone component, how do you make `<app-task-item>` usable in its template?
- Declare it in an NgModule
* Add TaskItemComponent to the component's `imports` array
- Nothing, all components are global
? Standalone components declare their own template dependencies in `imports`.
```

=== templates-binding | Templates and data binding | 16 | core
Templates are HTML plus a small set of Angular syntax. Four kinds of binding cover almost everything:

| Syntax | Direction | Example | Meaning |
|---|---|---|---|
| `{{ expr }}` | class → view | `{{ task.title }}` | **Interpolation**: show text |
| `[prop]="expr"` | class → view | `[disabled]="saving()"` | **Property binding**: set a DOM/component property |
| `(event)="stmt"` | view → class | `(click)="save()"` | **Event binding**: run code on an event |
| `[(ngModel)]="field"` | both ways | `[(ngModel)]="query"` | **Two-way binding** ("banana in a box") |

```html static
<!-- interpolation -->
<h1>Hello, {{ user().name }}! You have {{ openCount() }} open tasks.</h1>

<!-- property binding: the right side is a TypeScript expression -->
<img [src]="user().avatarUrl" [alt]="user().name" />
<button [disabled]="form.invalid || saving()">Save</button>

<!-- class and style bindings -->
<li [class.overdue]="task.dueDate < today" [style.opacity]="task.done ? 0.5 : 1">…</li>
<div [class]="{ card: true, selected: isSelected() }"></div>

<!-- event binding; $event is the DOM event -->
<button (click)="delete(task.id)">Delete</button>
<input (keyup.enter)="add(newTitle.value); newTitle.value = ''" #newTitle />

<!-- template reference variable: #newTitle above gives the template access to the <input> element -->
```

> [!GOTCHA] `[disabled]="false"` binds the boolean `false`. `disabled="false"` (no brackets) sets the **string** `"false"`, and on a native button any present `disabled` attribute disables it. When in doubt, use brackets for anything that isn't a fixed string.

## Event payloads

```ts static
onInput(event: Event) {
  const value = (event.target as HTMLInputElement).value;   // DOM events need a cast to read .value
  this.query.set(value);
}
```

```html static
<input (input)="onInput($event)" [value]="query()" />
```

## Template expressions should be cheap

Angular re-evaluates template bindings during change detection, possibly many times. So:

- ✅ `{{ total() }}` where `total` is a `computed` signal (cached)
- ✅ `{{ price | currency }}` (pure pipes are cached)
- ❌ `{{ calculateExpensiveReport() }}`, a plain method that recomputes on every check

```quiz
`<button [disabled]="isSaving">` vs `<button disabled="isSaving">`. What's the difference?
* With brackets, the TypeScript expression `isSaving` is evaluated; without them, the literal string "isSaving" is set (and the button is always disabled)
- No difference
? Brackets mean "evaluate this as an expression". No brackets means a static string attribute.

Which syntax runs a method when a button is clicked?
- [click]="save()"
* (click)="save()"
- {{ save() }}
? Parentheses are event bindings: from the view to the class.
```

=== control-flow-pipes | @if, @for, @switch and pipes | 14 | core
## Built-in control flow (Angular 17+)

```html static
@if (loading()) {
  <app-spinner />
} @else if (error()) {
  <p class="error">{{ error() }}</p>
} @else {
  <ul>
    @for (task of tasks(); track task.id; let i = $index, last = $last) {
      <li>{{ i + 1 }}. {{ task.title }} @if (last) { <small>(newest)</small> }</li>
    } @empty {
      <li>No tasks yet 🎉</li>
    }
  </ul>
}

@switch (task.status) {
  @case ('OPEN') { <span class="badge">To do</span> }
  @case ('DONE') { <span class="badge ok">Done</span> }
  @default { <span class="badge">In progress</span> }
}
```

> [!GOTCHA] `track` is **required** in `@for`. It tells Angular how to identify each item so it can reuse DOM elements when the list changes. Always track by a stable **id** (`track task.id`), not by `$index`. Index tracking re-renders everything on insert, and loses input focus and state.

## `@defer`: lazy-load part of a page

```html static
@defer (on viewport) {
  <app-activity-chart [data]="activity()" />     <!-- its JS is downloaded only when scrolled into view -->
} @placeholder {
  <div class="chart-skeleton"></div>
}
```

## Pipes: format values in templates

```html static
<p>{{ task.title | uppercase }}</p>
<p>Due {{ task.dueDate | date: 'd MMM y' }}</p>           <!-- "2026-03-20" → 20 Mar 2026 -->
<p>{{ price | currency: 'INR' }}</p>
<p>{{ ratio | percent: '1.0-1' }}</p>
<pre>{{ task | json }}</pre>                               <!-- debugging -->
@for (t of tasks$ | async; track t.id) { … }              <!-- subscribe to an Observable -->
```

## Write your own pipe

A pipe is a class with a `transform` method. The logic is plain TypeScript, so you can run it here:

```ts
// relative-time.pipe.ts (the Angular wrapper is shown below)
function relativeTime(iso: string | null, now = new Date('2026-03-14T12:00:00Z')): string {
  if (!iso) return '';
  const diffMin = Math.round((new Date(iso).getTime() - now.getTime()) / 60000);
  const abs = Math.abs(diffMin);
  const [value, unit] = abs < 60 ? [abs, 'minute'] : abs < 1440 ? [Math.round(abs / 60), 'hour'] : [Math.round(abs / 1440), 'day'];
  const plural = value === 1 ? '' : 's';
  return diffMin >= 0 ? `in ${value} ${unit}${plural}` : `${value} ${unit}${plural} ago`;
}

console.log(relativeTime('2026-03-14T11:55:00Z'));
console.log(relativeTime('2026-03-14T15:00:00Z'));
console.log(relativeTime('2026-03-10T12:00:00Z'));
console.log(relativeTime(null) === '');
```

```ts static
import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'relativeTime' })           // pure by default: recomputed only when the input changes
export class RelativeTimePipe implements PipeTransform {
  transform(iso: string | null): string {
    return relativeTime(iso, new Date());
  }
}
// usage: <small>{{ task.createdAt | relativeTime }}</small>   (add RelativeTimePipe to the component's imports)
```

```quiz
Why is `track task.id` better than `track $index` in @for?
* Angular can match items by identity across changes and reuse their DOM, instead of re-rendering after an insert or reorder
- It's required to be a number
- $index isn't allowed
? Stable identity means minimal DOM work and preserved element state like focus and input values.

What does `{{ obs$ | async }}` do?
* Subscribes to the observable, renders its latest value, and unsubscribes when the component is destroyed
- Converts a Promise into a string
? The async pipe manages the subscription for you.
```

=== inputs-outputs | Inputs and outputs: component communication | 14 | core
Data flows **down** through inputs and events flow **up** through outputs.

```text
TaskPageComponent  (owns the tasks)
   │  [task]="t"   ↓ input              ↑ output   (toggled)="onToggle($event)"
TaskItemComponent  (just displays one task, and reports clicks)
```

```ts static
// task-item.component.ts: presentational
import { Component, input, output, computed } from '@angular/core';
import { Task } from './task.model';

@Component({
  selector: 'app-task-item',
  template: `
    <label [class.done]="task().done">
      <input type="checkbox" [checked]="task().done" (change)="toggled.emit(task().id)" />
      {{ task().title }} @if (overdue()) { <span class="late">overdue</span> }
    </label>
    <button (click)="deleted.emit(task().id)" aria-label="Delete task">✕</button>
  `,
})
export class TaskItemComponent {
  task = input.required<Task>();             // parent MUST pass it
  compact = input(false);                    // optional, with a default
  toggled = output<number>();                // emits a task id
  deleted = output<number>();

  overdue = computed(() => !this.task().done && !!this.task().dueDate && this.task().dueDate! < new Date().toISOString().slice(0, 10));
}
```

```html static
<!-- task-page.component.html: the smart parent -->
@for (t of tasks(); track t.id) {
  <app-task-item [task]="t" (toggled)="toggle($event)" (deleted)="remove($event)" />
}
```

Inputs are **signals**: read them by calling them, `task()`. When the parent passes a new value, anything depending on it (`overdue`, the template) updates.

## Two-way: `model()`

```ts static
// rating.component.ts
export class RatingComponent {
  value = model(0);                           // a writable input
  set(v: number) { this.value.set(v); }       // also notifies the parent
}
// parent: <app-rating [(value)]="taskRating" />
```

## Older syntax you'll still see everywhere

```ts static
export class TaskItemComponent {
  @Input({ required: true }) task!: Task;     // decorator-based input (a plain property, not a signal)
  @Input() compact = false;
  @Output() toggled = new EventEmitter<number>();
}
```

Same idea, different API. In templates it's identical (`[task]`, `(toggled)`), but in the class you read `this.task` instead of `this.task()`.

> [!GOTCHA] **Never mutate an input object** inside the child (`this.task().done = true`). The parent owns that data. Emit an event and let the parent create a new object. Mutating shared objects causes "the UI didn't update" bugs with OnPush and signals.

```quiz
How does a child component tell its parent that a task was deleted?
- It calls a method on the parent directly
* It emits an output: `deleted.emit(id)`, which the parent binds with `(deleted)="remove($event)"`
- It edits the parent's array
? Outputs are the upward channel. The parent decides what to do with the event.

With `task = input.required<Task>()`, how do you read the value in the class?
- this.task
* this.task()
? Signal inputs are read by calling them.
```

=== signals | Signals: reactive state | 18 | core
**Signals** (Angular 16+) are Angular's modern way to hold state. A signal is a value that **notifies its dependents when it changes**, so Angular knows exactly what to re-render.

```ts static
import { Component, signal, computed, effect } from '@angular/core';

export class CartComponent {
  items = signal<{ name: string; price: number; qty: number }[]>([]);
  discount = signal(0);                                   // writable

  subtotal = computed(() => this.items().reduce((s, i) => s + i.price * i.qty, 0));   // derived, cached
  total = computed(() => this.subtotal() * (1 - this.discount()));

  constructor() {
    effect(() => console.log('total is now', this.total()));    // side effect, re-runs on change
  }

  add(name: string, price: number) {
    this.items.update(list => [...list, { name, price, qty: 1 }]);  // update from the previous value
  }
  applyCoupon() { this.discount.set(0.1); }                         // replace the value
}
```

```html static
<p>Subtotal: {{ subtotal() | currency }}</p>
<p>Total: {{ total() | currency }}</p>
```

| API | Does |
|---|---|
| `signal(v)` | writable state. Read: `s()`. Write: `s.set(v)`, `s.update(fn)` |
| `computed(() => …)` | derived value; **cached**, recomputed only when a signal it read changes |
| `effect(() => …)` | run a side effect (logging, localStorage) when signals it read change |
| `input()`, `model()` | component inputs, as signals |
| `toSignal(obs$)` | Observable → signal (e.g. HTTP results) |
| `linkedSignal`, `resource` | newer helpers: writable derived state; async loading as signals |

## Build a tiny signal system to see how it works

There's no magic here. Here's a 35-line version of `signal`, `computed` and `effect`. The trick: while a computation runs, any signal it **reads** records that computation as a dependent.

```ts
type Fn = () => void;
let running: Fn | null = null;                 // the computation currently executing

function signal<T>(initial: T) {
  let value = initial;
  const subscribers = new Set<Fn>();
  const read = () => {
    if (running) subscribers.add(running);     // dependency tracking: "whoever reads me, depends on me"
    return value;
  };
  read.set = (next: T) => {
    if (Object.is(next, value)) return;        // no change, no notifications
    value = next;
    [...subscribers].forEach(fn => fn());
  };
  read.update = (fn: (v: T) => T) => read.set(fn(value));
  return read;
}

function effect(fn: Fn) {
  const run = () => { const prev = running; running = run; try { fn(); } finally { running = prev; } };
  run();
}

function computed<T>(fn: () => T) {
  const s = signal<T>(undefined as T);
  effect(() => s.set(fn()));                   // recompute whenever a dependency changes
  return () => s();
}

// --- use it exactly like Angular's ---
const price = signal(100);
const qty = signal(2);
const total = computed(() => price() * qty());

effect(() => console.log(`render: total = ${total()}`));
qty.set(3);
price.update(p => p - 10);
qty.set(3);                                    // same value → nothing re-renders
```

Angular's real implementation adds lazy evaluation, glitch-free batching and cleanup, but the core idea is exactly this. Angular itself is just another subscriber: when a signal read by a template changes, that component re-renders.

## Signals vs RxJS

| Use signals for | Use RxJS for |
|---|---|
| **State**: what the UI shows now | **Events over time**: typing, websockets, polling |
| Derived values (`computed`) | Async orchestration: `switchMap`, `debounceTime`, retry |
| Synchronous reads: `count()` | Cancellation |

They work together: `toSignal(this.route.paramMap.pipe(switchMap(...)))`.

> [!GOTCHA] Signals compare with `Object.is`. **Mutating** an array in place (`this.items().push(x)`) doesn't change its identity, so nothing updates. Always create a new value: `items.update(list => [...list, x])`. It's the immutable-update habit from module 08.

> [!WORK] *"What are signals and why did Angular add them?"* Fine-grained reactivity: Angular knows exactly which values changed and which views depend on them, instead of re-checking the whole component tree after every event (the zone.js model). That enables zoneless apps, better performance and simpler state code than BehaviorSubjects.

```ts exercise
// Using the mini signal system above (copied here), build a todo counter:
// - todos: a signal of { title: string; done: boolean }[]
// - remaining: a computed number of todos not done
// - addTodo(title) and complete(title) must update `todos` IMMUTABLY (new arrays/objects)
type Fn = () => void;
let running: Fn | null = null;
function signal<T>(initial: T) {
  let value = initial;
  const subs = new Set<Fn>();
  const read = () => { if (running) subs.add(running); return value; };
  read.set = (next: T) => { if (Object.is(next, value)) return; value = next; [...subs].forEach(fn => fn()); };
  read.update = (fn: (v: T) => T) => read.set(fn(value));
  return read;
}
function effect(fn: Fn) { const run = () => { const p = running; running = run; try { fn(); } finally { running = p; } }; run(); }
function computed<T>(fn: () => T) { const s = signal<T>(undefined as T); effect(() => s.set(fn())); return () => s(); }

interface Todo { title: string; done: boolean }
const todos = signal<Todo[]>([]);
const remaining = computed(() => 0);

function addTodo(title: string) {
}
function complete(title: string) {
}
```
```test
const seen: number[] = [];
effect(() => seen.push(remaining()));
addTodo('a'); addTodo('b'); addTodo('c');
complete('b');
assertEqual(remaining(), 2);
assertEqual(seen, [0, 1, 2, 3, 2]);
const before = todos();
complete('a');
assert(todos() !== before, 'complete must create a new array');
assertEqual(before.find(t => t.title === 'a')?.done, false, 'old todo objects must not be mutated');
```
```ts solution
type Fn = () => void;
let running: Fn | null = null;
function signal<T>(initial: T) {
  let value = initial;
  const subs = new Set<Fn>();
  const read = () => { if (running) subs.add(running); return value; };
  read.set = (next: T) => { if (Object.is(next, value)) return; value = next; [...subs].forEach(fn => fn()); };
  read.update = (fn: (v: T) => T) => read.set(fn(value));
  return read;
}
function effect(fn: Fn) { const run = () => { const p = running; running = run; try { fn(); } finally { running = p; } }; run(); }
function computed<T>(fn: () => T) { const s = signal<T>(undefined as T); effect(() => s.set(fn())); return () => s(); }

interface Todo { title: string; done: boolean }
const todos = signal<Todo[]>([]);
const remaining = computed(() => todos().filter(t => !t.done).length);

function addTodo(title: string) {
  todos.update(list => [...list, { title, done: false }]);
}
function complete(title: string) {
  todos.update(list => list.map(t => (t.title === title ? { ...t, done: true } : t)));
}
```

```quiz
`items = signal<string[]>([])`, and you call `this.items().push('x')`. Does the UI update?
- Yes
* No: the array's identity didn't change, so the signal doesn't notify anyone. Use `items.update(l => [...l, 'x'])`
? Signals detect changes by identity (Object.is). Always produce a new array or object.

What's special about `computed`?
* It's derived from other signals, cached, and recomputed only when one of the signals it read changes
- It runs on a background thread
- It can be set directly
? computed tracks its dependencies automatically and is read-only.

Which is the better fit for a "search as you type with debounce" feature?
- A signal alone
* RxJS (debounceTime + switchMap), optionally converted to a signal for the template
? Time-based event handling is RxJS's strength. Signals are for state.
```
