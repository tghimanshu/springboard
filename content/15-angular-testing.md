=== angular-unit-tests | Unit testing services and components | 16 | core
`ng test` runs your unit tests. New projects use **Vitest**; older ones use **Jasmine + Karma**, or Jest. The test syntax is almost identical across all three:

| Concept | Vitest / Jest | Jasmine | JUnit 5 |
|---|---|---|---|
| Group | `describe('TaskService', () => {…})` | same | test class |
| Test | `it('adds a task', () => {…})` | same | `@Test` method |
| Setup | `beforeEach(() => {…})` | same | `@BeforeEach` |
| Assert | `expect(x).toBe(3)` / `toEqual({...})` | same | `assertThat(x).isEqualTo(3)` |
| Mock fn | `vi.fn()` / `jest.fn()` | `jasmine.createSpy()` | `mock()` |

## Here's the shape, running

The course provides `assertEqual` instead of `expect`, and a ten-line `describe`/`it`, but the structure is the same as a real spec file:

```ts
const results: string[] = [];
function describe(name: string, body: () => void) { console.log(name); body(); }
function it(name: string, body: () => void) {
  try { body(); console.log(`  ✓ ${name}`); results.push('pass'); }
  catch (e) { console.log(`  ✗ ${name}: ${(e as Error).message}`); results.push('fail'); }
}

// --- code under test: pure logic, extracted from a component ---
interface Task { id: number; title: string; done: boolean }
function visible(tasks: Task[], filter: 'all' | 'open' | 'done'): Task[] {
  return filter === 'all' ? tasks : tasks.filter(t => (filter === 'done') === t.done);
}

// --- the spec ---
describe('visible()', () => {
  const tasks: Task[] = [{ id: 1, title: 'a', done: true }, { id: 2, title: 'b', done: false }];
  it('returns everything for "all"', () => assertEqual(visible(tasks, 'all').length, 2));
  it('returns only open tasks', () => assertEqual(visible(tasks, 'open').map(t => t.id), [2]));
  it('returns only done tasks', () => assertEqual(visible(tasks, 'done').map(t => t.id), [1]));
  it('does not mutate the input', () => { visible(tasks, 'open'); assertEqual(tasks.length, 2); });
});
console.log(results.filter(r => r === 'pass').length + '/' + results.length + ' passed');
```

## Testing a service that uses HttpClient

```ts static
// task.service.spec.ts
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';

describe('TaskService', () => {
  let service: TaskService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],   // a fake backend
    });
    service = TestBed.inject(TaskService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());          // fail if any request wasn't expected

  it('GETs a task by id', () => {
    let result: TaskDto | undefined;
    service.get(42).subscribe(t => (result = t));

    const req = http.expectOne('/api/tasks/42');                      // assert the URL...
    expect(req.request.method).toBe('GET');                           // ...and the method
    req.flush({ id: 42, title: 'Ship it', done: false });             // respond with fake JSON

    expect(result?.title).toBe('Ship it');
  });

  it('POSTs the body on create', () => {
    service.create({ title: 'New' }).subscribe();
    const req = http.expectOne({ method: 'POST', url: '/api/tasks' });
    expect(req.request.body).toEqual({ title: 'New' });
    req.flush({ id: 1, title: 'New', done: false }, { status: 201, statusText: 'Created' });
  });
});
```

`HttpTestingController` is the Angular equivalent of Spring's `MockRestServiceServer`.

## Testing a component

```ts static
describe('TaskItemComponent', () => {
  it('shows the title and emits on delete', async () => {
    const fixture = TestBed.createComponent(TaskItemComponent);
    fixture.componentRef.setInput('task', { id: 7, title: 'Write tests', done: false });
    fixture.detectChanges();                                        // render

    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Write tests');

    let deletedId: number | undefined;
    fixture.componentInstance.deleted.subscribe(id => (deletedId = id));
    el.querySelector<HTMLButtonElement>('button[aria-label="Delete task"]')!.click();

    expect(deletedId).toBe(7);
  });

  it('uses a fake service', () => {
    TestBed.configureTestingModule({
      providers: [{ provide: TaskService, useValue: { list: () => of({ content: [], page: {} }) } }],
    });
    // ...like @MockitoBean in Spring
  });
});
```

> [!TIP] Find elements the way users do, by text, role or label, rather than by CSS classes that change with every redesign. The **Angular Testing Library** package encourages this: `screen.getByRole('button', { name: 'Delete task' })`.

```quiz
What does `http.verify()` in afterEach check?
* That no unexpected or unhandled HTTP requests were made during the test
- That the server is running
? HttpTestingController fails the test if requests were made that no expectOne matched.

Angular's closest equivalent to Spring's @MockitoBean is...
* Providing a fake in TestBed: `{ provide: TaskService, useValue: fake }`
- HttpTestingController
- fixture.detectChanges
? TestBed providers override what the injector hands out, just as @MockitoBean replaces a bean in the Spring context.
```

=== e2e-quality | End-to-end tests and code quality tools | 10
## End-to-end (E2E) tests

E2E tests drive a **real browser** against the running app: click, type, assert. They're slow and the most realistic. Keep a handful for critical paths such as login, creating a task and checkout.

```ts static
// e2e/tasks.spec.ts (Playwright)
import { test, expect } from '@playwright/test';

test('create a task', async ({ page }) => {
  await page.goto('http://localhost:4200/tasks');
  await page.getByRole('button', { name: 'New task' }).click();
  await page.getByLabel('Title').fill('Write E2E test');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Write E2E test')).toBeVisible();
});
```

**Playwright** and **Cypress** are the common choices. Playwright is the usual pick for new projects.

## The quality toolbelt

| Tool | Frontend | Backend equivalent |
|---|---|---|
| Formatter | **Prettier** | Spotless / IntelliJ formatter |
| Linter | **ESLint** (`ng lint`, via angular-eslint) | Checkstyle, PMD, SpotBugs, Sonar |
| Type checking | `tsc` in strict mode (part of `ng build`) | `javac` |
| Unit tests | Vitest / Jasmine | JUnit + Mockito |
| E2E | Playwright / Cypress | — (or REST Assured for API-level) |
| Bundle size | `ng build` budgets in angular.json | — |

> [!WORK] A typical CI pipeline for a Spring + Angular repo: **lint → type-check/build → unit tests → integration tests (Testcontainers) → E2E smoke tests → build images → deploy**. Knowing where each kind of test sits, and why they're ordered cheap to expensive, is a solid answer to *"how do you ensure quality?"*

```quiz
Why keep E2E tests few?
* They're slow and brittle compared to unit tests; use them for a handful of critical user journeys
- They don't find bugs
? E2E tests give high confidence per test but cost a lot to run and maintain. The pyramid applies on the frontend too.
```
