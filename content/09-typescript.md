=== ts-basics | Type annotations and inference | 14 | core
TypeScript's job is to catch mistakes **before** the code runs. Angular projects are created in `strict` mode, the strictest settings, and so is every block in this course.

## Annotate where it helps; let inference do the rest

```ts
let title: string = 'Write tests';      // explicit
let points = 5;                          // inferred: number
const done = false;                      // inferred: the literal type `false` (it's const)
const tags = ['api', 'urgent'];          // inferred: string[]
const pair: [string, number] = ['asha', 3];   // a tuple: fixed length and types per position

function area(w: number, h: number): number {  // annotate parameters; return type is optional but nice
  return w * h;
}
const half = (n: number) => n / 2;      // return type inferred: number

console.log(title, points, done, tags, pair, area(3, 4), half(9));
```

**Rule of thumb:** annotate function **parameters** and public **return types**; let TypeScript infer local variables. That's exactly how Java's `var` is used too.

```ts typeerror
let points = 5;
points = 'five';                 // inferred number; can't become a string

function area(w: number, h: number) { return w * h; }
area(3);                         // missing argument
area(3, '4');                    // wrong type
```

## Type aliases

```ts
type Id = number;
type Priority = 'low' | 'normal' | 'high';           // a union of literal types (lesson 3)
type Point = { x: number; y: number };
type Comparator<T> = (a: T, b: T) => number;           // a function type

const byX: Comparator<Point> = (a, b) => a.x - b.x;
const pts: Point[] = [{ x: 3, y: 0 }, { x: 1, y: 5 }];
const p: Priority = 'high';
const id: Id = 42;
console.log(pts.toSorted(byX), p, id);
```

## `any` vs `unknown`

| | `any` | `unknown` |
|---|---|---|
| Meaning | "Turn off type checking" | "Could be anything. Check before using" |
| Can you call methods on it? | Yes, nothing is checked (and it can crash) | No, you must narrow it first |
| Use | Almost never (migration, quick hacks) | Data from outside: `JSON.parse`, `catch (e)` |

```ts
function lengthOf(input: unknown): number {
  if (typeof input === 'string') return input.length;    // narrowed to string here
  if (Array.isArray(input)) return input.length;         // narrowed to any[] here
  return 0;
}
console.log(lengthOf('hello'), lengthOf([1, 2, 3]), lengthOf(42));
```

```ts typeerror
function shout(input: unknown) {
  return input.toUpperCase();      // unknown: you have to check first
}
```

> [!WORK] In code review, `any` is a red flag. `as any` to silence an error usually hides a real bug. If you truly don't know the type, use `unknown` and narrow it. Many teams enable the lint rule `@typescript-eslint/no-explicit-any`.

```quiz
`const status = 'open';` What's the inferred type of `status`?
- string
* the literal type 'open'
- any
? A const can never change, so TS infers the narrowest type: the literal 'open'. With `let`, it would be string.

Data comes from `JSON.parse(text)`. Which type is the safest to give it?
- any
* unknown, then narrow or validate before use
- object
? unknown forces you to check the shape before touching properties. any silently trusts it.
```

=== ts-interfaces | Interfaces and structural typing | 16 | core
In Angular you'll describe the shape of almost every piece of data with an `interface`: API responses, component inputs, form values.

```ts
interface Task {
  id: number;
  title: string;
  done: boolean;
  dueDate?: string;               // optional: may be missing
  readonly createdAt: string;     // can't be reassigned after creation
  tags: string[];
}

const t: Task = { id: 1, title: 'Write docs', done: false, createdAt: '2026-03-14T09:30:00Z', tags: [] };
t.done = true;
console.log(t);
```

```ts typeerror
interface Task { id: number; title: string; readonly createdAt: string }
const t: Task = { id: 1, title: 'x', createdAt: 'now' };
t.createdAt = 'later';                    // readonly
const u: Task = { id: 2, title: 'y' };    // missing createdAt
const v: Task = { id: 3, title: 'z', createdAt: 'now', colour: 'red' };  // unknown property
```

