=== what-is-spring-boot | What Spring Boot actually is | 10 | core
**Spring Framework** (2003) is a large toolkit for Java apps: dependency injection, web MVC, data access, transactions, security. It's powerful, but older Spring apps needed pages of XML configuration.

**Spring Boot** (2014) sits on top and makes decisions for you:

| Spring Boot gives you | Meaning |
|---|---|
| **Starters** | One dependency like `spring-boot-starter-web` pulls in a tested set: Spring MVC, Jackson, an embedded Tomcat |
| **Auto-configuration** | "I see Jackson and Spring MVC on the classpath, so I'll configure a JSON web server." "I see a DataSource URL, so I'll set up a connection pool and JPA." |
| **Embedded server** | Your app is a plain `java -jar app.jar`. No separate Tomcat install, no WAR deployment |
| **Externalised config** | `application.yml`, environment variables and profiles change behaviour without recompiling |
| **Production features** | Health checks and metrics via Actuator |

The whole app starts from one class:

```java static
package com.acme.taskflow;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class TaskflowApplication {
    public static void main(String[] args) {
        SpringApplication.run(TaskflowApplication.class, args);
    }
}
```

`@SpringBootApplication` is three annotations in one:

| Annotation | Does |
|---|---|
| `@SpringBootConfiguration` | This class can define beans |
| `@EnableAutoConfiguration` | Turn on Boot's auto-configuration |
| `@ComponentScan` | Find `@Component`, `@Service`, `@RestController`... in **this package and its sub-packages** |

> [!GOTCHA] Component scanning starts at the package of the `@SpringBootApplication` class. A `@Service` in `com.acme.other` (outside `com.acme.taskflow`) is **never found**, and you get `NoSuchBeanDefinitionException` at startup. Keep the main class in the root package.

## Versions you'll meet

| Spring Boot | Java | Notes |
|---|---|---|
| 2.x | 8–17 | `javax.*` imports (`javax.persistence.Entity`). Still common in older company code |
| 3.x | **17+** | Moved to **`jakarta.*`** imports, the biggest migration pain point |
| 4.x | 17+ | Spring Framework 7, newer Jackson 3, more built-in null-safety annotations |

This course uses Spring Boot 3-style code (`jakarta.*`). It's what most codebases run today and nearly everything carries over to 4.

> [!WORK] Interview classic: *"What's the difference between Spring and Spring Boot?"* Answer: Spring is the framework (DI, MVC, data, transactions). Boot is an opinionated layer that **auto-configures** Spring from what's on the classpath, provides **starters**, an **embedded server** and **externalised configuration**, so you write business code instead of setup.

```quiz
What does `@EnableAutoConfiguration` (inside @SpringBootApplication) do?
- Generates your controllers
* Configures beans automatically based on what's on the classpath and in your properties
- Enables hot reload
? For example, spring-boot-starter-web on the classpath makes Boot configure Spring MVC, Jackson and an embedded Tomcat.

Your `@Service` lives in `com.acme.billing` but the main class is in `com.acme.taskflow`. What happens?
- Works fine
* Spring doesn't find it, and injection fails at startup
- Compile error
? Component scanning covers the main class's package and sub-packages only.

A Boot 2 app is upgraded to Boot 3, and `import javax.persistence.Entity` fails. Why?
* Boot 3 moved to Jakarta EE, so it's now `jakarta.persistence.Entity`
- JPA was removed
- You need Java 8
? The javax → jakarta namespace change is the headline migration step from Boot 2 to 3.
```

=== project-anatomy | Anatomy of a Spring Boot project | 12
Generate a project at **start.spring.io** (or in IntelliJ: New Project → Spring Boot) with the dependencies *Spring Web, Spring Data JPA, Validation, H2 Database, PostgreSQL Driver*. You get:

