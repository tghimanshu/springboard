=== java-basics | Types, variables and strings | 14
A fast refresher on the Java you'll see in every Spring Boot class. Skim what you know and slow down where it's new. Modern Java (17/21) looks quite different from the Java 8 in old tutorials.

## Primitives vs objects

| Primitive | Wrapper (object) | Example |
|---|---|---|
| `int` | `Integer` | `int count = 3;` |
| `long` | `Long` | `long id = 42L;` (database IDs are usually `Long`) |
| `double` | `Double` | `double price = 9.99;` |
| `boolean` | `Boolean` | `boolean done = false;` |
| `char` | `Character` | `char c = 'A';` |

Primitives can't be `null`; wrappers can. That matters in Spring: an entity's `Long id` is `null` until the database assigns one, which is why IDs are `Long` and not `long`.

```java
int a = 7, b = 2;
System.out.println(a / b);          // integer division
System.out.println(a / 2.0);        // one double makes it double division
System.out.println(a % b);          // remainder
long big = Integer.MAX_VALUE + 1;   // overflow happens BEFORE widening to long
System.out.println(big);
System.out.println(Integer.MAX_VALUE + 1L);
```

## `var`: local type inference

Since Java 10, `var` lets the compiler infer a **local variable's** type. The variable is still statically typed:

```java
var title = "Write docs";         // String
var count = 3;                    // int
var tags = new ArrayList<String>(); // ArrayList<String>
tags.add("docs");
// title = 5;  <- would not compile: title is a String forever
System.out.println(title + " " + count + " " + tags);
```

> [!JAVA] Keep this in mind for TypeScript: `const title = "Write docs"` in TS also infers `string`. Same idea, different keyword.

## Strings

Strings are **immutable objects**. Compare them with `.equals()`, never `==`:

```java
String a = "task";
String b = new String("task");
System.out.println(a == b);         // compares references: are these the same object?
System.out.println(a.equals(b));    // compares content
System.out.println("  Hello ".strip().toUpperCase());
System.out.println("a,b,c".split(",").length);
System.out.println(String.join(" | ", List.of("todo", "doing", "done")));
System.out.println("spring".contains("ring") + " " + "spring".startsWith("sp"));
```

### Formatting and text blocks

```java
String name = "Asha";
int open = 4;
System.out.println(String.format("%s has %d open tasks", name, open));
System.out.println("%s has %d open tasks".formatted(name, open));

// Text block (Java 15+): perfect for JSON or SQL in tests
String json = """
    {
      "title": "Buy milk",
      "done": false
    }
    """;
System.out.print(json);
```

### Building strings in loops

```java
var sb = new StringBuilder();
for (int i = 1; i <= 3; i++) {
    sb.append("step ").append(i).append(i < 3 ? ", " : "");
}
System.out.println(sb);
```

> [!GOTCHA] `==` on strings sometimes *seems* to work because Java reuses identical string literals. Then it breaks on strings that come from a request or the database. Always use `.equals()`, or `Objects.equals(a, b)` when either side might be `null`.

```java exercise
// Return the initials of a full name, upper-case: "ada lovelace" -> "AL".
// Ignore extra spaces: "  grace   hopper " -> "GH".
static String initials(String fullName) {
    return "";
}
```
```test
check(initials("ada lovelace").equals("AL"), "ada lovelace -> AL");
check(initials("  grace   hopper ").equals("GH"), "extra spaces");
check(initials("linus").equals("L"), "single name");
```
```java solution
static String initials(String fullName) {
    var sb = new StringBuilder();
    for (String part : fullName.strip().split("\\s+")) {
        sb.append(Character.toUpperCase(part.charAt(0)));
    }
    return sb.toString();
}
```

```quiz
What does `7 / 2` evaluate to in Java?
- 3.5
* 3
- 4
? Both operands are ints, so it's integer division and the fraction is dropped.

Why are entity IDs usually declared as `Long` rather than `long`?
- `Long` is faster
* A `Long` can be `null`, meaning "not saved yet"
- JPA doesn't support primitives
? Before the database assigns an ID it's absent, and `null` represents that cleanly.

`var x = 10;` then `x = "ten";`. What happens?
- x becomes a String
* Compile error: x was inferred as int
- Runtime exception
? `var` is inference, not dynamic typing. The type is fixed at compile time.
```

=== java-control | Control flow and modern switch | 10
## if / else, loops