## Structural typing: shape matters, names don't

This is the single biggest mindset shift from Java.

> [!JAVA] In Java, a class must **declare** `implements Shape` to be a `Shape` (*nominal* typing). In TypeScript, **anything with the right shape** fits (*structural* typing, or "duck typing at compile time"). No `implements` needed.

```ts
interface Named { name: string }

function greet(x: Named) { return `Hello ${x.name}`; }

class Dog { constructor(public name: string, public breed: string) {} }
const user = { name: 'Asha', email: 'asha@example.com' };

console.log(greet(user));                    // a plain object with a name: fits
console.log(greet(new Dog('Rex', 'lab')));   // Dog never mentions Named: still fits
```

That's why an interface describing your Spring DTO "just works" with the JSON coming back. Nothing has to be converted into a class, because the object only has to have the right shape.

## Extending and combining

```ts
interface Entity { id: number; createdAt: string }
interface Task extends Entity { title: string; done: boolean }   // like Java interface inheritance

type WithOwner = { owner: string };
type OwnedTask = Task & WithOwner;                                 // intersection: both shapes

const t: OwnedTask = { id: 1, createdAt: 'now', title: 'Ship', done: false, owner: 'ravi' };
console.log(t);
```

## Classes can implement interfaces too

```ts
interface Notifier { send(to: string, message: string): void }

class ConsoleNotifier implements Notifier {      // optional, but documents intent and checks the shape
  send(to: string, message: string) { console.log(`→ ${to}: ${message}`); }
}
const n: Notifier = new ConsoleNotifier();
n.send('asha', 'build is green');
```

## `interface` or `type`?

Both describe object shapes and are mostly interchangeable. A common convention: **`interface` for object shapes** (DTOs, component inputs), **`type` for everything else** (unions, function types, combinations). Pick your team's style and be consistent.

## Mirroring your Spring DTOs

```java static
// Spring: TaskDto.java
public record TaskDto(Long id, String title, String description, LocalDate dueDate, Status status, Instant createdAt) {}
```

```ts static
// Angular: task.model.ts
export type Status = 'OPEN' | 'IN_PROGRESS' | 'DONE';

export interface TaskDto {
  id: number;
  title: string;
  description: string | null;   // Java null → JSON null
  dueDate: string | null;       // LocalDate → "2026-03-20" (a string, not a Date!)
  status: Status;               // enum → its name as a string
  createdAt: string;            // Instant → "2026-03-14T09:30:00Z"
}
```

> [!GOTCHA] JSON has no date type. Spring sends dates as **strings**, and `HttpClient` does **not** convert them to `Date` objects, even if your interface says `Date`. TypeScript can't check this, because the interface is erased at runtime (lesson 1 of module 08). Type such fields as `string`, and convert explicitly when you need a `Date`.

```quiz
A class `Cat` has `name: string` but never mentions the interface `Named { name: string }`. Can you pass a Cat where Named is expected?
* Yes, TypeScript is structural: the shape matches
- No, Cat must declare `implements Named`
? TS checks shapes, not declared relationships.

Your interface says `dueDate: Date`, but the value came from HttpClient JSON. At runtime `dueDate` is...
- A Date object
* A string, because JSON has no dates and TS types don't convert anything
? Type annotations are erased. The runtime value is whatever JSON.parse produced: a string.
```

=== ts-unions | Union types and narrowing | 16 | core
Unions are TypeScript's superpower and appear constantly in Angular code.

## A value that can be one of several types

```ts
function formatId(id: number | string): string {
  if (typeof id === 'number') {
    return id.toString().padStart(6, '0');   // here id is a number
  }
  return id.toUpperCase();                    // here id is a string
}
console.log(formatId(42), formatId('abc-1'));
```

This is **narrowing**: after a check, TypeScript knows the more specific type inside that branch.

| Check | Narrows by |
|---|---|
| `typeof x === 'string'` | primitive type |
| `x instanceof Date` | class |
| `Array.isArray(x)` | array |
| `'title' in x` | property exists |
| `x === null`, `x !== undefined`, `if (x)` | null-ness |
| `x.kind === 'error'` | a discriminant property (below) |

