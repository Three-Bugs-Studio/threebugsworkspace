# Spec: two-factor login

From: [intent.md](intent.md). Status: approved. The product owner asked to plan and build in one go,
so the proposals under "Areas of concern" count until they decide otherwise.
Rules applied: [engineeringrule.md](../../engineeringrule.md), [ARCHITECTURE.md](../../ARCHITECTURE.md).

## Requirements

**One person**

- R1. Under Settings, Account, a person turns it on: they confirm who they are, scan a picture (or type a key) into an app
  such as Google Authenticator, and enter the first code. It is on only after that code was right.
- R2. From then on, a login with a password, Google or GitHub asks for a code. A company login does not, because the company asks itself.
- R3. A code works once, and only around its 30 seconds.
- R4. They get 10 recovery codes, shown one time. Each works once in place of a code. We store them scrambled.
- R5. Turning it off needs a code. A new password does not turn it off.
- R6. They get an email when it is turned on, turned off or removed by an owner.

**Against guessing**

- R7. At most 10 tries an hour for each account, on top of the limit for each address. A wrong code is a failed login in the log.
- R8. The step between password and code lasts 10 minutes and opens nothing else. A new password ends it.

**A studio**

- R9. An owner can demand it from the team (Settings, Studio, Security). Whoever does not have it sees only the page to turn it on.
  It counts within 15 minutes. Clients and company logins are not affected. The owner must have it first.
- R10. Owners and admins see on the people page who has it.
- R11. An owner can remove it from a person who lost both phone and codes. The log and an email say so.

**Data**

- R12. The secret is encrypted in the database. Deleting the account erases it. No other service sees it, so the picture is drawn in the browser.
- R13. It is part of every plan.
- R14. The privacy page and the recovery guide say what is stored, and what a new `JWT_SECRET` does to it.

## Design

- The codes follow the open standard TOTP (RFC 6238) with the settings that every app understands: SHA-1, 6 digits, 30 seconds.
  That is a few lines with the `crypto` of Node, so it needs no package.
- `User` gets `twoFactorSecret`, `twoFactorEnabledAt`, `twoFactorLastStep` (the last used code) and `recoveryCodes`. `Organization` gets `requireTwoFactor`.
- After the password, Google or GitHub, the API sets a cookie that scripts cannot read, signed with a key of its own.
  So it can never pass as a login. `POST /auth/two-factor` takes it together with the code.
- The rule of the studio stands in the access token when it is issued. The check costs no extra question to the database per request.

| New endpoint | Who |
| :---- | :---- |
| `POST /auth/two-factor` | Anyone with the cookie of the first step |
| `POST /auth/me/two-factor` | Everyone: start, get the key |
| `POST /auth/me/two-factor/confirm` | Everyone: turn on with the first code |
| `DELETE /auth/me/two-factor` | Everyone: turn off with a code |
| `DELETE /organizations/members/{id}/two-factor` | Owners |

## Rules check

| Rule | How |
| :---- | :---- |
| Data of a studio | R11 finds the person only inside the own studio |
| The old server works | The migration only adds. `check-old-server.sh` proves it |
| No package for a few lines | The codes are our own lines. The picture is not a few lines, see 1 |

## Areas of concern

1. **One new package for the website**, `qrcode.react`, which draws the picture to scan. It is small, has no further packages and sends nothing anywhere.
   Writing it ourselves would take hundreds of lines. Proposal: yes.
2. **Google and GitHub logins also ask for the code.** We cannot see whether that account has its own second step. Proposal: yes, one rule for all.
3. **Owners may remove it from others.** Without this, every lost phone ends in our mailbox. An owner still cannot log in as that person,
   because they do not know the password. Proposal: yes, only owners, always in the log and by email.
4. **An only owner who loses phone and codes** has nobody who can help. They write to us, and we check who they are first. The recovery guide says how. Proposal: yes.
5. **Clients are never forced**, but can turn it on. Proposal: yes, like the other rules.

## Not in this change

- Codes by text message: they cost money, and phone numbers can be stolen.
- Passkeys and security keys: safer, but much more work. The next step when somebody asks.
- "Remember this device for 30 days". People log in rarely, because the app keeps them logged in.
- New recovery codes with a button. Turning it off and on again gives new ones.
