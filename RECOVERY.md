# When something is gone

Find your case, and do the steps in order. Times are estimates until we have [practiced](#practice).

| What is wrong | Go to |
| :--- | :--- |
| Nothing loads, or pages load but say "cannot reach the server" | [The API](#the-api) |
| The website does not open | [The website](#the-website) |
| Data is missing or wrong | [The database](#the-database) |
| Emails do not arrive | [Email](#email) |
| No address of `3bstudio.me` works | [The domain](#the-domain) |
| The repository or the account is gone | [GitHub](#github) |
| Somebody else saw a key or a password | [A leaked secret](#a-leaked-secret) |
| You cannot log in to a service, or to the app | [Locked out](#locked-out) |

**First:** look at the status page of the service (Render, Vercel, Neon, Resend, Cloudflare, Namecheap, GitHub). If they have the problem, wait and change nothing. Write down when it started, because you need the time to restore data.

## What we aim for

| | Lose at most | Back within |
| :--- | :--- | :--- |
| Free plans, with the [nightly copy](DEPLOYMENT.md#optional-parts) | One day of work | One day |
| Free plans, **without the nightly copy** | **Everything, when nobody notices within 6 hours** | One day |
| First paid plan of Neon and Render | A few minutes, as long as Neon itself still has the data | Two hours |

These are goals for ourselves, not a promise to customers. [SERVICE-LEVELS.md](SERVICE-LEVELS.md) says how often the app should be there.

## The API

- **How we notice:** <https://api.workspace.3bstudio.me/api/v1/health> does not answer within two minutes. On the free plan, the first answer after a quiet time takes about one minute, which is normal.
- **What is lost:** nothing. Emails that wait are sent later.
- **How long:** 10 minutes for a rollback, an hour for a new server.

1. Open the log on Render. When a setting is wrong, it names the setting. [Which rules count](DEPLOYMENT.md#when-the-server-does-not-start-after-an-update).
2. Did it start with an update? Open **Events**, choose the last deployment that worked, and use **Rollback**. The database can stay, because each migration also works with the version before it. Afterwards, check that automatic deployments are switched on again.
3. "Suspended"? The free hours of the month are used up. Wait for the next month, or choose a paid plan.
4. Is the whole service gone? Do step 3 and the CNAME of step 5 in [DEPLOYMENT.md](DEPLOYMENT.md) again. The values of the settings come from your password manager and the other services. Make a new `JWT_SECRET` only when the old one is lost, see [what it stops](#a-leaked-secret).

## The website

- **How we notice:** <https://workspace.3bstudio.me> does not open, or shows an error on every page.
- **What is lost:** nothing. The website holds no data.
- **How long:** 5 minutes for a rollback, an hour for a new project.

1. Did it start with an update? On Vercel, open **Deployments**, choose the last one that worked, and use **Instant Rollback**. New updates do not go online by themselves until you undo the rollback.
2. Is the whole project gone? Do step 4 and the CNAME of step 5 in [DEPLOYMENT.md](DEPLOYMENT.md) again.

## The database

- **How we notice:** people miss something, or the log of the API says that it cannot reach the database.
- **What is lost:** everything after the moment you go back to.
- **How long:** 15 minutes in Neon, about two hours from a copy.

Did one person delete one thing by mistake? Do not turn back the clock for everyone. Restore into a new database, and copy only the missing part.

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

## Email

- **How we notice:** nobody gets invitations or links for a new password. [This shows what waits](DEPLOYMENT.md#when-a-message-did-not-arrive).
- **What is lost:** nothing in the first 15 hours, because the server tries again. After that, people must ask for a new email.
- **How long:** an hour, plus the time until the DNS records are known everywhere.

1. Look into Resend: is the limit of the day reached, the domain not verified any more, or the account blocked?
2. Will it take longer than a few hours? Create an account at another service that sends over SMTP, and add its DNS records. Keep the ones of Resend.
3. Put its address into `SMTP_URL` on Render. The port must not be 25, 465 or 587, because the free plan of Render blocks them.

## The domain

- **How we notice:** also <https://3bstudio.me> does not open, or the browser shows a page for buying the domain.
- **What is lost:** nothing, but nobody can log in, and emails do not arrive. The free addresses of Vercel and Render cannot replace it, because the login needs one shared domain.
- **How long:** up to a day after a renewal. Some days when it moves to a new domain.

1. Log in at Namecheap. Is it expired? Renew it at once. After some weeks, anyone can buy it.
2. Are records missing? Add them again: steps 2 and 5 in [DEPLOYMENT.md](DEPLOYMENT.md), and the ones of the studio website from its Vercel project.
3. Is it lost for good? Buy another one, and do steps 2 to 5 with it. Change the addresses at Google, GitHub and Paddle too.

## GitHub

- **How we notice:** the repository does not open, or you cannot log in.
- **What is lost:** issues and pull requests. Every computer with a copy of the project has the whole code. The app keeps running, but gets no updates and **no nightly copies**.
- **How long:** two hours.

1. Cannot log in? See [Locked out](#locked-out). Is the account blocked? Write to the support of GitHub.
2. Create a new repository, and push from the computer with the newest copy: `git push <new address> --all`.
3. Connect Render and Vercel to it, and set up the environment `backup` again. Without it, make a [copy by hand](DEPLOYMENT.md#optional-parts) every day.

## A leaked secret

- **How we notice:** GitHub or a service writes an email, you see a key in a file, a chat or a screenshot, or a service shows use that is not ours.
- **What is lost:** see the table. **How long:** 15 minutes for each secret.

Make a new one at the service, put it into Render, wait for the deployment, then delete the old one at the service. Deleting a secret from a file or a commit is not enough: whoever saw it still has it.

| Secret | Where to replace it | What stops working |
| :--- | :--- | :--- |
| `DATABASE_URL`, `DIRECT_URL` | Neon: reset the password of the role | The API, until Render has the new address. Neon has no second password, so do both quickly. |
| `JWT_SECRET` | Print a new one, see [step 3](DEPLOYMENT.md#3-api-render) | Open pages renew their login by themselves. **Every studio must enter Slack and its project connections again**, because this secret also locks their stored keys. Emails and messages that wait for their next try are not sent any more. Codes from the apps of people with two-factor login stop working too: they log in with a recovery code, then turn it off and on again. |
| `SMTP_URL` | Resend: new API key | Nothing |
| `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_SECRET` | Google or GitHub: new client secret | Nothing |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | Cloudflare: new key for the bucket | Picture links of the last hour |
| `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET` | Paddle: new key, or a new notification address | Nothing, when the old one is deleted last |
| `API_DOCS_PASSWORD` | Choose a new one | Nothing |

If somebody had `JWT_SECRET`, they could log in as anyone. If somebody had `DATABASE_URL`, they could read everything. In both cases, look at the audit log and tell the people whose data it is.

## Locked out

**Of a service** (Render, Vercel, Neon, Namecheap, Resend, Cloudflare, GitHub):

- **What is lost:** nothing at first. But without the service, you cannot do the steps on this page.
- **How long:** minutes with a recovery code or a second owner. Days or weeks through the support, and sometimes never.

1. Use a recovery code from your password manager, or ask the second owner to let you in.
2. Otherwise write to the support, from the email address of the account.

This only works when it was prepared:

- [ ] Recovery codes of every service are in the password manager, and once on paper in a safe place.
- [ ] The email address of the accounts has its own recovery codes, because every other password can be reset with it.
- [ ] A second person is owner on GitHub, and on each other service whose plan allows it.
- [ ] That person knows where this page is.

**Of the app:** use "Forgot your password?" on the login page, or the button of Google or GitHub with the same email address. Is the email address gone too? Another owner of the studio can make somebody else an owner under **People**. Is there no other owner? Nobody can prove who they are over the app, so do not hand over a studio because of a message.

**Without the phone for two-factor login:** use a recovery code. Are they gone too? An owner of the studio can remove it from the person under **People**, after a call to be sure who is asking. Only when the last owner lost everything is it our turn: check who they are in a way that a stolen mailbox cannot answer, then clear `twoFactorSecret`, `twoFactorEnabledAt`, `twoFactorLastStep` and `recoveryCodes` of that one account in the database.

## Practice

Twice a year, in January and July. A step that did not work gets fixed on this page on the same day.

1. Download the newest copy, and restore it into a new, empty database. Compare a few projects. Then delete that database.
2. Go back to the last deployment on Render, and forward again.
3. Log in to every service with a recovery code, and print new ones.
4. Look up when the domain ends, and that it renews by itself.

| Date | Who | What we practiced | How long it took | What we changed |
| :--- | :--- | :--- | :--- | :--- |
| | | | | |
