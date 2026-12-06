=== js-intro | JavaScript, TypeScript and where they run | 12 | core
Time to switch rails. You know Java. JavaScript *looks* similar (curly braces, `if`, `for`, `class`), but it's a different language with a different history. This module teaches it **through TypeScript**, because that's what you'll write in Angular.

## Three names, one family

| Name | What it is |
|---|---|
| **JavaScript** (JS) | The language browsers run. Created in 10 days in 1995; despite the name, it's unrelated to Java |
| **ECMAScript** (ES2015, ES2022…) | The official spec of JavaScript. "ES6" = ES2015, the big modernisation (`let`, `const`, arrows, classes, modules) |
| **TypeScript** (TS) | JavaScript **plus static types**, made by Microsoft. It compiles to plain JavaScript; the types are erased |

Every valid JavaScript program is (almost) valid TypeScript. TypeScript adds `: string`, `interface` and friends, which are checked at **compile time**, then deleted.

```ts
// TypeScript: you write this...
function greet(name: string): string {
  return `Hello, ${name}`;
}
console.log(greet('Ravi'));
// ...the compiler emits plain JavaScript:  function greet(name) { return `Hello, ${name}`; }
```

> [!JAVA] In Java, types exist at runtime too (`instanceof`, reflection). In TypeScript **types vanish after compiling**. You can't ask at runtime "is this a `Task`?", because by then there's no `Task` type, just an object. Remember this; it explains several TS rules later.

## Where JavaScript runs

| Place | Engine | Used for |
|---|---|---|
| Browser | V8 (Chrome, Edge), SpiderMonkey (Firefox), JavaScriptCore (Safari) | Your Angular app |
| Node.js | V8 | Tooling: the Angular CLI, build tools, test runners; also servers |

The blocks in this course run in your browser, in a background thread (a Web Worker).

## Printing and variables

```ts
console.log('Hello', 42, true);       // like System.out.println, takes any number of arguments
console.log({ id: 1, title: 'Task' }); // objects print nicely
console.error('this goes to the error stream');

const pi = 3.14159;    // const: can't be reassigned. Use it by default
let count = 0;        // let: can be reassigned
count = count + 1;
console.log(pi, count);
```

| Keyword | Reassign? | Scope | Use? |
|---|---|---|---|
| `const` | No | Block `{ }` | **Default choice** |
| `let` | Yes | Block `{ }` | When the value really changes |
| `var` | Yes | Function (weird) | **Never.** It's legacy |

```ts typeerror
const answer = 42;
answer = 43;
```

> [!GOTCHA] `const` stops **reassignment**, not **mutation**. `const list = [1, 2]; list.push(3);` is perfectly legal. It's like `final` in Java: the reference is fixed, but the object it points to can change.

```ts
const list = [1, 2];
list.push(3);            // allowed: we changed the array, not the variable
console.log(list);
```

## Semicolons, quotes, comments

- Semicolons are *optional* in JS (automatic insertion), but Angular style guides use them. Write them.
- Strings use `'single'` or `"double"` quotes (Angular style: single), or `` `backticks` `` for templates.
- Comments are the same as Java: `//` and `/* */`.

```quiz
After TypeScript compiles to JavaScript, what happens to the type annotations?
- They become runtime checks
* They're erased: the JavaScript has no types
- They're stored in a .d.ts file that the browser reads
? TS types are compile-time only. The emitted JavaScript is just JavaScript.

Which should you use by default for a variable?
* const
- let
- var
? Use const unless you need to reassign. Never use var.

`const tasks = []; tasks.push('a');` What happens?
- Compile error: tasks is const
* It works: const prevents reassignment, not mutation
? Same as a final reference in Java: the array itself can still change.
```

=== js-values | Values and types | 14 | core
JavaScript has a small set of value types. TypeScript names them the same way.