```java
int[] scores = {72, 95, 48, 88};
int passed = 0;
for (int s : scores) {
    if (s >= 90) System.out.println(s + " -> distinction");
    else if (s >= 50) System.out.println(s + " -> pass");
    else System.out.println(s + " -> fail");
    if (s >= 50) passed++;
}
System.out.println(passed + " of " + scores.length + " passed");
```

`while`, `do/while`, `break` and `continue` work the way you remember. The **enhanced for** (`for (T x : collection)`) is what you'll use 90% of the time.

## Switch expressions (Java 14+)

The old `switch` statement with `break` is error-prone. The modern **switch expression** returns a value, uses arrows, and has no fall-through:

```java
String status = "IN_PROGRESS";
String label = switch (status) {
    case "TODO" -> "Not started";
    case "IN_PROGRESS", "REVIEW" -> "Underway";
    case "DONE" -> "Finished";
    default -> "Unknown";
};
System.out.println(label);

int day = 6;
String kind = switch (day) {
    case 6, 7 -> "weekend";
    default -> {
        String s = "weekday";
        yield s;           // yield returns a value from a block
    }
};
System.out.println(kind);
```

## Ternary and the conditional operators

```java
int open = 0;
String msg = open == 0 ? "All done!" : open + " left";
System.out.println(msg);
String user = null;
// && short-circuits: user.length() is never called when user is null
System.out.println(user != null && user.length() > 3);
```

> [!JAVA] All of this carries over to TypeScript almost unchanged: `if`, `for`, `while`, `? :`, `&&`, `||`, and `switch` (TypeScript only has the old statement form). The big difference is equality, which you'll meet in module 08.

```quiz
In a modern `switch` with `->` arrows, does control fall through to the next case?
- Yes, unless you write `break`
* No, arrow cases never fall through
- Only for strings
? Arrow-form cases run exactly one branch. That's one reason to prefer them.

Inside a switch expression, how do you return a value from a multi-line `{ }` block?
- `return`
* `yield`
- `break value`
? `yield` produces the switch expression's value. `return` would return from the whole method.
```

=== java-classes | Classes, objects and encapsulation | 16 | core
Spring Boot code is mostly classes: controllers, services, entities, DTOs. Make sure these basics are second nature.

```java
public class Main {
    static class Task {
        private static int created = 0;      // shared by all Tasks
        private final long id;               // final: set once in the constructor
        private String title;
        private boolean done;

        Task(long id, String title) {
            this.id = id;
            this.title = title;
            created++;
        }

        void complete() { this.done = true; }
        boolean isDone() { return done; }
        String getTitle() { return title; }

        @Override
        public String toString() {
            return "Task#" + id + "(" + title + (done ? ", done" : "") + ")";
        }
    }

    public static void main(String[] args) {
        var t1 = new Task(1, "Write controller");
        var t2 = new Task(2, "Write tests");
        t1.complete();
        System.out.println(t1);
        System.out.println(t2);
        System.out.println("created: " + Task.created);
    }
}
```

## Access modifiers

| Modifier | Visible to |
|---|---|
| `private` | This class only |
| *(none)* "package-private" | Classes in the same package |
| `protected` | Same package + subclasses |
| `public` | Everyone |

The default rule is **fields private, behaviour public**. Spring doesn't need your fields to be public. It uses constructors and reflection.

## `static` vs instance

- **Instance** members belong to each object (`t1.title`).
- **`static`** members belong to the class itself (`Task.created`, `Math.max`, `main`).

## `equals` and `hashCode`

By default, `equals` means "same object in memory". If two objects with the same data should count as equal (for example, to find one in a `HashSet`), override **both** `equals` and `hashCode`:

```java
public class Main {
    static class Point {
        final int x, y;
        Point(int x, int y) { this.x = x; this.y = y; }

        @Override public boolean equals(Object o) {
            return o instanceof Point p && p.x == x && p.y == y;
        }
        @Override public int hashCode() { return Objects.hash(x, y); }
    }

    public static void main(String[] args) {
        var set = new HashSet<Point>();
        set.add(new Point(1, 2));
        System.out.println(set.contains(new Point(1, 2)));
        System.out.println(new Point(1, 2) == new Point(1, 2));
    }
}
```

> [!GOTCHA] If you override `equals` but not `hashCode`, `HashSet` and `HashMap` silently break: `contains` returns `false` for an "equal" object. Records (next-but-one lesson) write both for you.

