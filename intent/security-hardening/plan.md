# Plan: security hardening

From: [intent.md](intent.md) and [spec.md](spec.md). Status: approved.

## Files that change

- `apps/api/src/core/origin.ts` (new): the function "is this address ours" and the middleware (R1 to R4)
- `apps/api/src/main.ts`: uses the middleware. `apps/api/src/core/env.ts` allows a space after a comma.
- `apps/api/src/modules/tasks/tasks.gateway.ts`: `allowRequest` (R5)
- `apps/api/src/modules/auth/sso.controller.ts` and `sso.service.ts`: the cookie and `RelayState` (R6)
- `apps/api/src/modules/storage/storage.service.ts`: no public address (R10)
- `packages/config/src/index.ts`: the rules for the settings, without `R2_PUBLIC_DOMAIN` (R10 to R13)
- `package.json`, `pnpm-lock.yaml`: the two packages (R15)
- `apps/api/test/separation.e2e-spec.ts` (new): the test over all endpoints (R8, R9)
- `apps/api/test/start-api.ts` (new): starts the server for both test files, moved out of `app.e2e-spec.ts`
- `apps/api/package.json`: the test files run one after the other, because they share a database
- `apps/api/test/app.e2e-spec.ts`: cases for R1 to R6 and R11 to R13. The docs test gets production addresses.
- `DEPLOYMENT.md`: replacing secrets, and the settings to compare before the update (R14)

No migration. The website does not change.

## Order of work

1. The test over all endpoints. It should pass at once, and stays green for the rest.
2. Tests that show the gaps, which must fail first: foreign form, foreign live connection, company login in another browser.
3. The check of the address, for requests and the live connection.
4. The company login.
5. The settings, the picture address and the packages.
6. The guide. Then all checks, and a login in the browser: password, live board, logout.

## Risks

- **The website is locked out** when `ALLOWED_ORIGINS` is wrong. It already fails today in that case, because browsers
  need the same setting to read the answers.
- **The new version does not start** because of R11 or R12. Render then keeps the old one. The guide lists what to compare.
- **A real identity provider behaves differently** from the one in our tests. No studio uses the company login yet
  that we know of. Owner of the check: the product owner.
- **The gaps are described here and the repository is public.** These three files go online together with the fix, not before.

## Proof

| Requirement | Proof |
| :---- | :---- |
| R1, R2 | End-to-end: a foreign form gets 403 for login, new project and logout, and `Origin: null` too. Our website and the API docs pass. |
| R3 | End-to-end: the existing webhook tests and calls with a token stay green. |
| R4, R6 | End-to-end: the login works with the cookie of the start, and fails without it or with another one. |
| R5 | End-to-end: a foreign address is refused, ours is accepted. |
| R7 | The existing test for a forged state stays green. |
| R8, R9 | The new test. It must fail when one endpoint loses its studio filter. We try that once by hand. |
| R10 | Search: no code writes or reads a public address. |
| R11 to R13 | End-to-end: the server does not start with each wrong setting, and the message has the name but not the value. |
| R14 | Read by the product owner. |
| R15 | `pnpm audit` no longer names `ws` and `qs`. The live connection test stays green. |
