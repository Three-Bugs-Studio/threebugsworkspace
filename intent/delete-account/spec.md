# Spec: delete an account or a studio

From: [intent.md](intent.md). Status: approved.
Rules applied: [engineeringrule.md](../../engineeringrule.md), [ARCHITECTURE.md](../../ARCHITECTURE.md).

## Requirements

**Account**

- R1. Everyone can delete their own account in the settings, clients included.
- R2. They confirm with their password. Without a password, such as with Google, they type their email address.
- R3. Name, email address, picture, password and logins are erased. All sessions end at once.
- R4. Their comments, messages, tickets and ideas stay for the studio, under the name "Deleted person".
- R5. Their open tasks and tickets are assigned to nobody.
- R6. In the audit log of the studio, their email address and IP address are erased. The entries stay.
- R7. The only owner of a studio must first make someone else owner, or delete the studio. The page says so.
- R8. The email address can be used for a new account right away.

**Studio**

- R9. Only an owner can delete the studio. They type its name, and confirm as in R2.
- R10. The page lists before what will be gone: the number of projects, tasks and people.
- R11. A running subscription is cancelled at Paddle first. If that fails, nothing is deleted.
- R12. All data of the studio is deleted: projects, tasks, tickets, chat, ideas, files, invitations, connections and the audit log.
- R13. The people keep their accounts, without a studio. They can start their own or accept an invitation.
- R14. All owners get an email that says who deleted the studio and when.

## Design

- **An account is emptied, not removed.** Deleting the row would also delete every comment, ticket and message of the person,
  because the database connects them. So the row stays with no personal data in it, and nobody can log in with it.
- **A studio is really removed.** Most of its data goes with its row. The audit log and the people are not connected to it
  that way, so the same transaction handles them.
- **Files are deleted after the database.** If the storage fails, the log names the files that are left.
- **Two services:** `delete-account.service.ts` in `auth` and `delete-studio.service.ts` in `workspace`.
  The `billing` module gets one function, "cancel now".
- **A migration for the audit log.** The database refuses every change to it. It gets two exceptions:
  the log of a studio can be deleted after the studio is gone, and an entry can lose the address, the IP address
  and the entered data of a person who deletes their account. Who acted (as a number), what they did and when can never change.

## How each constraint in the intent is met

| Constraint | Met by |
| :---- | :---- |
| Not by accident | R2, R9, R10 |
| The studio keeps its work | R4, R5, R7 |
| Never charged again | R11 |
| Really gone | R3, R6, R12 |

## Areas of concern

1. **What a person wrote stays under "Deleted person" (R4).** Decided: yes. Otherwise a client could empty the history of a project.
   A name that somebody typed inside a comment also stays. The privacy page must say this.
2. **Waiting days before a studio is gone.** Decided: none, it is deleted at once. The page says clearly that there is no way back.
   Waiting days need a closed state, a job and a migration.
3. **Money back.** Decided: deleting a studio does not pay anything back by itself. The page links to our refund rules (14 days).
4. **Backups of the database** keep the data for 6 hours, checked at Neon on 26 December 2026. The privacy page names it.
   A bigger Neon plan can keep it longer. Whoever changes the plan must change that page.
   Owner: whoever holds the Neon account.
5. **Paddle keeps invoices**, because the law asks for it. The privacy page must say so.
6. **The protection of the audit log gets looser.** Decided on 26 December 2026: only the two exceptions above.
   Whoever has full access to the database could use the second one too. The page of the audit log must say what can be erased.
7. **Cancelling at Paddle was only tested with a stand-in.** The sandbox test must include it. Owner: whoever holds the Paddle account.