> [!WORK] Getters and setters everywhere? You'll see them in entities and older DTOs, often generated by **Lombok** (`@Getter`, `@Setter`, `@Data`, `@RequiredArgsConstructor`). Lombok writes the boilerplate at compile time. If you see a field with no getter but code calls `getTitle()`, look for a Lombok annotation on the class.

```java exercise
// A bank account that can't go negative.
// deposit(amount): adds; throws IllegalArgumentException if amount <= 0
// withdraw(amount): subtracts; returns false (and changes nothing) if there isn't enough money
static class Account {
    private long balance;

    long balance() { return balance; }

    void deposit(long amount) {
    }

    boolean withdraw(long amount) {
        return false;
    }
}
```
```test
var acc = new Account();
acc.deposit(100);
check(acc.balance() == 100, "deposit 100");
check(acc.withdraw(30), "withdraw 30 succeeds");
check(acc.balance() == 70, "balance 70");
check(!acc.withdraw(500), "can't overdraw");
check(acc.balance() == 70, "failed withdraw changes nothing");
boolean threw = false;
try { acc.deposit(0); } catch (IllegalArgumentException e) { threw = true; }
check(threw, "deposit(0) throws");
```
```java solution
static class Account {
    private long balance;

    long balance() { return balance; }

    void deposit(long amount) {
        if (amount <= 0) throw new IllegalArgumentException("amount must be positive");
        balance += amount;
    }

    boolean withdraw(long amount) {
        if (amount > balance) return false;
        balance -= amount;
        return true;
    }
}
```

```quiz
`private final long id;` What does `final` guarantee?
- The value is a compile-time constant
* It's assigned exactly once (in the constructor) and never reassigned
- Subclasses can't see it
? final fields must be set once by the end of the constructor and can't be changed after.

You put `Point` objects in a `HashSet` and override only `equals`. `set.contains(new Point(1,2))` returns...
- true
* false (most likely), because the hash codes differ so the set looks in the wrong bucket
- It throws an exception
? HashSet uses hashCode to pick a bucket before calling equals. Override both together.
```

=== java-interfaces | Interfaces, inheritance and polymorphism | 14 | core
Spring is built on interfaces. `JpaRepository`, `UserDetailsService` and `Filter` are all interfaces, and Spring hands you implementations of them at runtime.

## Interfaces define a contract

```java
public class Main {
    interface Notifier {
        void send(String to, String message);

        // default method: an implementation inside the interface (Java 8+)
        default void sendAll(List<String> to, String message) {
            for (String t : to) send(t, message);
        }
    }

    static class EmailNotifier implements Notifier {
        public void send(String to, String message) {
            System.out.println("EMAIL to " + to + ": " + message);
        }
    }

    static class SmsNotifier implements Notifier {
        public void send(String to, String message) {
            System.out.println("SMS to " + to + ": " + message);
        }
    }

    // Code against the interface, not the class: this method works with ANY Notifier
    static void remind(Notifier n) {
        n.sendAll(List.of("asha", "ravi"), "stand-up in 5 min");
    }

    public static void main(String[] args) {
        remind(new EmailNotifier());
        remind(new SmsNotifier());
    }
}
```

That's **polymorphism**: `remind` doesn't know or care which implementation it gets. Spring's dependency injection (module 03) is this idea applied across a whole application.

## Abstract classes and inheritance

An abstract class can hold **state and shared code**, and leaves some methods for subclasses to fill in:

```java
public class Main {
    static abstract class Shape {
        abstract double area();
        String describe() { return getClass().getSimpleName() + " with area " + String.format("%.1f", area()); }
    }
    static class Circle extends Shape {
        final double r;
        Circle(double r) { this.r = r; }
        double area() { return Math.PI * r * r; }
    }
    static class Square extends Shape {
        final double side;
        Square(double side) { this.side = side; }
        double area() { return side * side; }
    }

    public static void main(String[] args) {
        List<Shape> shapes = List.of(new Circle(1), new Square(3));
        shapes.forEach(s -> System.out.println(s.describe()));
    }
}
```

| | Interface | Abstract class |
|---|---|---|
| Fields | Constants only | Any |
| Constructor | No | Yes |
| A class can have | Many | One parent |
| Use when | Defining a capability or contract | Sharing code between closely related classes |

> [!TIP] **Favour composition over inheritance.** Deep `extends` chains are hard to change. In Spring apps you'll mostly see interfaces plus small classes that are injected into each other, and hardly any inheritance.