| Type | Examples | Java equivalent | Note |
|---|---|---|---|
| `number` | `42`, `3.14`, `-0`, `NaN`, `Infinity` | `int`, `long`, `double`… all in one | Every number is a 64-bit float |
| `bigint` | `9007199254740993n` | `BigInteger` | Rare in apps |
| `string` | `'hi'`, `` `x = ${x}` `` | `String` | Immutable, like Java |
| `boolean` | `true`, `false` | `boolean` | |
| `undefined` | `undefined` | — | "no value assigned yet" |
| `null` | `null` | `null` | "deliberately empty" |
| `object` | `{}`, `[]`, functions, `Date`… | objects | Everything else |

## Only one number type

```ts
console.log(7 / 2);              // no integer division!
console.log(Math.floor(7 / 2));  // do it yourself
console.log(Math.trunc(-7 / 2)); // trunc rounds toward zero, like Java's int division
console.log(0.1 + 0.2);          // same floating-point issue as Java's double
console.log(Number.MAX_SAFE_INTEGER);
console.log(Number('42') + 1, parseInt('42px', 10), Number('oops'));
console.log((1234.5678).toFixed(2));
```

> [!GOTCHA] `NaN` ("not a number") is the result of failed numeric operations, and **`NaN !== NaN`**. Check it with `Number.isNaN(x)`. Also: integers above 2^53 lose precision, so Java `long` IDs larger than that get corrupted in JSON. Teams send huge IDs as strings for this reason.

## Strings and template literals

```ts
const user = 'Asha';
const open: number = 3;
console.log(`${user} has ${open} open task${open === 1 ? '' : 's'}`);  // backticks: any expression inside ${}
console.log('spring'.toUpperCase(), 'angular'.length, 'a,b,c'.split(','));
console.log('  padded  '.trim(), 'abc'.includes('b'), 'abc'.startsWith('ab'));
console.log('ab'.repeat(3), 'Task'.padStart(8, '.'));
const multi = `line one
line two`;
console.log(multi);
```

## `undefined` vs `null`

Java has one "nothing" (`null`). JavaScript has two:

```ts
let notYet: string | undefined;          // declared, never assigned
console.log(notYet);
const obj: { name?: string } = {};
console.log(obj.name);                    // missing property → undefined (no exception!)
const cleared: string | null = null;      // deliberately set to "nothing"
console.log(cleared);
console.log(typeof undefined, typeof null);   // the second one is a famous JS bug
```

In practice, **`undefined` is what JavaScript gives you** for missing things, and **`null` is what JSON from your Spring API contains** (a Java `null` field serialises to `"dueDate": null`). Modern code handles both together with `?.` and `??` (next lesson).

## `typeof` at runtime

```ts
const things: unknown[] = [42, 'hi', true, undefined, null, {}, [], () => 1];
for (const t of things) {
  console.log(typeof t, Array.isArray(t) ? '(array)' : '');
}
```

```quiz
What does `7 / 2` print in JavaScript?
- 3
* 3.5
- An error
? There's no integer type, so every division is floating-point. Use Math.floor or Math.trunc for integer division.

Accessing a property that doesn't exist, like `({}).name`, gives...
- A NullPointerException-style crash
* undefined
- null
? Missing properties evaluate to undefined. The crash only comes if you go one level deeper (`undefined.length`).

Why do some APIs send large IDs as strings, like `"id": "9007199254740993"`?
- Strings are faster
* JS numbers are 64-bit floats and can't represent integers above 2^53 exactly
- JSON has no numbers
? Large Java longs lose precision when parsed into JS numbers.
```

=== js-equality | Equality, truthiness, ?. and ?? | 14 | core
This lesson covers the rules that cause the most bugs for Java developers writing JavaScript.

## Always `===`

JavaScript has two equality operators:

- `===` **strict**: same type and same value. **Use this. Always.**
- `==` **loose**: converts types first, with rules nobody remembers.

TypeScript refuses many silly comparisons outright, so to see raw JavaScript behaviour we turn off type checking with `any`:

```ts
const zero: any = 0, empty: any = '', str0: any = '0', nul: any = null, undef: any = undefined;
console.log(zero == empty, zero === empty);    // loose says equal!
console.log(zero == str0, empty == str0);      // ...but then this isn't transitive
console.log(nul == undef, nul === undef);
const p = [1, 2], q = [1, 2];
console.log(p === q, p === p);                 // objects compare by REFERENCE, like Java's ==
```

> [!JAVA] Java `==` on objects compares references, and `.equals()` compares content. In JS, `===` on objects **also** compares references, and **there is no built-in `.equals()`**. To compare two objects by content, compare their fields, or use a helper (or `JSON.stringify` for simple data).

## Truthy and falsy

Any value can go in an `if`. These six are **falsy**, and everything else is **truthy**:

```ts
const values: unknown[] = [false, 0, '', null, undefined, NaN, '0', 'false', [], {}, -1];
for (const v of values) {
  const shown = typeof v === 'string' ? `'${v}'` : Number.isNaN(v) ? 'NaN' : JSON.stringify(v) ?? String(v);
  console.log(shown.padEnd(9), '→', v ? 'truthy' : 'falsy');
}
```

So `if (tasks.length)` means "if not empty", and `if (user)` means "if user isn't null or undefined". It's convenient, but `0` and `''` are falsy too, which is a classic bug:

```ts
function showCount(count: number | undefined) {
  console.log(count || 'no data');   // BUG: count 0 → 'no data'
  console.log(count ?? 'no data');   // ?? only replaces null/undefined
}
showCount(0);
showCount(undefined);
```

## `?.` optional chaining and `??` nullish coalescing

These two operators replace a mountain of null checks:

```ts
interface Address { city?: string }
interface User { name: string; address?: Address | null }

const users: User[] = [
  { name: 'Asha', address: { city: 'Pune' } },
  { name: 'Ravi', address: null },
  { name: 'Meera' },
];

for (const u of users) {
  const city = u.address?.city ?? 'unknown';   // stop at null/undefined instead of crashing
  console.log(`${u.name}: ${city}`);
}

const maybeFn = undefined as (() => string) | undefined;
console.log(maybeFn?.());                  // call only if defined
let retries: number | undefined;
retries ??= 3;                             // assign only if null/undefined
console.log(retries);
```

| Operator | Means | Java equivalent |
|---|---|---|
| `a?.b` | `a == null ? undefined : a.b` | `Optional.ofNullable(a).map(A::b)` |
| `a ?? b` | `a` unless it's null/undefined, then `b` | `Objects.requireNonNullElse(a, b)` |
| `a \|\| b` | `a` unless it's **falsy**, then `b` | — (careful with 0 and '') |
| `a && b` | `b` if `a` is truthy, otherwise `a` | — (often used as "if a, then b") |

You'll see `?.` everywhere in Angular templates and services: `task?.owner?.name`.

```ts exercise
// Return a display label for a task:
//  - the title, trimmed
//  - if the title is missing/blank → "(untitled)"
//  - append " · due <dueDate>" when dueDate is present (not null/undefined/empty)
interface Task { title?: string | null; dueDate?: string | null }

function label(task: Task): string {
  return '';
}
```
```test
assertEqual(label({ title: '  Ship v2 ' }), 'Ship v2');
assertEqual(label({ title: '' }), '(untitled)');
assertEqual(label({ title: null, dueDate: '2026-03-01' }), '(untitled) · due 2026-03-01');
assertEqual(label({ title: 'Docs', dueDate: '' }), 'Docs');
assertEqual(label({}), '(untitled)');
```
```ts solution
interface Task { title?: string | null; dueDate?: string | null }

function label(task: Task): string {
  const title = task.title?.trim() || '(untitled)';   // || on purpose: '' should fall back too
  return task.dueDate ? `${title} · due ${task.dueDate}` : title;
}
```

