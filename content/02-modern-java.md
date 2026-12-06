=== collections | Collections: List, Set, Map | 16 | core
Every service method you write takes or returns a collection. Know which one to reach for, and what it costs.

| Interface | Go-to implementation | Ordered? | Duplicates? | Lookup by |
|---|---|---|---|---|
| `List<E>` | `ArrayList` | Yes (insertion) | Yes | index: O(1) |
| `Set<E>` | `HashSet` / `LinkedHashSet` / `TreeSet` | No / insertion / sorted | No | `contains`: O(1) / O(1) / O(log n) |
| `Map<K,V>` | `HashMap` / `LinkedHashMap` / `TreeMap` | No / insertion / sorted keys | Keys unique | key: O(1) / O(1) / O(log n) |
| `Deque<E>` | `ArrayDeque` | Yes | Yes | ends: O(1). Use it as a stack or a queue |

```java
List<String> tasks = new ArrayList<>(List.of("design", "build", "test"));
tasks.add("deploy");
tasks.remove("design");
System.out.println(tasks + " size=" + tasks.size() + " first=" + tasks.get(0));

Set<String> tags = new LinkedHashSet<>();
tags.add("java"); tags.add("spring"); tags.add("java");
System.out.println(tags + " has spring? " + tags.contains("spring"));

Map<String, Integer> votes = new TreeMap<>();
for (String v : List.of("angular", "react", "angular", "vue", "angular")) {
    votes.merge(v, 1, Integer::sum);       // add 1, or start at 1
}
System.out.println(votes);
System.out.println(votes.getOrDefault("svelte", 0));
for (var e : votes.entrySet()) System.out.println(e.getKey() + " -> " + e.getValue());
```

## Immutable collections

`List.of`, `Set.of` and `Map.of` create **unmodifiable** collections. Trying to change one throws an exception:

```java throws
List<String> fixed = List.of("a", "b");
System.out.println(fixed);
fixed.add("c");
```

> [!TIP] Return unmodifiable collections from your methods (`List.copyOf(x)`, or `stream().toList()`) so callers can't change your object's internal state behind your back.

## Grouping into a map

A common need is a `Map<String, List<T>>`. `computeIfAbsent` makes it one line:

```java
record Task(String owner, String title) {}
var tasks = List.of(new Task("asha", "API"), new Task("ravi", "UI"), new Task("asha", "DB"));
Map<String, List<String>> byOwner = new TreeMap<>();
for (Task t : tasks) {
    byOwner.computeIfAbsent(t.owner(), k -> new ArrayList<>()).add(t.title());
}
System.out.println(byOwner);
```

> [!GOTCHA] Removing items from a list **while looping over it** with for-each throws `ConcurrentModificationException`. Use `list.removeIf(x -> ...)` instead.

```java exercise
// Return the words that appear more than once, in the order each was FIRST seen.
// duplicates(List.of("a","b","a","c","b","a")) -> ["a", "b"]
static List<String> duplicates(List<String> words) {
    return List.of();
}
```
```test
check(duplicates(List.of("a","b","a","c","b","a")).equals(List.of("a","b")), "a,b");
check(duplicates(List.of("x","y")).isEmpty(), "no dupes");
check(duplicates(List.of("z","z","z")).equals(List.of("z")), "z once");
```
```java solution
static List<String> duplicates(List<String> words) {
    Set<String> seen = new HashSet<>();
    Set<String> dupes = new LinkedHashSet<>();   // keeps first-seen order, no repeats
    for (String w : words) {
        if (!seen.add(w)) dupes.add(w);          // add() returns false if already present
    }
    return List.copyOf(dupes);
}
```

```quiz
You need to check "have I seen this ID before?" millions of times. Best structure?
- ArrayList with contains()
* HashSet
- TreeMap
? HashSet.contains is O(1) on average; ArrayList.contains is O(n).

`List.of("a").add("b")` does what?
- Returns a new list
* Throws UnsupportedOperationException
- Silently does nothing
? List.of returns an unmodifiable list.

Which map keeps keys sorted?
- HashMap
- LinkedHashMap
* TreeMap
? TreeMap is a red-black tree ordered by key. LinkedHashMap keeps insertion order.
```

