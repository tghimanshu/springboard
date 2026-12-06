=== start-here | How this course works | 6
Welcome to **Springboard**. It's built for one kind of learner: someone who **knows some Java**, has **never written JavaScript or TypeScript**, and works on (or wants to work on) a **Spring Boot + Angular** app.

By the end you will be able to read your team's codebase, add a feature to both the backend and the frontend, and explain what you did in an interview.

## The map

The course has two rails that meet at the top:

| Rail | Modules | What you learn |
|---|---|---|
| **Backend** (green) | 01–07 | Modern Java, then Spring Boot: dependency injection, REST APIs, databases with JPA, testing, security |
| **Frontend** (red) | 08–15 | JavaScript from zero, TypeScript, async code, RxJS, then Angular: components, services, HTTP, routing, forms, tests |
| **Full stack** (gold) | 16–17 | A capstone app built end to end, and a job and interview playbook |

**Suggested order:** if you use Java every day, start the frontend rail right after this module, because that's the bigger gap. Otherwise go straight through. Alternating one backend and one frontend lesson a day also works well.

## The blocks you'll see

### TypeScript runs right here

Every TypeScript block is a live editor. Change it and press **Run ▶** (or ⌘/Ctrl+Enter). Try it: change the name and run it again.

```ts
const name: string = 'Springboard';
const lessons: number = 89;
console.log(`Welcome to ${name}: ${lessons} lessons to go.`);
```

The first run takes a few seconds while your browser loads the real TypeScript compiler. After that it's instant. The settings are the same **strict** settings a new Angular project uses, so if it compiles here, it compiles at work.

Some blocks are *meant* to fail. This one has a deliberate type error, so run it and read what the compiler says:

```ts typeerror
let age: number = 30;
age = 'thirty';
console.log(age);
```

### Java: predict, then reveal

Browsers can't run a JVM without a large download, so Java works differently. Every Java example was **run on a real JDK** when the course was built, and its real output was recorded. Read the code, **predict the output in your head**, then press **Reveal output**.

```java
var langs = List.of("Java", "TypeScript", "SQL");
for (String lang : langs) {
    System.out.println(lang + " has " + lang.length() + " letters");
}
```

**Copy as Main.java** gives you a complete file with imports and a `main` method. Run it with `java Main.java` (Java 11+ runs a single source file directly) or paste it into IntelliJ.

> [!NOTE] Spring Boot and Angular code can't run as small snippets, because they need a whole project. Those blocks are labelled with their file type and have a Copy button. You'll run them for real in the capstone.

### Exercises

- **TypeScript exercises** have a **Check** button that runs hidden checks against your code.
- **Java exercises** come with a *Copy as Main.java* button. The file includes the checks and prints `PASS` when you get it right. Then press **I solved it**.
- Solutions are hidden behind **Show solution**. Try first. Struggling for ten minutes teaches more than reading the answer.

### Callouts

> [!JAVA] Comparisons with what you already know. TypeScript and Angular borrowed a lot from Java, and these boxes point out where the similarity helps and where it misleads you.

> [!WORK] How the topic shows up in a real codebase, in code review, and in interviews.

> [!GOTCHA] The mistake almost everyone makes once.

Lessons marked **★ Must-know** in the sidebar are the ones you'll use every week at work and get asked about in interviews.

```quiz
You edit a TypeScript block and it says "TypeScript refused to compile". What happened?
- The browser crashed
* The type checker found an error, so the code never ran (just like `ng build` would fail)
- You need to install Node first
? The compiler checks types before anything runs. In an Angular project the same error would stop the build.

How was the output under a Java example produced?
- It's simulated in JavaScript
* The block was run on a real JDK when the course was built, and the output was saved
- It's typed in by hand
? A checker script compiles and runs every Java block, so the output you reveal is exactly what Java prints.
```

=== big-picture | The big picture: one click, start to finish | 12 | core
Before learning any syntax, you need a mental model of **where code runs**. Most beginner confusion in full-stack work comes from mixing up the browser and the server.

