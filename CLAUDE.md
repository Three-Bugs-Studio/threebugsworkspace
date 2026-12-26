# Three Bugs Workspace

A workspace for software studios and their clients: projects, tasks, approvals, tickets, chat and billing.

## Commands
- Install: `pnpm install`
- Run: `pnpm run dev` (website on :3000, API on :4000)
- Build: `pnpm run build`
- Lint: `pnpm run lint`
- Types: `pnpm run typecheck`
- Unit tests: `pnpm run test`
- End-to-end tests: `pnpm --filter @threebugs/api build`, then `pnpm --filter @threebugs/api test:e2e`.
  They need `E2E_DATABASE_URL`, a throwaway Postgres with all migrations applied.
- Browser tests: `pnpm --filter @threebugs/web test:browser`, after `pnpm run build`, with the same database
- Known holes in packages: `pnpm run audit:prod`. `SECURITY.md` says what to do about one.

CI runs lint, types, the audit and all tests. Run them before you push.

## Workflow
Every bigger change has a folder in `intent/` with three files, written in this order:
1. `intent.md`: the problem, who has it, and the result we want. No solution yet.
2. `spec.md`: numbered requirements, the design, and the concerns that somebody must decide.
3. `plan.md`: the files that change, the order of work, the risks, and the proof for each requirement.

Do not write code before a person has approved the spec and the plan.
If the work shows that the spec is wrong, change the spec first. Small fixes need no folder.
Review every change with the rules in `REVIEW.md` before the pull request.

## Conventions
The code rules are in the file below. They cover clean code, comments, folders and file length.

@engineeringrule.md

- Every new endpoint needs a case in `apps/api/test/app.e2e-spec.ts`.
- Commit messages follow Conventional Commits, such as `feat(web): add a chart`.

## Architecture
- `apps/web` is the website (Next.js and React). It reaches the API only through `packages/sdk`.
- `apps/api` is the API (NestJS). Each business area is a folder in `src/modules`.
- `packages/types` holds what the website and the API share.
- `packages/database` holds the Prisma schema and the migrations.
- `packages/config` checks the environment settings when the API starts.
- Every query for studio data filters by `organizationId`. Clients only see their own projects.
- Modules talk to each other through services or events, never through each other's tables.

## Things Claude gets wrong
- Never run tests or migrations with the database of `.env.local`. It can be a real one.
- Migration folders sort as text: after `9b_...` comes `9c_...`, never `10_...`.
- A migration must work with the old code too, because the old server still runs during an update.
- Do not run the type check while the website builds. The build rewrites the types it reads.
- Do not add a dependency for a few lines of code.
- Do not write secrets, customer data or account details into files, commits or pull requests.