```text
taskflow-api/
├── mvnw, mvnw.cmd, .mvn/          ← Maven wrapper: ./mvnw works without installing Maven
├── pom.xml                        ← dependencies + build config
└── src/
    ├── main/
    │   ├── java/com/acme/taskflow/
    │   │   ├── TaskflowApplication.java
    │   │   └── task/              ← package by FEATURE (recommended)
    │   │       ├── Task.java              (entity)
    │   │       ├── TaskRepository.java    (data access)
    │   │       ├── TaskService.java       (business logic)
    │   │       ├── TaskController.java    (HTTP API)
    │   │       └── TaskDto.java           (what goes over the wire)
    │   └── resources/
    │       ├── application.yml    ← configuration
    │       ├── db/migration/      ← Flyway SQL scripts (module 05)
    │       └── static/            ← files served as-is (an Angular build can live here)
    └── test/java/com/acme/taskflow/   ← tests mirror the main package layout
```

## pom.xml, the important parts

```xml static
<parent>
    <!-- inherits plugin config and versions for ~400 libraries that work together -->
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-parent</artifactId>
    <version>3.5.0</version>          <!-- start.spring.io fills in the current version -->
</parent>

<properties>
    <java.version>21</java.version>
</properties>

<dependencies>
    <dependency>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-web</artifactId>   <!-- no <version>: the parent manages it -->
    </dependency>
    <dependency>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-data-jpa</artifactId>
    </dependency>
    <dependency>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-validation</artifactId>
    </dependency>
    <dependency>
        <groupId>com.h2database</groupId>
        <artifactId>h2</artifactId>
        <scope>runtime</scope>
    </dependency>
    <dependency>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-test</artifactId>   <!-- JUnit 5, Mockito, AssertJ, MockMvc -->
        <scope>test</scope>
    </dependency>
</dependencies>
```

## Maven commands you'll use daily

```bash
./mvnw spring-boot:run          # run the app (http://localhost:8080)
./mvnw test                     # compile + run tests
./mvnw clean package            # build target/taskflow-api-0.0.1-SNAPSHOT.jar (runs tests)
./mvnw clean package -DskipTests
java -jar target/*.jar          # run the built jar
./mvnw dependency:tree          # who pulled in which library? (for version conflicts)
```

Maven runs a fixed **lifecycle**: `validate → compile → test → package → verify → install → deploy`. Asking for a phase runs every phase before it, which is why `package` also runs your tests.

> [!NOTE] If start.spring.io gives you **Spring Boot 4**, a few starter names and test-annotation packages are different (for example `spring-boot-starter-webmvc`). The concepts and the code in this course are the same. Let IntelliJ fix the imports.

> [!TIP] **Package by feature** (`task/`, `user/`, `billing/`), not by layer (`controllers/`, `services/`, `repositories/`). Everything about tasks sits together, and features can use package-private visibility to hide their internals.

> [!JAVA] Coming up on the frontend: `package.json` is the `pom.xml`, `npm install` resolves dependencies, `ng serve` is `spring-boot:run`, and `ng build` is `package`.

```quiz
Why do most Spring Boot dependencies in pom.xml have no `<version>`?
- Maven picks the latest automatically
* The spring-boot-starter-parent (BOM) manages compatible versions for them
- Versions are in application.yml
? The parent's dependency management pins a tested set of versions, so you don't fight conflicts.

`./mvnw package` also runs your tests. Why?
- It's a bug
* Maven phases are cumulative: package comes after test in the lifecycle
- Spring Boot adds it
? Asking for any phase runs all earlier phases: compile, test, then package.
```

=== dependency-injection | Dependency injection and the IoC container | 18 | core
This is **the** core idea of Spring. Understand it and the rest of Spring makes sense.

## The problem

```java static
// Without DI: TaskService builds its own dependencies
public class TaskService {
    private final TaskRepository repo = new JdbcTaskRepository("jdbc:postgresql://prod-db/..."); // hard-wired!
}
```

That's hard to test (you can't swap in a fake repository), hard to configure (a URL baked into the code), and every class ends up knowing how to build every other class.

## The solution: ask, don't build

```java static
@Service
public class TaskService {
    private final TaskRepository repo;
    private final Clock clock;

    // Spring sees this constructor and passes in the beans it needs.
    // With a single constructor, @Autowired is optional.
    public TaskService(TaskRepository repo, Clock clock) {
        this.repo = repo;
        this.clock = clock;
    }
}
```