## Two programs, two computers

A Spring Boot + Angular app is really **two separate programs**:

| | Angular app (frontend) | Spring Boot app (backend) |
|---|---|---|
| Language | TypeScript (compiled to JavaScript) | Java |
| Runs on | The **user's browser** | Your **server** (a JVM in a container or VM) |
| Job | Draw the screen, react to clicks, validate forms | Business rules, security, talking to the database |
| Talks to | The backend, over HTTP, using JSON | The database (SQL), other services |
| Built with | Angular CLI (`ng build`) → static `.js`, `.html`, `.css` files | Maven or Gradle → a runnable `.jar` |

They share **nothing** except the HTTP requests between them. The Angular app can't call a Java method. It can only send an HTTP request and get JSON back.

## The journey of one click

Say the user clicks **"Add task"** in a task-tracker app:

<div class="diagram"><svg viewBox="0 0 760 250" font-family="Inter, sans-serif" font-size="13" fill="currentColor">
<defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker></defs>
<rect x="10" y="40" width="210" height="170" rx="14" fill="none" stroke="#E4194B" stroke-width="2"/>
<text x="24" y="64" font-weight="700" fill="#E4194B">Browser · Angular</text>
<text x="24" y="92">1 Component handles click</text>
<text x="24" y="116">2 Service calls HttpClient</text>
<text x="24" y="182">8 Signal updates → screen</text>
<text x="24" y="200" opacity=".7">   re-renders the list</text>
<rect x="290" y="40" width="250" height="170" rx="14" fill="none" stroke="#6DB33F" stroke-width="2"/>
<text x="304" y="64" font-weight="700" fill="#6DB33F">Server · Spring Boot</text>
<text x="304" y="92">3 @RestController receives JSON</text>
<text x="304" y="116">4 @Service applies the rules</text>
<text x="304" y="140">5 Repository saves the entity</text>
<text x="304" y="182">7 Returns 201 + JSON body</text>
<rect x="610" y="70" width="140" height="110" rx="14" fill="none" stroke="currentColor" stroke-opacity=".5" stroke-width="2"/>
<text x="624" y="94" font-weight="700">Database</text>
<text x="624" y="122">6 INSERT INTO</text>
<text x="624" y="140">   task …</text>
<line x1="222" y1="112" x2="286" y2="88" stroke="currentColor" stroke-width="1.6" marker-end="url(#ar)"/>
<text x="226" y="84" font-size="11" opacity=".8">POST /api/tasks</text>
<line x1="286" y1="178" x2="222" y2="178" stroke="currentColor" stroke-width="1.6" marker-end="url(#ar)"/>
<text x="228" y="196" font-size="11" opacity=".8">201 Created</text>
<line x1="542" y1="136" x2="606" y2="126" stroke="currentColor" stroke-width="1.6" marker-end="url(#ar)"/>
<text x="552" y="122" font-size="11" opacity=".8">SQL</text>
</svg></div>

1. An **Angular component** (a TypeScript class plus an HTML template) handles the click.
2. It calls a **service**, which uses Angular's `HttpClient` to send `POST /api/tasks` with a JSON body like `{"title":"Buy milk"}`.
3. Spring Boot routes the request to a **`@RestController`** method. Jackson turns the JSON into a Java object.
4. The controller calls a **`@Service`**, where the business rules live (for example, "titles can't be blank").
5. The service calls a **Spring Data repository** to save a JPA **entity**.
6. Hibernate turns that into SQL: `INSERT INTO task ...`.
7. The controller returns the saved task, and Jackson turns it back into JSON with status **201 Created**.
8. Back in the browser, the service hands the result to the component, which updates its state. Angular re-renders the list.

Every module in this course zooms into one of those steps.

## Where the course covers each step

