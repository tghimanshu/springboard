=== security-basics | Spring Security: the filter chain | 16 | core
Add `spring-boot-starter-security` and **every endpoint is locked** immediately: you get a generated password in the logs and a login form. Then you configure what you actually want.

## Mental model: a chain of filters in front of your controllers

```text
HTTP request
  → CorsFilter
  → (CSRF protection)
  → authentication filter  (reads a session cookie / Bearer token / Basic header → who are you?)
  → authorization          (are you allowed to call THIS endpoint?)
  → DispatcherServlet → your @RestController
```

If authentication fails, the chain stops with **401**. If authorization fails, it stops with **403**. Your controller never runs.

## A typical config for a REST API behind Angular

```java static
@Configuration
@EnableMethodSecurity                       // enables @PreAuthorize on methods
public class SecurityConfig {

    @Bean
    SecurityFilterChain api(HttpSecurity http) throws Exception {
        http
            .cors(Customizer.withDefaults())                       // use the CORS config from module 04
            .csrf(csrf -> csrf.disable())                          // OK for stateless token APIs (see note)
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/api/auth/**", "/actuator/health").permitAll()
                .requestMatchers(HttpMethod.DELETE, "/api/**").hasRole("ADMIN")
                .requestMatchers("/api/**").authenticated()
                .anyRequest().denyAll())
            .oauth2ResourceServer(o -> o.jwt(Customizer.withDefaults()));   // validate Bearer JWTs
        return http.build();
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return PasswordEncoderFactories.createDelegatingPasswordEncoder();   // bcrypt by default
    }
}
```

Rules are checked **top to bottom, first match wins**, so put specific rules before general ones.

## Who is the current user?

```java static
@GetMapping("/api/me")
public UserDto me(@AuthenticationPrincipal Jwt jwt) {
    return new UserDto(jwt.getSubject(), jwt.getClaimAsString("email"));
}

@Service
public class TaskService {
    @PreAuthorize("hasRole('ADMIN') or #owner == authentication.name")
    public List<TaskDto> tasksOf(String owner) { ... }
}
```

## Passwords: hash, never encrypt

```java static
String hash = passwordEncoder.encode("s3cret!");      // {bcrypt}$2a$10$Xb... (salted, slow on purpose)
boolean ok = passwordEncoder.matches("s3cret!", hash);
```

Never store plain text or reversible encryption. BCrypt, scrypt and Argon2 are deliberately slow and salted, so a stolen table can't be cracked quickly.