## Literal unions: better than enums

```ts
type Status = 'OPEN' | 'IN_PROGRESS' | 'DONE';

function next(s: Status): Status {
  switch (s) {
    case 'OPEN': return 'IN_PROGRESS';
    case 'IN_PROGRESS': return 'DONE';
    case 'DONE': return 'DONE';
  }
}
console.log(next('OPEN'), next('IN_PROGRESS'));
```

```ts typeerror
type Status = 'OPEN' | 'IN_PROGRESS' | 'DONE';
const s: Status = 'CLOSED';     // not one of the three: caught at compile time
```

## Discriminated unions: the pattern behind every "loading / error / success" screen

Give each variant a common literal property (the **discriminant**, here `kind`). Checking it narrows to that variant:

```ts
interface Task { id: number; title: string }

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'loaded'; tasks: Task[] };

function render(state: LoadState): string {
  switch (state.kind) {
    case 'loading': return 'Spinner…';
    case 'error':   return `⚠ ${state.message}`;              // `message` exists only here
    case 'loaded':  return `${state.tasks.length} tasks`;      // `tasks` exists only here
  }
}

console.log(render({ kind: 'loading' }));
console.log(render({ kind: 'error', message: 'Server returned 500' }));
console.log(render({ kind: 'loaded', tasks: [{ id: 1, title: 'A' }] }));
```

> [!JAVA] This is the TypeScript version of Java 21's **sealed interface + records + pattern-matching switch** from module 01. Same idea, same benefit: impossible states can't be represented.

## Exhaustiveness checking with `never`

If someone adds a new variant later, you want the compiler to point to every `switch` that forgot it:

```ts typeerror
type Shape = { kind: 'circle'; r: number } | { kind: 'square'; side: number } | { kind: 'triangle'; b: number; h: number };

function area(s: Shape): number {
  switch (s.kind) {
    case 'circle': return Math.PI * s.r ** 2;
    case 'square': return s.side ** 2;
    default: {
      const unhandled: never = s;    // error: 'triangle' was not handled
      throw new Error(`unhandled ${JSON.stringify(unhandled)}`);
    }
  }
}
```

`never` is the type with no values. If every case is handled, `s` is `never` in the default branch. If one is missing, the assignment fails to compile.

```ts exercise
// Model an HTTP result and summarise it.
type Result =
  | { ok: true; status: number; body: string }
  | { ok: false; status: number; error: string };

// summarise → "200 OK: <body>"  or  "404 FAILED: <error>"
function summarise(r: Result): string {
  return '';
}
```
```test
assertEqual(summarise({ ok: true, status: 200, body: 'hi' }), '200 OK: hi');
assertEqual(summarise({ ok: false, status: 404, error: 'not found' }), '404 FAILED: not found');
```
```ts solution
type Result =
  | { ok: true; status: number; body: string }
  | { ok: false; status: number; error: string };

function summarise(r: Result): string {
  return r.ok ? `${r.status} OK: ${r.body}` : `${r.status} FAILED: ${r.error}`;
}
```

```quiz
Inside `if (typeof x === 'string') { ... }` where `x: string | number`, what's x's type?
* string
- string | number
- unknown
? TypeScript narrows the type inside the branch based on the check.

What makes a union "discriminated"?
- It uses classes
* Every member has a common literal property (like `kind`) whose value identifies the variant
- It has exactly two members
? Checking the discriminant narrows to the matching variant, so its specific properties become available.
```

=== ts-null-safety | Null safety in strict mode | 12 | core
With `strictNullChecks` (part of `strict`), `null` and `undefined` are **not** silently allowed everywhere like Java's `null`. A `string` is always a string; if it might be missing, the type has to say so.

```ts typeerror
function shout(s: string) { return s.toUpperCase(); }

const maybe: string | undefined = Math.random() > 2 ? 'x' : undefined;
shout(maybe);                 // might be undefined: compile error, not a runtime crash
```

Handle the missing case and the error goes away:

```ts
function shout(s: string) { return s.toUpperCase(); }

function greet(name: string | null | undefined): string {
  if (name == null) return 'HELLO, STRANGER';   // `== null` catches BOTH null and undefined (the one good use of ==)
  return shout(`hello, ${name}`);                 // narrowed to string
}
console.log(greet('asha'), greet(null), greet(undefined));

const names = new Map([['1', 'asha']]);
console.log(names.get('1')?.toUpperCase() ?? 'missing', names.get('2')?.toUpperCase() ?? 'missing');
```

## The escape hatches, and why they're dangerous

```ts throws
interface User { name: string }
const users = new Map<string, User>();

const u = users.get('42')!;      // `!` = "trust me, it's not null". The compiler stops checking...
console.log(u.name);             // ...and you get the crash anyway
```

| Syntax | Meaning | Use |
|---|---|---|
| `x!` | Non-null assertion | Only when you *know* better than the compiler. Prefer a real check |
| `x as Task` | Type assertion ("cast") | Converts nothing at runtime. Lies are possible |
| `field!: string` | Definite assignment | A class field assigned later (Angular's older `@ViewChild` pattern) |

> [!JAVA] Java's `Optional<T>` from module 02 becomes `T | undefined` in TypeScript, plus `?.` and `??`. The compiler forces you to handle the empty case, with no wrapper object needed.

```quiz
In strict mode, can you pass a `string | undefined` to a parameter of type `string`?
- Yes
* No, you must handle the undefined case first
? strictNullChecks makes null and undefined distinct types, so this is a compile error.

What does `as Task` do at runtime?
- Validates the object is a Task
- Converts it into a Task
* Nothing: it only tells the compiler to treat the value as Task
? Type assertions are erased. If the data doesn't really match, you find out later, at runtime.
```

=== ts-generics | Generics | 12
Same idea as Java, with lighter syntax.

```ts
function first<T>(items: T[]): T | undefined {
  return items[0];
}
const n = first([3, 4]);          // T inferred as number
const s = first(['a']);           // T inferred as string
console.log(n, s, first([]));

interface Page<T> {
  content: T[];
  totalElements: number;
  number: number;
}
interface TaskDto { id: number; title: string }

const page: Page<TaskDto> = { content: [{ id: 1, title: 'A' }], totalElements: 31, number: 0 };
console.log(page.content.map(t => t.title));

// A constraint: T must have an id (like Java's <T extends HasId>)
function byId<T extends { id: number }>(items: T[]): Map<number, T> {
  return new Map(items.map(i => [i.id, i]));
}
console.log(byId([{ id: 7, title: 'x' }, { id: 9, title: 'y' }]));
```

Generics show up constantly in Angular signatures:

| Angular code | Reads as |
|---|---|
| `http.get<TaskDto[]>('/api/tasks')` | a GET whose JSON body is a `TaskDto[]` |
| `Observable<TaskDto>` | a stream of `TaskDto` values |
| `signal<Task[]>([])` | a signal holding a `Task[]` |
| `input.required<string>()` | a component input of type string |
| `EventEmitter<number>` / `output<number>()` | an output that emits numbers |

## `keyof` and indexed access

```ts
interface Task { id: number; title: string; done: boolean }

function pluck<T, K extends keyof T>(items: T[], key: K): T[K][] {
  return items.map(i => i[key]);
}
const tasks: Task[] = [{ id: 1, title: 'A', done: true }, { id: 2, title: 'B', done: false }];
console.log(pluck(tasks, 'title'), pluck(tasks, 'done'));
```

```ts typeerror
interface Task { id: number; title: string }
function pluck<T, K extends keyof T>(items: T[], key: K): T[K][] { return items.map(i => i[key]); }
pluck([{ id: 1, title: 'A' }] as Task[], 'owner');    // 'owner' is not a key of Task
```

```ts exercise
// groupBy: group items into a Map by the key returned from keyFn, keeping order.
function groupBy<T, K>(items: T[], keyFn: (item: T) => K): Map<K, T[]> {
  return new Map();
}
```
```test
const words = ['apple', 'avocado', 'banana', 'blueberry', 'cherry'];
const g = groupBy(words, w => w[0]);
assertEqual([...g.keys()], ['a', 'b', 'c']);
assertEqual(g.get('b'), ['banana', 'blueberry']);
const byLen = groupBy([1, 22, 3, 44], n => String(n).length);
assertEqual(byLen.get(2), [22, 44]);
```
```ts solution
function groupBy<T, K>(items: T[], keyFn: (item: T) => K): Map<K, T[]> {
  const out = new Map<K, T[]>();
  for (const item of items) {
    const key = keyFn(item);
    const bucket = out.get(key);
    if (bucket) bucket.push(item);
    else out.set(key, [item]);
  }
  return out;
}
```

```quiz
`http.get<TaskDto[]>(url)` Does the generic make Angular validate the JSON?
- Yes, it checks each object
* No, it only tells the compiler what type to assume
? Generics are compile-time only. If the server sends something else, you'll find out at runtime.
```

=== ts-utility-types | Utility types, enums and `as const` | 12
TypeScript can **derive** new types from existing ones, so you don't repeat yourself.

```ts
interface Task { id: number; title: string; description: string; done: boolean; createdAt: string }

type TaskPatch = Partial<Task>;                         // every property optional (a PATCH body!)
type CreateTask = Omit<Task, 'id' | 'createdAt'>;        // everything except server-generated fields
type TaskSummary = Pick<Task, 'id' | 'title'>;           // only some properties
type FrozenTask = Readonly<Task>;                        // nothing can be reassigned
type TasksById = Record<number, TaskSummary>;            // a dictionary type

const patch: TaskPatch = { done: true };
const create: CreateTask = { title: 'New', description: '', done: false };
const summary: TaskSummary = { id: 1, title: 'New' };
const index: TasksById = { 1: summary };
console.log(patch, create, summary, index);
```

| Utility | Makes | Typical use |
|---|---|---|
| `Partial<T>` | all props optional | PATCH payloads, form drafts |
| `Required<T>` | all props required | after defaults are applied |
| `Pick<T, K>` / `Omit<T, K>` | subset | create/update DTOs from the full DTO |
| `Readonly<T>` | no reassignment | state that must not be mutated |
| `Record<K, V>` | object with keys K | lookup tables |
| `ReturnType<typeof fn>` | a function's return type | reuse without re-declaring |

## Enums vs union types

TypeScript has `enum`, and you'll see it in older Angular code:

```ts
enum Status { Open = 'OPEN', InProgress = 'IN_PROGRESS', Done = 'DONE' }
const s: Status = Status.Open;
console.log(s, Object.values(Status));
```

Most modern TS code prefers a **union of string literals**, and gets the list of values with `as const`:

```ts
const STATUSES = ['OPEN', 'IN_PROGRESS', 'DONE'] as const;   // readonly tuple of literals
type Status = (typeof STATUSES)[number];                     // 'OPEN' | 'IN_PROGRESS' | 'DONE'

const LABELS: Record<Status, string> = {                       // the compiler forces ALL keys
  OPEN: 'To do',
  IN_PROGRESS: 'Doing',
  DONE: 'Done',
};
for (const s of STATUSES) console.log(s, '→', LABELS[s]);
```

Unions match Spring's JSON (enum names as strings) with zero runtime code, and `Record<Status, string>` fails to compile if someone adds a status and forgets a label.

```ts typeerror
type Status = 'OPEN' | 'IN_PROGRESS' | 'DONE';
const LABELS: Record<Status, string> = { OPEN: 'To do', DONE: 'Done' };   // missing IN_PROGRESS
```

```quiz
You need a type for a PATCH request body where any field of `Task` may be sent. Best choice?
* Partial<Task>
- Task
- any
? Partial makes every property optional, which is exactly the shape of a PATCH.

Why `Record<Status, string>` for a label lookup?
- It's faster than an object
* The compiler requires a value for every Status, so a new status can't be forgotten
? Record over a union key type makes the lookup exhaustive at compile time.
```
