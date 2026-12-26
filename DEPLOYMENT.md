# Put it online for free

This guide puts the app online with free plans. It is meant for testing with your team and a few friendly clients. [When to start paying](#when-to-start-paying) says when that is no longer enough.

| Part | Where | Address in this guide |
| :--- | :--- | :--- |
| Website | Vercel | `workspace.3bstudio.me` |
| API | Render | `api.workspace.3bstudio.me` |
| Database | Neon | |
| Email | Resend | |
| Pictures in tickets (optional) | Cloudflare R2 | |

Using another domain? Replace `3bstudio.me` everywhere. The website and the API **must** share one domain, because the login does not work across two. The free `vercel.app` and `onrender.com` addresses do not work together.

Keep passwords and keys only in the settings of each service. Never put them in a file of this repository, a chat or a screenshot.

---

## 1. Database (Neon)

- [ ] Open your project in Neon and note its **region**.
- [ ] Copy the **direct** connection string (switch "Connection pooling" off). You need it in steps 3 and 7.
- [ ] Apply the migrations that are still missing, with the command in [step 7](#7-updates). It does nothing if there are none.

## 2. Email (Resend)

- [ ] Create an account on <https://resend.com>. The free plan sends 100 emails a day and 3,000 a month, shared by all domains of the team.
- [ ] Add the domain `3bstudio.me` for **sending** only, and leave receiving off.
- [ ] Add the DNS records it shows (TXT and CNAME). Only **add** records. Do not change the ones that are there.
- [ ] If it shows an **MX** record, stop first: Namecheap only takes one after you switch the mail settings to "Custom MX", and that turns off the email forwarding of the domain.
- [ ] Create an **API key** for this app, with "Sending access" for `3bstudio.me` only.

## 3. API (Render)

- [ ] Create an account and a new **Web Service** from the GitHub repository.
- [ ] Fill in:

| Field | Value |
| :--- | :--- |
| Branch | `main` |
| Region | The one closest to your Neon region |
| Root Directory | Leave empty |
| Build Command | `pnpm install --frozen-lockfile && pnpm --filter @threebugs/database build && pnpm --filter @threebugs/api build` |
| Start Command | `node apps/api/dist/main.js` |
| Instance Type | Free |

- [ ] Add these environment variables:

| Name | Value |
| :--- | :--- |
| `NODE_VERSION` | `24` (the version our tests use) |
| `DATABASE_URL` | The Neon connection string from step 1 |
| `DIRECT_URL` | The same value |
| `JWT_SECRET` | A new secret, see below |
| `FRONTEND_URL` | `https://workspace.3bstudio.me` |
| `ALLOWED_ORIGINS` | `https://workspace.3bstudio.me` |
| `API_URL` | `https://api.workspace.3bstudio.me` |
| `CLIENT_IP_HEADER` | `cf-connecting-ip` |
| `SMTP_URL` | `smtps://resend:API_KEY@smtp.resend.com:2465` |
| `MAIL_FROM` | `Three Bugs Workspace <no-reply@3bstudio.me>` |

Do not end the addresses with a `/`. Do not set `PORT` or `NODE_ENV`, because Render does that.

- **`JWT_SECRET`:** print one with this command, and do not reuse the one from your computer:

  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```

- **`SMTP_URL`:** put your Resend API key in place of `API_KEY`. The port must be `2465`, because the free plan of Render blocks 25, 465 and 587.

- **`CLIENT_IP_HEADER`:** visitors reach Render through Cloudflare, which puts their real address in this header. Without it, people can share one login limit. Do not set it on a server without Cloudflare, because there anyone could fake the header.

- [ ] Deploy, and wait for `API Server running` in the logs.
- [ ] Under **Settings > Custom Domains**, add `api.workspace.3bstudio.me`. Render shows a CNAME value for step 5.

## 4. Website (Vercel)

- [ ] Add a **new project** from the same repository. Leave the project of your studio website alone.
- [ ] Fill in:

| Field | Value |
| :--- | :--- |
| Framework | Next.js |
| Root Directory | `apps/web` |
| Build Command | `pnpm build` |
| Environment variable | `NEXT_PUBLIC_API_URL` = `https://api.workspace.3bstudio.me` |

- [ ] Deploy. If you change `NEXT_PUBLIC_API_URL` later, deploy again, because it is built into the website.
- [ ] Under **Settings > Domains**, add `workspace.3bstudio.me`. Vercel shows a CNAME value for step 5.
- [ ] Read the pages `/privacy` and `/terms` (in `apps/web/src/app/(legal)`). They name Three Bugs Studio, its email address and the services of this guide. Change them if any of that is different for you.

## 5. DNS

- [ ] Where the DNS of `3bstudio.me` is managed, **add** two records:

| Type | Host | Value |
| :--- | :--- | :--- |
| CNAME | `workspace` | The value from Vercel |
| CNAME | `api.workspace` | The value from Render |

- [ ] Wait until Vercel and Render both show the domain as verified. This can take from minutes to a few hours.

## 6. Check it

- [ ] <https://api.workspace.3bstudio.me/api/v1/health> answers with `{"status":"ok"}`.
- [ ] Create your account on <https://workspace.3bstudio.me/register>. You become the owner of a new studio.
- [ ] Reload the page. You are still logged in.
- [ ] Create a project and a task. Open the board in a second window and move the task: it also moves in the first.
- [ ] Invite a second email address of yours as a client. The email arrives, and the client sees only the chosen project.
- [ ] Enter a wrong password six times on your phone, with Wi-Fi off. The phone sees "Too Many Requests", and you can still log in on your computer.
- [ ] Your studio website still opens on <https://3bstudio.me>.

## 7. Updates

Render and Vercel deploy again after every merge to `main`. They do **not** change the database.

When a pull request adds a folder in `packages/database/prisma/migrations`, apply it just before you merge. Set `DATABASE_URL` and `DIRECT_URL` to the Neon connection string in your terminal, then run:

```bash
pnpm --filter @threebugs/database deploy:migrate
```

Preview pages that Vercel builds for pull requests cannot log in, because they are on another domain.

---

### When the server does not start after an update

In production the server checks its settings first. A wrong one stops it, and the log names the setting, but never shows its value. Render keeps the old version running until this is fixed. Compare before you deploy:

- `FRONTEND_URL`, `API_URL` and each address in `ALLOWED_ORIGINS` start with `https://` and end without a `/`.
- `SMTP_URL` is set, and does not point to `localhost`.
- These are set together, or not at all: `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`; `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`; `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY`; all five `PADDLE_` settings.

### When data is lost

Less than 6 hours ago: use **Restore** in Neon. Otherwise use a copy:

1. In Neon, create a **new, empty** database. Never restore over the old one, because you may still need it.
2. Download the newest file from the bucket, and get `backup-key.txt` from your password manager.
3. Run this in the folder of the project. It needs Docker, and changes nothing when the new database is not empty:

   ```bash
   RESTORE_DATABASE_URL='<direct address of the new database>' bash scripts/backup/restore.sh <file>.dump.age backup-key.txt
   ```

4. Delete again what people deleted since the copy. The old database, if it still opens, shows who: `SELECT "id" FROM "tb_users" WHERE "email" LIKE 'deleted-%'`. A studio that is missing in the old `tb_organizations` was deleted too.
5. Put the new `DATABASE_URL` and `DIRECT_URL` into Render, and wait for the deployment.
6. Delete `backup-key.txt` and the copy from your computer. Repeat the steps for the role `backup`, because a copy holds no roles.

Everything that happened after the copy is gone. Tell the people whose work it was.

### When a secret leaks

Make a new one at the service, put it into Render, wait for the deployment, then delete the old one at the service. Deleting a secret from a file or a commit is not enough: whoever saw it still has it.

| Secret | Where to replace it | What stops working |
| :--- | :--- | :--- |
| `DATABASE_URL`, `DIRECT_URL` | Neon: reset the password of the role | The API, until Render has the new address. Neon has no second password, so do both quickly. |
| `JWT_SECRET` | Print a new one, see step 3 | Open pages renew their login by themselves. **Every studio must enter Slack and its project connections again**, because this secret also locks their stored keys. Emails and messages that wait for their next try are not sent any more. |
| `SMTP_URL` | Resend: new API key | Nothing |
| `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_SECRET` | Google or GitHub: new client secret | Nothing |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | Cloudflare: new key for the bucket | Picture links of the last hour |
| `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET` | Paddle: new key, or a new notification address | Nothing, when the old one is deleted last |
| `API_DOCS_PASSWORD` | Choose a new one | Nothing |

If somebody had `JWT_SECRET`, they could log in as anyone. If somebody had `DATABASE_URL`, they could read everything. In both cases, look at the audit log and tell the people whose data it is.

### When a message did not arrive

The server saves emails, Slack messages and comments for GitHub before it sends them, and tries again for about 15 hours. This shows what still waits or failed for good, without its content:

```sql
SELECT "kind", "tries", "nextTryAt", "failedAt", "lastError", "createdAt"
FROM "tb_jobs" ORDER BY "createdAt" DESC;
```

Jobs disappear when they are done, or 7 days after they were created.

## Optional parts

**Login with Google or GitHub.** The buttons are always visible, but fail until this is set up. Create an OAuth app at Google or GitHub, then add these on Render:

| Name | Value |
| :--- | :--- |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | From Google |
| `GOOGLE_CALLBACK_URL` | `https://api.workspace.3bstudio.me/api/v1/auth/google/callback` |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | From GitHub |
| `GITHUB_CALLBACK_URL` | `https://api.workspace.3bstudio.me/api/v1/auth/github/callback` |

**Keep the API awake.** Let a free timer service such as [cron-job.org](https://cron-job.org) open `https://api.workspace.3bstudio.me/api/v1/health` every 10 minutes, from 7:00 to midnight. This address does not use the database.

Do not run it all night: Render gives 750 free hours a month for **all** your free services together, and suspends them all when the hours are used up. While the API is awake, it also looks for recurring tasks every 15 minutes, which uses compute hours of Neon. Check the usage on both sites after the first week.

**Error reports.** Without this, errors are only in the log of Render, which keeps them for a short time. Create a free account at [Sentry](https://sentry.io) and two projects there, one for Node.js and one for browser JavaScript. Each has its own address, called DSN.

1. On Render, add `SENTRY_DSN` with the address of the Node.js project.
2. On Vercel, add `NEXT_PUBLIC_SENTRY_DSN` with the address of the browser project, and deploy again. This address is public.
3. Keep the emails for new problems switched on in Sentry.

Reports hold no content, cookies or email addresses. When a visitor tells you the number from an error message, search for `requestId` in Sentry or in the log.

**A copy of the database every night.** Neon can only go back 6 hours on the free plan. [`backup.yml`](.github/workflows/backup.yml) makes an encrypted copy, restores it into an empty database, compares every table, and stores it. It does nothing until you set it up:

1. **Key:** install [age](https://github.com/FiloSottile/age) and run `age-keygen -o backup-key.txt`. Keep this file in your password manager and nowhere else. **Without it, nobody can open the copies.** The line with `public key` is not secret.
2. **Neon:** create a role that can only read. Run this in the SQL editor with your own long password, and never save it in a file:

   ```sql
   CREATE ROLE backup LOGIN PASSWORD '...';
   GRANT USAGE ON SCHEMA public TO backup;
   GRANT SELECT ON ALL TABLES IN SCHEMA public TO backup;
   GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO backup;
   ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO backup;
   ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON SEQUENCES TO backup;
   ```

   Run it as the role that applies the migrations, otherwise new tables stay closed and the copy fails.
3. **Cloudflare:** create a second R2 bucket only for the copies. Keep it **private**, and add a lifecycle rule that deletes files after 14 days. Create a key that may only read and write this bucket.
4. **GitHub > Settings > Environments:** create `backup`, and allow only the branch `main`. Add there:

   | Kind | Name | Value |
   | :--- | :--- | :--- |
   | Secret | `BACKUP_DATABASE_URL` | The direct address of Neon, with the role `backup` |
   | Secret | `BACKUP_R2_ACCESS_KEY_ID`, `BACKUP_R2_SECRET_ACCESS_KEY` | From step 3 |
   | Variable | `BACKUP_PUBLIC_KEY` | Starts with `age1` |
   | Variable | `BACKUP_R2_ENDPOINT` | `https://<account id>.r2.cloudflarestorage.com` |
   | Variable | `BACKUP_R2_BUCKET` | The name of the bucket |

5. **Actions > Backup > Run workflow:** try it once, and look for the file in the bucket.

GitHub sends an email when it fails. It also stops nightly workflows of public repositories after 60 days without a change, and tells you by email. Then switch it on again on the same page.

**A copy by hand,** for example before a migration. It needs Docker, and the file lands in the folder `backups`:

```bash
BACKUP_DATABASE_URL='<direct address>' BACKUP_PUBLIC_KEY='age1...' bash scripts/backup/run.sh
```

**Pictures in tickets.** Create an R2 bucket at Cloudflare and keep it **private**. Create a key that may only read and write that bucket. Then add `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` and `R2_BUCKET_NAME` on Render. Tickets work without pictures until then.

**Billing.** Leave the Paddle settings out, and everything is free for every studio. To take payments, do this in a [sandbox account](https://sandbox-vendors.paddle.com/signup) first, where no real money moves. Then do it again in your live account, which has its own keys.

1. **Catalog:** create three products: Starter, Pro and Unlimited. Give each one a monthly price, with a quantity of exactly 1. The amounts must be the same as in [`packages/types/src/plans.ts`](packages/types/src/plans.ts), because the website shows those.
2. **Checkout > Checkout settings:** set the default payment link to `https://workspace.3bstudio.me/pay`. Paddle must approve the website first, but not in the sandbox.
3. **Events > Notifications:** send all `subscription` events to `https://api.workspace.3bstudio.me/api/v1/billing/webhook`.
4. **My account > Settings > Authentication:** create a client-side token and an API key. The key may read and write customers, customer portal sessions, subscriptions and transactions, and read discounts.
5. On Render, add `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET` (the secret key of step 3), `PADDLE_PRICE_STARTER`, `PADDLE_PRICE_PRO` and `PADDLE_PRICE_UNLIMITED` (each starts with `pri_`). **From this moment the limits count:** every studio without a subscription is on the free plan.
6. On Vercel, add `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN` and deploy again. This token is public.

When a payment fails, the studio keeps its plan while Paddle tries again. When Paddle gives up, it cancels or pauses the subscription, and the studio is on the free plan. Nothing is deleted.

**Before you open payments in the live account:**

- Tell the owners of studios with more than 3 open projects by email, some days before step 5. They keep all their projects, but cannot add one without paying. This finds them, and changes nothing:

  ```sql
  SELECT o."name", u."email", count(DISTINCT p."id") AS open_projects
  FROM "tb_organizations" o
  JOIN "tb_projects" p ON p."organizationId" = o."id" AND p."status" IN ('PLANNED', 'ACTIVE', 'ON_HOLD')
  JOIN "tb_users" u ON u."organizationId" = o."id" AND u."role" = 'OWNER'
  GROUP BY o."name", u."email"
  HAVING count(DISTINCT p."id") > 3;
  ```

- Remove "Coming soon" and "The paid plans are not open yet" from the prices on the homepage, and check the same promise on the terms and privacy pages.

## Limits of the free plans

- **The API sleeps** after 15 minutes without visitors, and needs about a minute to wake up. The first page then loads slowly. "Keep the API awake" above avoids this during the day.
- **Recurring tasks, reminders and messages that wait for another try** also wait while the API sleeps. It looks for them when it wakes up.
- **Anyone who finds the address can sign up.** They get their own empty studio and cannot see yours.

## When to start paying

- **Before real clients depend on it:** the smallest paid plan of Render, so the API no longer sleeps. Render says not to use the free plan for production.
- **Before you earn money with it:** Vercel Pro, because the free plan is for non-commercial use only.

Plans and prices were checked in December 2026. Look at the page of each service before you decide.
