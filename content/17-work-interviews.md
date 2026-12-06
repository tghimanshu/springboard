=== first-weeks | Your first weeks in a Spring + Angular codebase | 12 | core
Real codebases are bigger and messier than TaskFlow. Here's how to get productive without drowning.

## Day 1–3: get it running and map it

1. **Run both apps locally.** Follow the README, and write down every missing step. Fixing the README is a great first PR.
2. **Find the entry points.**
   - Backend: the `@SpringBootApplication` class, `application*.yml`, the `pom.xml` dependencies (they tell you the stack: JPA? Kafka? Security?)
   - Frontend: `app.routes.ts` (or `app-routing.module.ts`), `app.config.ts` (or `app.module.ts`), `package.json` (Angular version!)
3. **Trace one feature end to end.** Pick a screen, find its component through the routes, follow its service call into the Network tab, find the matching `@...Mapping` (search the backend for the URL path), then follow it to the service, repository and table.
4. **Find the tests and run them**: `./mvnw test` and `ng test`. Notice which kinds of tests the team writes.

## Searching like a pro

| Question | Where to look / what to search |
|---|---|
| Which controller handles `/api/orders/{id}`? | search the backend for `"/orders"` (path strings) |
| What calls this service method? | IntelliJ: **Find Usages** (⌥F7 / Alt+F7) |
| Which component renders this text? | search the frontend for the visible text, or its i18n key |
| Who sets this header/cookie? | search for interceptors (`HttpInterceptor`, `OncePerRequestFilter`) |
| Why is this bean behaving differently in prod? | `application-prod.yml`, env vars, `@Profile` |
| When did this change and why? | `git log -p -- path/to/file`, `git blame` → PR link |

## Habits that earn trust fast

- **Small PRs** (under ~300 lines) with a clear description: *what*, *why*, *how to test*, screenshots for UI.
- **Match the existing style** of the file you're in (module 14's legacy lesson).
- **Ask after 30 focused minutes.** Bring what you've tried: "I expected X because Y, but I see Z."
- **Write the test that reproduces a bug first**, then fix it.

```quiz
You need to find which Spring endpoint the "Orders" page calls. Fastest route?
* Open the page with DevTools' Network tab, copy the request path, and search the backend for that path
- Read every controller
- Ask in the team channel first
? The Network tab gives you the exact URL. Searching for it lands you on the @...Mapping in seconds.
```

=== git-workflow | Git and the pull-request workflow | 10
You'll do this many times a day.

```bash
git switch main && git pull                      # start from the latest main
git switch -c feat/task-priority                 # one branch per change
# ...edit, test...
git add -p                                       # stage hunk by hunk (review your own diff!)
git commit -m "Add task priority to API and UI"
git push -u origin feat/task-priority            # then open a PR on GitHub/GitLab/Bitbucket

# main moved on while you worked:
git fetch origin && git rebase origin/main       # replay your commits on top (or merge, per team rules)
git push --force-with-lease                      # safe force-push after a rebase
```

| Situation | Command |
|---|---|
| What did I change? | `git status`, `git diff`, `git diff --staged` |
| Undo unstaged changes to a file | `git restore path` |
| Unstage | `git restore --staged path` |
| Fix the last commit message / add a forgotten file | `git commit --amend` (only before pushing) |
| Park work-in-progress | `git stash` / `git stash pop` |
| Find which commit broke it | `git bisect start`, `git bisect bad`, `git bisect good <sha>` |

## A good PR description

```text
Add task priority (LOW/NORMAL/HIGH)

Why: product wants to sort the backlog by urgency (TASK-123).

What:
- V2 migration adds task.priority (default NORMAL, so existing rows are valid)
- DTOs + validation; PATCH accepts priority
- Angular: select in the form, badge in the list

How to test:
- ./mvnw test (new TaskControllerTest cases)
- ng serve → create a HIGH task → badge shows red
```

> [!GOTCHA] Never commit `.env` files, credentials, `node_modules/` or `target/`. Check `.gitignore` before your first commit on a new repo.

```quiz
After rebasing your branch on main, `git push` is rejected. What's the safe fix?
* `git push --force-with-lease`
- `git push --force`
- Delete the remote branch
? --force-with-lease refuses to overwrite commits on the remote that you haven't seen, so a teammate's work isn't lost.
```

=== spring-interview | Spring Boot interview drill | 20 | core
Answer each one **out loud** first, then check. These are the questions that come up again and again for Java/Spring roles.

