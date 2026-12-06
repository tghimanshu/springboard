=== reactive-forms | Reactive forms | 18 | core
Angular has two form systems. **Reactive forms** are the standard choice for anything non-trivial: the form's structure lives in TypeScript, where it's typed and testable.

```ts static
// task-form.component.ts
import { Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';

@Component({
  selector: 'app-task-form',
  imports: [ReactiveFormsModule],
  templateUrl: './task-form.component.html',
})
export class TaskFormComponent {
  private fb = inject(FormBuilder).nonNullable;      // nonNullable: reset() goes back to initial values, not null
  private api = inject(TaskService);
  private router = inject(Router);
  saving = signal(false);

  form = this.fb.group({
    title: ['', [Validators.required, Validators.maxLength(120)]],
    description: ['', Validators.maxLength(2000)],
    dueDate: [''],
    priority: ['NORMAL' as 'LOW' | 'NORMAL' | 'HIGH'],
  });

  save() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();                  // reveal every error message
      return;
    }
    this.saving.set(true);
    const value = this.form.getRawValue();            // fully typed: { title: string; description: string; ... }
    this.api.create({ ...value, dueDate: value.dueDate || undefined }).subscribe({
      next: t => this.router.navigate(['/tasks', t.id]),
      error: () => this.saving.set(false),
    });
  }
}
```

```html static
<!-- task-form.component.html -->
<form [formGroup]="form" (ngSubmit)="save()">
  <label>
    Title
    <input formControlName="title" />
  </label>
  @if (form.controls.title.touched && form.controls.title.hasError('required')) {
    <small class="error">Title is required</small>
  }
  @if (form.controls.title.hasError('maxlength')) {
    <small class="error">At most 120 characters</small>
  }

  <label>Due <input type="date" formControlName="dueDate" /></label>

  <select formControlName="priority">
    <option value="LOW">Low</option><option value="NORMAL">Normal</option><option value="HIGH">High</option>
  </select>

  <button type="submit" [disabled]="saving()">Save</button>
</form>
```

## The building blocks

| Class | Represents | Useful members |
|---|---|---|
| `FormControl<T>` | one input | `value`, `valid`, `errors`, `touched`, `dirty`, `setValue()`, `valueChanges` |
| `FormGroup` | an object of controls | `controls.x`, `getRawValue()`, `patchValue()`, `reset()` |
| `FormArray` | a dynamic list of controls | `push()`, `removeAt()`. Think "add another email" |

Every control tracks **state flags**: `valid/invalid`, `touched` (the user has left the field), `dirty` (the user changed the value) and `pending` (an async validator is running). Show errors only once the field is `touched`, so users aren't scolded before they've typed anything.

## Editing existing data

```ts static
ngOnInit() {
  this.api.get(this.id()).subscribe(task => this.form.patchValue(task));   // fill matching fields
}
```

## Template-driven forms (the other style)

```html static
<input [(ngModel)]="query" name="q" required />     <!-- needs FormsModule -->
```

That's fine for a search box or a single toggle. For real forms, reactive forms are easier to validate, test and keep type-safe.

> [!NOTE] Newer Angular versions are introducing **signal-based forms**. If your codebase starts using them, the concepts on this page (controls, validators, touched/dirty) carry over directly.

```quiz
When should a field's error message usually appear?
- Immediately on page load
* After the field is touched (or on submit, via markAllAsTouched)
? Showing errors before the user interacts is noisy. touched means they've visited the field.

What does `form.getRawValue()` give you?
* A typed object with every control's current value (including disabled controls)
- The form's HTML
- Only the valid fields
? With typed reactive forms the result type is inferred from the group definition.
```

=== validation | Validators, sync and async, plus server errors | 14 | core
## Built-in validators

`Validators.required`, `requiredTrue`, `minLength(n)`, `maxLength(n)`, `min(n)`, `max(n)`, `email`, `pattern(regex)`. They match Bean Validation's `@NotBlank`, `@Size`, `@Min`, `@Email` and `@Pattern`. Keep the two sides consistent.

## A custom validator is just a function

It receives the control and returns `null` (valid) or an **errors object**. Here's the logic running on its own:

```ts
type ValidationErrors = Record<string, unknown>;
interface Ctrl<T> { value: T }                               // the bit of AbstractControl we need

// Field-level: no weekend due dates
function notWeekend(control: Ctrl<string>): ValidationErrors | null {
  if (!control.value) return null;                          // empty is required's job, not ours
  const day = new Date(control.value + 'T00:00:00Z').getUTCDay();
  return day === 0 || day === 6 ? { weekend: { day: day === 0 ? 'Sunday' : 'Saturday' } } : null;
}

// Validator FACTORY: configurable, like Validators.maxLength(120)
function forbiddenWords(words: string[]) {
  return (control: Ctrl<string>): ValidationErrors | null => {
    const hit = words.find(w => control.value.toLowerCase().includes(w));
    return hit ? { forbidden: { word: hit } } : null;
  };
}

// Group-level: compare two fields
function passwordsMatch(group: Ctrl<{ password: string; confirm: string }>): ValidationErrors | null {
  return group.value.password === group.value.confirm ? null : { mismatch: true };
}

console.log(notWeekend({ value: '2026-03-14' }), notWeekend({ value: '2026-03-16' }));
console.log(forbiddenWords(['asap', 'urgent!!'])({ value: 'Fix ASAP please' }));
console.log(passwordsMatch({ value: { password: 'a', confirm: 'b' } }));
```