`TaskService` just *declares* what it needs. The **IoC container** (the `ApplicationContext`) builds every object, works out the order, and wires them together. That's **Inversion of Control**: the framework controls object creation, not your code.

Objects Spring manages are called **beans**. By default each bean is a **singleton**: one shared instance for the whole app.

## Build a tiny container yourself

Nothing magic is going on. Here's a 25-line container doing what Spring does at startup: read constructor parameters, build the dependencies first, and cache singletons. Predict the order of the "created" lines:

```java
import java.lang.reflect.Constructor;

public class Main {
    static class Container {
        private final Map<Class<?>, Object> singletons = new HashMap<>();
        private final Map<Class<?>, Class<?>> bindings = new HashMap<>();

        <T> void bind(Class<T> type, Class<? extends T> impl) { bindings.put(type, impl); }

        @SuppressWarnings("unchecked")
        <T> T get(Class<T> type) {
            if (singletons.containsKey(type)) return (T) singletons.get(type);
            Class<?> impl = bindings.getOrDefault(type, type);
            Constructor<?> ctor = impl.getDeclaredConstructors()[0];
            Object[] deps = Arrays.stream(ctor.getParameterTypes()).map(this::get).toArray();
            try {
                T bean = (T) ctor.newInstance(deps);
                System.out.println("created " + impl.getSimpleName());
                singletons.put(type, bean);
                return bean;
            } catch (ReflectiveOperationException e) { throw new RuntimeException(e); }
        }
    }

    interface TaskRepository { List<String> findAll(); }
    static class InMemoryTaskRepository implements TaskRepository {
        public List<String> findAll() { return List.of("write docs", "fix login bug"); }
    }
    static class TaskService {
        private final TaskRepository repo;
        TaskService(TaskRepository repo) { this.repo = repo; }
        int openCount() { return repo.findAll().size(); }
    }
    static class TaskController {
        private final TaskService service;
        TaskController(TaskService service) { this.service = service; }
        String getCount() { return "{\"open\": " + service.openCount() + "}"; }
    }

    public static void main(String[] args) {
        var ctx = new Container();
        ctx.bind(TaskRepository.class, InMemoryTaskRepository.class);  // like @Repository on the impl
        TaskController controller = ctx.get(TaskController.class);
        System.out.println(controller.getCount());
        System.out.println("same service instance? " + (ctx.get(TaskService.class) == ctx.get(TaskService.class)));
    }
}
```

Real Spring adds component scanning (finding classes by annotation), proxies (for `@Transactional`), lifecycle callbacks and much more. The core is the same: **a map of types to singleton instances, built from constructor parameters**.

## Stereotype annotations

| Annotation | Put it on | Extra behaviour |
|---|---|---|
| `@Component` | Any bean | None. It's the generic one |
| `@Service` | Business logic | None (it documents intent) |
| `@Repository` | Data access | Translates database exceptions to Spring's `DataAccessException` |
| `@RestController` | HTTP API | `@Controller` + `@ResponseBody`: return values become JSON |
| `@Configuration` | Classes with `@Bean` methods | Next lesson |

## Three ways to inject. Use constructor injection.

```java static
// ✅ Constructor injection: final fields, easy to test, obvious dependencies
@Service
public class TaskService {
    private final TaskRepository repo;
    public TaskService(TaskRepository repo) { this.repo = repo; }
}

// ✅ Same thing with Lombok (very common in real codebases)
@Service
@RequiredArgsConstructor          // generates the constructor for all final fields
public class TaskService {
    private final TaskRepository repo;
}

// ❌ Field injection: works, but hides dependencies and needs reflection or Spring to test
@Service
public class TaskService {
    @Autowired private TaskRepository repo;
}
```

## When there are two candidates

```java static
public interface Notifier { void send(String to, String msg); }

@Component @Primary          // used when nobody asks for a specific one
public class EmailNotifier implements Notifier { ... }

@Component("sms")
public class SmsNotifier implements Notifier { ... }

@Service
public class AlertService {
    public AlertService(Notifier defaultNotifier,                 // EmailNotifier (@Primary)
                        @Qualifier("sms") Notifier smsNotifier,  // SmsNotifier
                        List<Notifier> all) { ... }              // every Notifier bean!
}
```

