# Spec: reliability

From: [intent.md](intent.md). Status: approved.
Rules applied: [engineeringrule.md](../../engineeringrule.md), [ARCHITECTURE.md](../../ARCHITECTURE.md).

## Requirements

**Work in the background**

- R1. These are saved as jobs in the database before they run: emails nobody waits for (notifications, reminders,
  password links, automatic answers to tickets, notes about a deleted studio), Slack messages, comments for GitHub,
  and deleting files from the storage.
- R2. A job that fails is tried again after 1, 5, 30 minutes, 2 and 12 hours. Then it counts as failed for good and is reported (R8).
- R3. A job survives a restart. One that was running when the server died is tried again after 5 minutes.
- R4. Several servers never run the same job at the same time.
- R5. The content of a job is encrypted in the database, because a password link is in it. It is deleted when the job is done,
  and at the latest 7 days after it was created. A server with another `JWT_SECRET` cannot read it, and leaves it alone.
- R6. A reminder and a recurring task are saved in the same step as their date, so a crash in between loses neither.
- R7. When the server is told to stop, it takes no new work, finishes open requests, and then stops.

Invitations and the confirmation of a new email address stay as they are: the person waits and sees at once when it failed.

**Errors and logs**

- R8. An unexpected error in the API, a job that failed for good and an error in the browser reach a monitoring service, which sends us an email.
- R9. Nothing personal goes there: no request content, no cookies, no email addresses, and no part of an address after `?`.
  It gets where in the code it happened. From the API, it also gets the ids of the user and of the request.
- R10. In production each request writes one line as JSON: id, method, path without `?`, status, duration and user id.
  The answer carries the id in `X-Request-Id`, and an error page shows it.
- R11. Without the setting `SENTRY_DSN` nothing is sent anywhere. Local work and other installations stay quiet.
- R12. When a page of the website breaks, the visitor sees what happened and a button to try again, not an empty page.

**Copies of the database**

- R13. Every night a job on GitHub makes a copy, encrypts it, and puts it into a private storage bucket. Copies older than 14 days are deleted.
- R14. The same job then restores this copy into an empty database and compares every table with the counts taken during
  the copy. A difference makes the job fail, and GitHub sends an email.
- R15. The key that opens the copies is not on GitHub. Only the owner has it.
- R16. The same script runs by hand, for a copy before a risky change.
- R17. The privacy page says how long deleted data stays in the copies. The guide says how to restore, step by step.

**Limits**

- R18. The strict limit (login, sign-up, password links, invitations) is counted in the database, for all servers together.
- R19. The general limit stays in memory. It only protects one server from too much work, so each may count on its own.

**More than one server**

- R20. `ARCHITECTURE.md` says what one server can do, which signs mean it is not enough, and the steps then.
  No code for it now.

## Design

- **Jobs:** one table `tb_jobs` with kind, encrypted content, number of tries and next try. Taking a job moves its next try 5 minutes ahead.
  A small service in `core/jobs` saves and runs them. Each module registers how its kind of job runs.
- **The database can sleep:** a new job runs at once, without waiting for a timer. A timer is set only while a job waits for
  its next try. The check every 15 minutes for recurring tasks, which exists today, also picks up jobs left behind.
- **Taking a job** is one `UPDATE ... FOR UPDATE SKIP LOCKED`: other servers skip a row that is already taken.
- **Monitoring:** Sentry, with errors only, no recording of sessions and no measuring. A filter removes everything in R9
  before it leaves. The website loads it after the page is shown.
- **Copies:** `pg_dump` in a workflow, encrypted with `age` and a public key. The workflow does nothing until its secrets exist.
- **Limit:** one table `tb_rate_limits`. The key is a hash, so no address of a visitor is stored. Old rows are deleted by the 15-minute check.
- **Migration** `9f_jobs_and_limits`: two new tables, nothing else. The old server does not notice them.

## What the check found

| Area | Result |
| :---- | :---- |
| Emails and Slack | **Gap.** One try. A failure is one line in the log. Slack is switched off after three failures, with an email. |
| Reminders | **Gap.** The day is saved first, so an email that fails is not sent again that day. |
| Recurring tasks | Mostly good. An error is tried again, but a crash at the wrong moment skips one task. |
| Stopping | **Gap.** The server ignores the friendly signal to stop, so open requests are cut off. |
| Errors | **Gap.** Only in the log of the host. The website has no error page. |
| Copies | **Gap.** Only the 6 hours of Neon. We tried a copy and a restore on a test database with our 15 migrations: every table, rule and trigger came back the same, and a damaged file was refused. |
| Limits | **Gap** after a restart. Fine for one server otherwise. |
| Live updates | Good for one server. After a lost connection the board loads again by itself. Who is online, and the rooms, are in memory. |
| Events of GitHub and Vercel | Good enough. Paddle sends again after a failure. GitHub does not, but shows failed ones and has a button to send them again. |

## How each constraint in the intent is met

| Constraint | Met by |
| :---- | :---- |
| Free plans, and the database can sleep | No timer without a waiting job. Everything uses the services we already have, plus the free plan of Sentry |
| No copy reachable through the repository | R13, R15: encrypted, in a private bucket, never as a file of the workflow |
| No Redis | Jobs and limits are in Postgres |
| Nothing personal to the monitoring | R9 |
| The migration works with the old server | Only new tables |

## Areas of concern

The product owner approved all proposals.

1. **Where errors go.** Proposal: Sentry. The free plan has one user and about 5,000 errors a month. It needs an account
   that you create, two packages, and a line on the privacy page. The other way is an email from our own server for each error:
   no new service, but silent when the emails themselves are broken, and nothing from the browser.
2. **A job may run twice**, when the server dies after sending and before noting it. Then somebody gets the same email twice.
   Proposal: accept. The other way is to lose it.
3. **A tiny gap stays.** The job is saved right after the change, not in the same step, except for R6. A crash in these
   milliseconds loses the message, not the change. Proposal: accept.
4. **Where the copies are.** Proposal: a private R2 bucket, separate from the pictures. You want to set up R2 later, so the workflow
   waits until its secrets exist. **Until then there is no copy at night.** For that time: run the script by hand before each migration.
5. **GitHub gets a password to the database.** Proposal: a new role in Neon that can only read. A leak would still show
   all data, so the secret belongs to a protected environment that only `main` can use.
6. **Deleted accounts stay in the copies for up to 14 days**, and a restore brings them back. Proposal: say so on the privacy page,
   and delete them again after a restore. The guide lists how.
7. **The new role and the bucket are not needed to merge.** Proposal: build everything now, and switch it on one by one.

## Not in this change

- Copies of the pictures. R2 is not in use yet.
- A page in the app that lists failed jobs. Sentry reports them, and a query in the guide shows them.
- Watching from outside whether the site is up. The free timer in the guide can do this without code.
- Code for several servers (R20), and load tests. Those are in phase 3.
