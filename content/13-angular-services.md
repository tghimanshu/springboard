=== services-di | Services and dependency injection | 16 | core
You already know this from Spring. Angular's DI works the same way at heart: classes declare what they need, and an **injector** creates and shares the instances.

```ts static
// task.service.ts
import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';

@Injectable({ providedIn: 'root' })        // one shared instance for the whole app (a singleton)
export class TaskService {
  private http = inject(HttpClient);       // ask the injector for a dependency

  getAll() {
    return this.http.get<TaskDto[]>('/api/tasks');
  }
}

// task-page.component.ts
@Component({ ... })
export class TaskPageComponent {
  private taskService = inject(TaskService);    // injected, never `new TaskService()`
}
```

## Side by side with Spring

| Spring | Angular |
|---|---|
| `@Service` / `@Component` | `@Injectable({ providedIn: 'root' })` |
| Constructor injection | `inject(X)` in a field initialiser (or constructor injection in older code) |
| Singleton scope (default) | `providedIn: 'root'` → singleton |
| `@Bean` in a `@Configuration` | `providers: [...]` in `app.config.ts` |
| Interface + `@Primary` / `@Qualifier` | `InjectionToken` + `{ provide: X, useClass/useValue/useFactory }` |
| `ApplicationContext` | the injector hierarchy |

```ts static
// Two equivalent styles. Modern code uses inject():
export class TaskPageComponent {
  private taskService = inject(TaskService);
}
// ...older code uses constructor parameter properties (module 08):
export class TaskPageComponent {
  constructor(private taskService: TaskService) {}
}
```

## Configuration values: InjectionToken

```ts static
// api.config.ts
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL');

// app.config.ts
providers: [{ provide: API_BASE_URL, useValue: environment.apiUrl }]

// anywhere
private baseUrl = inject(API_BASE_URL);
```

## Scope: root vs component

`providedIn: 'root'` gives one instance app-wide. Listing a service in a component's `providers: [TaskFormState]` gives **each component instance its own copy**, destroyed with the component. That's handy for per-screen state such as a form wizard.

## Why it matters: testability (again)

Because components get services from the injector, tests can swap in fakes. Here's the idea in plain TypeScript: a service depends on an "HTTP" abstraction, and the test passes a fake:

```ts
import { Observable, of, map } from 'rxjs';

interface TaskDto { id: number; title: string; done: boolean }
interface Http { get<T>(url: string): Observable<T> }        // the slice of HttpClient we use

class TaskService {
  constructor(private http: Http) {}
  openTitles(): Observable<string[]> {
    return this.http.get<TaskDto[]>('/api/tasks').pipe(
      map(ts => ts.filter(t => !t.done).map(t => t.title)),
    );
  }
}

// a fake "backend" for a test
const fakeHttp: Http = {
  get: <T>(url: string) => {
    console.log('fake GET', url);
    return of([{ id: 1, title: 'API', done: true }, { id: 2, title: 'UI', done: false }] as unknown as T);
  },
};

new TaskService(fakeHttp).openTitles().subscribe(titles => console.log(titles));
```

> [!WORK] Angular DI interview questions mirror Spring's: *"What does providedIn: 'root' mean?"* (an app-wide singleton, tree-shakable). *"How do you provide a different implementation in tests?"* (`TestBed.configureTestingModule({ providers: [{ provide: TaskService, useValue: fake }] })`). *"What's the difference between providing in root and in a component?"* (singleton vs one instance per component).

```quiz
What is Angular's `@Injectable({ providedIn: 'root' })` closest to in Spring?
* A @Service singleton bean
- A @RestController
- A prototype-scoped bean
? Root-provided services are app-wide singletons, created on first injection.

A component lists `providers: [WizardState]`. Two instances of that component are on screen. How many WizardState instances?
- 1
* 2, one per component instance
? Component-level providers create a new instance for each component instance.
```

=== http-client | HttpClient: talking to Spring | 18 | core
Register it once in `app.config.ts` with `provideHttpClient()`. Then a service wraps every call to your API:

```ts static
// task.model.ts: mirrors the Spring DTOs (module 09)
export interface TaskDto { id: number; title: string; description: string | null; dueDate: string | null; done: boolean }
export interface CreateTaskRequest { title: string; description?: string; dueDate?: string }
export interface Page<T> { content: T[]; page: { size: number; number: number; totalElements: number; totalPages: number } }
```

