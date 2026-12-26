# Spec: engineering maturity

From: [intent.md](intent.md). Status: approved.
Rules applied: [engineeringrule.md](../../engineeringrule.md), [ARCHITECTURE.md](../../ARCHITECTURE.md).

## Requirements

**Tests**

- R1. A real browser runs these paths against the built website and API, for each pull request:
  1. sign up, log out, log in
  2. create a project and a task, move the task, and still see it there after a reload
  3. invite a client, who joins and sees only the shared project
  4. the client approves a task, and the team sees it
  5. forgot password: open the link from the email, and log in with the new one
- R2. Every public page (home, terms, privacy, refunds, login, register) opens without an error in the browser, on a desktop and a phone size.
- R3. When a path fails, CI keeps a picture and a recording of the steps for 7 days. They contain only made-up data.
- R4. Every endpoint has at least one test in which it answers well. A new endpoint without one makes the tests fail.

**Packages**

- R5. The packages are updated within their major version, and the known holes that remain are listed with a reason why they do not reach us.
- R6. A pull request fails when a package of the product has a known hole rated high or critical that is not on this list.
- R7. The same check runs every Monday, because holes are also found in packages we already have. A failure sends an email from GitHub.

**Load**

- R8. One command starts a throwaway database and the built API with the processor and memory of our plan at Render, fills in a big studio
  (100 projects, 5,000 tasks), and asks the main pages with more and more people at once. It prints speed, failures and memory.
- R9. It refuses any address that is not on this computer.
- R10. `ARCHITECTURE.md` says what we measured, and from how many people on we need the next bigger server.

**Migrations**

- R11. For a pull request with a new migration, CI starts the API of `main` on the new database, with data made before the migration,
  and runs the end-to-end tests of `main` against it. A failure blocks the merge.
- R12. The tests fail when the schema and the migrations do not say the same, when an old migration was changed or deleted,
  or when a new one does not sort last.

**When something is gone**

- R13. `RECOVERY.md` covers: the API, the website, the database, the email service, the domain, GitHub, a leaked secret,
  and an owner who cannot log in. Each has: how we notice, what to do, how long it takes, and what is lost.
- R14. It names how much work we may lose and how long we may be away, as goals with the free plans and with the first paid plan.
- R15. It has a list to practice twice a year, with a place for the date and the result.

## Design

- **Browser tests:** Playwright, in a new folder `apps/web/e2e`. It reuses the fake mail server of the API tests. One browser, Chromium.
- **R4** reads the list of endpoints from the API, as the separation test of phase 1 does. The server in the tests notes which ones answered well.
- **Packages:** `pnpm audit --prod --audit-level high`. The accepted ones are in `package.json` under `pnpm.auditConfig`,
  with the reason in `SECURITY.md`. Packages deep inside others are lifted with `overrides`, as we already do for four of them.
- **Load:** one script without a new package, `scripts/load/`, with Docker, by hand. Not in CI: its computers are never equally fast.
- **Migrations:** a second job in the CI. It ends after seconds when the pull request has no new migration.
- **`RECOVERY.md`** takes over "When data is lost" and "When a secret leaks" from `DEPLOYMENT.md`, so that each step is written once.

## What the check found

Measured on December 26, 2026, on a fast computer with 16 cores and a throwaway database.

| Area | Result |
| :---- | :---- |
| API tests | Good. 98 end-to-end tests. 92 of 102 endpoints answered well at least once. |
| The other 10 | **Gap.** Google's answer, both GitHub login addresses, switching off SSO, Slack and a connection, taking back an invitation, and three lists (labels, team, people of a project). |
| Website tests | **Gap.** One unit test for 23 pages. Nothing runs in a browser. |
| Packages | **Gap.** 35 known holes. Updates within the major version leave 17. With four more overrides, 4 remain. |
| Those 4 | `zod` (high): checks our forms in the browser and our own settings, never input from others on the server. `@nestjs/core` and `file-type` (three, moderate): parts we do not use. |
| Migrations | **Gap** in the check, not in the migrations. We ran the 91 tests of the server before phase 2 on the new database, and all passed. So R11 works. |
| Load | No failure with 100 callers at once that never pause. The slowest page was a board with 500 tasks: 303 KB, 95 of 100 answers within 0.9 seconds. |
| Load at Render | **Not known.** The free plan has a small part of one processor, so it will be much slower. R8 measures it. |
| Recovery | **Gap.** Written for lost data, leaked secrets and a server that does not start. Nothing for the rest. |
| GitHub | Alerts for packages and for secrets are switched off in the settings of the repository. |

## How each constraint in the intent is met

| Constraint | Met by |
| :---- | :---- |
| Free, and under 5 minutes | The repository is public, so CI is free. The browser tests and the migration check run beside the other tests, not after them |
| Never the live systems | R9, and the tests keep asking for a database named only for them |
| No new package in the product | Playwright is only for tests |
| No big upgrade | R5: only within the major version, the rest is listed |

## Areas of concern

The product owner approved all proposals.

1. **Playwright** is one new tool for tests, and downloads a browser in CI (about half a minute). Proposal: yes.
   Without it, nobody notices a broken website before a visitor does.
2. **A check that can block you for something you did not do.** A hole found today makes tomorrow's pull request red. Proposal: yes,
   but only for "high" and "critical". The way out is one line in the list, with a reason.
3. **NestJS 11, Next.js 16, Prisma 7 and zod 4** are bigger steps with their own risks. Proposal: not now. A change of its own later.
4. **How much we may lose.** Proposal as goals: with the free plans, at most one day of work and back within one day.
   This only holds once the nightly copies are switched on. **Today there is still no copy**, only the 6 hours of Neon.
5. **One owner for everything.** When you lose your phone or your email, nobody can reach Render, Vercel, Neon, Namecheap or GitHub.
   Proposal: `RECOVERY.md` says how to prepare (recovery codes, a second owner). Only you can do it.
6. **New required checks.** GitHub blocks a merge only for checks on its list, and today that is only `validate`.
   Proposal: `validate` waits for the new jobs and fails with them, so you change no setting.
7. **Alerts by GitHub** (Dependabot and secret scanning) are free, and find a leaked key within minutes. Proposal: you switch them on, two clicks.

## Not in this change

- A goal like "80% of the lines are tested". It rewards easy tests. R1 and R4 ask for the paths that matter.
- Tests in Safari and Firefox, and comparing pictures of pages.
- Making the board faster. We measure first. If R8 shows that the free server is too slow, it gets its own small change.
- Everything from phase 4.