=== generics | Generics | 10
Generics let one class or method work with many types **safely**. You've used them since `List<String>`. Now read and write them with confidence, because Spring's signatures are full of them (`JpaRepository<Task, Long>`, `ResponseEntity<TaskDto>`).

```java
public class Main {
    // A generic class: T is decided by whoever uses it
    record Page<T>(List<T> items, int page, long total) {
        boolean hasNext(int size) { return (long) (page + 1) * size < total; }
    }

    // A generic method: <T> before the return type
    static <T> T firstOr(List<T> list, T fallback) {
        return list.isEmpty() ? fallback : list.get(0);
    }

    // Bounded type: T must be Comparable to itself
    static <T extends Comparable<T>> T max(List<T> list) {
        T best = list.get(0);
        for (T x : list) if (x.compareTo(best) > 0) best = x;
        return best;
    }

    public static void main(String[] args) {
        Page<String> p = new Page<>(List.of("a", "b"), 0, 5);
        System.out.println(p + " hasNext=" + p.hasNext(2));
        System.out.println(firstOr(List.of(), "none"));
        System.out.println(max(List.of(3, 9, 4)) + " " + max(List.of("pear", "apple")));
    }
}
```

## Wildcards in one table

| You see | Read it as | Typical use |
|---|---|---|
| `List<?>` | a list of *something* | Read-only, type doesn't matter |
| `List<? extends Number>` | a list of Number *or a subtype* | You **read** Numbers out (producer) |
| `List<? super Integer>` | a list that accepts Integers | You **write** Integers in (consumer) |

Mnemonic: **PECS**, "Producer Extends, Consumer Super".

> [!JAVA] TypeScript generics (module 09) look almost identical: `function firstOr<T>(list: T[], fallback: T): T`. But Java erases generic types at runtime (*type erasure*), and TypeScript erases **all** types at runtime.

```quiz
In `interface TaskRepository extends JpaRepository<Task, Long>`, what are `Task` and `Long`?
- Two entities
* The entity type and the type of its ID
- Request and response types
? JpaRepository<T, ID> is generic over the entity and its primary key type.

You want a method that sums any list of numbers (`List<Integer>`, `List<Double>`...). Which parameter type?
- `List<Number>`
* `List<? extends Number>`
- `List<? super Number>`
? A `List<Integer>` is NOT a `List<Number>`, but it IS a `List<? extends Number>`. You only read from it.
```

=== lambdas | Lambdas and functional interfaces | 12 | core
A **lambda** is a short way to pass behaviour as a value. Spring Security config, streams and `Comparator` all use them everywhere.

```java
// Before Java 8: an anonymous class
Comparator<String> byLengthOld = new Comparator<>() {
    @Override public int compare(String a, String b) { return Integer.compare(a.length(), b.length()); }
};
// Java 8+: a lambda
Comparator<String> byLength = (a, b) -> Integer.compare(a.length(), b.length());
// Even better: a factory method + a method reference
Comparator<String> byLength2 = Comparator.comparingInt(String::length);

var words = new ArrayList<>(List.of("spring", "boot", "angular", "ts"));
words.sort(byLength2.thenComparing(Comparator.reverseOrder()));
System.out.println(words);
```

## Functional interfaces you must recognise

A lambda can go anywhere a **functional interface** (an interface with exactly one abstract method) is expected:

| Interface | Method | Shape | Example |
|---|---|---|---|
| `Function<T,R>` | `apply` | T → R | `s -> s.length()` |
| `Predicate<T>` | `test` | T → boolean | `t -> t.isDone()` |
| `Consumer<T>` | `accept` | T → void | `t -> System.out.println(t)` |
| `Supplier<T>` | `get` | () → T | `() -> new ArrayList<>()` |
| `BiFunction<T,U,R>` | `apply` | (T, U) → R | `(a, b) -> a + b` |
| `Runnable` | `run` | () → void | `() -> doWork()` |

