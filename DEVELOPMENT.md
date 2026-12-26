# Three Bugs Workspace - Developer Guide & Engineering Conventions

## 1. Coding & File Conventions

All source code must strictly comply with [`engineeringrule.md`](engineeringrule.md).

### File Line Length Constraints
- **React Components (`*.tsx`)**: Maximum 200 lines.
- **NestJS / Application Services (`*.service.ts`)**: Maximum 250 lines.
- **Custom Hooks (`use-*.ts`)**: Maximum 150 lines.
- **Utility Modules (`*.util.ts`, `*.ts`)**: Maximum 150 lines.
- **General Rule**: No file may exceed 300 lines under any circumstance. Refactor larger files into focused sub-modules immediately.

### Directory & Barrel Export Rules
- Every feature directory (`apps/web/src/features/<feature>/`) and backend module directory (`apps/api/src/modules/<module>/`) must maintain clean sub-folders for `components`, `hooks`, `services`, `types`, `schemas`, `utils` and export via `index.ts`.
- App Router `page.tsx` files must remain strictly minimal (pure wrapper importing feature container component).

```tsx
// Good: apps/web/src/app/(dashboard)/projects/page.tsx
import { ProjectsPageContent } from '@/features/projects';

export default function Page() {
  return <ProjectsPageContent />;
}
```

---

## 2. Naming Conventions

- **Files & Directories**: `kebab-case` (e.g., `projects-page-content.tsx`, `create-project.dto.ts`).
- **React Components**: `PascalCase` (e.g., `ProjectCard`, `CreateProjectDialog`).
- **Types & Interfaces**: `PascalCase` (e.g., `Project`, `CreateProjectInput`).
- **Variables & Functions**: `camelCase` (e.g., `getProjectById`, `isProjectActive`).
- **Constants**: `UPPER_SNAKE_CASE` (e.g., `DEFAULT_PAGE_SIZE`, `MAX_ATTACHMENT_SIZE`).
- **Database Tables**: `snake_case` plural (e.g., `tb_projects`, `tb_workspaces`, `tb_tasks`).

---

## 3. Development Workflow

### Prerequisites
- Node.js >= 20.0.0
- pnpm >= 9.0.0
- Docker Desktop & Docker Compose

### Step-by-Step Setup Guide

Follow these steps to run the Three Bugs Workspace environment locally:

#### Step 1: Install Dependencies
Install all package dependencies in the workspace:
```bash
pnpm install
```

#### Step 2: Spin Up Docker Services
Launch PostgreSQL and Mailpit via Docker Compose:
```bash
docker compose -f infrastructure/docker/docker-compose.yml up -d
```

#### Step 3: Set the Environment and Run Database Migrations
Copy `.env.example` to `.env.local` and fill in `JWT_SECRET`. The API refuses to start without it.

Prisma does not read `.env.local`, so export `DATABASE_URL` and `DIRECT_URL` in your shell (or put them in `packages/database/.env`), then generate the Prisma client and apply the migrations:
```bash
pnpm --filter @threebugs/database build
pnpm --filter @threebugs/database dev:migrate
```

If your database was created before migrations existed (with `prisma db push`), mark the first migration as done once, then apply the rest:
```bash
pnpm --filter @threebugs/database exec prisma migrate resolve --applied 0_init
pnpm --filter @threebugs/database deploy:migrate
```

#### Step 4: Run the Development Servers
Start Next.js (web frontend) and NestJS (API backend) concurrently:
```bash
pnpm run dev
```

- **Web Frontend**: `http://localhost:3000`
- **API Server / OpenAPI**: `http://localhost:4000/api/docs`
- **Mailpit Web UI**: `http://localhost:8025`

### End-to-End Test
Starts the built API on a real Postgres and proves that two organizations cannot reach each other. It leaves test users behind, so give it a throwaway database that has the migrations applied:
```bash
pnpm --filter @threebugs/api build
E2E_DATABASE_URL=postgresql://... pnpm --filter @threebugs/api test:e2e
```
A complete run also fails when an endpoint has no test in which it answers well.

### Browser Tests
Use the built website and API like a visitor, in a real browser. They need the same kind of database, and ports 3000 and 4000 must be free:
```bash
pnpm --filter @threebugs/web exec playwright install --only-shell chromium
pnpm run build
E2E_DATABASE_URL=postgresql://... pnpm --filter @threebugs/web test:browser
```
Failed steps are in `apps/web/test-results`. In CI, download them from the page of the run.

### Migrations
CI runs both checks for pull requests. The second one takes some minutes when there is a new migration, and needs an empty database:
```bash
E2E_DATABASE_URL=postgresql://... bash scripts/migrations/check-history.sh
E2E_DATABASE_URL=postgresql://... bash scripts/migrations/check-old-server.sh
```

---

## 4. Git & Commit Conventions

Commit messages must follow the [Conventional Commits](https://www.conventionalcommits.org/) specification enforced via `commitlint` and `husky`:

```bash
feat(projects): add project archiving capability
fix(auth): resolve JWT expiration refresh bug
docs(architecture): update domain boundary diagram
```

---

## 5. Deployment Workflow & CI/CD

- **GitHub Actions Integration**: Automated on PRs to `main` branch.
  - Linting (`pnpm run lint`)
  - Typechecking (`pnpm run typecheck`)
  - Unit Testing (`pnpm run test`)
  - End-to-End Testing on a real Postgres, and in a real browser
  - Known holes in packages (`pnpm run audit:prod`), also every Monday
  - Migrations: in order, and the old server works with them
- **Production Deployment**:
  - There are no Docker images for the API and Web apps yet. Build them with `pnpm run build`, apply the migrations with `pnpm --filter @threebugs/database deploy:migrate`, then run the `start` script of each app.
  - [`nginx.conf`](infrastructure/nginx/nginx.conf) is an example reverse proxy that sends traffic to the two apps. It has no HTTPS, so add that yourself. The API limits the number of requests itself.
