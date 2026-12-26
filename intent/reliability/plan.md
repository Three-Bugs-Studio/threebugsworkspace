# Plan: reliability

From: [intent.md](intent.md) and [spec.md](spec.md). Status: approved.

## Files that change

**Jobs (R1 to R7)**
- `packages/database/prisma/schema.prisma`, `migrations/9f_jobs_and_limits` (new): two tables
- `apps/api/src/core/jobs/` (new): `jobs.service.ts` saves, takes, runs and repeats. `job-times.ts` has the waiting times.
- `apps/api/src/core/mail/mail.service.ts`: `sendLater` saves a job, `send` stays for the two cases where a person waits
- `account.service.ts`, `notifications.service.ts`, `due-reminders.service.ts`, `tickets.service.ts`, `delete-studio.service.ts`: use `sendLater`
- `slack.service.ts`, `github.service.ts`, `storage.service.ts`: register their job
- `recurring-tasks.service.ts`: the date and the job in one step
- `main.ts`: stops in order

**Errors and logs (R8 to R12)**
- `apps/api/src/core/monitoring/` (new): starts Sentry, the filter for personal data, the request line
- `apps/web/src/lib/monitoring.ts` (new), `apps/web/src/app/error.tsx` and `global-error.tsx` (new)
- `packages/config/src/index.ts`: `SENTRY_DSN`, optional
- `package.json` of both apps: `@sentry/node` and `@sentry/browser`

**Copies (R13 to R17)**
- `scripts/backup/` (new): copy, encrypt, restore into an empty database, compare
- `.github/workflows/backup.yml` (new): every night, and by hand
- `DEPLOYMENT.md`: switching it on, and "Get data back"
- `apps/web/src/app/(legal)/privacy/page.tsx`: Sentry and the 14 days

**Limits and more servers (R18 to R20)**
- `apps/api/src/core/rate-limit/` (new) and `custom-throttler.guard.ts`: the strict limit asks the database
- `ARCHITECTURE.md`: "When one server is not enough"

**Tests:** `apps/api/test/reliability.e2e-spec.ts` (new), `app.e2e-spec.ts` where emails now arrive a moment later,
and unit tests for the waiting times and the filter.

## Order of work

1. Tests that show the gaps, which must fail first: mail server down, server killed, limit after a restart.
2. Migration and the job service. Then emails, then Slack, GitHub and files, one after the other.
3. Reminders and recurring tasks in one step. Stopping in order.
4. The strict limit.
5. Logs, Sentry and the error pages.
6. The backup script and its workflow, tried with a throwaway database.
7. The guides and the privacy page. Then all checks, and a look in the browser.

It becomes two pull requests, so that each can be read: first 1 to 4, then 5 to 7. Each works without the other.

## Risks

- **The migration must be in Neon before the merge.** Without the tables no email is sent. We ask before we apply it.
- **A mistake in the jobs stops all emails.** The tests cover each kind, and failed jobs stay for 7 days and can be sent again.
- **The server has 512 MB.** Sentry needs some of it. We measure before and after, and stop if it uses more than 60 MB.
- **A new `JWT_SECRET` makes waiting jobs unreadable**, as with Slack today. The server leaves them alone and deletes them after 7 days. The guide says so.
- **GitHub switches off nightly workflows** in a public repository after 60 days without a change. The guide says how to notice.
- **`pg_dump` must not be older than the database.** The workflow uses the version of Neon, which we check first.

## Proof

| Requirement | Proof |
| :---- | :---- |
| R1, R2 | End-to-end: the mail server refuses once, and the email arrives with the next try. Unit test for the waiting times. |
| R3, R4 | End-to-end: the server is killed while a job waits, and a new one sends it. Two servers on one database send it once. |
| R5 | End-to-end: the table never contains the link in plain text, and the content is gone afterwards. |
| R6 | End-to-end: the mail server is down at the time of the reminder, and it still arrives, once. |
| R7 | End-to-end: a slow request ends well while the server is told to stop. By hand on Linux in Docker, because Windows has no such signal. |
| R8 to R11 | End-to-end with a fake Sentry: an error arrives, without the email address and the token that were in the request. Nothing is sent without the setting. |
| R12 | In the browser: a page that breaks shows the message and the button. |
| R13 to R16 | The script against a throwaway database: the same counts pass, a missing row and a damaged file fail. The first night in GitHub is checked by the product owner. |
| R17, R20 | Read by the product owner. |
| R18, R19 | End-to-end: the limit holds after a restart and across two servers. |
