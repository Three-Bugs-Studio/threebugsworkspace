# Spec: enterprise readiness

From: [intent.md](intent.md). Status: approved.
Rules applied: [engineeringrule.md](../../engineeringrule.md), [ARCHITECTURE.md](../../ARCHITECTURE.md).

## Requirements

**Log of changes**

- R1. Every login of somebody in a studio is in the log, with the way they used: password, Google, GitHub or company login.
- R2. A failed login with a wrong password is in the log of the studio of that account, at most once per account and hour.
  The person who tries sees the same answer as today, so nobody can find out which addresses exist.
- R3. Changes without a person are in the log too, with "system" as the actor: a new plan after a payment,
  and a role that the company login changed.
- R4. Changes of the studio settings and the company login show the old and the new value. Secrets never appear.

**Rules of a studio**

- R5. An owner can set how long a session of the team lasts: no limit (as today), 1, 7 or 30 days. After that, the person logs in again,
  also when they were active the whole time.
- R6. The rule also counts for people who are already logged in. Their time starts when the rule is saved, not before.
- R7. An owner can list the domains of email addresses that may join the team, such as `studio.com`. Clients can have any address.
  People who are already in the team stay.
- R8. Both rules are part of every plan.

**How long we keep data**

- R9. Once a day, the server deletes: entries of the log after 12 months, notifications after 90 days, invitations 30 days after they ended,
  and logins and email links that have expired.
- R10. The database itself refuses to delete an entry of the log that is younger than 12 months, unless the whole studio is gone, as today.
- R11. The privacy page names these times, and that failed logins are saved. Projects, tasks, comments, tickets and chat are never deleted by age.

**How reliable we are**

- R12. A new address, `/health/ready`, says if the API can reach its database. The old one stays as it is, because it must not wake the database.
- R13. `SERVICE-LEVELS.md` says: the goal, how it is measured, what does not count, what we do when we miss it,
  and that it is a goal for ourselves and not a contract.

**Row-level security**

- R14. `ARCHITECTURE.md` says what we decided, why, and what would change our mind.

## Design

- **Log:** the four ways to log in all end in `AuthService.issueTokens`. A refresh also ends there and must not be logged,
  so the entry is written by the four callers, through `AuditService`.
- **Session length:** we already have an end date for sessions of the company login (`sessionEndsAt`), but it cannot be used here.
  "Has an end date" also means "came from the company login", and that skips the check of whether passwords are allowed.
  So each session remembers when the person logged in, and every refresh works out the end from the rule of that moment. Clients are not part of the team.
- **Domains:** checked where an invitation is created **and** where it is accepted, because the rule can change in between.
  Also where a client becomes a member, and where the company login creates an account. Otherwise these would be ways around the rule.
- **Clean-up:** one daily job next to the ones we have. It deletes in small portions, so a big table does not block the app.
- **Protection of the log:** the 12 months are written in the database, not in the server. Whoever takes over the server still cannot erase fresh traces.
- **Settings page:** one new section, "Security", in the tab "Studio", only for owners.
- **Migration `9g_studio_policies`:** only adds: three columns for the studio (the days, when that rule was saved, the domains),
  one for the sessions (when the person logged in), and the new exception for the log.

## What the check found

Measured on December 26, 2026.

| Area | Result |
| :---- | :---- |
| Logins in the log | **Gap.** Only with a password. Google, GitHub and the company login leave no trace. Failed ones neither. |
| Changes in the log | Good. Every change by a person is recorded, on every plan. Reading it needs the plan Pro. |
| Changes by the system | **Gap.** A payment that changes the plan, and roles from the company login, are not recorded. |
| Export of the log | Good. An owner can download it as a file, and the download itself is recorded. |
| Rules of a studio | **Gap.** Only "company login is required". |
| Deleting on request | Good. Accounts and whole studios can be deleted, also from the log. |
| Deleting by age | **Gap.** Only jobs and limits. Everything else stays forever. |
| How reliable we are | **Gap.** No goal, nothing measured. The free server sleeps, and today it needed about a minute to wake up. |

**Row-level security**, tried on a throwaway database with 5,000 tasks:

| Question | Answer |
| :---- | :---- |
| Does it work? | Yes. A question without any filter returned 0 tasks of the other studio, and changing "all" projects changed none. |
| What does it cost? | Waiting for the database doubles (2.6 to 5.4 ms for five questions at once), because each question needs a small transaction around it. The processor works about 10 to 20% more. Our server gets slow because of the processor first. |
| How much work is it? | A lot. 265 places in 41 files talk to the database. Some must see all studios: login by email address, daily reminders, payments. Several tables, such as comments and notifications, do not know their studio. |
| What protects us today? | Every question filters by studio, and a test tries every address of the API with a stranger from another studio, also addresses that we add later. |

## How each constraint in the intent is met

| Constraint | Met by |
| :---- | :---- |
| Nobody is logged out, no new rule | R5 and R7 start as "no limit" and "any address". R6 |
| The log stays protected | R10 |
| The old server works | The migration only adds. The check from phase 3 proves it |
| No false promise | R13 |
| No new dependency | None is needed |

## Areas of concern

The product owner approved all proposals.

1. **Row-level security: not now.** The test of phase 1 finds the same mistakes before they go online, and costs nothing while the app runs.
   We change our mind when a customer demands it in a contract, when others get direct access to the database, or when a mistake gets past the test.
2. **Two-factor login** is the rule that big customers ask for most, and we do not have it. Proposal: yes, but as its own change right after this one.
   It needs recovery codes, a way back for people who lose their phone, and a new step in the login. Until then, a studio with a company login already has it there.
3. **12 months for the log.** Proposal: yes. Long enough for a yearly review, and short enough to defend towards the people in it.
   Studios that must keep it longer can download it. **Nothing would be deleted now**, because no entry is that old.
4. **90 days for notifications.** Proposal: yes. They only point to work that stays.
5. **Free or paid?** Proposal: the new rules are free for everyone. Safety that costs extra leaves the small studios unsafe. The log stays in Pro.
6. **The goal.** Proposal: 99.5% of each month, which allows about 3 and a half hours of outage. It counts **from the day you take the smallest paid plan of Render**.
   The free server sleeps, so we cannot keep any goal with it.
7. **Who tells us?** An outside service must ask every few minutes, because a server cannot report its own death. Proposal: you create a free account at one,
   and `SERVICE-LEVELS.md` says what to enter. Use the old address on the free plans, because `/health/ready` would keep the database awake and use up its free hours.
8. **No SLA for customers yet.** A contract with money back needs months of numbers and a lawyer. Proposal: publish nothing, and look at it again after three months of measuring.

## Not in this change

- Two-factor login, see 2.
- Rules for IP addresses, and rules for how passwords look. The first locks people out who work from home. The second makes passwords weaker in practice.
- A download of all data of a studio. People can still write to us for a copy, as the privacy page says.
- Certificates such as SOC 2 or ISO 27001. They cost a lot of money and months, and nobody asked yet.
- A public status page.