```ts static
// task.service.ts
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class TaskService {
  private http = inject(HttpClient);
  private base = '/api/tasks';

  list(page = 0, size = 20, status?: string): Observable<Page<TaskDto>> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (status) params = params.set('status', status);
    return this.http.get<Page<TaskDto>>(this.base, { params });   // GET /api/tasks?page=0&size=20
  }

  get(id: number): Observable<TaskDto> {
    return this.http.get<TaskDto>(`${this.base}/${id}`);
  }

  create(body: CreateTaskRequest): Observable<TaskDto> {
    return this.http.post<TaskDto>(this.base, body);               // JSON body, Content-Type set for you
  }

  update(id: number, body: Partial<TaskDto>): Observable<TaskDto> {
    return this.http.patch<TaskDto>(`${this.base}/${id}`, body);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}
```

Each method maps one-to-one onto a `@GetMapping`/`@PostMapping`/... in your Spring `TaskController`. That's the whole contract between the two apps.

## Using it in a component

```ts static
@Component({
  selector: 'app-task-page',
  imports: [TaskItemComponent],
  template: `
    @if (error()) { <p class="error">{{ error() }}</p> }
    @for (t of tasks(); track t.id) {
      <app-task-item [task]="t" (deleted)="remove(t.id)" />
    } @empty { <p>No tasks.</p> }
    <button (click)="add('New task')" [disabled]="saving()">Add</button>
  `,
})
export class TaskPageComponent {
  private api = inject(TaskService);
  tasks = signal<TaskDto[]>([]);
  error = signal<string | null>(null);
  saving = signal(false);

  constructor() {
    this.api.list().subscribe({
      next: page => this.tasks.set(page.content),
      error: () => this.error.set('Could not load tasks'),
    });
  }

  add(title: string) {
    this.saving.set(true);
    this.api.create({ title }).subscribe({
      next: created => this.tasks.update(ts => [created, ...ts]),
      error: (err: HttpErrorResponse) => this.error.set(err.error?.detail ?? 'Save failed'),
      complete: () => this.saving.set(false),
    });
  }

  remove(id: number) {
    this.api.delete(id).subscribe(() => this.tasks.update(ts => ts.filter(t => t.id !== id)));
  }
}
```

## Or let signals do the subscribing

```ts static
export class TaskPageComponent {
  private api = inject(TaskService);
  // toSignal subscribes now and unsubscribes when the component is destroyed
  tasks = toSignal(this.api.list().pipe(map(p => p.content)), { initialValue: [] });
}
```

Newer Angular also has `httpResource()`, which declares a request as a signal-based resource with built-in `value()`, `isLoading()` and `error()`. Check whether your Angular version has it stable before you depend on it.

## Errors: HttpErrorResponse

Non-2xx responses arrive in the **error** callback as an `HttpErrorResponse`:

