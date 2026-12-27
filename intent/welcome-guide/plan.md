# Plan: a guide for new people

From: [intent.md](intent.md) and [spec.md](spec.md). Status: approved.

## Files that change

**Database**
- `packages/database/prisma/schema.prisma`, `migrations/9i_welcome_guide/` (new)

**API**
- `apps/api/src/modules/auth/`: `account.service.ts` (save it, and tell it in the own profile), `auth.controller.ts` (the address)
- `packages/types`, `packages/sdk`

**Website**
- `features/guide/` (new): `constants/page-texts.ts`, `hooks/use-guide.ts`, `components/guide-card.tsx`
- `features/shell/app-shell.tsx`: shows the card
- `features/settings/`: "Show the guide again" under Account

**Tests**
- `apps/api/test/app.e2e-spec.ts`, `apps/web/e2e/guide.spec.ts` (new)
- `apps/web/e2e/actions.ts`: the other browser tests skip the guide after signing up

## Order of work

1. Tests that fail: the address, and the browser test.
2. The migration and the API.
3. The steps and the card.
4. Settings.
5. All checks, both migration scripts, a look on desktop and phone, dark and light, a review with `REVIEW.md`.

## Risks

- **The card hides a button on a small phone.** It stays small, stands above the tabs, and screenshots of every step prove it.
- **The website is newer than the API for some minutes.** Without `guideDoneAt` in the profile, the guide stays closed.
- **The migration must be on the database before the merge**, as with the last ones. It is only applied after a clear yes.

## Proof

| Requirement | Proof |
| :---- | :---- |
| R1, R2, R3, R4 | The type check: every page of the menu has a text. Browser: sign up as an owner and join as a client, walk through every step, compare with the menu. |
| R5, R6 | Browser: type a text, "Next" asks first. Reload stays at the step. |
| R7, R8 | End-to-end: the profile says it is done. Browser: skip, log in again, start it again in Settings. |
| R9 | The migration runs over an account from before, and its column is filled. |
| R10 | Browser: with the two-factor rule on, only the page to turn it on shows. |