```ts static
// wiring them into a real form
form = this.fb.group({
  title: ['', [Validators.required, forbiddenWords(['asap'])]],
  dueDate: ['', notWeekend],
  password: [''],
  confirm: [''],
}, { validators: passwordsMatch });

// template
@if (form.controls.dueDate.hasError('weekend')) {
  <small>Due date falls on a {{ form.controls.dueDate.getError('weekend').day }}</small>
}
```

## Async validators: ask the server

```ts static
export function uniqueTitle(api: TaskService): AsyncValidatorFn {
  return control => timer(400).pipe(                         // debounce
    switchMap(() => api.titleExists(control.value)),         // GET /api/tasks/exists?title=…
    map(exists => (exists ? { taken: true } : null)),
    catchError(() => of(null)),                              // don't block the form if the check fails
  );
}
// title: ['', { validators: [Validators.required], asyncValidators: [uniqueTitle(this.api)], updateOn: 'blur' }]
```

## Showing server-side validation errors

Your Spring `@RestControllerAdvice` (module 04) returns `{"errors": {"title": "must not be blank"}}`. Map those onto the matching controls so they appear just like client-side errors:

```ts static
error: (err: HttpErrorResponse) => {
  const fieldErrors: Record<string, string> = err.error?.errors ?? {};
  for (const [field, message] of Object.entries(fieldErrors)) {
    this.form.get(field)?.setErrors({ server: message });
  }
}
// template: @if (form.controls.title.hasError('server')) { <small>{{ form.controls.title.getError('server') }}</small> }
```

> [!WORK] This round trip is a great story for interviews: *"Validation is duplicated on purpose. Angular validators give instant feedback, Bean Validation on the DTO is the real gate, and the global exception handler returns field errors in one shape that the form maps back onto its controls."*

```quiz
What must a sync validator return when the value is valid?
- true
* null
- an empty string
? null means "no errors". Any object is treated as an errors map.

Why do custom validators usually return null for an empty value?
* So they compose with Validators.required, which owns the "missing" case; otherwise an optional field couldn't be left blank
- Empty values can't be validated
? Single-responsibility validators combine cleanly.
```

=== lifecycle-cd | Lifecycle hooks and change detection | 14
## Lifecycle hooks

| Hook | When | Typical use |
|---|---|---|
| `constructor` | instance created | `inject()` dependencies. Inputs aren't set yet! |
| `ngOnInit` | after the first inputs are set | initial data loading that needs inputs |
| `ngOnChanges(changes)` | an `@Input` changed (decorator inputs) | react to input changes. With signal inputs, use `computed`/`effect` instead |
| `ngAfterViewInit` | the component's view (and children) is rendered | access `viewChild` elements, third-party widgets |
| `ngOnDestroy` | just before removal | cleanup: timers, manual subscriptions |

```ts static
export class TaskDetailComponent implements OnInit, OnDestroy {
  @Input() taskId!: number;          // classic input: undefined in the constructor!
  private timer?: ReturnType<typeof setInterval>;

  ngOnInit() {
    this.load(this.taskId);          // inputs are available here
    this.timer = setInterval(() => this.refresh(), 30_000);
  }

  ngOnDestroy() {
    clearInterval(this.timer);       // otherwise it keeps running after the user leaves
  }
}

// Modern alternative to ngOnDestroy for cleanup
constructor() {
  inject(DestroyRef).onDestroy(() => console.log('bye'));
  interval(30_000).pipe(takeUntilDestroyed()).subscribe(() => this.refresh());
}
```

> [!JAVA] It's like Spring's bean lifecycle: `constructor` → `@PostConstruct` (≈ `ngOnInit`) → … → `@PreDestroy` (≈ `ngOnDestroy`).

## Change detection: how the screen updates

Angular must figure out *when* to re-render. There are two models, and you'll meet both:

| | zone.js (classic) | Zoneless + signals (modern) |
|---|---|---|
| How Angular knows something changed | zone.js patches every async API (clicks, timers, HTTP) and runs change detection after **any** of them | signals notify Angular exactly which components read a changed value |
| Default in | projects created before ~v20/21 | new projects in recent versions |
| Cost | checks the component tree often | updates only what changed |

**OnPush** is the classic optimisation, and you'll see it in many codebases:

```ts static
@Component({
  selector: 'app-task-item',
  changeDetection: ChangeDetectionStrategy.OnPush,   // only re-check when inputs change (by reference),
  template: `…`,                                     // an event fires in this component, or a signal/async pipe it reads updates
})
export class TaskItemComponent { … }
```

