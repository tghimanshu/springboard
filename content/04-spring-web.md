=== http-rest | HTTP and REST in 15 minutes | 15 | core
Both of your stacks speak HTTP. Angular sends requests and Spring answers them. Get fluent in the vocabulary.

## Anatomy of a request and a response

```http
POST /api/tasks?notify=true HTTP/1.1
Host: localhost:8080
Content-Type: application/json
Authorization: Bearer eyJhbGciOi...

{"title": "Write tests", "dueDate": "2026-03-20"}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json
Location: /api/tasks/42

{"id": 42, "title": "Write tests", "dueDate": "2026-03-20", "done": false}
```

| Part | Example | Spring annotation that reads it |
|---|---|---|
| Method | `POST` | `@PostMapping` |
| Path | `/api/tasks/42` | `@PathVariable` |
| Query string | `?notify=true` | `@RequestParam` |
| Headers | `Authorization: ...` | `@RequestHeader` |
| Body | JSON | `@RequestBody` |

## Methods: what each one means

| Method | Meaning | Body? | Safe (read-only)? | Idempotent? |
|---|---|---|---|---|
| `GET` | Read | No | Yes | Yes |
| `POST` | Create / trigger an action | Yes | No | **No** |
| `PUT` | Replace the whole resource | Yes | No | Yes |
| `PATCH` | Change some fields | Yes | No | Usually not |
| `DELETE` | Remove | Rarely | No | Yes |

**Idempotent** means doing it twice has the same effect as doing it once. `DELETE /tasks/42` twice still leaves task 42 deleted. `POST /tasks` twice creates two tasks. That's why browsers warn before re-submitting a form.

## Status codes you must know cold

| Code | Name | When |
|---|---|---|
| **200** | OK | Successful GET / PUT / PATCH with a body |
| **201** | Created | POST created something; add a `Location` header |
| **204** | No Content | Successful DELETE (no body) |
| **400** | Bad Request | Invalid input: validation failed, malformed JSON |
| **401** | Unauthorized | Not logged in / missing or bad token (really "unauthenticated") |
| **403** | Forbidden | Logged in, but not allowed |
| **404** | Not Found | That resource doesn't exist |
| **409** | Conflict | Duplicate, or the version changed underneath you |
| **500** | Internal Server Error | An unhandled exception: a bug on the server |

Rule of thumb: **4xx means the client did something wrong. 5xx means the server did.**

## REST resource design

```text
GET    /api/tasks              list (with ?page=0&size=20&status=OPEN)
GET    /api/tasks/42           one task
POST   /api/tasks              create
PUT    /api/tasks/42           replace
PATCH  /api/tasks/42           partial update
DELETE /api/tasks/42           delete
GET    /api/projects/7/tasks   tasks belonging to project 7 (sub-resource)
POST   /api/tasks/42/complete  an action that isn't plain CRUD
```

Use **nouns, plural, lowercase**. The HTTP method is the verb, so avoid `/api/getTasks` and `/api/deleteTask?id=42`.

> [!WORK] *"PUT vs PATCH?"* PUT replaces the whole resource (send every field; missing fields become null/default). PATCH changes only the fields you send. *"401 vs 403?"* 401: we don't know who you are. 403: we know who you are, and you can't do this.

```quiz
The client sends a valid token, but the user isn't an admin and calls an admin-only endpoint. Status?
- 401
* 403
- 404
? They're authenticated (we know who they are) but not authorized for this action.

Which method is NOT idempotent?
- PUT
- DELETE
* POST
? Repeating a POST typically creates another resource. PUT and DELETE leave the same end state when repeated.

A successful DELETE with no response body should return...
- 200 with `{}`
* 204 No Content
- 201 Created
? 204 says "done, nothing to send back".
```

=== rest-controller | @RestController and request mapping | 18 | core
A controller is the **HTTP edge** of your app. It turns requests into method calls and return values into responses.

