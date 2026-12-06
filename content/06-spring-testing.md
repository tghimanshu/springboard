=== testing-pyramid | What to test, and how fast | 10 | core
`spring-boot-starter-test` gives you **JUnit 5**, **AssertJ**, **Mockito**, **MockMvc** and Spring's test support in one dependency.

| Level | Tool | Starts Spring? | Speed | Tests |
|---|---|---|---|---|
| **Unit** | JUnit + Mockito | No | ms | Service business rules, mappers, validators |
| **Web slice** | `@WebMvcTest` + MockMvc | Only the web layer | ~1 s | Status codes, JSON shape, validation, error handling |
| **Data slice** | `@DataJpaTest` (+ Testcontainers) | Only JPA | seconds | Custom queries, mappings, constraints |
| **Integration** | `@SpringBootTest` | Everything | seconds+ | A few end-to-end happy paths |

Aim for **many unit tests, some slices, few full integration tests**. That's the testing pyramid.

## JUnit 5 + AssertJ anatomy

```java static
class PriceCalculatorTest {

    private PriceCalculator calc;

    @BeforeEach
    void setUp() { calc = new PriceCalculator(); }

    @Test
    void appliesTenPercentDiscountOver100() {
        // Arrange
        var cart = List.of(new Item("book", 60_00), new Item("pen", 50_00));
        // Act
        long total = calc.total(cart);
        // Assert
        assertThat(total).isEqualTo(99_00);
    }

    @ParameterizedTest
    @CsvSource({ "0, 0", "100, 100", "10000, 9000" })
    void discountTable(long input, long expected) {
        assertThat(calc.applyDiscount(input)).isEqualTo(expected);
    }

    @Test
    void rejectsNegativePrices() {
        assertThatThrownBy(() -> new Item("bad", -1))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("negative");
    }
}
```

AssertJ reads like English and gives great failure messages:

```java static
assertThat(tasks).hasSize(3)
                 .extracting(TaskDto::title)
                 .containsExactly("A", "B", "C");
assertThat(optional).isPresent().get().extracting(Task::getStatus).isEqualTo(Status.DONE);
```

> [!WORK] Name tests after **behaviour**, not methods: `rejectsTaskWhenUserHasTooManyOpen()` beats `testCreate2()`. Reviewers read the test names to understand what the code is supposed to do.

```quiz
Which test type should make up the majority of your suite?
* Fast unit tests that don't start Spring
- @SpringBootTest integration tests
- Manual tests
? Unit tests run in milliseconds and pinpoint failures. Use slices and a few full integration tests for wiring.
```

=== mockito | Unit tests with Mockito | 16 | core
To unit-test `TaskService`, you don't want a real database. Replace the repository with a **test double**.

## First, a fake by hand

This is what Mockito automates. Constructor injection makes it trivial: just pass in a different implementation.

```java
public class Main {
    interface TaskRepository {
        long countOpenByOwner(String owner);
        String save(String title);
    }

    static class TooManyTasksException extends RuntimeException {
        TooManyTasksException(String owner) { super(owner + " has too many open tasks"); }
    }

    static class TaskService {
        private final TaskRepository repo;
        private final int max;
        TaskService(TaskRepository repo, int max) { this.repo = repo; this.max = max; }

        String create(String owner, String title) {
            if (repo.countOpenByOwner(owner) >= max) throw new TooManyTasksException(owner);
            return repo.save(title.strip());
        }
    }

    // A hand-written fake: canned answers + records what was saved
    static class FakeRepo implements TaskRepository {
        long openCount;
        List<String> saved = new ArrayList<>();
        public long countOpenByOwner(String owner) { return openCount; }
        public String save(String title) { saved.add(title); return "task:" + title; }
    }

    public static void main(String[] args) {
        // test 1: saves a trimmed title
        var repo = new FakeRepo();
        var service = new TaskService(repo, 3);
        System.out.println(service.create("asha", "  Write tests  "));
        System.out.println("saved: " + repo.saved);

        // test 2: refuses when at the limit, and saves nothing
        var full = new FakeRepo();
        full.openCount = 3;
        try {
            new TaskService(full, 3).create("asha", "One more");
        } catch (TooManyTasksException e) {
            System.out.println("rejected: " + e.getMessage() + ", saved: " + full.saved);
        }
    }
}
```

## The same tests with Mockito

```java static
@ExtendWith(MockitoExtension.class)
class TaskServiceTest {

    @Mock TaskRepository repo;                 // a fake that returns defaults (0, null, empty)
    TaskService service;

    @BeforeEach
    void setUp() { service = new TaskService(repo, new TaskflowProperties(3, List.of()), Clock.systemUTC()); }

    @Test
    void savesTrimmedTitle() {
        when(repo.countByOwnerAndDoneFalse("asha")).thenReturn(0L);              // stub
        when(repo.save(any(Task.class))).thenAnswer(inv -> inv.getArgument(0));  // return what was saved

        TaskDto dto = service.create(new CreateTaskRequest("  Write tests  ", null, null), "asha");

        assertThat(dto.title()).isEqualTo("Write tests");
        ArgumentCaptor<Task> saved = ArgumentCaptor.forClass(Task.class);
        verify(repo).save(saved.capture());                                       // verify interaction
        assertThat(saved.getValue().getOwner()).isEqualTo("asha");
    }

    @Test
    void rejectsWhenAtLimit() {
        when(repo.countByOwnerAndDoneFalse("asha")).thenReturn(3L);

        assertThatThrownBy(() -> service.create(new CreateTaskRequest("x", null, null), "asha"))
            .isInstanceOf(TooManyTasksException.class);
        verify(repo, never()).save(any());
    }
}
```

