# Plan: paid plans per studio

From: [intent.md](intent.md) and [spec.md](spec.md). Status: approved.

## Files that change

**Shared**

- `packages/types/src/plans.ts` (new): the four plans, and the DTOs that carry a plan
- `packages/config/src/index.ts`: three price settings instead of one
- `packages/sdk/src/index.ts`: send the chosen plan, add "change plan"
- `packages/database/prisma/schema.prisma` and `migrations/9c_studio_plans/` (new): the `plan` column

**API** (`apps/api/src/modules`)

- `plans/` (new): module, service, `@RequiresExtra` mark, guard, unit test
- `billing/`: split `billing.service.ts` into `paddle.client.ts` (talks to Paddle), `subscription.service.ts`
  (price, start, change), `subscription-state.service.ts` (signed messages, saves the plan), `customers.service.ts`,
  `coupons.service.ts` and `invoices.service.ts`. `plan-prices.ts` connects our plans to Paddle's prices.
  Remove the seat reports
- `billing/dto/billing.dto.ts` and `billing.controller.ts`: receive the chosen plan
- `app.module.ts` (one folder up): register the guard
- `projects/application/projects.service.ts` and its repository: count open projects, ask for room
- `analytics/`, `audit/`, `integrations/slack.*`, `auth/sso.controller.ts`: use the mark
- `auth/account.service.ts`: tell the website the plan of the studio
- `auth/`, `billing/allow-suspended.decorator.ts`: remove the code that closed a studio

**Website** (`apps/web/src/features`)

- `billing/components/`: plan cards, change plan, no seat texts
- `billing/components/upgrade-notice.tsx` (new): "This is part of the Pro plan", used by the four extras
- `landing/components/landing-pricing.tsx`: read the shared list of plans
- `analytics/`, `audit/`, `settings/`: show the notice. `shell/app-shell.tsx`: remove the page of a closed studio

**Tests and guides**

- `apps/api/test/app.e2e-spec.ts`, `apps/api/test/fake-services.ts`
- `.env.example`, `README.md`, `DEPLOYMENT.md`

## Order of work

1. Shared list of plans, database column and settings (R2, R12).
2. `plans` module with its unit test (R6, R9, R12).
3. Split the billing service without changing what it does. The existing tests must still pass.
4. Three prices, choose and change a plan, save the plan from Paddle's messages. Remove the seat reports (R1 to R5).
5. Project limit for new and reopened projects (R6 to R8).
6. Extras in the API: the mark on the endpoints, and Slack stops sending (R9 to R11, R13).
7. Website: billing page, upgrade notice, homepage reads the shared list (R1, R3, R7, R10).
8. Guides, all checks, then the test in the Paddle sandbox (concern 5).

## Risks

- **Wrong plan after a late or repeated message.** The API asks Paddle for the current state each time, as it does today.
- **A price that is not in our settings.** Keep the saved plan and log an error, so a paying studio loses nothing.
- **Update order.** The migration only adds a column with a default, so the old server keeps working with it (concern 6).
- **The table of seat reports and the column `isSuspended`** stay in the database for now, because the old server still
  reads them during the update. Dropping them is a separate change.
- **Company login.** Only setting it up is limited. Logging in is never checked, so no team is locked out (R11).

## Proof

| Requirement | Proof |
| :---- | :---- |
| R1, R2 | End-to-end: checkout for each plan sends its own price with quantity 1, with a team of one and of two. |
| R3 | End-to-end: a change sends the new price and the right way to charge. Sandbox: the amounts are right. |
| R4, R5 | End-to-end: `active` and `past_due` keep the plan, `canceled` gives Free. |
| R6, R7 | End-to-end: on Free, the 4th project and reopening a finished one answer 403. Finishing one makes room. |
| R8 | End-to-end: after a move to Free with 5 projects, all 5 can be read and changed. |
| R9, R10, R13 | End-to-end: each extra answers 403 one plan below and works on its own plan. |
| R11 | End-to-end: after a move to Free, Slack is silent, a company login still works, the audit log has no gap. |
| R12 | End-to-end: without Paddle settings, a 4th project and every extra work. |
| Website | Screenshots of the billing page and the four notices: desktop, phone, dark and light. |
