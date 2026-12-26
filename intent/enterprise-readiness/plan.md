# Plan: enterprise readiness

From: [intent.md](intent.md) and [spec.md](spec.md). Status: approved.

## Files that change

**Database (R5, R7, R10)**
- `packages/database/prisma/schema.prisma`, `migrations/9g_studio_policies/` (new)

**Log of changes (R1 to R4)**
- `apps/api/src/modules/auth/auth.controller.ts`, `sso.controller.ts`, `auth.service.ts`, `sso.service.ts`: tell the log about logins
- `apps/api/src/modules/audit/audit.interceptor.ts`, `audit.service.ts`: old values of the settings, entries of the system
- `apps/api/src/modules/billing/`: the plan after a payment

**Rules of a studio (R5 to R8)**
- `apps/api/src/modules/workspace/`: `policies.service.ts` (new), the DTO, two endpoints (read and save), `invitation.service.ts`
- `apps/api/src/modules/auth/auth.service.ts`: the end of a session
- `packages/types`, `packages/sdk`: the new shapes and calls
- `apps/web/src/features/settings/components/security-section.tsx` (new), and the page that shows it

**How long we keep data (R9, R11)**
- `apps/api/src/core/retention/` (new): the times, and the daily job
- `apps/web/src/app/(legal)/privacy/page.tsx`

**How reliable we are, and row-level security (R12 to R14)**
- `apps/api/src/core/health.controller.ts`
- `SERVICE-LEVELS.md` (new), `ARCHITECTURE.md`, `DEPLOYMENT.md`, `README.md`

**Tests**
- `apps/api/test/policies.e2e-spec.ts` (new) for the log and the rules, `retention.e2e-spec.ts` (new) for deleting by age and `/health/ready`. Every new endpoint also gets its good answer there

## Order of work

1. Tests that show the gaps: logins that are missing in the log, sessions that never end.
2. The migration, checked with both scripts of phase 3.
3. Logins and system changes in the log.
4. The rules: first the API, then the settings page.
5. The daily clean-up, then the privacy page.
6. `/health/ready`, `SERVICE-LEVELS.md` and the decision about row-level security.
7. All checks, a look in the browser on desktop and phone, and a review with `REVIEW.md`.

**The second part of phase 3 comes first**, in its own pull request: its tests guard this change, and both touch `ARCHITECTURE.md` and the CI.

## Risks

- **The session rule could open the company login.** Today an end date means "company login". A test proves that a password session with an end
  still cannot refresh once the studio demands its company login.
- **The clean-up deletes too much.** It is the most dangerous part, because deleted data is gone. Each kind has a test with one row just before and one just after the limit.
  Before it runs in Neon, we count what it would delete, and you see the numbers.
- **The clean-up runs on several servers.** Deleting twice does no harm.
- **An owner locks out their own team** with a wrong domain. The rule only counts for new people, and the page refuses a list without the domain of the owner's address
  only as a warning, not as a block, because many owners use a private address.
- **Failed logins fill the log.** At most one entry per account and hour.
- **Personal data in the log grows.** It now also says when somebody logged in. The privacy page says so, and it is gone after 12 months.

## Proof

| Requirement | Proof |
| :---- | :---- |
| R1 | A test logs in in all four ways and finds four entries. Refreshing adds none. |
| R2 | Three wrong passwords give one entry, and the same answer as for an unknown address. |
| R3, R4 | A test payment and a company login with a new group. The settings show old and new, and no secret. |
| R5, R6 | A session refreshes before its end, and not after. An older session gets its end from the moment of the rule. |
| R7 | An invitation to another domain is refused, also when the rule came after the invitation. A client still gets in. |
| R8 | The test studio is on the free plan. |
| R9 | One row on each side of each limit. |
| R10 | Deleting a fresh entry directly in the database fails. |
| R12 | Without a database, `/health/ready` answers 503 and `/health` still answers 200. |
| The old server works | `check-old-server.sh` with the new migration. |
| R11, R13, R14 | Read by the product owner. |
