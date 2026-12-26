<div align="center">

<img src="apps/web/public/android-chrome-192x192.png" alt="Three Bugs logo" width="88" height="88">

# Three Bugs Workspace

**One place where software studios run their projects and clients follow along.**

[![CI Pipeline](https://github.com/Three-Bugs-Studio/threebugsworkspace/actions/workflows/ci.yml/badge.svg)](https://github.com/Three-Bugs-Studio/threebugsworkspace/actions/workflows/ci.yml)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)

[What it does](#what-it-does) · [Quick start](#quick-start) · [Settings](#settings) · [Development](#development) · [Contributing](#contributing)

</div>

---

## Why

Studios often plan in one tool, talk to clients in another, and write status reports by hand. Three Bugs Workspace puts the work, the questions and the approvals in one place.

- **For studios:** less reporting. Clients see the progress themselves, and internal tasks stay hidden from them.
- **For clients:** one login to see what is done, what comes next, and what needs an answer.

It is open source, and you can host it yourself.

## What it does

| Area | What you get |
| :--- | :--- |
| **Dashboard** | What is waiting for you, the progress of each project, and first steps for a new studio |
| **Tasks** | Live Kanban board, timeline with dependencies, labels, comments with mentions, history, and recurring tasks |
| **Client approvals** | Ask a client to approve a task. They approve it or say what to change |
| **Client access** | Invite clients by email and choose which projects each one sees |
| **Tickets** | Clients report a problem with a screenshot and draw on it |
| **Ideas** | Clients and the team suggest ideas and vote on them |
| **Team chat** | Messages for the studio only |
| **Notifications** | In the app and by email. Each person chooses what they get |
| **Reports** | Analytics, and an audit log that can be exported |
| **Integrations** | GitHub, Slack, and deployments from Vercel and Netlify |
| **Login** | Email and password, Google, GitHub, and company login (SAML) |
| **Billing** | Optional: paid plans for studios with Paddle. The free plan has 3 open projects |

### Who can do what

| Role | Access |
| :--- | :--- |
| **Owner** | Everything, including the audit log and company login |
| **Admin** | Projects, people, billing and integrations |
| **Member** | Projects, tasks, tickets, chat and analytics |
| **Client** | Only the projects they were invited to, without internal tasks |

## Quick start

You need [Node.js](https://nodejs.org) 20.12 or newer, [pnpm](https://pnpm.io) 9 or newer, and [Docker](https://www.docker.com). On Windows, run these commands in Git Bash.

**1. Get the code**

```bash
git clone https://github.com/Three-Bugs-Studio/threebugsworkspace.git
cd threebugsworkspace
pnpm install
```

**2. Start the database and the test mailbox**

```bash
docker compose -f infrastructure/docker/docker-compose.yml up -d
```

**3. Create your settings**

```bash
cp .env.example .env.local
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Open `.env.local` and paste the printed text after `JWT_SECRET=`. The API does not start without it.

**4. Prepare the database**

Prisma, the database tool, does not read `.env.local`, so it needs its own copy of the two database addresses.

```bash
grep '=postgresql:' .env.example > packages/database/.env
pnpm --filter @threebugs/database build
pnpm --filter @threebugs/database deploy:migrate
```

**5. Start the app**

```bash
pnpm dev
```

| Address | What it is |
| :--- | :--- |
| <http://localhost:3000> | The website. Create an account here, and you become the owner of a new studio |
| <http://localhost:4000/api/docs> | API documentation |
| <http://localhost:8025> | Mailpit, which catches every email the app sends on your computer |

## Settings

Only the database address and `JWT_SECRET` are required. The other parts are optional and need these settings in `.env.local`:

| To use | Set |
| :--- | :--- |
| Login with Google | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` |
| Login with GitHub | `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_CALLBACK_URL` |
| Real emails | `SMTP_URL`, `MAIL_FROM` |
| Pictures in tickets | `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME` (Cloudflare R2) |
| Error reports | `SENTRY_DSN`, and `NEXT_PUBLIC_SENTRY_DSN` when you build the website |
| Billing | `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET`, `PADDLE_PRICE_STARTER`, `PADDLE_PRICE_PRO`, `PADDLE_PRICE_UNLIMITED` (all five or none), and `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN` when you build the website |

GitHub repositories, Slack, deployments and company login are connected inside the app. The full list of settings is in [`packages/config/src/index.ts`](packages/config/src/index.ts).

Before you put it online, also set `FRONTEND_URL`, `ALLOWED_ORIGINS` and `API_URL` to your real addresses, and `NEXT_PUBLIC_API_URL` when you build the website. Never commit `.env.local`.

## Development

### Built with

| Part | Technology |
| :--- | :--- |
| **Website** | Next.js 15, React 19, Tailwind CSS 4, TanStack Query |
| **API** | NestJS 10, Prisma, PostgreSQL, Socket.IO |
| **Tooling** | TypeScript, pnpm workspaces, Turborepo, Docker, GitHub Actions |

### Folders

```text
apps/
  web/              Website (Next.js)
  api/              API (NestJS)
packages/
  ui/               Shared buttons, dialogs and fields
  sdk/              Typed client the website uses to call the API
  types/            Types shared by the website and the API
  database/         Prisma schema and migrations
  config/           Settings and their checks
  utils/            Small helpers
  tsconfig/         Shared TypeScript settings
infrastructure/     Docker Compose, Nginx and the setup script
```

### Commands

| Command | What it does |
| :--- | :--- |
| `pnpm dev` | Start the website and the API |
| `pnpm build` | Build everything |
| `pnpm lint` | Check the code style |
| `pnpm typecheck` | Check the types |
| `pnpm test` | Run the unit tests |
| `pnpm run audit:prod` | Look for known holes in the packages |
| `bash scripts/load/run.sh` | Measure how many people one server carries (needs Docker) |

The end-to-end and browser tests need a throwaway database. [DEVELOPMENT.md](DEVELOPMENT.md#end-to-end-test) shows how to run them.

### Guides

- [DEVELOPMENT.md](DEVELOPMENT.md): setup details, naming and commit rules
- [DEPLOYMENT.md](DEPLOYMENT.md): put it online for free, step by step
- [RECOVERY.md](RECOVERY.md): what to do when something is gone
- [SERVICE-LEVELS.md](SERVICE-LEVELS.md): how reliable the app should be, and how to measure it
- [SECURITY.md](SECURITY.md): report a problem, and known holes in packages
- [ARCHITECTURE.md](ARCHITECTURE.md): the design ideas behind the system
- [engineeringrule.md](engineeringrule.md): the code rules

## Roadmap

- [x] Projects, tasks, timeline and team chat
- [x] Client access, tickets, ideas and approvals
- [x] GitHub, Slack and deployment integrations
- [ ] Sync with GitLab and Jira
- [ ] Time tracking and invoices
- [ ] AI help with estimates and summaries

Missing something? [Open an issue](https://github.com/Three-Bugs-Studio/threebugsworkspace/issues).

## Contributing

Contributions are welcome.

1. Read [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md).
2. Create a branch and make your change.
3. Run `pnpm lint`, `pnpm typecheck` and `pnpm test`.
4. Open a pull request to `main`. Commit messages follow [Conventional Commits](https://www.conventionalcommits.org), such as `fix(auth): keep the session after a refresh`.

## License

[Apache License 2.0](LICENSE)