```quiz
`const p = [1, 2], q = [1, 2];` then `p === q` is...
- true
* false
? Arrays are objects, and === on objects compares references. These are two different arrays.

A form field `quantity` can be 0, and you want a default of 1 only when it's missing. Which is right?
- `quantity || 1`
* `quantity ?? 1`
? `||` treats 0 as missing (falsy). `??` only falls back for null and undefined.

What does `order?.customer?.name` return if `order.customer` is null?
- It throws a TypeError
* undefined
- null
? Optional chaining short-circuits to undefined as soon as it hits null or undefined.
```

=== js-functions | Functions, arrows and closures | 16 | core
In JavaScript, **functions are values**. You can store them in variables, pass them around and return them. Java's lambdas were a later addition; JS has worked this way from the start.

## Three ways to write a function

```ts
// 1. Function declaration (hoisted: usable before this line)
function add(a: number, b: number): number {
  return a + b;
}

// 2. Arrow function stored in a const (the most common style in Angular code)
const multiply = (a: number, b: number): number => a * b;     // single expression: implicit return

// 3. Arrow with a body
const describe = (n: number): string => {
  const kind = n % 2 === 0 ? 'even' : 'odd';
  return `${n} is ${kind}`;
};

console.log(add(2, 3), multiply(2, 3), describe(7));
```

> [!JAVA] Java `(a, b) -> a + b` ↔ TypeScript `(a, b) => a + b`. The fat arrow `=>` is the only visual difference. But TS arrows aren't tied to a functional interface. A function's type is just its shape: `(a: number, b: number) => number`.

## Parameters: optional, default, rest

```ts
function createTask(title: string, priority = 'normal', ...tags: string[]) {
  return { title, priority, tags };      // { title } is shorthand for { title: title }
}
console.log(createTask('Write docs'));
console.log(createTask('Fix bug', 'high', 'backend', 'urgent'));

function greet(name?: string) {           // optional: may be undefined
  return `Hi ${name ?? 'there'}`;
}
console.log(greet(), greet('Meera'));
```

There's no method overloading by parameter count like Java's. Use optional and default parameters instead.

## Functions as values

```ts
type Op = (a: number, b: number) => number;     // a function TYPE

const ops: Record<string, Op> = {
  '+': (a, b) => a + b,                         // parameter types inferred from Op
  '-': (a, b) => a - b,
  '*': (a, b) => a * b,
};

function calc(a: number, sym: string, b: number): number {
  const op = ops[sym];
  if (!op) throw new Error(`unknown operator ${sym}`);
  return op(a, b);
}
console.log(calc(6, '*', 7), calc(10, '-', 4));

// A function that takes a function
function repeat(times: number, action: (i: number) => void) {
  for (let i = 0; i < times; i++) action(i);
}
repeat(3, i => console.log('tick', i));
```

## Closures: functions remember where they were born

A function keeps access to the variables around it, even after the outer function returns. And unlike Java lambdas, it can **change** them:

```ts
function makeCounter(start = 0) {
  let count = start;                 // private state: nothing outside can touch it
  return {
    increment: () => ++count,
    current: () => count,
  };
}
const a = makeCounter();
const b = makeCounter(100);
a.increment(); a.increment(); b.increment();
console.log(a.current(), b.current());
```

Closures are how JavaScript does private state, callbacks and event handlers. Angular's `signal()` (module 12) is built on this exact idea.

```ts exercise
// once(fn) returns a new function that calls fn the FIRST time only.
// Later calls return the first result without calling fn again.
function once<T>(fn: () => T): () => T {
  return fn;
}
```
```test
let calls = 0;
const init = once(() => { calls++; return 'ready'; });
assertEqual(init(), 'ready');
assertEqual(init(), 'ready');
assertEqual(init(), 'ready');
assertEqual(calls, 1, 'fn should run exactly once');
```
```ts solution
function once<T>(fn: () => T): () => T {
  let done = false;
  let result: T;
  return () => {
    if (!done) {
      result = fn();
      done = true;
    }
    return result;
  };
}
```