```java
Function<String, Integer> len = String::length;
Predicate<String> isLong = s -> s.length() > 5;
Supplier<List<String>> fresh = ArrayList::new;
Consumer<String> shout = s -> System.out.println(s.toUpperCase() + "!");

System.out.println(len.apply("angular"));
System.out.println(isLong.test("ts") + " " + isLong.negate().test("ts"));
var list = fresh.get(); list.add("new list");
System.out.println(list);
shout.accept("ship it");

Function<Integer, Integer> plus1 = x -> x + 1, times2 = x -> x * 2;
System.out.println(plus1.andThen(times2).apply(5));   // (5 + 1) * 2
```

## Method references

| Form | Example | Equivalent lambda |
|---|---|---|
| Static method | `Integer::parseInt` | `s -> Integer.parseInt(s)` |
| Instance method of an arbitrary object | `String::toUpperCase` | `s -> s.toUpperCase()` |
| Method of a particular object | `System.out::println` | `x -> System.out.println(x)` |
| Constructor | `ArrayList::new` | `() -> new ArrayList<>()` |

## Capturing variables

A lambda can use local variables from outside it only if they're **effectively final**, meaning never reassigned:

```java
String prefix = "task-";                 // never reassigned: OK to capture
Function<Integer, String> id = n -> prefix + n;
System.out.println(id.apply(7));
// int count = 0; list.forEach(x -> count++);   <- compile error: count is not effectively final
```

> [!JAVA] JavaScript calls these **arrow functions**, and the syntax is nearly the same: Java `x -> x * 2` becomes JS `x => x * 2` (a fat arrow). JS closures *can* reassign captured variables, which Java forbids.

```quiz
Which functional interface fits `t -> t.isDone()` where t is a Task?
- Function<Task, Task>
* Predicate<Task>
- Supplier<Boolean>
? It takes a Task and returns a boolean, which is exactly Predicate<T>.

`Comparator.comparing(Task::title)` uses a method reference equivalent to...
* `t -> t.title()`
- `() -> Task.title()`
- `title -> new Task(title)`
? An "arbitrary object" method reference calls the method on the lambda's argument.
```

=== streams | Streams | 18 | core
Streams turn loops into **pipelines**: *source → intermediate operations → one terminal operation*. You'll see them in every service class, and the same mental model carries straight over to JavaScript's array methods and RxJS.

```java
record Task(String title, String owner, int points, boolean done) {}
var tasks = List.of(
    new Task("Login API", "asha", 5, true),
    new Task("Login UI", "ravi", 3, false),
    new Task("DB schema", "asha", 8, false),
    new Task("CI pipeline", "meera", 2, false));

List<String> openTitles = tasks.stream()
    .filter(t -> !t.done())                 // keep some
    .sorted(Comparator.comparingInt(Task::points).reversed())
    .map(Task::title)                       // transform each
    .toList();                              // terminal: collect (Java 16+)
System.out.println(openTitles);

int openPoints = tasks.stream().filter(t -> !t.done()).mapToInt(Task::points).sum();
System.out.println("open points: " + openPoints);
System.out.println("any done by meera? " + tasks.stream().anyMatch(t -> t.owner().equals("meera") && t.done()));
```

## Collectors: grouping, counting, joining

```java
record Task(String title, String owner, int points) {}
var tasks = List.of(new Task("A", "asha", 5), new Task("B", "ravi", 3), new Task("C", "asha", 8));

Map<String, List<String>> titlesByOwner = tasks.stream().collect(
    Collectors.groupingBy(Task::owner, TreeMap::new, Collectors.mapping(Task::title, Collectors.toList())));
System.out.println(titlesByOwner);

Map<String, Integer> pointsByOwner = tasks.stream().collect(
    Collectors.groupingBy(Task::owner, TreeMap::new, Collectors.summingInt(Task::points)));
System.out.println(pointsByOwner);

System.out.println(tasks.stream().map(Task::title).collect(Collectors.joining(", ", "[", "]")));

Map<String, Task> byTitle = tasks.stream().collect(Collectors.toMap(Task::title, t -> t));
System.out.println(byTitle.get("B"));
```

