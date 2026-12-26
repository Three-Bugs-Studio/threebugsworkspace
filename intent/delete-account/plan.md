# Plan: delete an account or a studio

From: [intent.md](intent.md) and [spec.md](spec.md). Status: approved.

## Files that change

**Database**

- `migrations/9e_audit_erasure/` (new): the two exceptions for the audit log

**API** (`apps/api/src/modules`)

- `auth/delete-account.service.ts` (new), `auth.controller.ts`, `dto/account.dto.ts`: `DELETE /auth/me`
- `workspace/delete-studio.service.ts` (new), `workspace.controller.ts`, `dto/`: `DELETE /organizations`, and what will be gone
- `workspace/members.service.ts`: handing back open work becomes a function that both use
- `billing/subscription.service.ts`: cancel now
- `billing/customers.service.ts`: the same person can pay for a new studio later
- `storage/storage.service.ts`: delete files

**Shared and website**

- `packages/types`, `packages/sdk`: the two calls
- `apps/web/src/features/settings/components/`: `delete-account-section.tsx` and `delete-studio-section.tsx` (new)
- `apps/web/src/app/(legal)/privacy/page.tsx` and `terms/page.tsx`: how to delete, and what stays
- `apps/web/src/features/audit/components/audit-page-content.tsx`: what can be erased
- `apps/web/src/features/shell/app-shell.tsx`: people without a studio can delete their account too
- `apps/api/test/app.e2e-spec.ts`, `apps/api/test/fake-services.ts`

## Order of work

1. Tests that describe both deletions. They fail first.
2. Delete an account (R1 to R8).
3. Cancel at Paddle, then delete a studio (R9 to R14).
4. The two sections in the settings.
5. The privacy page, after concern 4 is answered.
6. All checks, then both deletions in the browser with sample data.

## Risks

- **Deleting too much.** Every query names the studio or the person. A test checks that a second studio keeps everything.
- **Two owners delete their accounts at the same second**, and the studio has no owner. The lock for changes to people prevents it.
- **Paddle cancelled, then the database fails.** The studio still exists, is on Free and can be deleted again. No money is lost.
- **Tables that are added later** and are not connected to the studio would be forgotten. A test looks for rows that are left.

- **Update order.** The migration must be in the database before the new API starts. The old API only adds entries, so it keeps working.

## Proof

| Requirement | Proof |
| :---- | :---- |
| R1, R2, R9 | End-to-end: wrong password, wrong name and a member are refused, and nothing changes. |
| R3, R6, R8 | End-to-end: the old address is in no table. The old session answers 401. The address can sign up again. |
| R6 | End-to-end: the database still refuses to change what happened, and to delete the log of a studio that exists. |
| R4, R5 | End-to-end: the comment is still there as "Deleted person", and the task belongs to nobody. |
| R7 | End-to-end: the only owner is refused. |
| R10 | Screenshot of the question, on desktop and phone. |
| R11 | End-to-end: Paddle gets the cancellation. When Paddle fails, the studio is still complete. |
| R12, R13 | End-to-end: no table has a row of the studio, a second studio is unchanged, and its people can start anew. |
| R14 | End-to-end: the email arrives at both owners. |