```quiz
What is dependency injection, and why does Spring use it?
* Objects receive their dependencies from the container instead of creating them, which decouples classes and makes them easy to test and configure
- A way to inject SQL into queries
- A build tool feature
? Inversion of Control: the container builds and wires beans. Testability (pass mocks) and configurability are the main wins.

What does @SpringBootApplication combine?
* @SpringBootConfiguration, @EnableAutoConfiguration, @ComponentScan
- @Controller, @Service, @Repository
- @Configuration, @Bean, @Value
? Config class + auto-configuration + component scanning of the package and its sub-packages.

Difference between @Component, @Service and @Repository?
* All three are stereotype components; @Repository also translates persistence exceptions, while @Service only documents intent
- @Service beans are prototypes
- @Repository can only be used on interfaces
? They're all detected by component scanning. The names communicate the layer.

Default bean scope, and is that bean thread-safe?
* Singleton; not automatically thread-safe, so beans should be stateless
- Prototype; yes
- Request; yes
? One shared instance serves every request thread concurrently.

@Controller vs @RestController?
* @RestController = @Controller + @ResponseBody, so return values are written to the response body (JSON) instead of resolved as view names
- @RestController is only for GET requests
? Classic @Controller returns view names for server-side templates.

How do you handle exceptions globally in a REST API?
* A @RestControllerAdvice with @ExceptionHandler methods returning ProblemDetail / ResponseEntity
- try/catch in every controller
- web.xml error pages
? Centralised handling gives consistent error JSON and thin controllers.

Why can @Transactional silently not work?
* Self-invocation (this.method() bypasses the proxy), non-public methods, a checked exception (no rollback by default), or the object not being a Spring bean
- It always works
? It's implemented with proxies, so only external calls through the proxy are intercepted.

What is the N+1 problem, and how do you fix it?
* Loading N parents then lazily loading each child separately (N extra queries); fix with join fetch, @EntityGraph, DTO projections or batch fetching
- Too many tables
- A missing index
? Spot it by logging SQL and looking for repeated queries.

Difference between `findById` and `getReferenceById` (formerly getOne)?
* findById queries now and returns Optional; getReferenceById returns a lazy proxy without querying (it throws on access if the row doesn't exist)
- They're identical
? A reference is handy for setting a foreign key without loading the row.

How do you keep secrets out of application.yml?
* Use ${ENV_VAR} placeholders and inject values from the environment or a secrets manager
- Base64-encode them
- Put them in application-prod.yml
? Environment variables override file config. Nothing sensitive should be committed.

PUT vs PATCH?
* PUT replaces the whole resource; PATCH applies a partial update
- PUT creates, PATCH deletes
? PUT is idempotent with full representation semantics. PATCH sends only the changed fields.

How do you test a controller without starting the whole app?
* @WebMvcTest with MockMvc, mocking the service with @MockitoBean (@MockBean in older code)
- @SpringBootTest always
- Only manually with Postman
? The web slice loads controllers, advice, Jackson and validation, which is fast and focused.

What is optimistic locking?
* A @Version column checked on UPDATE; a concurrent modification makes the update match 0 rows and throws, which you map to 409
- Locking every row on read
? It's lock-free and great for web apps where conflicts are rare.

What does spring.jpa.open-in-view do, and why do many teams disable it?
* It keeps the persistence session open for the whole web request; lazy loading then happens silently during rendering, hiding N+1 queries
- It opens the H2 console
? Disabling it forces data loading to happen deliberately in the service layer.

How would you make a Spring Boot app production-ready?
* Externalised config and secrets, Flyway, Actuator health probes, structured logging, graceful shutdown, a sized connection pool, security on every endpoint
- Turn on DEBUG logging everywhere
? Interviewers want operational awareness, not just code.
```

=== angular-interview | Angular & TypeScript interview drill | 20 | core
Same drill for the frontend. Say the answer out loud, then click.