> [!NOTE] **CSRF** attacks abuse cookies the browser sends automatically. If your API authenticates with a `Authorization: Bearer` header (which browsers don't attach on their own), CSRF protection can be disabled. If you use **session cookies**, keep it on. Angular's HttpClient has built-in support for the XSRF-TOKEN cookie pattern.

```quiz
A request without a token hits a `.authenticated()` endpoint. What does the client get?
* 401, from the security filter chain; the controller never runs
- 403
- 500
? Missing or invalid credentials mean unauthenticated, which is 401. The filter chain rejects it before the DispatcherServlet.

Why hash passwords with bcrypt instead of encrypting them?
- Encryption is slower
* Hashes are one-way, salted and deliberately slow, so leaked hashes are hard to reverse; encrypted passwords can be decrypted if the key leaks
- Spring can't encrypt
? You never need the original password back, only to check a match.
```

=== jwt-auth | Token auth with JWT (and how Angular uses it) | 14 | core
Single-page apps usually authenticate with **tokens**:

```text
1. Angular  → POST /api/auth/login {username, password}
2. Spring   → checks the password hash → returns {"accessToken": "eyJhbGciOi..."}
3. Angular  stores the token (in memory, or sessionStorage)
4. Angular  → GET /api/tasks   with header  Authorization: Bearer eyJhbGciOi...   (added by an interceptor, module 13)
5. Spring   → validates the signature and expiry → knows the user, no session lookup needed
```

## What's inside a JWT

A JWT is three base64url parts: `header.payload.signature`. Run this to decode the first two. They're **readable by anyone**:

```ts
const token =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' +
  'eyJzdWIiOiJhc2hhIiwicm9sZXMiOlsiVVNFUiJdLCJleHAiOjE5MDAwMDAwMDB9.' +
  'signature-goes-here';

function decodePart(part: string): unknown {
  const base64 = part.replace(/-/g, '+').replace(/_/g, '/');   // base64url → base64
  return JSON.parse(atob(base64));                              // atob decodes base64
}

const [header, payload] = token.split('.');
console.log(decodePart(header));
console.log(decodePart(payload));
```

Only the signature is secret. Anyone holding the token can read the header and the payload.

| Claim | Meaning |
|---|---|
| `sub` | Subject: the user id |
| `exp` | Expiry (seconds since 1970) |
| `iat` | Issued at |
| `roles` / `scope` | Permissions (custom claim) |

The **signature** is what makes it trustworthy. The server signs header + payload with a secret (HMAC) or a private key (RSA/EC). Change one character of the payload and the signature no longer matches.

## Rules

- **Never put secrets in a JWT.** It's encoded, not encrypted.
- **Keep access tokens short-lived** (5–15 min) and use a refresh token to get new ones.
- **Always validate** the signature, `exp`, and the issuer and audience. Spring's resource-server support does this for you.
- In real companies, tokens usually come from an **identity provider** (Keycloak, Okta, Auth0, Azure AD) via OAuth2/OIDC. Spring validates them, and Angular uses a library like `angular-oauth2-oidc` to log in.

> [!WORK] *"Session vs JWT?"* Sessions are stateful: the server stores the session and the browser holds a cookie. They're easy to revoke but need shared storage when you scale out. JWTs are stateless: every request carries a signed token, which scales easily, but they're hard to revoke before expiry. That's why access tokens are short-lived.

```quiz
Can the browser (or an attacker who steals the token) read a JWT's payload?
* Yes, it's only base64url-encoded; the signature prevents tampering, not reading
- No, it's encrypted
? JWS tokens are signed, not encrypted. Never put secrets in them.

How does the Spring API know a JWT wasn't forged?
- It looks the token up in the database
* It verifies the signature with the secret or public key, and checks expiry, issuer and audience
- Angular vouches for it
? Signature verification proves the token was issued by a trusted party and not modified.
```

=== production-ready | Logging, Actuator and running in production | 14
## Logging

Spring Boot uses **SLF4J** (the API) with **Logback** (the implementation):

```java static
@Service
public class TaskService {
    private static final Logger log = LoggerFactory.getLogger(TaskService.class);
    // or Lombok: @Slf4j on the class gives you `log`

    public TaskDto create(CreateTaskRequest req, String owner) {
        log.info("Creating task for owner={}", owner);          // {} placeholders: no string concat cost
        log.debug("Request body: {}", req);                     // only printed if DEBUG is enabled
        ...
        log.warn("User {} is at {}% of their task limit", owner, pct);
    }
}
```

| Level | Use for |
|---|---|
| `ERROR` | Something failed and needs attention (include the exception: `log.error("msg", ex)`) |
| `WARN` | Unexpected but handled |
| `INFO` | Key business events: started, created order #42 |
| `DEBUG` / `TRACE` | Developer detail; off in production |

> [!GOTCHA] Never log passwords, tokens, or full personal data. Logs get shipped to shared tools and kept for months.

## Actuator: health and metrics

```yaml static
management:
  endpoints:
    web:
      exposure:
        include: health,info,metrics,prometheus
  endpoint:
    health:
      probes:
        enabled: true          # /actuator/health/liveness and /readiness for Kubernetes
```

`GET /actuator/health` → `{"status":"UP"}`. It checks the DB and disk automatically. Load balancers and Kubernetes poll it to decide whether to send traffic.

## Build and run

```bash
./mvnw clean package
java -jar target/taskflow-api-0.0.1-SNAPSHOT.jar --spring.profiles.active=prod

# Or build an OCI image with no Dockerfile at all (needs Docker running)
./mvnw spring-boot:build-image
```

A minimal Dockerfile, if your team writes its own:

```dockerfile static
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY target/*.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
```

## The production checklist

| Item | Why |
|---|---|
| Config from env vars, secrets from a vault | Same artifact everywhere, no leaked secrets |
| `ddl-auto: validate` + Flyway | Controlled schema changes |
| `open-in-view: false` | No hidden queries during JSON rendering |
| Health probes exposed, other actuator endpoints protected | Ops visibility without leaking info |
| Structured (JSON) logs + a request/trace ID | Searchable logs across services |
| Graceful shutdown (`server.shutdown: graceful`) | In-flight requests finish during deploys |
| Connection pool sized (HikariCP) | Avoid "connection is not available" under load |

> [!TIP] **Virtual threads** (Java 21): `spring.threads.virtual.enabled: true` lets Tomcat use cheap virtual threads, so blocking I/O-heavy apps handle far more concurrent requests without switching to reactive programming.

```quiz
Where should a Kubernetes liveness probe point?
- /api/tasks
* /actuator/health/liveness
- /swagger-ui.html
? Actuator's health groups are made for exactly this: cheap, dependency-aware status checks.

Why `log.info("Created {}", id)` instead of `log.info("Created " + id)`?
* The placeholder version skips building the string when that level is disabled, and keeps message templates consistent for log tooling
- The + version doesn't compile
? SLF4J formats lazily. It also helps log aggregation group messages by template.
```
