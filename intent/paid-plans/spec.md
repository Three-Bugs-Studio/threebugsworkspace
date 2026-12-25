# Spec: paid plans per studio

From: [intent.md](intent.md). Status: approved.
Rules applied: [engineeringrule.md](../../engineeringrule.md), [ARCHITECTURE.md](../../ARCHITECTURE.md).

## Requirements

**Paying**

- R1. An owner or admin can start Starter, Pro or Unlimited on the billing page, after seeing the amount.
- R2. The price is for the whole studio. The quantity at Paddle is always 1, and the team size is not reported.
- R3. An owner or admin can change a running plan. A higher plan is charged for the rest of the month right away.
  A lower plan starts right away too, and the rest of the money counts towards the next invoice.
- R4. After cancelling, the plan stays until the end of the paid month. Then the studio is on Free.
  A subscription that Paddle pauses counts as cancelled.
- R5. While Paddle retries a failed payment, the studio keeps its plan.

**Project limit**

- R6. Projects that are planned, active or on hold count. Completed and archived ones do not.
- R7. At the limit, the app refuses a new project and refuses to reopen a finished one. It says why and names the next step.
- R8. A studio above its limit keeps all its projects and can work in them. It only cannot add more.

**Extras**

- R9. Analytics and Slack need Starter, the audit log needs Pro, company login needs Unlimited.
- R10. The API refuses an extra that the plan does not include. The website shows which plan has it.
- R11. Losing an extra deletes nothing:
  - Slack stops sending, and the connection stays saved.
  - The audit log keeps recording, but nobody can read it until the plan includes it again.
  - A company login that is already set up keeps working. It can be removed, but not changed.

**Always**

- R12. Without Paddle settings, every studio has everything, and there is no limit.
- R13. The API decides. Hiding a button on the website is never the only protection.

## Design

- **One list of plans.** `packages/types` holds the four plans with price, project limit and extras.
  The API, the billing page and the homepage all read it, so they cannot disagree.
- **The plan is saved at the studio.** `Organization` gets a `plan` column, Free by default.
  Only what Paddle answers changes it: after a signed message, or right after a plan change.
- **A new `plans` module in the API** answers two questions: "May this studio use this extra?" and
  "Is there room for one more project?". It knows nothing about Paddle.
- **The `billing` module** keeps everything about Paddle. It turns the price of a subscription into a plan and saves it.
  Its service has 343 lines, over our limit of 250, so it is split by job.
- **Endpoints with an extra** get a `@RequiresExtra(...)` mark, checked by a guard, the same way as roles today.
- **Refusals** answer with 403 and a clear sentence. 402 already means "this studio is closed".

## How each constraint in the intent is met

| Constraint | Met by |
| :---- | :---- |
| No lost data, nobody locked out | R4, R5, R8, R11 |
| Card details stay with Paddle | The payment page only opens Paddle's own window. |
| Free without Paddle settings | R12 |
| Free until payments open | R12. Payments open when the live Paddle settings are added. |

## Open questions from the intent

- The split of the extras: answered. It stays as proposed, see concern 1.
- Closing a paused studio: answered. It falls back to Free, see concern 2.

## Areas of concern

1. **The extras.** Decided: the split stays as on the homepage.
2. **A paused studio was closed, even though a free plan exists.** Decided: it falls back to Free. The code for closing
   a studio can then never run, so this change removes it. Its database column goes later, after the update.
3. **Studios above 3 projects when payments open.** They keep their projects (R8), but cannot add one without paying.
   Decided: tell them by email some days before. The deployment guide shows how to find them.
4. **Two people adding a project in the same second** can end up one project over the limit. Decided: accepted,
   because it costs nothing.
5. **Paddle was only tested with a stand-in.** The real sandbox account must confirm paying, changing and cancelling
   before this goes live. Owner: whoever holds the Paddle account.
6. **The new column must be in the database before the new API starts.** Owner: whoever deploys.
