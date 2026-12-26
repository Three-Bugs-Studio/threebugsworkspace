# Intent: engineering maturity

Author: Three Bugs Studio (product owner). Status: approved.

## Problem

The app works, and phases 1 and 2 made it safe and hard to break. But we still depend on somebody being careful:

- Nothing tests the website in a browser. A broken login page or board would only be noticed by a visitor.
- Our packages have 35 known security holes, 18 of them rated high. No check tells us, and none would stop a new one.
- We do not know how many people the server can carry. The first busy day would show it.
- A new database migration reaches the live database while the old server still runs. That the old server
  survives this is a rule on paper. Nobody checks it.
- The guide says how to get data back. It does not say what to do when Render, Vercel, the domain
  or the account of the owner is gone.

## Proposed outcome

- A pull request that breaks an important path of the website, or the old server, cannot be merged.
- We hear about a dangerous package within a week, and a pull request cannot add one.
- We know how many people one server carries, and can measure it again with one command.
- For each part that can fail, a page says what to do, in which order, and how long it takes.

## Affected users and systems

Whoever changes the code or runs the server. CI, the tests, the package list and the guides.
Visitors should notice nothing.

## Constraints

- It must run on the free plans, and a check of a pull request should stay under 5 minutes.
- The tests never touch the live database, and the load test never the live server.
- No new package in the product itself. Tools for tests are allowed.
- No big upgrade of a framework in the same change.

## Open questions

None for the problem. The decisions are in the spec.