```java static
@RestController
@RequestMapping("/api/tasks")                     // common prefix for every method here
public class TaskController {

    private final TaskService service;

    public TaskController(TaskService service) {
        this.service = service;
    }

    // GET /api/tasks?status=OPEN&page=0
    @GetMapping
    public List<TaskDto> list(@RequestParam(required = false) Status status,
                              @RequestParam(defaultValue = "0") int page) {
        return service.list(status, page);       // → 200 + JSON array
    }

    // GET /api/tasks/42
    @GetMapping("/{id}")
    public TaskDto get(@PathVariable Long id) {
        return service.get(id);                   // throws TaskNotFoundException → 404 (next lessons)
    }

    // POST /api/tasks   body: {"title": "..."}
    @PostMapping
    public ResponseEntity<TaskDto> create(@Valid @RequestBody CreateTaskRequest req) {
        TaskDto created = service.create(req);
        URI location = URI.create("/api/tasks/" + created.id());
        return ResponseEntity.created(location).body(created);   // → 201 + Location header
    }

    // PUT /api/tasks/42
    @PutMapping("/{id}")
    public TaskDto update(@PathVariable Long id, @Valid @RequestBody UpdateTaskRequest req) {
        return service.update(id, req);
    }

    // DELETE /api/tasks/42
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)        // → 204
    public void delete(@PathVariable Long id) {
        service.delete(id);
    }
}
```

## What Spring does for each request

1. **DispatcherServlet** receives every request. It's Spring MVC's front controller.
2. It finds the handler method whose path and method match.
3. It converts the inputs: path variables, query parameters, and the JSON body (via **Jackson**) into Java objects.
4. It runs validation if `@Valid` is present.
5. It calls your method.
6. It converts the return value to JSON (Jackson again) and sets the status.

## Returning responses

| Return type | Status | When |
|---|---|---|
| `TaskDto` / `List<TaskDto>` | 200 | Simple reads and updates |
| `ResponseEntity<TaskDto>` | You choose | Need headers or a non-200 status (201 + Location) |
| `void` + `@ResponseStatus(NO_CONTENT)` | 204 | Deletes |

## Try it from the terminal

```bash
curl -s localhost:8080/api/tasks
curl -s -X POST localhost:8080/api/tasks \
     -H 'Content-Type: application/json' \
     -d '{"title":"Learn Spring"}' -i
curl -s -X DELETE localhost:8080/api/tasks/1 -i
```

> [!TIP] IntelliJ has a built-in **HTTP Client**: create `requests.http`, write requests like the HTTP blocks above, and click ▶. Commit it so teammates can reuse the requests. Postman and Bruno work too.

## Controllers stay thin

A controller method should do three things: **accept input, call one service method, and return output**. No business rules, no repository calls, no `try/catch` for business errors. The next lessons cover where those live instead.

```java static
// ❌ Fat controller: business logic and data access leak into the web layer
@PostMapping
public Task create(@RequestBody Task task) {
    if (taskRepository.countByOwner(task.getOwner()) > 100) throw new RuntimeException("too many");
    task.setCreatedAt(Instant.now());
    return taskRepository.save(task);          // also returns the ENTITY as JSON (next lesson says why that's bad)
}
```

```quiz
Which annotation binds `/api/tasks/42` → `Long id = 42`?
- @RequestParam
* @PathVariable
- @RequestBody
? Path variables come from `{id}` placeholders in the mapping path.

How does a controller return 201 with a Location header?
- Return the DTO; Spring infers it
* `ResponseEntity.created(uri).body(dto)`
- `@ResponseStatus(CREATED)` only
? ResponseEntity lets you set status, headers and body together.

Who converts the JSON request body into a Java object?
- Hibernate
- The DispatcherServlet on its own
* Jackson, via Spring's HttpMessageConverter
? Spring MVC delegates JSON (de)serialisation to Jackson's message converter.
```

=== dtos-validation | DTOs, mapping and validation | 16 | core
## Why not return entities directly?

It's tempting to return your JPA `@Entity` straight from a controller. Don't:

| Problem | Example |
|---|---|
| **Leaks internals** | `passwordHash`, internal flags and audit columns end up in JSON |
| **Couples API to schema** | Renaming a DB column breaks the Angular app |
| **Lazy-loading explosions** | Jackson touches a lazy `@OneToMany` → `LazyInitializationException`, or the N+1 queries of module 05 |
| **Infinite JSON recursion** | `Project → tasks → project → tasks …` → `StackOverflowError` |
| **Mass assignment** | Accepting an entity as `@RequestBody` lets clients set `id`, `owner` or `role` |