| Mockito | Meaning |
|---|---|
| `@Mock` | Create a mock |
| `when(x.call()).thenReturn(v)` | Stub a return value (`thenThrow` to throw) |
| `verify(mock).call(args)` | Assert it was called (`times(2)`, `never()`) |
| `any()`, `eq(x)`, `argThat(...)` | Argument matchers (if you use one, use them for every argument) |
| `ArgumentCaptor` | Grab the argument to assert on it |

> [!GOTCHA] Don't mock what you don't own, and don't mock **everything**. Mocking a DTO or a simple value object just makes tests brittle. Mock the slow or external edges (repositories, HTTP clients, clocks) and use real objects for the rest.

```quiz
What does `verify(repo, never()).save(any())` check?
- That save throws
* That save was never called during the test
- That save returns null
? verify asserts interactions. never() means zero calls.

Why is constructor injection great for unit tests?
* You can `new` the class with mocks or fakes, with no Spring context needed
- Spring loads faster
- Mockito requires it
? The class's dependencies are plain constructor parameters, so tests build it directly.
```

=== web-data-slices | @WebMvcTest, @DataJpaTest and Testcontainers | 16
## Testing the web layer with MockMvc

`@WebMvcTest` starts **only** Spring MVC (controllers, advice, Jackson, validation), not services or the database. The service is replaced by a mock:

```java static
@WebMvcTest(TaskController.class)
class TaskControllerTest {

    @Autowired MockMvc mvc;
    @MockitoBean TaskService service;     // Boot 3.4+; older code uses @MockBean

    @Test
    void returns404WhenMissing() throws Exception {
        when(service.get(99L)).thenThrow(new TaskNotFoundException(99L));

        mvc.perform(get("/api/tasks/99"))
           .andExpect(status().isNotFound())
           .andExpect(jsonPath("$.detail").value("Task 99 not found"));
    }

    @Test
    void rejectsBlankTitle() throws Exception {
        mvc.perform(post("/api/tasks")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"title": "   "}
                    """))
           .andExpect(status().isBadRequest())
           .andExpect(jsonPath("$.errors.title").exists());
        verifyNoInteractions(service);
    }
}
```

This verifies exactly what the Angular app depends on: URLs, status codes and the JSON shape.

## Testing queries with @DataJpaTest + Testcontainers

`@DataJpaTest` starts only JPA, wraps each test in a transaction and **rolls it back** afterwards. Pair it with **Testcontainers** to run against a real PostgreSQL in Docker:

```java static
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)   // don't swap in H2
@Testcontainers
class TaskRepositoryTest {

    @Container
    @ServiceConnection                       // Boot 3.1+: wires the datasource to the container
    static PostgreSQLContainer<?> db = new PostgreSQLContainer<>("postgres:17");

    @Autowired TaskRepository repo;

    @Test
    void findsOverdueOpenTasks() {
        repo.save(new Task("late", null, LocalDate.of(2026, 1, 1), "asha"));
        repo.save(new Task("future", null, LocalDate.of(2099, 1, 1), "asha"));

        var overdue = repo.findOverdue("asha", LocalDate.of(2026, 6, 1));

        assertThat(overdue).extracting(Task::getTitle).containsExactly("late");
    }
}
```

## The full app: @SpringBootTest

```java static
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Testcontainers
class TaskflowIntegrationTest {
    @Container @ServiceConnection
    static PostgreSQLContainer<?> db = new PostgreSQLContainer<>("postgres:17");

    @Autowired TestRestTemplate http;

    @Test
    void createThenFetch() {
        var created = http.postForEntity("/api/tasks", Map.of("title", "E2E"), TaskDto.class);
        assertThat(created.getStatusCode()).isEqualTo(HttpStatus.CREATED);

        var fetched = http.getForObject(created.getHeaders().getLocation(), TaskDto.class);
        assertThat(fetched.title()).isEqualTo("E2E");
    }
}
```

> [!TIP] Spring caches the application context between test classes that share the same configuration. Every unique combination of `@MockitoBean`s creates a **new** context, so suites get slow. Keep slice-test setups consistent across classes.

> [!WORK] Mentioning **Testcontainers** in an interview signals real-world experience. *"We test repositories against real Postgres in Docker, because H2 behaves differently: JSON columns, case sensitivity, sequences, native queries."*

```quiz
Which annotation tests a controller's status codes and JSON without starting the service layer or DB?
- @SpringBootTest
* @WebMvcTest
- @DataJpaTest
? @WebMvcTest loads only the MVC slice. Dependencies like services are mocked with @MockitoBean (@MockBean in older code).

Why use Testcontainers instead of H2 for repository tests?
- H2 is slower
* It's the same database engine as production, so dialect-specific SQL and behaviour are tested for real
- H2 can't run in tests
? H2 emulates Postgres only partially. Native queries, JSON types and constraint behaviour can differ.
```
