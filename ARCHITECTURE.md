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
   - **Infrastructure Layer**: Prisma DB repositories, Redis cache drivers, S3/R2 storage adapters, BullMQ queue providers.
   - **Presentation Layer**: Versioned REST Controllers (`/api/v1/`) and WebSocket gateways.
4. **Event-Driven Communications**: Cross-domain side effects are driven by asynchronous domain events via `EventEmitter2` (in-process synchronous events) and `BullMQ` (asynchronous distributed queues).
5. **Feature-First Frontend (FSD Inspired)**: Next.js 15 App Router pages are thin 3-line imports. Logic, components, hooks, and state live exclusively inside modular `features/` directories.
6. **Strict Code & Line Limits**: Enforced by [`engineeringrule.md`](file:///d:/3bspace/engineeringrule.md) (Components ≤ 200 lines, Services ≤ 250 lines, Hooks ≤ 150 lines, Utils ≤ 150 lines).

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
|  | Comments         |   | Attachments (S3) |   | Activity & Audit |               |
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

## 5. Migration Path to Microservices

When scaling demands independent deployment or separate team ownership, the architecture enables breaking out domains without rewrite:

### Phase 1: Modular Monolith (Current State)
- Single repository, single database (logical schema isolation per module), in-process event bus + BullMQ.

### Phase 2: Database Schema Segregation
- Separate Prisma schemas per module into distinct PostgreSQL databases/schemas (`db_projects`, `db_users`, `db_billing`).

### Phase 3: Service Extraction
- Move `apps/api/src/modules/projects` into `services/projects-service`.
- Replace local `EventEmitter2` calls with Redis / NATS / RabbitMQ messaging.
- Use `packages/sdk` to seamlessly redirect HTTP API requests to the new service endpoint.

---

## 6. Monorepo Project Structure

```
apps/
  web/              # Next.js 15 App Router Frontend
  api/              # NestJS Modular Monolith API
packages/
  ui/               # Shared shadcn/ui components
  config/           # Environment and app config
  database/         # Prisma schema and migrations
  eslint-config/    # Shared ESLint rules
  tsconfig/         # Shared TS compiler options
  sdk/              # Type-safe API Client
  types/            # Shared Domain/DTO Types
  utils/            # Shared helper functions
infrastructure/
  docker/           # Docker compose definitions
  nginx/            # Reverse proxy setup
  scripts/          # Dev setup and database seeder
```