## Laziness: nothing happens until the terminal operation

```java
var result = Stream.of("a", "b", "c", "d")
    .peek(s -> System.out.println("looking at " + s))
    .filter(s -> s.compareTo("b") > 0)
    .findFirst();                     // stops as soon as it finds one
System.out.println(result.get());
```

Notice it never looked at `d`. Streams process one element at a time through the whole pipeline, and only as far as the terminal operation needs.

## `flatMap`: one-to-many

```java
record Project(String name, List<String> tasks) {}
var projects = List.of(new Project("api", List.of("auth", "crud")), new Project("ui", List.of("login")));
List<String> all = projects.stream().flatMap(p -> p.tasks().stream()).toList();
System.out.println(all);
```

| Stream op | JavaScript array (module 08) | RxJS operator (module 11) |
|---|---|---|
| `filter` | `filter` | `filter` |
| `map` | `map` | `map` |
| `flatMap` | `flatMap` | `mergeMap` / `switchMap` |
| `reduce` | `reduce` | `reduce` / `scan` |
| `anyMatch` | `some` | — |
| `allMatch` | `every` | `every` |
| `findFirst` | `find` | `first` |
| `forEach` | `forEach` | `subscribe` / `tap` |

> [!GOTCHA] A stream can be consumed **only once**. Calling a second terminal operation on the same stream throws `IllegalStateException: stream has already been operated upon or closed`.

> [!WORK] Don't overdo it. A stream with eight chained operations and nested lambdas is harder to debug than a plain loop. Reviewers prefer the most *readable* version.

```java exercise
record Order(String customer, double amount, boolean paid) {}

// Return the names of customers whose total PAID amount is at least `min`,
// sorted by that total, highest first.
static List<String> bigSpenders(List<Order> orders, double min) {
    return List.of();
}
```
```test
var orders = List.of(
    new Order("ann", 50, true), new Order("bob", 300, true), new Order("ann", 80, true),
    new Order("cy", 500, false), new Order("cy", 20, true), new Order("bob", 10, false));
check(bigSpenders(orders, 100).equals(List.of("bob", "ann")), "bob(300), ann(130)");
check(bigSpenders(orders, 1000).isEmpty(), "nobody");
check(bigSpenders(orders, 0).size() == 3, "everyone with a paid order");
```
```java solution
record Order(String customer, double amount, boolean paid) {}

static List<String> bigSpenders(List<Order> orders, double min) {
    return orders.stream()
        .filter(Order::paid)
        .collect(Collectors.groupingBy(Order::customer, Collectors.summingDouble(Order::amount)))
        .entrySet().stream()
        .filter(e -> e.getValue() >= min)
        .sorted(Map.Entry.<String, Double>comparingByValue().reversed())
        .map(Map.Entry::getKey)
        .toList();
}
```

```quiz
What happens if a stream pipeline has `filter` and `map` but no terminal operation?
- It runs immediately
* Nothing runs: intermediate operations are lazy
- Compile error
? Without a terminal operation like toList/collect/forEach, the stream does no work.

You have `List<Order>` and each order has `List<Item> items()`. How do you get one stream of all items?
- map(Order::items)
* flatMap(o -> o.items().stream())
- collect(Collectors.toList())
? map would give Stream<List<Item>>. flatMap flattens the inner lists into one stream.
```

=== optional | Optional and null safety | 10 | core
`NullPointerException` is Java's most common crash. `Optional<T>` is a box that **may or may not** contain a value, and it makes "maybe absent" visible in a method's signature.

Spring Data's `findById` returns `Optional<T>`, so you'll handle these daily.

```java
Map<Long, String> users = Map.of(1L, "asha");

Optional<String> found = Optional.ofNullable(users.get(1L));
Optional<String> missing = Optional.ofNullable(users.get(2L));

System.out.println(found.isPresent() + " " + missing.isEmpty());
System.out.println(found.map(String::toUpperCase).orElse("unknown"));
System.out.println(missing.map(String::toUpperCase).orElse("unknown"));
found.ifPresent(name -> System.out.println("Hello " + name));
System.out.println(missing.or(() -> Optional.of("guest")).get());
```

