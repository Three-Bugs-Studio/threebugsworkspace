# Spec: reminders for due dates

From: [intent.md](intent.md). Status: approved.
Rules applied: [engineeringrule.md](../../engineeringrule.md), [ARCHITECTURE.md](../../ARCHITECTURE.md).

## Requirements

- R1. Each person on the team gets one email a day that lists their own open tasks which are due today, due tomorrow or late.
- R2. Only tasks assigned to that person count, in projects that are planned, active or on hold.
- R3. With nothing to list, no email is sent.
- R4. The email comes after 8:00 in the time zone of the person, else of the studio, else UTC.
- R5. Nobody gets two on one day, also when two servers run or one restarts.
- R6. The settings have a switch "Email me what is due". It is on at the start.
- R7. Clients and people without a studio get none.
- R8. The email shows at most 20 tasks, late ones first, each with its project and date. It links to the dashboard and to the switch.
- R9. When one email fails, the others still go out, and the failure is in the log.

## Design

- **A new service in the `notifications` module**, `due-reminders.service.ts`. It looks every 15 minutes, like the recurring tasks.
- **Two columns on the user:** `dueReminders` (on by default) and `remindedOn` (the last day, empty at the start).
- **Claim first, then send.** One update sets `remindedOn` to today only if it is not today yet.
  Only the server whose update changed the row sends the email. That gives R5 without a lock.
- **"Due" is decided in one function** with a unit test for time zones.

## How each constraint in the intent is met

| Constraint | Met by |
| :---- | :---- |
| At most one a day | R1, R5 |
| Daily limit of the email plan | R3 |
| Sleeping server | It looks once at the start, so the email goes out when the server wakes up later that day. |

## Areas of concern

1. **On or off at the start.** Decided: on. A reminder that nobody knows about helps nobody, and the switch is one click away.
2. **The bell.** Decided: email only. The dashboard already shows the same tasks at the top.
   The bell also needs somebody who caused the message, and here there is nobody.
3. **A failed email is not sent again that day.** Decided: accepted. Trying again could send it twice.
4. **An address nobody confirmed.** Someone can sign up with a wrong address, and the reminder then goes there.
   Decided: accepted, because all our other emails do the same. Asking to confirm the address at sign-up is its own change.
5. **The new columns must be in the database before the new API starts.** Owner: whoever deploys.