Use **DTOs** (Data Transfer Objects), usually records, shaped exactly like the JSON:

```java static
// What the client may SEND when creating
public record CreateTaskRequest(
    @NotBlank @Size(max = 120) String title,
    @Size(max = 2000) String description,
    @FutureOrPresent LocalDate dueDate
) {}

// What the server RETURNS
public record TaskDto(Long id, String title, String description, LocalDate dueDate, boolean done) {
    public static TaskDto from(Task t) {
        return new TaskDto(t.getId(), t.getTitle(), t.getDescription(), t.getDueDate(), t.isDone());
    }
}
```

> [!TIP] Mapping by hand with a static `from(...)` method is fine for small apps. Larger codebases often use **MapStruct**, which generates the mapping code at compile time from an interface like `TaskDto toDto(Task task);`.

## Bean Validation

Add `spring-boot-starter-validation`, annotate the DTO's fields, and put **`@Valid`** on the parameter:

| Annotation | Checks |
|---|---|
| `@NotNull` | not null |
| `@NotBlank` | not null and not just whitespace (strings) |
| `@NotEmpty` | not null and not empty (strings, collections) |
| `@Size(min, max)` | length / size |
| `@Min`, `@Max`, `@Positive` | numbers |
| `@Email`, `@Pattern(regexp)` | format |
| `@Past`, `@Future`, `@FutureOrPresent` | dates |
| `@Valid` on a field | validate the nested object too |

If validation fails, Spring throws `MethodArgumentNotValidException` and returns **400** before your method runs. The next lesson makes that response readable for the Angular app.

## A custom rule

```java static
@Target(ElementType.FIELD)
@Retention(RetentionPolicy.RUNTIME)
@Constraint(validatedBy = NoProfanityValidator.class)
public @interface NoProfanity {
    String message() default "contains blocked words";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};
}

public class NoProfanityValidator implements ConstraintValidator<NoProfanity, String> {
    private static final Set<String> BLOCKED = Set.of("darn", "heck");
    public boolean isValid(String value, ConstraintValidatorContext ctx) {
        return value == null || BLOCKED.stream().noneMatch(value.toLowerCase()::contains);
    }
}
```

## The logic, testable without Spring

Validation annotations need the framework, but you can see the *idea* in plain Java. Predict the output:

```java
record CreateTaskRequest(String title, LocalDate dueDate) {}

java.util.function.Function<CreateTaskRequest, List<String>> validate = r -> {
    var errors = new ArrayList<String>();
    if (r.title() == null || r.title().isBlank()) errors.add("title: must not be blank");
    else if (r.title().length() > 120) errors.add("title: size must be between 0 and 120");
    if (r.dueDate() != null && r.dueDate().isBefore(LocalDate.of(2026, 1, 1))) errors.add("dueDate: must be a date in the present or in the future");
    return errors;
};
System.out.println(validate.apply(new CreateTaskRequest("Ship v2", null)));
System.out.println(validate.apply(new CreateTaskRequest("  ", LocalDate.of(2020, 5, 1))));
```

> [!WORK] Validate **on both sides**. Angular form validation gives instant feedback (module 14). Spring validation is the real gatekeeper, because anyone can call your API with curl. Interviewers like candidates who say both, and say *why*.

```quiz
Why use a separate `CreateTaskRequest` instead of accepting the `Task` entity as @RequestBody?
- Entities can't be deserialised
* The client could set fields it shouldn't (id, owner, flags), and the API would be coupled to the DB schema
- It's faster
? Request DTOs whitelist exactly what clients may send. That's protection against mass assignment, and it decouples API from schema.

`@NotBlank String title` is in the DTO, but invalid requests still reach your method. What's missing?
* `@Valid` on the @RequestBody parameter
- @Validated on the DTO
- The validation starter is never needed
? Validation only runs on parameters annotated with @Valid (or @Validated). Also check that spring-boot-starter-validation is on the classpath.
```

