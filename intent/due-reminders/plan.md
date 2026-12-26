# Plan: reminders for due dates

From: [intent.md](intent.md) and [spec.md](spec.md). Status: approved.

## Files that change

- `packages/database/prisma/schema.prisma` and `migrations/9d_due_reminders/` (new): the two columns
- `packages/types/src/index.ts`: `dueReminders` in the profile
- `apps/api/src/modules/notifications/`: `due-reminders.service.ts` and `due-tasks.ts` (new), `due-tasks.spec.ts` (new), the module
- `apps/api/src/modules/auth/`: the switch in `account.service.ts` and `dto/account.dto.ts`
- `apps/web/src/features/settings/components/notification-section.tsx`: the switch
- `apps/api/test/app.e2e-spec.ts`, `DEPLOYMENT.md`

## Order of work

1. Migration and the switch in the API (R6).
2. The function that decides what is due, with its unit test (R1, R2, R4).
3. The service that claims and sends (R3, R5, R7 to R9).
4. The switch on the website.
5. All checks, then the settings page in the browser.

## Risks

- **Too many emails on the first morning.** Everyone with late work gets one. The log shows how many went out.
- **Update order.** Both columns have a default, so the old server keeps working with them.

## Proof

| Requirement | Proof |
| :---- | :---- |
| R1, R2, R4 | Unit test: before and after 8:00 in two time zones, tomorrow, late, done, finished project. |
| R3, R7 | End-to-end: nothing due and a client both get no email. |
| R5 | End-to-end: two servers look at the same time, one email arrives. |
| R6 | End-to-end: switched off, no email arrives. Screenshot of the switch. |
| R8, R9 | End-to-end: the email has the links. One address that fails does not stop the next. |