```quiz
`const square = (n: number) => n * n;` What does `square(4)` return?
* 16
- undefined, because there's no return statement
? An arrow function with an expression body (no braces) returns that expression implicitly.

What's `(x: number) => { x * 2 }` return?
- x * 2
* undefined: with braces, you need an explicit `return`
? Braces make a block body, and a block body has no implicit return.

Can a JavaScript closure modify a variable from its enclosing function?
* Yes
- No, captured variables must be effectively final like in Java
? JS closures capture the variable itself, not a copy, so they can read and write it.
```

=== js-objects-arrays | Objects, arrays, destructuring and spread | 16 | core
## Object literals: no class required

In Java, every object needs a class. In JavaScript you just write one:

```ts
const task = {
  id: 7,
  title: 'Write tests',
  done: false,
  tags: ['backend'],
  owner: { name: 'Asha', team: 'core' },
};
console.log(task.title, task['done'], task.owner.name);  // dot or bracket access
task.done = true;                                         // const object, but mutable
console.log(task);
console.log(Object.keys(task), Object.entries({ a: 1, b: 2 }));
```

And JSON is basically the literal syntax:

```ts
const json = '{"id": 1, "title": "From Spring", "dueDate": null}';
const parsed = JSON.parse(json);             // string → object (like Jackson reading)
console.log(parsed.title, parsed.dueDate);
console.log(JSON.stringify({ id: 2, title: 'To Spring' }));   // object → string (like Jackson writing)
```

## Arrays

```ts
const nums = [5, 1, 4];
nums.push(9);                 // add at end
const last = nums.pop();      // remove from end
nums.unshift(0);              // add at start
console.log(nums, last, nums.length, nums.includes(4), nums.indexOf(4));
console.log(nums.slice(1, 3), nums.at(-1));   // slice copies a range; at(-1) = last element
```

## Destructuring: unpack in one line

```ts
const task = { id: 7, title: 'Write tests', owner: { name: 'Asha' }, tags: ['api', 'urgent'] };

const { title, id } = task;                         // pick properties by name
const { owner: { name: ownerName } } = task;        // nested, with rename
const [firstTag, ...otherTags] = task.tags;         // arrays: by position
console.log(title, id, ownerName, firstTag, otherTags);

// Most common in function parameters:
function render({ title, tags = [] }: { title: string; tags?: string[] }) {
  return `${title} [${tags.join(', ')}]`;
}
console.log(render(task));

let a = 1, b = 2;
[a, b] = [b, a];                                    // swap
console.log(a, b);
```

## Spread `...`: copy and combine

```ts
const base = { id: 7, title: 'Draft', done: false };
const updated = { ...base, title: 'Final', done: true };   // copy, then override
console.log(base, updated);

const xs = [1, 2], ys = [3, 4];
const all = [...xs, ...ys, 5];
console.log(all, Math.max(...all));
```

This pattern, **"copy with changes" instead of mutating**, is everywhere in Angular. Signals and change detection work best with new objects (module 12).

> [!GOTCHA] Spread makes a **shallow** copy. Nested objects are still shared:

```ts
const original = { title: 'A', owner: { name: 'Asha' } };
const copy = { ...original };
copy.title = 'B';                 // fine: top-level property
copy.owner.name = 'CHANGED';      // oops: owner is the SAME object in both
console.log(original);
const deep = structuredClone(original);   // a true deep copy
deep.owner.name = 'Ravi';
console.log(original.owner.name, deep.owner.name);
```

```ts exercise
// Return a NEW array where the task with the given id has done: true.
// Do not mutate the input array or the task objects.
interface Task { id: number; title: string; done: boolean }

function markDone(tasks: Task[], id: number): Task[] {
  return tasks;
}
```
```test
const input: Task[] = [{ id: 1, title: 'a', done: false }, { id: 2, title: 'b', done: false }];
const out = markDone(input, 2);
assertEqual(out, [{ id: 1, title: 'a', done: false }, { id: 2, title: 'b', done: true }]);
assert(out !== input, 'must return a new array');
assertEqual(input[1].done, false, 'input task must not be mutated');
assert(out[0] === input[0], 'unchanged tasks can be reused as-is');
```
```ts solution
interface Task { id: number; title: string; done: boolean }

function markDone(tasks: Task[], id: number): Task[] {
  return tasks.map(t => (t.id === id ? { ...t, done: true } : t));
}
```

