# Three Bugs Workspace - System Architecture & Solution Design

## 1. Executive Summary & Vision

**Three Bugs Workspace** is an enterprise-grade, collaborative software development management platform built for software studios, agencies, and their clients. It consolidates workspace management, project delivery, task execution, client portal access, feedback collection, file sharing, documentation, billing, and support into a unified platform.

The system is designed as a **Modular Monolith** using **Domain-Driven Design (DDD)** and **Clean Architecture** principles. It scales effortlessly from a small agency to an enterprise organization supporting thousands of workspaces, while maintaining a clear, low-overhead microservices migration path.

---

## 2. Architecture Principles

1. **Modular Monolith First**: High cohesion within domain boundaries and loose coupling across domains. Avoids premature network distribution overhead.
2. **Domain-Driven Design (DDD)**: Each business domain (`Projects`, `Workspaces`, `Billing`, `Tasks`, etc.) owns its Entities, Value Objects, Domain Events, and Repositories.
3. **Clean Architecture Layering**:
   - **Domain Layer**: Pure business rules and entities with zero framework dependencies.
   - **Application Layer**: Use cases, command/query handlers, and application services.
   - **Infrastructure Layer**: Prisma DB repositories and S3/R2 storage adapters.
   - **Presentation Layer**: Versioned REST Controllers (`/api/v1/`) and WebSocket gateways.
4. **Event-Driven Communications**: Cross-domain side effects are driven by domain events via `EventEmitter2`, inside the API process. There is no external queue.
5. **Feature-First Frontend (FSD Inspired)**: Next.js 15 App Router pages are thin 3-line imports. Logic, components, hooks, and state live exclusively inside modular `features/` directories.
6. **Strict Code & Line Limits**: Enforced by [`engineeringrule.md`](engineeringrule.md) (Components ≤ 200 lines, Services ≤ 250 lines, Hooks ≤ 150 lines, Utils ≤ 150 lines).

---

## 3. Domain Boundaries & Bounded Contexts

```
+-----------------------------------------------------------------------------------+
|                                 CORE BOUNDED CONTEXTS                              |
+-----------------------------------------------------------------------------------+
|  +------------------+   +------------------+   +------------------+               |
|  | Auth & Security  |   | Users & Identity |   | Organizations    |               |
|  +------------------+   +------------------+   +------------------+               |
|  +------------------+   +------------------+   +------------------+               |
|  | Workspaces       |   | Projects         |   | Tasks & Workflow |               |
|  +------------------+   +------------------+   +------------------+               |
+-----------------------------------------------------------------------------------+
|                            COLLABORATION & CLIENT PORTAL                          |
+-----------------------------------------------------------------------------------+
|  +------------------+   +------------------+   +------------------+               |
|  | Client Portal    |   | Feedback & Review|   | Support Tickets  |               |
|  +------------------+   +------------------+   +------------------+               |
|  +------------------+   +------------------+   +------------------+               |
|  | Comments         |   | Ticket pictures  |   | Activity & Audit |               |
|  +------------------+   +------------------+   +------------------+               |
+-----------------------------------------------------------------------------------+
|                              COMMERCE & INTEGRATION                               |
+-----------------------------------------------------------------------------------+
|  +------------------+   +------------------+   +------------------+               |
|  | Billing & Sub    |   | Notifications    |   | Integrations     |               |
|  +------------------+   +------------------+   +------------------+               |
+-----------------------------------------------------------------------------------+
```

### Context Isolation Rules
- **No Cross-Domain Direct DB Joins**: `ProjectsModule` cannot query `users` table directly via raw SQL or Prisma joins. It accesses `userId` and calls `UsersApplicationService` or subscribes to `UserUpdatedEvent`.
- **Domain Event Contracts**: Domain events are defined in `packages/types` or local domain `events/` folder with immutability guarantees.

---

## 4. Package Dependency Graph

```
                              +--------------------+
                              |  apps/web (Next)   |
                              +---------+----------+
                                        |
               +------------------------+------------------------+
               |                        |                        |
               v                        v                        v
     +-------------------+    +-------------------+    +-------------------+
     |    packages/ui    |    |   packages/sdk    |    |  packages/config  |
     +---------+---------+    +---------+---------+    +---------+---------+
               |                        |                        |
               v                        v                        v
     +---------------------------------------------------------------------+
     |                   packages/types & packages/utils                   |
     +----------------------------------+----------------------------------+
                                        ^
                                        |
                                        |
                              +---------+----------+
                              |  apps/api (NestJS) |
                              +---------+----------+
                                        |
               +------------------------+------------------------+
               |                                                 |
               v                                                 v
     +-------------------+                             +-------------------+
     | packages/database |                             |  packages/config  |
     +-------------------+                             +-------------------+
```

