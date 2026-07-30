# Three Bugs Workspace

> Production-ready open-source platform for software studios, agencies, and clients to manage the entire software development lifecycle in one place.

[![CI Pipeline](https://github.com/threebugs/three-bugs-workspace/actions/workflows/ci.yml/badge.svg)](https://github.com/threebugs/three-bugs-workspace/actions)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)

---

## 🚀 Key Features

- **Client Portal**: Dedicated view for agency clients to review deliverables, submit feedback, and track milestones.
- **Workspace & Org Management**: Multi-tenant organization boundaries with granular Role-Based Access Control (RBAC).
- **Project & Task Management**: Kanban boards, sprint planning, task dependencies, and custom workflows.
- **Feedback & File Sharing**: High-resolution feedback collection, Cloudflare R2 / S3 file storage, contextual comment threads.
- **Support & Audit Logs**: Embedded support ticketing, activity timelines, and full enterprise audit logging.
- **Notifications & Webhooks**: Real-time event notifications via WebSockets and external webhooks.

---

## 🛠️ Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | Next.js 15 (App Router), React 19, Tailwind CSS v4, shadcn/ui, TanStack Query, React Hook Form, Zod |
| **Backend** | NestJS, TypeScript, Prisma ORM, PostgreSQL, Redis, BullMQ, Passport JWT |
| **Infrastructure** | Docker, Docker Compose, Nginx, Turborepo, pnpm Workspace |
| **Storage & Auth** | S3 / Cloudflare R2, Google/GitHub OAuth, Email/Password, RBAC |

---

## 📁 Repository Structure

```
apps/
  web/                  # Next.js 15 App Router Frontend
  api/                  # NestJS Modular Monolith API
packages/
  ui/                   # shadcn/ui shared components
  config/               # Shared constants & env validation
  database/             # Prisma schema & seeders
  sdk/                  # Type-safe TypeScript client API
  types/                # Shared domain interfaces & DTOs
  utils/                # Helper utilities
infrastructure/
  docker/               # Docker compose environment
  nginx/                # Reverse proxy configuration
```

---

## 🚦 Getting Started

Read our comprehensive [Development Guide](DEVELOPMENT.md) and [Architecture Guide](ARCHITECTURE.md) to set up your environment.

```bash
# Install dependencies
pnpm install

# Start local infrastructure (Postgres, Redis, Mailpit)
pnpm run dev:infrastructure

# Run development server
pnpm run dev
```

---

## 🗺️ Future Roadmap

- [x] Core Workspace, Organization, and Project Management
- [x] Client Portal & Feedback System
- [ ] AI-assisted task estimation and sprint summarization
- [ ] Native GitHub, GitLab, and Jira bi-directional synchronization
- [ ] Time tracking and automated invoicing engine

---

## 📄 License

Distributed under the Apache License 2.0. See [`LICENSE`](LICENSE) for details.