=== error-handling | Consistent errors with @RestControllerAdvice | 14 | core
Without handling, an exception becomes a generic 500 page or JSON that Angular can't use. Centralise error handling in **one** class.

```java static
// Business exception, thrown from the service layer
public class TaskNotFoundException extends RuntimeException {
    public TaskNotFoundException(Long id) { super("Task " + id + " not found"); }
}

@RestControllerAdvice                                   // applies to every controller
public class ApiExceptionHandler {

    @ExceptionHandler(TaskNotFoundException.class)
    public ProblemDetail notFound(TaskNotFoundException ex) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ProblemDetail invalid(MethodArgumentNotValidException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "Validation failed");
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        ex.getBindingResult().getFieldErrors()
          .forEach(fe -> fieldErrors.put(fe.getField(), fe.getDefaultMessage()));
        pd.setProperty("errors", fieldErrors);          // Angular can show these next to the inputs
        return pd;
    }

    @ExceptionHandler(Exception.class)                  // safety net: log it, don't leak details
    public ProblemDetail unexpected(Exception ex) {
        log.error("Unhandled error", ex);
        return ProblemDetail.forStatusAndDetail(HttpStatus.INTERNAL_SERVER_ERROR, "Something went wrong");
    }

    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);
}
```

The response uses **Problem Details** (RFC 9457), a standard JSON error format that Spring 6+ supports natively:

```json
{
  "type": "about:blank",
  "title": "Bad Request",
  "status": 400,
  "detail": "Validation failed",
  "instance": "/api/tasks",
  "errors": { "title": "must not be blank" }
}
```

> [!TIP] Set `spring.mvc.problemdetails.enabled: true` and Spring's own errors (malformed JSON, unsupported media type, 405 Method Not Allowed) come back as Problem Details too.

## The flow

```text
Controller → service.get(99) → throws TaskNotFoundException
          → Spring finds the matching @ExceptionHandler → 404 + Problem Details JSON
```

The controller has no try/catch, the service throws meaningful exceptions, and **one class** decides how errors look. Angular can then rely on one consistent shape (module 13 reads `error.error.errors` in an interceptor).

> [!GOTCHA] The catch-all `Exception` handler must **not** put `ex.getMessage()` into the response. Messages can contain SQL, file paths or internal hostnames. Log the details and return a generic message.

```quiz
Where should `try { ... } catch (TaskNotFoundException e) { return 404 }` go?
- In every controller method
* Nowhere: a @RestControllerAdvice @ExceptionHandler maps it once for all controllers
- In the repository
? Central handlers keep controllers thin and error responses consistent.

Why return a generic message from the catch-all Exception handler?
- It's shorter
* Exception messages can leak internal details (SQL, paths, hostnames) to attackers
- Angular can't read long messages
? Log the full exception on the server and give the client a safe, generic message.
```

=== layered-architecture | Layers: controller, service, repository | 12 | core
Nearly every Spring Boot codebase follows the same three-layer shape. Knowing what belongs where is most of "writing good Spring code".

| Layer | Annotation | Knows about | Responsible for | Must NOT |
|---|---|---|---|---|
| **Web** | `@RestController` | HTTP, DTOs | Parsing requests, status codes, calling **one** service method | Contain business rules or touch repositories |
| **Service** | `@Service` | Domain, repositories | Business rules, transactions, orchestrating several repositories or APIs | Know about HTTP (`HttpServletRequest`, `ResponseEntity`) |
| **Persistence** | `@Repository` (Spring Data) | Entities, the DB | Queries | Contain business rules |

```java static
@Service
@Transactional(readOnly = true)                         // default for every method in the class
public class TaskService {
    private final TaskRepository tasks;
    private final TaskflowProperties props;
    private final Clock clock;

    public TaskService(TaskRepository tasks, TaskflowProperties props, Clock clock) {
        this.tasks = tasks; this.props = props; this.clock = clock;
    }

    public TaskDto get(Long id) {
        return tasks.findById(id).map(TaskDto::from)
                    .orElseThrow(() -> new TaskNotFoundException(id));
    }

    @Transactional                                       // writes need a read-write transaction
    public TaskDto create(CreateTaskRequest req, String owner) {
        if (tasks.countByOwnerAndDoneFalse(owner) >= props.maxTasksPerUser()) {
            throw new TooManyTasksException(owner);      // business rule → mapped to 409 by the advice
        }
        Task task = new Task(req.title(), req.description(), req.dueDate(), owner, Instant.now(clock));
        return TaskDto.from(tasks.save(task));
    }
}
```

