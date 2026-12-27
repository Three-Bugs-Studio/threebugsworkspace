# Plan: two-factor login

From: [intent.md](intent.md) and [spec.md](spec.md). Status: approved.

## Files that change

**Database**
- `packages/database/prisma/schema.prisma`, `migrations/9h_two_factor/` (new)

**API**
- `apps/api/src/modules/auth/`: `one-time-code.ts` (new, the standard), `two-factor.service.ts` (new), `two-factor.controller.ts` (new), `dto/two-factor.dto.ts` (new)
- `auth.service.ts`, `auth.controller.ts`: the step between password and session
- `account.service.ts`: what the own profile says. `delete-account.service.ts`: erase it
- `strategies/jwt.strategy.ts`, `guards/jwt-auth.guard.ts`, `tasks.gateway.ts`: keep out who must turn it on first
- `core/rate-limit/first-in.ts`: count tries for each account
- `modules/audit/`: the rule in the log, and no codes in it
- `modules/workspace/`: the rule, the list of people, removing it from a person
- `packages/types`, `packages/sdk`

**Website**
- `features/auth/`: the code step of the login, and the steps to turn it on
- `features/settings/`: the section under Account, the switch under Security
- `features/people/`: who has it, and removing it
- `features/shell/app-shell.tsx`: the page for people who must turn it on
- The privacy page

**Guides:** `RECOVERY.md`

**Tests:** `one-time-code.spec.ts`, `test/two-factor.e2e-spec.ts` (new), `separation.e2e-spec.ts` (one more address without a login), `apps/web/e2e/two-factor.spec.ts` (new)

## Order of work

1. Tests that fail: the examples of the standard, and all rules against a running server.
2. The migration.
3. The API: codes, turning on and off, the login step, the studio rule, removing.
4. The website: login, settings, people.
5. Guides and the privacy page.
6. All checks, both migration scripts, a look in the browser on desktop and phone, a review with `REVIEW.md`.

## Risks

- **A way around it.** Every place that starts a session is on the list: password, Google, GitHub, company login, refresh, invitation, own studio.
  Only the first three are logins without a session before. The last two need one, or create a new account.
- **The cookie of the first step passes as a login.** It is signed with another key, and a test tries it.
- **The same code twice at the same moment.** The database takes a code only when it is newer than the last one, in one statement. A test sends two at once.
- **A lost `JWT_SECRET`** makes the stored secrets unreadable. Recovery codes still work, because they do not need it.
- **The website is newer than the API for some minutes.** The new parts stay hidden until the API knows them.

## Proof

| Requirement | Proof |
| :---- | :---- |
| R1, R4 | A test turns it on. A wrong first code leaves it off. The database holds no readable secret or code. |
| R2 | Password, Google and GitHub give no session without the code. A company login does. |
| R3 | The examples of RFC 6238. The same code twice, one after the other and at once. |
| R5, R6 | Off with a wrong code fails. A reset password still asks. The jobs hold the emails. |
| R7 | The eleventh try is refused, also with the right code. The log has one failed login. |
| R8 | The cookie opens no other address, and ends with a new password. |
| R9 | A member without it gets 403 everywhere, turns it on and works at once. Client and company login go on. |
| R10, R11 | The list shows it. Admins and other studios cannot remove it. |
| R12 | Deleting the account leaves nothing. |
| All | Browser test: turn on, log out, log in with a code, log in with a recovery code, turn off. |