## Pattern matching for `instanceof` (Java 16+)

```java
Object value = "hello";
if (value instanceof String s && s.length() > 3) {   // s is already cast
    System.out.println("A long string: " + s.toUpperCase());
}
```

```quiz
`List<Shape> shapes = List.of(new Circle(1), new Square(3));` calling `s.area()` on each runs...
- Shape's area() for both
* Circle's area() for the circle and Square's for the square (dynamic dispatch)
- A compile error, because Shape.area() is abstract
? The method is chosen at runtime from the actual object's class. That's polymorphism.

Why does Spring code favour interfaces like `TaskRepository` over concrete classes?
- Interfaces run faster
* Callers depend on a contract, so the implementation can be swapped (a real DB, a mock in tests, a proxy Spring generates)
- Java requires it
? Depending on interfaces decouples code. Spring Data even generates the implementation of repository interfaces for you.
```

=== java-records-enums | Records, enums and sealed types | 14 | core
These three modern features make DTOs and domain models much shorter. Your team's newer code probably uses them.

## Records: immutable data carriers (Java 16+)

```java
record TaskDto(Long id, String title, boolean done) {}

var a = new TaskDto(1L, "Ship it", false);
var b = new TaskDto(1L, "Ship it", false);
System.out.println(a);                 // toString for free
System.out.println(a.title());         // accessor is title(), not getTitle()
System.out.println(a.equals(b));       // equals/hashCode for free
var finished = new TaskDto(a.id(), a.title(), true);   // "change" = make a new one
System.out.println(finished);
```

One line gives you a constructor, accessors, `equals`, `hashCode` and `toString`. Records are **perfect for DTOs**, the objects that travel as JSON between Angular and Spring. Jackson reads and writes them out of the box.

### Validation in a compact constructor

```java throws
record Email(String value) {
    Email {
        if (value == null || !value.contains("@"))
            throw new IllegalArgumentException("invalid email: " + value);
        value = value.toLowerCase();
    }
}
System.out.println(new Email("Asha@Example.com"));
System.out.println(new Email("not-an-email"));
```

> [!GOTCHA] Records are **not** suitable as JPA entities. Hibernate needs a no-args constructor and mutable fields. Use classes for `@Entity`, and records for DTOs.

## Enums: a fixed set of values

```java
enum Status {
    TODO("To do"), IN_PROGRESS("In progress"), DONE("Done");

    private final String label;
    Status(String label) { this.label = label; }
    String label() { return label; }
    boolean isOpen() { return this != DONE; }
}

for (Status s : Status.values()) {
    System.out.println(s + " / " + s.label() + " / open=" + s.isOpen() + " / ordinal=" + s.ordinal());
}
System.out.println(Status.valueOf("DONE").label());
```

> [!WORK] Store enums in the database by **name**, not position: `@Enumerated(EnumType.STRING)`. The default `ORDINAL` stores 0, 1, 2…, so inserting a new constant in the middle silently corrupts all existing rows. Reviewers look for this.

## Sealed types + pattern matching switch (Java 21)

A **sealed** interface lists exactly which classes may implement it, so the compiler can check that a `switch` covers every case:

```java
public class Main {
    sealed interface PaymentResult permits Approved, Declined, Pending {}
    record Approved(String txId) implements PaymentResult {}
    record Declined(String reason) implements PaymentResult {}
    record Pending() implements PaymentResult {}

    static String describe(PaymentResult r) {
        return switch (r) {                       // no default needed: the compiler knows all cases
            case Approved a -> "OK, transaction " + a.txId();
            case Declined(String reason) -> "Declined: " + reason;   // record pattern
            case Pending p -> "Still waiting";
        };
    }

    public static void main(String[] args) {
        System.out.println(describe(new Approved("tx-91")));
        System.out.println(describe(new Declined("insufficient funds")));
        System.out.println(describe(new Pending()));
    }
}
```

> [!JAVA] Hold on to this idea. TypeScript's **discriminated unions** (module 09) do the same job, and Angular code uses them all the time.