| Step | Module |
|---|---|
| Components, templates, signals | 12 Angular Fundamentals |
| Services, HttpClient, routing | 13 Services, HTTP & Routing |
| JSON, HTTP methods, status codes | 04 REST APIs |
| Controllers, DTOs, validation | 04 REST APIs |
| Services and dependency injection | 03 Spring Boot Foundations |
| Entities, repositories, transactions | 05 Data with JPA |
| Async: waiting for the server | 10 Async JavaScript, 11 RxJS |

> [!WORK] "Walk me through what happens when a user clicks a button in your app" is a common interview opener. A crisp answer touches every layer above: component → service → HTTP → controller → service → repository → DB, and back. It also shows you know the frontend and backend are separate deployables.

```quiz
Can an Angular component call a method on a Spring `@Service` directly?
- Yes, if both are in the same Git repo
- Yes, using dependency injection
* No: they run on different computers and only talk via HTTP requests
? Angular runs in the user's browser and Spring Boot runs on a server. The only bridge is HTTP, usually carrying JSON.

Where should the rule "a task title can't be blank" be enforced so it can't be bypassed?
- Only in the Angular form
* On the server (Spring), optionally also in the Angular form for nicer UX
- Only in the database
? Anyone can send HTTP requests without your UI (curl, Postman). Frontend validation is for user experience; backend validation is for correctness and security.

What turns the JSON request body into a Java object in Spring Boot?
- Hibernate
* Jackson (the JSON library Spring Boot configures for you)
- The Angular HttpClient
? Jackson serialises and deserialises JSON. Hibernate maps objects to database tables, which is a different job.
```

=== setup | Set up your machine | 15
You need two toolchains, one per rail. Install them once; everything in the capstone runs on them.

## Backend: Java + Maven + an IDE

| Tool | Version | Why |
|---|---|---|
| **JDK** | 21 (LTS) or newer | Spring Boot 3 needs 17+. 21 adds records patterns, virtual threads. |
| **Maven** | Comes inside every Spring project as `./mvnw` | Builds and runs the project. No separate install needed. |
| **IntelliJ IDEA** | Community (free) is enough | Best-in-class Java/Spring support |

```bash
# macOS (Homebrew)
brew install openjdk@21
# Windows: winget install Microsoft.OpenJDK.21
# Linux / anywhere: https://sdkman.io  then  sdk install java 21-tem

java -version      # should print 21 or newer
```

## Frontend: Node + Angular CLI + VS Code

Angular's tools are written in JavaScript, so they run on **Node.js**, which is a JavaScript runtime for your terminal (like the JVM is for Java).

| Tool | Why |
|---|---|
| **Node.js LTS** | Runs the Angular CLI and the dev server. Comes with **npm**, the package manager (like Maven Central + `mvn`) |
| **Angular CLI** | `ng new`, `ng serve`, `ng generate`, `ng build`, `ng test` |
| **VS Code** + the "Angular Language Service" extension | Autocomplete and errors inside HTML templates |

```bash
# install Node LTS from https://nodejs.org (or: brew install node)
node -v
npm -v

npm install -g @angular/cli
ng version
```

> [!JAVA] A rough translation table for the tooling:
>
> | Java world | JavaScript world |
> |---|---|
> | JVM | Node.js (in the terminal) or the browser |
> | Maven / Gradle | npm (also pnpm, yarn) |
> | `pom.xml` | `package.json` |
> | Maven Central | the npm registry |
> | `~/.m2/repository` | `node_modules/` (per project!) |
> | `mvn spring-boot:run` | `ng serve` |
> | `.jar` | a folder of `.js`/`.html`/`.css` files in `dist/` |

## Two dev servers during development

When you work on the full app you'll have **two terminals open**:

```bash
# terminal 1: backend on http://localhost:8080
cd taskflow-api
./mvnw spring-boot:run

# terminal 2: frontend on http://localhost:4200 (reloads on save)
cd taskflow-ui
ng serve
```

You browse to **localhost:4200**. The Angular dev server sends your API calls on to 8080. Module 16 sets this up.