```quiz
`const { name, ...rest } = { name: 'A', age: 3, city: 'Pune' };` What's `rest`?
* `{ age: 3, city: 'Pune' }`
- `['age', 'city']`
- undefined
? The rest pattern collects the remaining properties into a new object.

`const b = { ...a }` where `a.owner` is an object. Changing `b.owner.name` also changes `a.owner.name`?
* Yes, spread is shallow
- No, spread is a deep copy
? Only the top level is copied. Nested objects are shared. Use structuredClone for a deep copy.
```

=== js-array-methods | Array methods: map, filter, reduce | 16 | core
If you know Java streams, you already know these. The difference is that they're **methods directly on arrays**, and they're **eager** (no `.stream()`, no `.toList()`).

```ts
interface Task { title: string; owner: string; points: number; done: boolean }
const tasks: Task[] = [
  { title: 'Login API', owner: 'asha', points: 5, done: true },
  { title: 'Login UI', owner: 'ravi', points: 3, done: false },
  { title: 'DB schema', owner: 'asha', points: 8, done: false },
  { title: 'CI pipeline', owner: 'meera', points: 2, done: false },
];

const openTitles = tasks
  .filter(t => !t.done)
  .map(t => t.title);
console.log(openTitles);

const openPoints = tasks.filter(t => !t.done).reduce((sum, t) => sum + t.points, 0);
console.log('open points:', openPoints);

console.log(tasks.find(t => t.owner === 'ravi')?.title);
console.log(tasks.findIndex(t => t.points > 5));
console.log(tasks.some(t => t.done), tasks.every(t => t.points > 0));
tasks.forEach((t, i) => console.log(i, t.title));
```

| Java stream | JS array | Returns |
|---|---|---|
| `filter(p)` | `filter(p)` | new array |
| `map(f)` | `map(f)` | new array |
| `flatMap(f)` | `flatMap(f)` | new array |
| `reduce(id, f)` | `reduce(f, initial)` | a value (note the order of arguments) |
| `findFirst()` after filter | `find(p)` | element or `undefined` |
| `anyMatch` / `allMatch` | `some` / `every` | boolean |
| `sorted(cmp)` | `toSorted(cmp)` (or `sort`, see gotcha) | new array |
| `collect(joining(", "))` | `join(', ')` | string |
| `count()` | `.length` | number |

## Grouping with reduce (or Object.groupBy)

```ts
interface Task { title: string; owner: string; points: number }
const tasks: Task[] = [
  { title: 'A', owner: 'asha', points: 5 },
  { title: 'B', owner: 'ravi', points: 3 },
  { title: 'C', owner: 'asha', points: 8 },
];

const pointsByOwner = tasks.reduce<Record<string, number>>((acc, t) => {
  acc[t.owner] = (acc[t.owner] ?? 0) + t.points;
  return acc;
}, {});
console.log(pointsByOwner);

const byOwner = new Map<string, string[]>();
for (const t of tasks) byOwner.set(t.owner, [...(byOwner.get(t.owner) ?? []), t.title]);
console.log(byOwner);
```

## The `sort` gotcha

```ts
const nums = [10, 9, 1, 100];
const sortedWrong = [...nums].sort();             // default sort compares as STRINGS
const sortedRight = nums.toSorted((a, b) => a - b); // comparator: negative/zero/positive, like Java
console.log(sortedWrong, sortedRight, nums);

const words = ['pear', 'Apple', 'banana'];
console.log(words.toSorted((a, b) => a.localeCompare(b)));
```

> [!GOTCHA] `array.sort()` **mutates** the array in place, *and* without a comparator it sorts numbers as text (`[1, 10, 100, 9]`). Prefer `toSorted(cmp)`, which returns a new array. The same goes for `reverse()` → `toReversed()`.

## Loops still exist