```quiz
`==` vs `===` in JavaScript?
* === compares without type conversion; == coerces types first. Always use ===
- They're identical
- === compares objects by value
? Loose equality has surprising coercion rules. Both compare objects by reference.

What's the difference between `interface` and `type` in TypeScript?
* Both describe shapes; interfaces can be extended and merged, while type aliases can also express unions, intersections and mapped types
- Interfaces exist at runtime
? Neither exists at runtime. Teams usually use interfaces for object shapes and type for the rest.

What does structural typing mean?
* Compatibility is decided by shape (properties and types), not by declared names or implements clauses
- Types must declare `implements`
? That's why a plain JSON object matches an interface.

Promise vs Observable?
* A Promise is eager and delivers one value; an Observable is lazy, can deliver many values and can be cancelled
- They're the same
? HttpClient uses Observables so requests can be cancelled (switchMap) and composed.

switchMap vs mergeMap vs concatMap vs exhaustMap?
* switch cancels the previous inner observable (search); merge runs in parallel; concat queues in order; exhaust ignores new values while busy (submit buttons)
- They differ only in performance
? Pick the operator by what should happen when a new value arrives mid-flight.

What are Angular signals?
* Reactive values (signal, computed, effect) that notify dependents on change, enabling fine-grained change detection without zone.js
- A replacement for HttpClient
? Read with s(), write with set/update; computed is cached.

How do components communicate?
* Parent → child with inputs, child → parent with outputs; siblings or distant components through a shared service (signals or subjects)
- Global variables
? Data down, events up, shared state in services.

Why must you `track` items in @for?
* So Angular can identify items across changes and reuse their DOM instead of recreating it
- It's needed for sorting
? Track by a stable id.

How do you prevent memory leaks with subscriptions?
* Use the async pipe or toSignal, or takeUntilDestroyed() for manual subscriptions; avoid nested subscribes
- Observables never leak
? Long-lived streams keep callbacks alive after a component is destroyed.

What is an HTTP interceptor used for?
* Cross-cutting concerns on every request/response: auth headers, error handling, logging, loading indicators
- Routing
? Like a servlet filter, but on the client.

Are route guards a security feature?
* No, they're UX. Real authorization must be enforced by the backend
- Yes, they fully protect routes
? Client-side code can always be bypassed.

What does OnPush change detection do?
* Re-checks a component only when its inputs change by reference, an event fires inside it, or a signal or async pipe it uses emits
- Disables change detection
? It rewards immutable data and makes rendering cheaper.

What does `providedIn: 'root'` mean?
* The service is an app-wide singleton, created on first use and tree-shakable if unused
- A new instance per component
? Component-level providers give per-instance services instead.

Reactive vs template-driven forms?
* Reactive forms define the model in TypeScript (typed, testable, dynamic); template-driven forms define it in the template with ngModel (simpler, for small forms)
- Template-driven forms are newer
? Most enterprise forms are reactive.

How does lazy loading improve performance?
* Route code is split into separate bundles and downloaded only when first needed, so the initial download is smaller
- It caches HTTP calls
? loadComponent / loadChildren with dynamic import().
```

=== study-plan | A 6-week plan, and what to do next | 8
At ~1 hour a day, five days a week. If you already use Java daily, skim weeks 1–2 and spend more time on the frontend.

| Week | Backend rail | Frontend rail | Milestone |
|---|---|---|---|
| 1 | 01 Java Refresher, 02 Modern Java | 08 JavaScript for Java Developers | Comfortable with streams *and* array methods |
| 2 | 03 Spring Boot Foundations | 09 TypeScript | Can explain DI and structural typing out loud |
| 3 | 04 REST APIs | 10 Async JS, 11 RxJS | A curl-tested REST API; can explain switchMap |
| 4 | 05 Data with JPA | 12 Angular Fundamentals | A component tree with signals |
| 5 | 06 Testing, 07 Security & Production | 13 Services & HTTP, 14 Forms | Angular talking to a real API |
| 6 | 16 Capstone | 15 Testing Angular, 17 Drills | TaskFlow on GitHub, with tests |

## Daily loop (60 min)

1. **10 min**: yesterday's quizzes again; explain one concept aloud as if teaching it
2. **35 min**: one new lesson; run and modify every example; do the exercise *before* the solution
3. **15 min**: apply it to your work codebase: find the same pattern there (a `@Transactional`, a `switchMap`, an interceptor)

## After this course

| Topic | Why it's next |
|---|---|
| **SQL** (joins, indexes, EXPLAIN) | Every JPA performance problem ends in SQL |
| **Docker + CI/CD** | You'll deploy what you build |
| **Spring Security + OAuth2/OIDC in depth** | Every enterprise app has auth, and it's always confusing |
| **Messaging** (Kafka/RabbitMQ) with Spring | Common in microservice shops |
| **NgRx** or **signal stores** | Large Angular apps often use a state library |
| **Accessibility & CSS layout** | Separates polished UIs from merely working ones |
| **System design basics** | Caching, queues, scaling: for senior interviews |

> [!TIP] Keep the TypeScript **playground** (link at the bottom of the sidebar) open while you work. When an Angular file confuses you, paste the plain-TypeScript part in and poke at it.

You made it to the end of the map. Go build something, then show someone how it works. 🚀
