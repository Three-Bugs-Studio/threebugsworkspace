# Intent: two-factor login

Author: Three Bugs Studio (product owner). Status: approved.

## Problem

Whoever knows a password is in. People use the same password in several places, and stolen ones are sold in lists.
One stolen password of an owner opens all projects, chats and bills of a studio and its clients.
Bigger studios ask for a second step before they trust a tool. Today only studios with a company login have one.

## Proposed outcome

- Everyone can protect their account with a code from an app on their phone.
- A stolen password alone opens nothing.
- An owner can demand it from the whole team, and sees who has it.
- Somebody who loses their phone gets back in, without making it easy for a thief.

## Affected users and systems

Everyone who logs in with a password, Google or GitHub. The API, the database (one new migration), the login page,
the settings, the people page, the privacy page and the recovery guide.

## Constraints

- Nobody is locked out by the update. It is off until somebody turns it on.
- The secret behind the codes never goes to another service.
- A migration must work with the old server too.

## Open questions

The decisions are under "Areas of concern" in the spec.