---

## 5. When One Server Is Not Enough

Today one server does everything. That is on purpose: it is cheap, and simple to understand.

**Ready for several servers:** jobs, recurring tasks, reminders and the strict limits. They live in the database, and two servers never do the same job at the same time.

**Not ready:** live updates. Rooms, and who is online, are in the memory of one server. With two, people on different servers would not see each other's changes until they reload. The general limit also counts on each server alone, which is fine.

**How many people one server carries.** Measured on December 26, 2026, with `bash scripts/load/run.sh`: a studio with 100 projects and 5,000 tasks, and people who each open the dashboard, the projects or a board about every 10 seconds.

| Size of the API | Pages stay under a second for | With more people |
| :--- | :--- | :--- |
| Free plan of Render (0.1 processors) | 25 people at the same time | With 50, half of the pages take 2 seconds, and some 5 |
| Smallest paid plan (0.5 processors) | 100 people at the same time, the most we tried | Not measured |

Memory was never the limit: at most 90 of 512 MB. These numbers are an estimate. The database ran on the same fast computer, so the real app is slower, and nobody used live updates or uploads. "At the same time" means working right now, not having an account.

**So:** take the smallest paid plan before 25 people work at the same time, and measure again before 100.

**Signs that one server is not enough**, measured over a normal working day:

- The log shows answers that often take longer than a second (`ms`), while the database is fast.
- Render shows more than 80% of memory or processor in use for a long time.

**Then, in this order:**

1. Take a bigger server. This needs no code, and is enough for a long time.
2. Check the number of database connections: each server opens its own.
3. Add the Redis adapter of Socket.IO, and move the list of who is online to Redis.
4. Let the host send each visitor to the same server (sticky sessions), or allow only WebSockets.
5. Start the second server, and test with two people on different ones.

### Who keeps the studios apart

Every query filters by `organizationId`, and clients are limited to their projects. PostgreSQL can also check this itself, with row-level security: then a query that forgets the filter finds nothing.

**Decision of December 26, 2026: not now.** We tried it on a throwaway database with 5,000 tasks.

- **It works:** a query without a filter returned no row of the other studio.
- **It costs:** the time to wait for the database doubles, from 2.6 to 5.4 ms for five queries at once, because each query needs its own small transaction. The processor works 10 to 20% more, and it is what limits our server first.
- **It is a lot of work:** 265 places in 41 files use the database. Logins, reminders and payments must see all studios. Comments, notifications and other tables do not know their studio.
- **We have another guard:** `apps/api/test/separation.e2e-spec.ts` tries every endpoint as a stranger from another studio, also endpoints that are added later.

**We look at it again when** a customer demands it in a contract, somebody else gets direct access to the database, or a mistake gets past that test.

---

## 6. Migration Path to Microservices

When scaling demands independent deployment or separate team ownership, the architecture enables breaking out domains without rewrite:

### Phase 1: Modular Monolith (Current State)
- Single repository, single database (logical schema isolation per module), in-process event bus.

### Phase 2: Database Schema Segregation
- Separate Prisma schemas per module into distinct PostgreSQL databases/schemas (`db_projects`, `db_users`, `db_billing`).

### Phase 3: Service Extraction
- Move `apps/api/src/modules/projects` into `services/projects-service`.
- Replace local `EventEmitter2` calls with a message broker such as NATS or RabbitMQ.
- Use `packages/sdk` to seamlessly redirect HTTP API requests to the new service endpoint.

---

## 7. Monorepo Project Structure

```
apps/
  web/              # Next.js 15 App Router Frontend
  api/              # NestJS Modular Monolith API
packages/
  ui/               # Shared UI components
  config/           # Environment and app config
  database/         # Prisma schema and migrations
  tsconfig/         # Shared TS compiler options
  sdk/              # Type-safe API Client
  types/            # Shared Domain/DTO Types
  utils/            # Shared helper functions
infrastructure/
  docker/           # Docker compose definitions
  nginx/            # Reverse proxy setup
  scripts/          # Dev setup
```