With OnPush, **mutating** an input object (`task.done = true`) won't refresh the child, because the reference didn't change. That's the same lesson as signals: **update immutably**.

> [!GOTCHA] "I changed the data but the screen didn't update" almost always means one of three things: you mutated an object or array in place instead of replacing it; you set a plain field inside a callback in a zoneless or OnPush component (use a signal); or you updated a *copy* of the data, not the one the template reads.

```quiz
Why does the classic `@Input() taskId` show undefined in the constructor?
* Inputs are set after construction. Use ngOnInit (or signal inputs with computed/effect)
- Inputs only work in templates
? Angular creates the instance first, then assigns inputs, then calls ngOnInit.

An OnPush child receives `[task]="task"` and the parent does `task.title = 'new'`. Does the child update?
- Yes
* No: the input reference is unchanged, so OnPush skips it. Create a new object
? OnPush compares inputs by reference. Immutable updates make changes visible.
```

=== legacy-angular | Reading older Angular code at work | 14 | core
Many company codebases were started years ago. You need to **read** the older style fluently, even if you write new code in the modern one.

| You'll see (older) | Modern equivalent |
|---|---|
| `@NgModule({ declarations, imports, providers })` | standalone components with their own `imports` |
| `*ngIf="cond; else other"` | `@if (cond) { } @else { }` |
| `*ngFor="let t of tasks; trackBy: trackById"` | `@for (t of tasks; track t.id) { }` |
| `[ngSwitch]` / `*ngSwitchCase` | `@switch` / `@case` |
| `[ngClass]="{done: t.done}"` | `[class.done]="t.done"` (both still valid) |
| `@Input() x` / `@Output() y = new EventEmitter()` | `x = input()` / `y = output()` |
| `constructor(private svc: TaskService) {}` | `private svc = inject(TaskService)` |
| `BehaviorSubject` state + `async` pipe | `signal` / `computed` |
| `ngOnDestroy` + `Subject` + `takeUntil` | `takeUntilDestroyed()` |
| `HTTP_INTERCEPTORS` class interceptors | functional `HttpInterceptorFn` |
| `RouterModule.forRoot(routes)` in AppModule | `provideRouter(routes)` in app.config.ts |
| `loadChildren: () => import('./x.module').then(m => m.XModule)` | `loadComponent` / child route arrays |
| `.subscribe()` in `ngOnInit` storing into fields | `toSignal(...)` |

## A complete legacy component, annotated

```ts static
@Component({
  selector: 'app-task-list',
  templateUrl: './task-list.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TaskListComponent implements OnInit, OnDestroy {
  @Input() ownerId!: number;                              // ! = "assigned later" (definite assignment)
  @Output() selected = new EventEmitter<Task>();

  tasks$!: Observable<Task[]>;
  private destroy$ = new Subject<void>();

  constructor(private taskService: TaskService, private route: ActivatedRoute) {}

  ngOnInit(): void {
    this.tasks$ = this.route.queryParamMap.pipe(
      map(p => p.get('status') ?? 'OPEN'),
      switchMap(status => this.taskService.findByOwner(this.ownerId, status)),
      takeUntil(this.destroy$),
    );
  }

  trackById(_: number, t: Task) { return t.id; }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
```

```html static
<ul *ngIf="tasks$ | async as tasks; else loading">
  <li *ngFor="let t of tasks; trackBy: trackById" (click)="selected.emit(t)" [ngClass]="{ done: t.done }">
    {{ t.title }}
  </li>
</ul>
<ng-template #loading><app-spinner></app-spinner></ng-template>
```

Every piece of that maps onto something from modules 11–13. It's the same concepts with older syntax.

## Migrating safely

Angular ships automated **schematics** for most of these changes. Run them per feature, review the diff and run the tests:

```bash
ng update @angular/core @angular/cli                         # version upgrades + automatic migrations
ng generate @angular/core:control-flow                        # *ngIf/*ngFor → @if/@for
ng generate @angular/core:standalone                          # NgModules → standalone (multi-step)
ng generate @angular/core:inject                              # constructor injection → inject()
ng generate @angular/core:signal-input-migration              # @Input → input()
```

> [!WORK] When you join a team, **match the existing style** in the files you touch, and propose migrations as separate, reviewed PRs. Mixing three styles in one file is worse than either style on its own.

```quiz
`*ngFor="let t of tasks; trackBy: trackById"` corresponds to which modern syntax?
* `@for (t of tasks; track t.id) { … }`
- `@if (tasks) { … }`
- `[ngFor]="tasks"`
? The new control flow puts tracking inline. It's required now, and optional (but recommended) in the old syntax.

In an NgModule-based app, where must a component be listed before it can be used in templates?
* In some NgModule's `declarations` (and exported if another module uses it)
- In app.routes.ts
- Nowhere
? Before standalone components, every component belonged to exactly one NgModule.
```
