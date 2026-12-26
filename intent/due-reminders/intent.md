# Intent: reminders for due dates

Author: Three Bugs Studio (product owner). Status: approved.

## Problem

Tasks have due dates, but nobody is told when one comes close or has passed.
Late work only shows on the dashboard, so people who do not open the app miss it.

## Proposed outcome

- A person on the team learns in time that their own work is due.
- It is one short message a day at most, and it can be switched off.

## Affected users and systems

Owners, admins and members, the API, the settings page, the database, the email service.
Clients are not affected: they already get an email when a task needs their approval.

## Constraints

- No pile of emails: never more than one a day for each person.
- Our email plan has a daily limit, so a day with nothing due sends nothing.
- The free API server sleeps when nobody uses it. A reminder may then come late, but never twice.

## Open questions

- Should reminders be on for everyone from the start?
- Should they also appear in the bell of the app?
