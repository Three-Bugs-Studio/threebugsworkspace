# Spec: security hardening

From: [intent.md](intent.md). Status: approved.
Rules applied: [engineeringrule.md](../../engineeringrule.md), [ARCHITECTURE.md](../../ARCHITECTURE.md).

## Requirements

**Requests from other websites**

- R1. The API refuses a request that changes something when its `Origin` header names a website that is not ours. The answer is 403.
  `Origin` is the header in which a browser says which website sends the request.
- R2. "Ours" means `ALLOWED_ORIGINS` and the address of the API itself, where the API docs are.
- R3. Requests without an `Origin` pass this check, because programs and webhooks send none.
- R4. The callback of the company login is the only exception. It always comes from the website of the identity provider.
- R5. The live connection follows the same rule.

**Logins**

- R6. The answer of a company login counts only in the browser that started this login.
- R7. The logins with Google and GitHub stay as they are. The check found no gap: see "What the check found".

**Separate studios**

- R8. A test reads the list of all endpoints from the API itself, so that a new one cannot be forgotten.
  Every endpoint refuses visitors without a login, except those on a written list.
- R9. The same test calls every endpoint that has an id in its address, with the ids of another studio.
  None may answer with data or change something. An endpoint whose id the test does not know makes it fail.

**Pictures**

- R10. The API no longer builds a public address for a picture. Nothing uses it, and pictures must never be public.

**Settings of the server**

- R11. In production the server refuses to start when `FRONTEND_URL`, `API_URL` or one of `ALLOWED_ORIGINS`
  is not a plain `https` address, or when `SMTP_URL` points to this computer.
- R12. It refuses to start anywhere when a pair is only half set: Google, GitHub, or the R2 keys.
- R13. The message names the setting and never shows its value.
- R14. `DEPLOYMENT.md` says how to replace each secret after a leak, and what stops working then.

**Packages**

- R15. `ws` (live connection) and `qs` (reads forms) get versions without the known holes.

## Design

- **One small function decides** whether an address is ours. The check for requests and the live connection both ask it.
- **The check for requests is a middleware in `core`**, before the login check. It looks at everything except GET, HEAD and OPTIONS.
- **Live connection:** socket.io has a hook, `allowRequest`, that can refuse before the connection opens.
- **Company login:** the start puts a random value in a cookie and in `RelayState`, a field that the identity provider
  sends back unchanged. The callback compares both. The cookie needs `SameSite=None`, because the answer comes from another website.
- **Settings:** the rules go into the schema in `packages/config`, next to the ones for Paddle.
- **Packages:** two lines under `pnpm.overrides` in `package.json`, where pnpm 9 and 10 both read them.

## What the check found

| Area | Result |
| :---- | :---- |
| Forms of other websites | **Gap.** A login by a foreign form worked. With the cookie, so did creating a project and ending all sessions. |
| What limits it today | Our cookies are `SameSite=Lax`: browsers leave them out of such requests from foreign sites, but not from neighbor subdomains. The login needs no cookie. |
| Live connection | **Gap.** A foreign `Origin` was accepted. The same cookie rule limits it, and it sends no content. |
| Separate studios | Good. 43 endpoints with foreign ids: no data came back and nothing changed. The same for foreign ids inside a request. |
| Endpoints without a login | Good. 17 of 102, all on purpose. One of them renews a session and needs its cookie. |
| Google and GitHub | Good. The state is tied to the browser, and only confirmed email addresses count. |
| Company login | **Gap** R6. Signature, sender, time and "only once" are checked. |
| Pictures | Good. The ticket is checked first, and the link ends after an hour. Only R10 is left to tidy up. |
| Secrets | None in the code or its history, only made-up ones in tests. The API docs are closed in production. |

## How each constraint in the intent is met

| Constraint | Met by |
| :---- | :---- |
| Webhooks and the company login keep working | R3, R4 |
| Programs with a token keep working | R3 |
| Nobody is logged out | The session cookies do not change |
| No new dependency | R15 only moves versions |

## Areas of concern

1. **Stop or warn on a wrong setting.** Decided: stop. On Render the old version keeps running when a new one does not start.
   Whoever deploys must compare the live settings with R11 and R12 first.
2. **A company login that is open during the update** fails once, and the person starts again. Decided: accept.
3. **An identity provider that does not send `RelayState` back** can no longer log anyone in. The SAML standard demands it.
   Decided: accept, and test with the real provider of the first studio that uses it.
4. **The database column for the public address stays**, and gets an empty text. Decided: drop it later, together with
   the other unused columns, because the old server still writes it during the update.
5. **One secret does two jobs.** `JWT_SECRET` signs the logins and also locks the stored keys of Slack and GitHub.
   Replacing it means entering those again. Decided: accept, and write it down (R14).
6. **An open live connection outlives a logout.** It only says "reload", without content. Decided: accept, as today.
7. **Settings on GitHub.** Secret scanning, push protection and warnings about unsafe packages are all off.
   Decided: turn them on. Owner: the owner of the repository. They need no code.

## Not in this change

- A content policy for the website (CSP), which limits what a foreign script could do. It must be tested with Paddle and deserves its own change.
- The other packages with known holes. They run only during the build or never see input from visitors. They belong to the scanning in phase 3.
- A second factor at login.