> [!WORK] *"Why constructor injection?"* It makes dependencies explicit and `final`. You can unit-test with `new TaskService(fakeRepo)` without starting Spring. Startup fails fast if something is missing. And a constructor with eight parameters is a visible hint that the class does too much.

> [!JAVA] Angular has **the same idea**: services marked `@Injectable` and injected into components with `inject(TaskService)`. Module 13 shows the two side by side.

```quiz
What is a "bean" in Spring?
- Any Java object
* An object whose creation and wiring is managed by the Spring container
- A class annotated with @Bean only
? Beans are the objects in the ApplicationContext, whether they come from @Component scanning or @Bean methods.

By default, how many instances of a `@Service` does Spring create?
* One (singleton scope)
- One per HTTP request
- One per injection point
? Singleton is the default scope: one shared instance for the whole application context.

Two beans implement `Notifier` and a constructor asks for one `Notifier`. Without @Primary or @Qualifier you get...
- The first one alphabetically
* A startup error: NoUniqueBeanDefinitionException
- Both, randomly
? Spring refuses to guess. Mark one @Primary, or use @Qualifier at the injection point.

Main benefit of constructor injection over `@Autowired` fields?
- Faster startup
* Dependencies are explicit and final, and the class is unit-testable with plain `new`
- Less code
? You can construct it in a test with fakes, and the compiler enforces that every dependency is provided.
```

=== beans-config | @Configuration, @Bean and bean scopes | 12
`@Component` works for **your** classes. For classes you **can't annotate**, such as library types like `Clock`, `RestClient` or `ObjectMapper`, you declare a `@Bean` method in a `@Configuration` class:

```java static
@Configuration
public class AppConfig {

    @Bean
    public Clock clock() {
        return Clock.systemUTC();      // inject Clock instead of calling Instant.now() → testable time
    }

    @Bean
    public RestClient githubClient(RestClient.Builder builder) {   // @Bean methods can take beans as parameters
        return builder.baseUrl("https://api.github.com").build();
    }
}
```

> [!TIP] Inject a `Clock` and call `Instant.now(clock)` instead of `Instant.now()`. In tests you pass `Clock.fixed(...)`, and suddenly "is this task overdue?" logic is easy to test.

## Bean scopes

| Scope | One instance per | Use |
|---|---|---|
| `singleton` (default) | Application | Almost everything: services, repositories, controllers |
| `prototype` | Every injection / `getBean` | Rare: stateful helper objects |
| `request` | HTTP request | Request-specific data (web apps) |
| `session` | HTTP session | Rare in REST APIs, which are usually stateless |

## Singletons must be stateless

One controller instance serves **every request, concurrently**, on many threads. So:

```java static
@RestController
public class CounterController {
    private int count = 0;                    // ❌ shared by all requests and threads: race condition!

    @GetMapping("/hit")
    public int hit() { return ++count; }      // two simultaneous requests can both read 5 and write 6
}
```

Keep services stateless. They hold only `final` references to other beans. Put state in the **database**, or if you really need an in-memory counter, use thread-safe types like `AtomicInteger` or `ConcurrentHashMap`.

## Lifecycle hooks

```java static
@Component
public class CacheWarmer {
    @PostConstruct                // runs once, after dependencies are injected
    void warm() { ... }

    @PreDestroy                   // runs on graceful shutdown
    void flush() { ... }
}

// Or run something once the whole app has started:
@Bean
CommandLineRunner seed(TaskRepository repo) {
    return args -> repo.save(new Task("Try the API"));
}
```

> [!WORK] *"Are Spring beans thread-safe?"* is a favourite trick question. Answer: **no, not automatically.** Singleton beans are shared across request threads, so they must be stateless, or guard shared mutable state with concurrent types. Spring doesn't add synchronisation for you.