Why bother?

- **Testability**: test business rules in `TaskService` with a mocked repository, with no HTTP and no DB.
- **Reuse**: the same `create` serves the REST API, a scheduled job and a message listener.
- **Change**: swap REST for GraphQL, or Postgres for another DB, by touching one layer.

> [!WORK] In code review, the most common Spring feedback is *"move this logic out of the controller"* and *"don't return the entity"*. Reviewers also flag a service calling **another feature's repository** directly instead of that feature's service.

```quiz
Where does the rule "a user can have at most 100 open tasks" belong?
- The controller
* The service
- The repository
- The Angular component only
? Business rules live in the service layer: testable, reusable, independent of HTTP.

Your service method's signature is `ResponseEntity<TaskDto> create(...)`. What's wrong?
- Nothing
* The service now depends on HTTP concepts. Return a DTO and let the controller build the response
- ResponseEntity can't hold DTOs
? Keep HTTP types in the web layer so services can be reused from jobs, messaging or tests.
```

=== cors-openapi | CORS and API docs | 12
## CORS: why your Angular app gets blocked

Browsers enforce the **same-origin policy**: JavaScript loaded from `http://localhost:4200` may not read responses from `http://localhost:8080`, because a different port is a different **origin** (scheme + host + port). The request may even reach the server, but the browser hides the response and logs:

```text
Access to XMLHttpRequest at 'http://localhost:8080/api/tasks' from origin 'http://localhost:4200'
has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present...
```

**CORS** (Cross-Origin Resource Sharing) is how the server says "I allow that origin":

```java static
@Configuration
public class WebConfig implements WebMvcConfigurer {
    private final TaskflowProperties props;
    public WebConfig(TaskflowProperties props) { this.props = props; }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOrigins(props.allowedOrigins().toArray(String[]::new))  // never "*" with credentials
                .allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE")
                .allowCredentials(true);
    }
}
```

Two common ways to avoid CORS entirely:

1. **In development**: Angular's dev server **proxy** forwards `/api` to 8080, so the browser only ever sees `localhost:4200` (module 16 sets it up).
2. **In production**: serve the Angular build and the API from the **same origin**, behind one domain or a reverse proxy.

> [!GOTCHA] CORS is enforced **by the browser**, not the server. curl and Postman ignore it completely. "It works in Postman but not in Angular" almost always means CORS. Also, with Spring Security, CORS has to be enabled in the security config too (`http.cors(...)`), or the security filter rejects the preflight `OPTIONS` request first.

## OpenAPI / Swagger UI

Add one dependency and get live, clickable API docs at `/swagger-ui.html`:

```xml static
<dependency>
    <groupId>org.springdoc</groupId>
    <artifactId>springdoc-openapi-starter-webmvc-ui</artifactId>
    <version>2.8.0</version>   <!-- check the springdoc site for the version matching your Boot -->
</dependency>
```

The JSON spec at `/v3/api-docs` can also **generate the TypeScript client** for Angular (with tools like `openapi-generator` or `ng-openapi-gen`), so the frontend's types always match the backend's DTOs.

```quiz
Angular on :4200 calls Spring on :8080. The request works in Postman but fails in the browser with a CORS error. Why?
* The browser blocks cross-origin responses unless the server sends Access-Control-Allow-Origin. Postman doesn't enforce CORS
- Postman uses a different port
- Spring rejects browser requests
? CORS is a browser security policy. Fix it with a CORS config on the server, or a dev proxy.

Are `http://localhost:4200` and `http://localhost:8080` the same origin?
- Yes, same host
* No: the port is part of the origin
? Origin = scheme + host + port. Any difference makes it cross-origin.
```