| Property | Contains |
|---|---|
| `status` | 400, 404, 500… (`0` = network error or CORS block) |
| `error` | the parsed response body: your Spring **Problem Details** (`detail`, `errors`…) |
| `message` | a generic Angular message (don't show it to users) |

So a validation failure from the `@RestControllerAdvice` in module 04 reaches Angular as `err.error.errors.title === 'must not be blank'`, ready to display next to the input.

> [!GOTCHA] Status **0** with no body usually means the request never got a real response: the server is down, there's a CORS problem, or the request was blocked. Check the browser console and the Network tab. It's not a Spring bug.

```quiz
`this.http.get<TaskDto[]>('/api/tasks')` is written in a service but no one subscribes. Is a request sent?
- Yes
* No, HttpClient observables are cold: the request fires on subscribe
? Something has to subscribe: the component, the async pipe, or toSignal.

Spring returns 400 with a Problem Details body. Where do you find `errors.title` in Angular?
- err.message
* err.error.errors.title (err.error is the parsed response body)
- err.status.title
? HttpErrorResponse.error holds the response body that the server sent.
```

=== interceptors | Interceptors: auth headers and global errors | 14 | core
An interceptor sees **every** HTTP request and response. It's the frontend counterpart of a servlet filter. It's the standard place to add the JWT header, a correlation ID, global error handling and loading indicators.

## See the idea run: a chain of functions

Each interceptor gets the request and a `next` function, and can change the request before passing it on, or change the response on the way back:

```ts
import { Observable, of, tap, map, catchError, throwError } from 'rxjs';

interface Req { url: string; headers: Record<string, string> }
interface Res { status: number; body: unknown }
type Next = (req: Req) => Observable<Res>;
type Interceptor = (req: Req, next: Next) => Observable<Res>;

// the "server"
const backend: Next = req => {
  console.log('  → server got', req.url, req.headers);
  return req.headers['Authorization'] ? of({ status: 200, body: ['task A'] }) : throwError(() => ({ status: 401 }));
};

const auth: Interceptor = (req, next) =>
  next({ ...req, headers: { ...req.headers, Authorization: 'Bearer abc123' } });   // requests are immutable: copy

const timing: Interceptor = (req, next) => {
  const t0 = Date.now();
  return next(req).pipe(tap(() => console.log(`  ⏱ ${req.url} took ${Date.now() - t0} ms`)));
};

const errors: Interceptor = (req, next) =>
  next(req).pipe(catchError(err => {
    console.log(`  ⚠ global handler: HTTP ${err.status}`);
    return throwError(() => err);
  }));

// chain them: first interceptor in the list runs first on the way out
const chain = (list: Interceptor[], last: Next): Next =>
  list.reduceRight<Next>((next, icpt) => req => icpt(req, next), last);

console.log('with auth:');
chain([errors, timing, auth], backend)({ url: '/api/tasks', headers: {} }).subscribe(r => console.log('  result', r.body));
console.log('without auth:');
chain([errors, timing], backend)({ url: '/api/tasks', headers: {} }).subscribe({ error: () => console.log('  component sees the error too') });
```

## The real thing

```ts static
// auth.interceptor.ts
import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(AuthService).token();                       // a signal holding the JWT
  if (!token || !req.url.startsWith('/api')) return next(req);     // never leak tokens to third parties
  return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};

// error.interceptor.ts
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const toast = inject(ToastService);
  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401) router.navigate(['/login']);
      else if (err.status >= 500 || err.status === 0) toast.show('Server problem, please try again');
      return throwError(() => err);           // re-throw so the component can still react
    }),
  );
};

// app.config.ts
provideHttpClient(withInterceptors([authInterceptor, errorInterceptor]))
```

> [!NOTE] Older codebases use **class-based** interceptors: `@Injectable() class AuthInterceptor implements HttpInterceptor { intercept(req, next) {...} }`, registered with `{ provide: HTTP_INTERCEPTORS, useClass: AuthInterceptor, multi: true }`. Same idea.

> [!GOTCHA] `HttpRequest` objects are **immutable**. `req.headers.set(...)` returns a new headers object and changes nothing. Always use `req.clone({...})`.

```quiz
Where should the code that adds `Authorization: Bearer <token>` to every API call live?
- In every service method
* In an HTTP interceptor
- In the component templates
? One interceptor covers every request and keeps the token logic in one place.

Inside an interceptor, how do you add a header?
- req.headers.set('X', '1')
* next(req.clone({ setHeaders: { X: '1' } }))
? Requests are immutable. clone produces a modified copy.
```

=== routing | Routing and navigation | 16 | core
A **single-page app** never reloads the page. The router swaps components in and out based on the URL.

```ts static
// app.routes.ts
import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', redirectTo: 'tasks', pathMatch: 'full' },
  { path: 'tasks', component: TaskListComponent, title: 'Tasks' },
  { path: 'tasks/new', component: TaskFormComponent },
  { path: 'tasks/:id', component: TaskDetailComponent },             // :id is a route parameter
  {
    path: 'admin',
    canActivate: [adminGuard],                                        // next lesson
    loadComponent: () => import('./admin/admin.component').then(m => m.AdminComponent),  // lazy-loaded
  },
  { path: 'login', component: LoginComponent },
  { path: '**', component: NotFoundComponent },                       // wildcard: keep it LAST
];

// app.config.ts
provideRouter(routes, withComponentInputBinding())   // route params can arrive as component inputs
```

```html static
<!-- app.html: the shell -->
<nav>
  <a routerLink="/tasks" routerLinkActive="active">Tasks</a>
  <a [routerLink]="['/tasks', task.id]">Open {{ task.title }}</a>
</nav>
<router-outlet />          <!-- the routed component renders here -->
```

Use `routerLink`, not `href`. A plain `href` reloads the whole app.

## Reading route parameters

```ts static
// With withComponentInputBinding(): the :id param arrives as an input
export class TaskDetailComponent {
  id = input.required<string>();                     // route params are strings!
  private api = inject(TaskService);
  task = toSignal(toObservable(this.id).pipe(switchMap(id => this.api.get(Number(id)))));
}

// Classic style, which you'll see in most existing code
export class TaskDetailComponent {
  private route = inject(ActivatedRoute);
  task$ = this.route.paramMap.pipe(
    map(p => Number(p.get('id'))),
    switchMap(id => this.api.get(id)),               // switchMap: navigating to another id cancels the old request
  );
}
```

## Navigating from code

```ts static
private router = inject(Router);

save() {
  this.api.create(this.form.getRawValue()).subscribe(created =>
    this.router.navigate(['/tasks', created.id]));                    // → /tasks/42
}
search(q: string) {
  this.router.navigate(['/tasks'], { queryParams: { q, page: 0 } });  // → /tasks?q=…&page=0
}
```

## Deep links need server help

Open `https://yourapp.com/tasks/42` directly and the **server** receives `GET /tasks/42`. There's no such file; only `index.html` exists. Every host must fall back to `index.html` for unknown paths, and the Angular router takes it from there. Spring Boot, nginx and GitHub Pages each need that rule (module 16 covers it).

```quiz
Why use `routerLink="/tasks"` instead of `href="/tasks"`?
* routerLink navigates inside the SPA without reloading; href does a full page reload, restarting the app
- href doesn't work in Angular
? A full reload throws away all in-memory state and re-downloads the app.

The route is `tasks/:id`. What's the type of the `id` parameter you receive?
* string. Convert it with Number(id) when you need a number
- number
? URLs are text, so every route and query parameter is a string.

Where must the `**` wildcard route go?
- First
* Last, because routes match in order and ** matches everything
? The router uses the first matching route, so a wildcard placed earlier would swallow all routes after it.
```

=== guards-lazy | Guards and lazy loading | 12
## Guards: may the user go there?

```ts static
// auth.guard.ts: a functional guard
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isLoggedIn() ? true : inject(Router).createUrlTree(['/login']);   // redirect instead of blocking
};

export const adminGuard: CanActivateFn = () =>
  inject(AuthService).hasRole('ADMIN') || inject(Router).createUrlTree(['/forbidden']);

// unsaved-changes protection
export const unsavedChangesGuard: CanDeactivateFn<TaskFormComponent> = component =>
  !component.form.dirty || confirm('Discard unsaved changes?');
```

| Guard | Runs when |
|---|---|
| `canActivate` | entering a route |
| `canActivateChild` | entering any child route |
| `canDeactivate` | **leaving** a route (unsaved forms) |
| `canMatch` | deciding whether a route config even applies (e.g. role-based alternative routes) |
| `resolve` | fetching data **before** the component shows |

> [!GOTCHA] Guards are **UX, not security**. Anyone can open DevTools and skip them, because they're JavaScript running on the user's machine. Real protection is **Spring Security** on the API (module 07). The guard just keeps honest users from seeing a screen that would fail anyway.

## Lazy loading

```ts static
{ path: 'admin', loadComponent: () => import('./admin/admin.component').then(m => m.AdminComponent) },
{ path: 'reports', loadChildren: () => import('./reports/reports.routes').then(m => m.REPORT_ROUTES) },
```

The `import()` makes the build tool split that code into a separate file, downloaded only when the user first visits the route. Most users never open admin, so they never download it. That keeps the initial page fast.

```quiz
An `adminGuard` hides the admin page from non-admins. Is the admin API safe now?
- Yes
* No: guards run in the browser and can be bypassed. The API must enforce roles itself (Spring Security)
? Client-side checks are for user experience. Authorization must happen on the server.

What does `loadComponent: () => import('./admin/admin.component')...` achieve?
* The admin code is split into its own bundle and downloaded only when the route is first visited
- The component loads faster on every page
? Dynamic import enables code splitting, so the initial bundle is smaller.
```
