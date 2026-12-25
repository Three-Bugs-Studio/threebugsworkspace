# Intent: paid plans per studio

Author: Three Bugs Studio (product owner). Status: ready for spec.

## Problem

The homepage shows four plans with prices, but the app does not know them.
Every studio can use everything, and nobody can pay.
The unfinished payment code charges per team member. The homepage promises one price per studio.

## Proposed outcome

- A studio picks a plan and pays one monthly price, however big its team is.
- The free plan stays useful for a small studio and does not annoy.
- The app gives each studio exactly what the homepage promises for its plan.

| Plan | Price per month | Projects at the same time | Extras |
| :---- | :---- | :---- | :---- |
| Free | $0 | 3 | None |
| Starter | $8 | 10 | Analytics, Slack messages |
| Pro | $16 | 30 | The same, plus the audit log |
| Unlimited | $50 | Unlimited | The same, plus company login |

## Affected users and systems

Studio owners and admins, team members, the API, the website, the database, Paddle (takes the payments).
Clients are not affected: they are free on every plan.

## Constraints

- No studio loses data or gets locked out because of its plan.
- Card details stay with Paddle. The app never sees them.
- A server without Paddle settings keeps everything free, for people who host the app themselves.
- Until payments open, everything stays free, as the homepage says.

## Open questions

- Is the split of the extras right? Only the prices and project numbers are decided.
- Should a studio still be closed when it pauses, now that there is a free plan?