```ts
const ids = [3, 1, 2];
for (const id of ids) console.log('id', id);           // for...of: VALUES (like Java's enhanced for)
for (const i in ids) console.log('index', i);          // for...in: KEYS, as strings. Rarely what you want
for (let i = 0; i < ids.length; i++) if (ids[i] === 1) break;
```

```ts exercise
interface Order { customer: string; amount: number; paid: boolean }

// Same exercise as the Java streams one: customers whose total PAID amount is >= min,
// sorted by that total, highest first.
function bigSpenders(orders: Order[], min: number): string[] {
  return [];
}
```
```test
const orders: Order[] = [
  { customer: 'ann', amount: 50, paid: true }, { customer: 'bob', amount: 300, paid: true },
  { customer: 'ann', amount: 80, paid: true }, { customer: 'cy', amount: 500, paid: false },
  { customer: 'cy', amount: 20, paid: true }, { customer: 'bob', amount: 10, paid: false },
];
assertEqual(bigSpenders(orders, 100), ['bob', 'ann']);
assertEqual(bigSpenders(orders, 1000), []);
assertEqual(bigSpenders(orders, 0).length, 3);
```
```ts solution
interface Order { customer: string; amount: number; paid: boolean }

function bigSpenders(orders: Order[], min: number): string[] {
  const totals = new Map<string, number>();
  for (const o of orders.filter(o => o.paid)) {
    totals.set(o.customer, (totals.get(o.customer) ?? 0) + o.amount);
  }
  return [...totals.entries()]
    .filter(([, total]) => total >= min)
    .toSorted((a, b) => b[1] - a[1])
    .map(([customer]) => customer);
}
```

```quiz
`[3, 20, 100].sort()` returns...
- [3, 20, 100]
* [100, 20, 3]
- [3, 100, 20]
? Without a comparator, elements are compared as strings: "100" < "20" < "3". Always pass `(a, b) => a - b` for numbers.

What does `tasks.find(t => t.id === 99)` return when nothing matches?
- null
* undefined
- It throws
? find returns undefined when there's no match, so handle it with ?. or ??.

Are JS array methods lazy like Java streams?
- Yes
* No: each map or filter runs immediately and builds a new array
? They're eager. RxJS observables (module 11) are the lazy, push-based relative.
```

=== js-classes-this | Classes and the `this` trap | 14
Classes in JS/TS will feel familiar:

```ts
class Task {
  static created = 0;
  private done = false;                 // TypeScript access modifiers: private, protected, public

  constructor(public readonly id: number, public title: string) {  // parameter properties (TS shorthand)
    Task.created++;
  }

  complete(): void { this.done = true; }
  get isDone(): boolean { return this.done; }     // a getter: accessed like a property
  toString() { return `Task#${this.id}(${this.title}${this.done ? ', done' : ''})`; }
}

const t = new Task(1, 'Write tests');
t.complete();
console.log(String(t), t.isDone, Task.created);
console.log(t);

class Bug extends Task {
  constructor(id: number, title: string, public severity: 'low' | 'high') {
    super(id, title);
  }
  override toString() { return `[${this.severity}] ${super.toString()}`; }
}
console.log(String(new Bug(2, 'Crash on save', 'high')));
```

> [!JAVA] `constructor(public readonly id: number, public title: string)` declares **and** assigns the fields in one go. In Java you'd write the fields, the constructor parameters and the `this.x = x` lines separately. Angular services use this constantly in older code (`constructor(private http: HttpClient) {}`).

> [!NOTE] TypeScript's `private` is checked at **compile time only**. At runtime it's an ordinary property. JavaScript's own `#field` syntax is truly private at runtime. In Angular code you'll mostly see `private`, and `#` in newer code.

## The `this` trap

In Java, `this` always means the current object. In JavaScript, inside a regular `function`, `this` depends on **how the function is called**. Pass a method somewhere as a callback and `this` gets lost:

```ts throws
class Counter {
  count = 0;
  increment() {
    this.count++;
    console.log('count is', this.count);
  }
}
const c = new Counter();
c.increment();                       // fine: called as c.increment()
const detached = c.increment;        // grab the method without its object...
detached();                          // ...and `this` is undefined → crash
```