## The pattern you'll write in every service

```java throws
record Task(long id, String title) {}
class TaskNotFoundException extends RuntimeException {
    TaskNotFoundException(long id) { super("Task " + id + " not found"); }
}
Map<Long, Task> db = Map.of(1L, new Task(1, "Write docs"));
// in Spring: taskRepository.findById(id).orElseThrow(...)
java.util.function.LongFunction<Task> getTask =
    id -> Optional.ofNullable(db.get(id)).orElseThrow(() -> new TaskNotFoundException(id));

System.out.println(getTask.apply(1));
System.out.println(getTask.apply(42));
```

## Do and don't

| Do | Don't |
|---|---|
| Return `Optional<T>` from finder methods | Use `Optional` for fields, method parameters or collections |
| `opt.orElseThrow(...)`, `opt.map(...)`, `opt.orElse(...)` | Call `opt.get()` without checking. It just moves the NPE |
| Return an **empty list** when there are no results | Return `Optional<List<T>>` or `null` lists |

> [!GOTCHA] `orElse(createDefault())` **always** calls `createDefault()`, even when the value is present. If building the default is expensive or has side effects, use `orElseGet(() -> createDefault())`.

> [!JAVA] TypeScript tackles the same problem in the type system: `string | undefined` plus the `?.` and `??` operators (module 09). It's the same idea without the box.

```quiz
`repo.findById(id)` returns `Optional<Task>`. Idiomatic way to get the task or a 404?
- `findById(id).get()`
* `findById(id).orElseThrow(() -> new TaskNotFoundException(id))`
- `if (findById(id) != null)`
? orElseThrow states the intent clearly and pairs with a global handler that maps the exception to 404.

A method finds all tasks for a user and there are none. It should return...
- null
- Optional.empty()
* An empty list
? Empty collections already express "nothing". Callers can loop over them without checks.
```

=== java-time | Dates, times and other daily tools | 8
## java.time (never `java.util.Date`)

| Type | Holds | Use for |
|---|---|---|
| `LocalDate` | 2026-03-14 | Birthdays, due dates |
| `LocalDateTime` | 2026-03-14T09:30 | Rarely right: no time zone! |
| `Instant` | A point on the UTC timeline | **Timestamps**: createdAt, updatedAt |
| `ZonedDateTime` | Date-time + zone | Showing times to a user in their zone |
| `Duration` / `Period` | Time-based / date-based amounts | Timeouts / "3 months" |

```java
LocalDate due = LocalDate.of(2026, 3, 14);
System.out.println(due.plusDays(20) + " " + due.getDayOfWeek());
System.out.println(java.time.temporal.ChronoUnit.DAYS.between(due, LocalDate.of(2026, 4, 1)) + " days");
Instant created = Instant.parse("2026-03-14T09:30:00Z");
System.out.println(created.atZone(ZoneId.of("Asia/Kolkata")));
System.out.println(Duration.ofMinutes(135));
System.out.println(java.time.format.DateTimeFormatter.ofPattern("dd MMM yyyy").format(due));
```

> [!WORK] Store timestamps as **UTC `Instant`** (in the database, `timestamp with time zone`). Send them to Angular as ISO-8601 strings like `"2026-03-14T09:30:00Z"`, which is Jackson's default with Spring Boot. Let the browser format them for the user's time zone. Mixing zones is a classic production bug.

## `Objects` helpers and preconditions

```java throws
String title = "  ";
System.out.println(Objects.requireNonNullElse(null, "default"));
System.out.println(Objects.equals(null, null));
if (title.isBlank()) throw new IllegalArgumentException("title must not be blank");
```

```quiz
Which type should an entity's `createdAt` field use?
- LocalDateTime
* Instant
- String
? Instant is an unambiguous point in UTC. LocalDateTime has no zone, so "09:30" means different moments on different servers.
```