```java exercise
// A record for money in cents, with:
//  - a compact constructor that rejects negative cents (IllegalArgumentException)
//  - plus(Money other) returning a new Money
//  - format() returning e.g. "$12.05"
record Money(long cents) {
    Money plus(Money other) { return this; }
    String format() { return ""; }
}
```
```test
var a = new Money(1200);
var b = new Money(5);
check(a.plus(b).equals(new Money(1205)), "1200 + 5 = 1205");
check(a.plus(b).format().equals("$12.05"), "format $12.05");
check(new Money(7).format().equals("$0.07"), "format $0.07");
check(a.cents() == 1200, "a is unchanged");
boolean threw = false;
try { new Money(-1); } catch (IllegalArgumentException e) { threw = true; }
check(threw, "negative rejected");
```
```java solution
record Money(long cents) {
    Money {
        if (cents < 0) throw new IllegalArgumentException("negative money");
    }
    Money plus(Money other) { return new Money(cents + other.cents); }
    String format() { return "$%d.%02d".formatted(cents / 100, cents % 100); }
}
```

```quiz
For `record User(String name) {}`, how do you read the name?
- `user.getName()`
* `user.name()`
- `user.name`
? Record accessors have the same name as the component, with no "get" prefix.

Why use `@Enumerated(EnumType.STRING)` on an entity's enum field?
- It's faster
* Storing the name survives reordering or inserting enum constants; ordinals don't
- STRING is required by Hibernate
? ORDINAL stores positions. Add a constant in the middle and every existing row now means something else.

Should a JPA `@Entity` be a record?
- Yes, records are ideal for entities
* No: Hibernate needs a no-args constructor and mutable state. Use records for DTOs
- Only if it has fewer than 5 fields
? Records are immutable and have no no-args constructor, which clashes with how JPA loads and tracks entities.
```

=== java-exceptions | Exceptions done right | 12
## Checked vs unchecked

| | Checked | Unchecked |
|---|---|---|
| Extends | `Exception` | `RuntimeException` |
| Compiler forces you to handle or declare it? | Yes (`throws IOException`) | No |
| Examples | `IOException`, `SQLException` | `IllegalArgumentException`, `NullPointerException`, `EntityNotFoundException` |
| In Spring apps | Rarely thrown by your code | **The norm**: custom business exceptions extend `RuntimeException` |

```java
public class Main {
    static class TaskNotFoundException extends RuntimeException {
        TaskNotFoundException(long id) { super("Task " + id + " not found"); }
    }

    static Map<Long, String> db = Map.of(1L, "Write docs");

    static String findTitle(long id) {
        String t = db.get(id);
        if (t == null) throw new TaskNotFoundException(id);
        return t;
    }

    public static void main(String[] args) {
        System.out.println(findTitle(1));
        try {
            findTitle(99);
        } catch (TaskNotFoundException e) {
            System.out.println("Handled: " + e.getMessage());
        } finally {
            System.out.println("finally always runs");
        }
    }
}
```

> [!WORK] In Spring you rarely write `try/catch` in controllers. You throw a meaningful exception like `TaskNotFoundException` from the service, and **one global handler** (`@RestControllerAdvice`, module 04) turns it into a `404` JSON response. Interviewers like hearing that pattern.

## try-with-resources

Anything `AutoCloseable` (files, streams, JDBC connections) gets closed automatically, even when an exception is thrown:

```java
class Resource implements AutoCloseable {
    final String name;
    Resource(String name) { this.name = name; System.out.println("open " + name); }
    public void close() { System.out.println("close " + name); }
}
try (var a = new Resource("db"); var b = new Resource("file")) {
    System.out.println("working");
    throw new IllegalStateException("boom");
} catch (IllegalStateException e) {
    System.out.println("caught " + e.getMessage());
}
```

Resources close in **reverse order**, and before the `catch` block runs.

## Rules of thumb

- **Don't swallow exceptions**: an empty `catch (Exception e) {}` hides bugs for months.
- **Catch specific types**, not `Exception`, unless you're at a top-level boundary.
- **Wrap with context** when you rethrow: `throw new ReportFailedException("monthly report", e);`. Pass the cause along so the stack trace keeps it.
- **Don't use exceptions for normal control flow.** "User not found" can be an `Optional` (next module).

```quiz
Your service can't find a task by ID. What's idiomatic in Spring Boot?
- Return null and let the controller check
- Throw a checked exception and declare `throws` everywhere
* Throw a custom `RuntimeException` (e.g. TaskNotFoundException) and map it to 404 in a global handler
? Unchecked business exceptions plus a central @RestControllerAdvice keep controllers clean and responses consistent.

In try-with-resources with two resources a then b, which closes first?
- a
* b (reverse order of opening)
- They close in parallel
? Resources close in reverse order, like a stack.
```