**Arrow functions don't have their own `this`.** They use the `this` of the place where they're written. That makes them the fix:

```ts
class Counter {
  count = 0;
  increment = () => {                // arrow function as a class field: `this` is always this instance
    this.count++;
    console.log('count is', this.count);
  };
}
const c = new Counter();
const detached = c.increment;
detached();
detached();
[1, 2].forEach(() => c.increment());   // or wrap the call in an arrow at the call site
```

In Angular you'll mostly be fine. Template event bindings like `(click)="save()"` call methods on the component correctly. The trap shows up when you pass a method as a callback yourself: `setTimeout(this.refresh, 1000)` breaks, `setTimeout(() => this.refresh(), 1000)` works.

```quiz
`setTimeout(this.save, 100)` inside a class method. When save runs, what's `this`?
- The class instance
* Not the instance (undefined in strict mode), because the method was passed without its object
? Use an arrow: `setTimeout(() => this.save(), 100)`.

What does `constructor(private http: HttpClient) {}` do in TypeScript?
- Nothing; it's a comment
* Declares a private field `http` and assigns the constructor argument to it
- Calls the HttpClient constructor
? That's a parameter property: TS shorthand for declaring and initialising a field.
```

=== js-modules | Modules, imports and npm | 10
Every `.ts` file in an Angular app is a **module**. Nothing is shared unless it's `export`ed, and you `import` what you need.

```ts static
// task.model.ts
export interface Task {
  id: number;
  title: string;
}
export const MAX_TITLE = 120;
export function isValidTitle(t: string) { return t.trim().length > 0 && t.length <= MAX_TITLE; }

// task.service.ts
import { Task, isValidTitle } from './task.model';        // relative path: your own files
import { HttpClient } from '@angular/common/http';        // bare name: an npm package
import { Observable, map } from 'rxjs';
import * as utils from './utils';                          // everything, as a namespace

export class TaskService { ... }
```

| JS | Java |
|---|---|
| `export` | `public` |
| not exported | package-private-ish: invisible outside the file |
| `import { X } from './x'` | `import com.acme.X;` |
| `'./x'` (relative) | same package / your code |
| `'@angular/core'` (bare) | a dependency from Maven Central (here from `node_modules`) |
| `export default` | — (Angular style avoids default exports) |

## npm in five commands

```bash
npm install                 # install everything in package.json (like mvn dependency:resolve)
npm install date-fns        # add a runtime dependency  → "dependencies"
npm install -D prettier     # add a dev-only tool        → "devDependencies"
npm run build               # run a script defined in package.json
npm ci                      # clean install exactly from package-lock.json (use in CI)
```

```json static
{
  "name": "taskflow-ui",
  "scripts": {
    "start": "ng serve",
    "build": "ng build",
    "test": "ng test"
  },
  "dependencies": {
    "@angular/core": "^20.0.0",
    "rxjs": "~7.8.0"
  },
  "devDependencies": {
    "@angular/cli": "^20.0.0",
    "typescript": "~5.8.0"
  }
}
```

`^20.0.0` means "20.x, any minor or patch". `~7.8.0` means "7.8.x, patches only". The exact resolved versions are locked in `package-lock.json`, which **you commit**.

> [!TIP] Upgrading Angular? Use `ng update @angular/core @angular/cli`. It runs automatic code migrations between versions. It's much safer than bumping version numbers in package.json by hand.

```quiz
`import { Task } from './task.model'` vs `import { Component } from '@angular/core'`. What's the difference?
* './' is a file in your project; '@angular/core' is a package resolved from node_modules
- No difference
- './' imports are slower
? Relative paths point to your own files. Bare specifiers resolve to installed npm packages.

Should package-lock.json be committed?
* Yes, so every machine and CI installs exactly the same versions
- No, it's generated
? It pins the full dependency tree for reproducible installs (npm ci relies on it).
```
