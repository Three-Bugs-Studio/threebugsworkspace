# Plan: engineering maturity

From: [intent.md](intent.md) and [spec.md](spec.md). Status: approved.

## Files that change

**Packages (R5 to R7)**
- `package.json`: overrides, the list of accepted holes, the command `audit:prod`
- `pnpm-lock.yaml`: updates within the major version
- `.github/workflows/audit.yml` (new): every Monday
- `.github/actions/setup/action.yml` (new): the first steps that all jobs share
- `SECURITY.md` (new): why each accepted hole does not reach us

**Migrations (R11, R12)**
- `scripts/migrations/check-old-server.sh` (new): old server, new database
- `scripts/migrations/check-history.sh` (new): schema, order, unchanged files
- `.github/workflows/ci.yml`: the job `migrations`

**Tests (R1 to R4)**
- `apps/web/e2e/` (new): the paths, the public pages, and the start of website, API and fake mail server
- `apps/web/playwright.config.ts` (new), `apps/web/package.json`: Playwright, the command `test:browser`
- `apps/api/test/coverage.e2e-spec.ts` (new): the missing endpoints, and the rule for new ones
- `apps/api/test/preload.js`, `check-endpoints.js`, `global-setup.js`, `global-teardown.js` (new): the server notes which endpoints answered well, and the rule reads it at the end
- `apps/api/test/fake-login.ts` (new): stands in for Google and GitHub
- `apps/api/test/start-api.ts`, `jest-e2e.json`, `separation.e2e-spec.ts`: use them
- `.github/workflows/ci.yml`: the jobs `browser` and `validate`

**Load (R8 to R10)**
- `scripts/load/` (new): `Dockerfile` builds the API like Render, `run.sh` starts everything, `fill.sql` makes the studio, `ask.mjs` measures
- `ARCHITECTURE.md`: the results, in "When one server is not enough"

**When something is gone (R13 to R15)**
- `RECOVERY.md` (new); `DEPLOYMENT.md` points to it
- `CLAUDE.md`, `README.md`, `DEVELOPMENT.md`: the new commands

## Order of work

1. Packages first, because the other steps should test the updated ones. All existing tests must stay green.
2. The migration check. We prove it with a migration that breaks the old server on purpose, and do not keep that one.
3. The 10 missing endpoints and the rule for new ones.
4. The browser tests, path by path. Each must fail once when we break the page on purpose.
5. The load test, then the numbers in `ARCHITECTURE.md`.
6. `RECOVERY.md`. Then all checks, and a review with `REVIEW.md`.

It becomes two pull requests: first 1 and 2, then 3 to 6. Neither has a migration, and nothing changes in Neon.

## Risks

- **An update of a package changes something we did not expect.** Only within the major version, all tests run, and we look at the app in the browser.
- **Browser tests that fail by chance** teach people to ignore them. No fixed waiting times, one repeat in CI, and a path that still fails by chance is fixed or removed.
- **The build in CI uses other settings than Vercel.** The tests find broken code, not a wrong setting at Vercel.
- **The load test in Docker is not Render.** It has the same limits, but another processor. The numbers are an estimate, and the guide says so.
- **The old tests may fail for a good reason**, when a pull request changes a rule on purpose. Then the server of `main` really would break during the update, so the migration must be split in two.

## Proof

| Requirement | Proof |
| :---- | :---- |
| R1, R2 | Each path passes, and fails when we break its page on purpose. |
| R3 | A run that fails on purpose keeps the picture and the recording. |
| R4 | Remove one of the new tests, and the rule names the endpoint. |
| R5 | `pnpm audit --prod` before and after: 35, then 4. All tests pass. |
| R6, R7 | An old package with a known hole makes the command fail. The first Monday is checked by the product owner. |
| R8, R9 | The command runs in about two minutes, and refuses the address of the live API. |
| R10, R13, R14, R15 | Read by the product owner. |
| R11 | A migration that renames a column fails, and one that adds a column passes. |
| R12 | Changed, deleted and wrongly named migrations each fail. |