> [!GOTCHA] `node_modules/` can be hundreds of megabytes. It's never committed to Git (it's in `.gitignore`). After cloning a repo, run `npm install` (or `npm ci` in CI) to recreate it from `package-lock.json`. That's the frontend version of Maven downloading dependencies.

```quiz
What is the npm equivalent of `pom.xml`?
- `node_modules/`
* `package.json`
- `angular.json`
? package.json lists dependencies and scripts. angular.json configures the Angular build itself.

You clone the frontend repo and `ng serve` fails with "Cannot find module". What did you forget?
- Install Java
* `npm install`, to download the dependencies into node_modules
- Run `ng build` first
? node_modules isn't in Git. `npm install` recreates it from package.json and package-lock.json.
```

=== reading-errors | Reading errors without panic | 10
Half of programming is reading error messages. Both of your stacks have distinctive errors, and once you can read them you stop guessing.

## Java: read the stack trace bottom-up for context, top-down for the cause

```java throws
var tasks = new ArrayList<String>();
tasks.add("write tests");
System.out.println(tasks.get(3));
```

Reveal the output. The first line names the **exception type** and **message** (`Index 3 out of bounds for length 1`). The `at ...` lines show **where**, with the most recent call first. In a Spring app the trace is often 100+ lines long. Search it for the first line that mentions **your package** (for example `com.acme.taskflow`). That's usually where the bug is.

Spring wraps errors in other errors. Scroll to the **last `Caused by:`** line. That's the root cause:

```text
org.springframework.beans.factory.UnsatisfiedDependencyException: Error creating bean with name 'taskController'...
  ...
Caused by: org.springframework.beans.factory.NoSuchBeanDefinitionException:
  No qualifying bean of type 'com.acme.taskflow.TaskService' available
```

Translation: `TaskController` needs a `TaskService`, but Spring can't find one. Usually there's a missing `@Service` annotation, or the class is in a package Spring doesn't scan. Module 03 explains why.

## TypeScript: compile-time errors come with a line and a code

```ts typeerror
interface Task {
  title: string;
  done: boolean;
}
const t: Task = { title: 'Ship it', done: 'no' };
```

`error TS2322: Type 'string' is not assignable to type 'boolean'` tells you the line, the column and what's wrong. Search the TS code (`TS2322`) on the web for an explanation.

## Browser: runtime errors live in DevTools

When an Angular app misbehaves, open **DevTools** (F12, or ⌘⌥I on a Mac):

| Tab | Use it for |
|---|---|
| **Console** | Red runtime errors, and your `console.log` output |
| **Network** | Every HTTP call: URL, status code, request and response body. **This is where most full-stack bugs are found.** |
| **Elements** | The live HTML and CSS |
| **Sources** | Breakpoints in your TypeScript (source maps map the JS back to your `.ts` files) |

```ts throws
const response: any = undefined;
console.log('about to read the title...');
console.log(response.title);
```

`Cannot read properties of undefined (reading 'title')` is the JavaScript version of Java's `NullPointerException`. You'll meet it often. Module 09 shows how TypeScript's strict null checks prevent most of them.

> [!WORK] When something breaks in a full-stack app, **check the Network tab first**. Is the request sent? What status came back? 4xx means the request was wrong (a frontend problem, or validation). 5xx means the server crashed (check the Spring logs). That one habit halves debugging time.

```quiz
A Spring Boot app fails to start with a 150-line error. Where's the root cause usually?
- The first line
* The last `Caused by:` section
- Exactly in the middle
? Spring wraps exceptions as they propagate. The final `Caused by:` is the original problem.

The Angular page shows no data. The Network tab shows `GET /api/tasks` returned **500**. Where do you look next?
- The Angular component's HTML
* The Spring Boot logs, because the server threw an exception
- The browser's Elements tab
? 5xx status codes mean the server failed. The stack trace is in the backend logs.
```