```quiz
When do you use a `@Bean` method instead of `@Component`?
- When the class is an interface
* When you need to register an object of a class you can't annotate (e.g. from a library) or need custom construction
- When the bean is a singleton
? @Component goes on your own classes. @Bean methods let you build and configure third-party objects.

A `@Service` has a field `private List<String> recentSearches = new ArrayList<>();` that every request appends to. Problem?
- None
* The singleton is shared across concurrent requests: ArrayList isn't thread-safe, and data from different users mixes
- It will be garbage-collected
? Mutable state in a singleton is shared by every thread and user. Keep beans stateless.
```

=== config-profiles | Configuration, properties and profiles | 12 | core
Hard-coding URLs, passwords or feature flags means recompiling to change them. Spring Boot reads configuration from many sources and merges them.

## application.yml

```yaml static
server:
  port: 8080

spring:
  application:
    name: taskflow-api
  datasource:
    url: jdbc:postgresql://localhost:5432/taskflow
    username: taskflow
    password: ${DB_PASSWORD}          # read from an environment variable
  jpa:
    open-in-view: false

taskflow:                             # your own settings
  max-tasks-per-user: 100
  allowed-origins:
    - http://localhost:4200
```

The same keys work in `application.properties` (`server.port=8080`). Teams pick one format.

## Reading config: prefer `@ConfigurationProperties`

```java static
// Type-safe, validated, grouped. A record works nicely.
@ConfigurationProperties(prefix = "taskflow")
@Validated
public record TaskflowProperties(
    @Min(1) int maxTasksPerUser,                // maps from max-tasks-per-user (relaxed binding)
    List<String> allowedOrigins
) {}

@SpringBootApplication
@ConfigurationPropertiesScan          // registers every @ConfigurationProperties class
public class TaskflowApplication { ... }

@Service
public class TaskService {
    private final TaskflowProperties props;
    public TaskService(TaskflowProperties props) { this.props = props; }
    // props.maxTasksPerUser()
}
```

For a single value you'll also see `@Value`:

```java static
@Value("${taskflow.max-tasks-per-user:50}")   // :50 is the default
private int maxTasks;
```

## Precedence: who wins?

From **highest** to lowest (simplified):

1. Command-line arguments: `java -jar app.jar --server.port=9090`
2. **Environment variables**: `SERVER_PORT=9090`, `TASKFLOW_MAXTASKSPERUSER=10`
3. Profile-specific files: `application-prod.yml`
4. `application.yml`

That ordering is what makes the same jar deployable everywhere. Defaults go in the file, and each environment overrides them with env vars (Docker and Kubernetes set them).

## Profiles

```yaml static
# application.yml: shared defaults

# application-dev.yml: active with --spring.profiles.active=dev
spring:
  datasource:
    url: jdbc:h2:mem:taskflow
  h2:
    console:
      enabled: true
logging:
  level:
    com.acme.taskflow: DEBUG
    org.hibernate.SQL: DEBUG          # print every SQL statement
```

```java static
@Bean
@Profile("dev")                     // only exists when the dev profile is active
CommandLineRunner seedDemoData(TaskRepository repo) { ... }
```

Activate with `SPRING_PROFILES_ACTIVE=dev`, or in IntelliJ's run configuration.

> [!GOTCHA] **Never commit secrets** (database passwords, API keys) in `application.yml`. Use `${ENV_VAR}` placeholders and inject real values from the environment or a secrets manager. Leaked credentials in Git history are a real incident, even after you "delete" them.

> [!JAVA] Angular's version of this: `src/environments/environment.ts` and `environment.development.ts`, swapped at **build** time. Frontend config is baked into public JavaScript, so it must **never** contain secrets either.

```quiz
`application.yml` sets `server.port: 8080` and the container sets env var `SERVER_PORT=9000`. Which port is used?
- 8080
* 9000
- Startup fails because of the conflict
? Environment variables take precedence over application.yml. That's how one jar is configured per environment.

Best way to read a group of related custom settings (`taskflow.*`)?
- @Value on each field
* A @ConfigurationProperties class (or record)
- System.getenv in each class
? It's type-safe, can be validated, is easy to inject, and keeps related settings together.
```
